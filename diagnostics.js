// Numeric comparisons use exact PID labels, including units.
function ruleStep(config,state,p,indexed=false){
 const prev=state.previous
 state.previous=p
 const dt=prev?p.t-prev.t:0
 if(dt>4000&&!indexed||dt<0){state.count=0;state.active=false}
 function check(c){
  let value=p.values[c.pid]
  if(c.op==='contains')return String(p.labels?.[c.pid]??value??'').toLowerCase().includes(String(c.limit).toLowerCase())
  if(!Number.isFinite(value))return false
  if(c.mode==='rate'){
   if(indexed||dt<=0||dt>4000)return false
   value=(value-prev.values[c.pid])*1000/dt
  }
  if(c.mode==='gap')value=Math.abs(value-p.values[c.other])
  if(!Number.isFinite(value))return false
  const margin=state.active?c.margin||0:0,n=+c.limit
  return {'>':value>n-margin,'>=':value>=n-margin,'<':value<n+margin,'<=':value<=n+margin,'==':value===n,'!=':value!==n}[c.op]
 }
 const hit=config.groups.some(group=>group.length&&group.every(check))
 if(!hit){state.active=false;state.count=0;return false}
 if(!state.count)state.start=p.t
 state.count=(state.count||0)+1
 if(state.active||config.once&&state.fired!=null||state.count<config.samples)return false
 if(indexed&&(config.duration||config.cooldown))return false
 if(p.t-state.start<config.duration||p.t-(state.fired??-Infinity)<config.cooldown)return false
 state.active=true;state.fired=p.t;return true
}
function matchedRuns(current,reference,signal,conditions,bad=null,scan=false,strict=false){
 if(!conditions.length||conditions.some(c=>c.pid===signal||!c.pid||!Number.isFinite(c.tol)||c.tol<0))throw Error('Choose distinct matching conditions and a different measurement.')
 const valid=p=>Number.isFinite(p.values[signal])&&conditions.every(c=>Number.isFinite(p.values[c.pid]))
 function prepare(samples){
 const list=samples.filter(valid).reverse()
 const buckets=new Map()
 function bucket(p,c){return c.tol?Math.floor(p.values[c.pid]/c.tol):p.values[c.pid]}
 for(let p of list){
  let id=conditions.map(c=>bucket(p,c)).join('|')
  if(!buckets.has(id))buckets.set(id,[])
  buckets.get(id).push(p)
 }
 return function find(p,partner){
  let ids=['']
  for(let c of conditions){
   let k=bucket(p,c)
   ids=ids.flatMap(id=>(c.tol?[k,k-1,k+1]:[k]).map(n=>id+(id?'|':'')+n))
  }
  let match,best=Infinity
  for(let id of ids){
   let group=buckets.get(id)
   if(!group)continue
   for(let j=group.length-1;j>=0;j--){
    const q=group[j]
    let distance=0
    for(let c of conditions){
     const gap=Math.abs(p.values[c.pid]-q.values[c.pid])
     const cross=partner?Math.abs(partner.values[c.pid]-q.values[c.pid]):0
     if(Math.max(gap,cross)>c.tol){distance=Infinity;break}
     distance+=(gap+cross)/(c.tol||1)
    }
    if(distance<best){best=distance;match={group,j,q}}
    if(!best)break
   }
   if(!best)break
  }
  return match
 }
 }
 function consume({group,j,q}){
  group[j]=group[group.length-1];group.pop()
  return q
 }
 const goodMatch=prepare(reference),badMatch=bad&&prepare(bad)
 const related=new Map()
 let rows=[],eligible=0
 for(let p of current){
  if(!valid(p))continue
  eligible++
  const good=goodMatch(p),fault=good&&badMatch?.(p,strict?good.q:null)
  // Leave both references available if either recording lacks a comparable sample.
  if(!good||badMatch&&!fault)continue
  let q=consume(good),f=fault&&consume(fault)
  let a=p.values[signal],b=q.values[signal]
  const row={current:a,reference:b,delta:a-b,t:p.t,refTime:q.t,context:conditions.map(c=>[p.values[c.pid],q.values[c.pid]])}
  if(f){
   row.bad=f.values[signal];row.badTime=f.t;row.badDelta=a-row.bad
   row.context.forEach((c,i)=>c.push(f.values[conditions[i].pid]))
   let distance=Math.abs(row.delta)-Math.abs(row.badDelta)
   row.nearer=Math.abs(distance)<=Number.EPSILON*8*Math.max(1,Math.abs(a),Math.abs(b),Math.abs(row.bad))?'tie':distance>0?'bad':'good'
  }
  if(scan){
   for(const [pid,v] of Object.entries(p.values)){
    const normal=q.values[pid],fault=f?.values[pid]
    if(!Number.isFinite(v)||!Number.isFinite(normal)||f&&!Number.isFinite(fault)||conditions.some(c=>c.pid===pid))continue
    let item=related.get(pid)
    if(!item){item={pid,n:0,bad:0,tie:0,peak:0};related.set(pid,item)}
    item.n++
    let gap=Math.abs(v-normal)
    if(gap>item.peak){item.peak=gap;item.t=p.t}
    if(f){
     let d=gap-Math.abs(v-fault)
     if(Math.abs(d)<=Number.EPSILON*8*Math.max(1,Math.abs(v),Math.abs(normal),Math.abs(fault)))item.tie++
     else if(d>0)item.bad++
    }
   }
  }
  rows.push(row)
 }
 const mean=key=>rows.length?rows.reduce((sum,r)=>sum+r[key],0)/rows.length:null
 const counts=bad?rows.reduce((t,r)=>{t[r.nearer]++;return t},{good:0,bad:0,tie:0}):null
 return {rows,eligible,counts,related:[...related.values()].sort((a,b)=>b.bad-a.bad||b.n-a.n),n:rows.length,current:mean('current'),reference:mean('reference'),delta:mean('delta'),peak:rows.reduce((best,r)=>!best||Math.abs(r.delta)>Math.abs(best.delta)?r:best,null)}
}
function responseStats(points,target,actual,step,tolerance,indexed){
 const rows=points.filter(p=>Number.isFinite(p.values[target])&&Number.isFinite(p.values[actual]))
 if(target===actual||!rows.length||!(step>0)||!(tolerance>=0))throw Error('Choose different signals with overlapping readings, a positive step and a nonnegative tolerance.')
 let sum=0,peak=-1,t,changes=[]
 for(let i=0;i<rows.length;i++){
  let p=rows[i],gap=Math.abs(p.values[target]-p.values[actual])
  sum+=gap
  if(gap>peak){peak=gap;t=p.t}
  if(i&&Math.abs(p.values[target]-rows[i-1].values[target])>=step)changes.push(i)
 }
 const transitions=changes.map((i,k)=>{
  let start=rows[i],before=rows[i-1],goal=start.values[target],direction=Math.sign(goal-before.values[target])
  let delay=null,overshoot=0,settling=null,streak=0
  for(let j=i;j<(changes[k+1]??rows.length);j++){
   let row=rows[j],v=row.values[actual]
   if(!indexed&&row.t-rows[j-1].t>4000)break
   if(Math.abs(row.values[target]-goal)>tolerance)break
   if(delay==null&&(v-before.values[actual])*direction>=step*0.1)delay=row.t-start.t
   overshoot=Math.max(overshoot,(v-goal)*direction)
   streak=Math.abs(v-goal)<=tolerance?streak+1:0
   if(streak===3&&settling==null)settling=rows[j-2].t-start.t
  }
  return {t:start.t,delay,overshoot,settling}
 })
 return {n:rows.length,mean:sum/rows.length,peak,t,transitions}
}
function specStats(points,spec){
 const eligible=points.filter(p=>Number.isFinite(p.values[spec.pid])&&(!spec.condition||(p.values[spec.condition]>=spec.low&&p.values[spec.condition]<=spec.high)))
 let n=0,worst=0,point
 for(let p of eligible){
  let v=p.values[spec.pid],gap=Math.max(0,spec.min-v,v-spec.max)
  if(gap)n++
  if(gap>worst){worst=gap;point=p}
 }
 return {total:eligible.length,n,worst,t:point?.t,value:point?.values[spec.pid],verified:!!(spec.source?.trim()&&spec.page?.trim()&&spec.verified)}
}
function rankChecks(session,limits){
 const keys=Object.keys(Object.assign(Object.create(null),...session.points.slice(0,100).map(p=>p.values)))
 const findings=inspectSignals(session.points,session.events,session.indexed)
 const results=[]
 const cmp=session.comparison
 if(cmp?.flags>0)add('Deviation · '+cmp.signal,[cmp.flags+' of '+cmp.result.n+' comparable readings exceed ±'+cmp.tolerance],cmp.flags<cmp.result.n?[cmp.result.n-cmp.flags+' readings within tolerance']:[],['Independent confirmation of reference and tolerance'],'Check for changes in demand, temperature and load. Repeat with the same vehicle and operating conditions.',cmp.result.peak.t,[cmp.signal])
 function add(name,forList,against,missing,next,t,pids){
  if(!forList.length)return
  results.push({name,forList,against,missing,next,t,pids,score:forList.length})
 }
 const nearby=(t)=>!session.indexed&&session.events.some(e=>e.source==='Manual'&&!/^normal$/i.test(e.name)&&Math.abs(e.t-t)<=5000)
 for(let f of findings){
  if(f.title==='TCC slip and symptoms'){
   let normals=session.events.filter(e=>/^normal$/i.test(e.name))
   let alsoNormal=normals.some(e=>session.events.some(a=>a.source==='Auto'&&/tcc slip/i.test(a.name)&&Math.abs(e.t-a.t)<=5000))
   add('Torque converter clutch control',[f.text,...(nearby(f.t)?['A symptom falls within 5 s.']:[])],alsoNormal?['Slip also triggered near a Normal mark.']:[],[/desired.*slip|slip.*desired/i,/gear/i,/load/i,/lock.?up|tcc.*command/i].map((re,i)=>keys.some(k=>re.test(k))?'':['Desired slip','Gear','Load','Lockup command'][i]).filter(Boolean),f.next,f.t,f.keys)
  }
  if(f.title==='Misfire reading increased')add('Combustion · '+f.keys[0],[f.text,...(nearby(f.t)?['A symptom falls within 5 s.']:[])],[],['Cylinder-specific freeze frame and counter reset history'],f.next,f.t,f.keys)
 }
 for(let spec of limits){
  const r=specStats(session.points,spec)
  if(!r.n)continue
  add(spec.component,[spec.pid+' outside entered range on '+r.n+' of '+r.total+' eligible samples.',...(nearby(r.t)?['A symptom coincides with the largest excursion.']:[])],r.n<r.total?[r.total-r.n+' eligible readings inside range.']:[],r.verified?['Independent confirmation']:['Verified source and applicability'],spec.next||'Repeat under identical conditions and verify with independent measurement.',r.t,[spec.pid])
 }
 return results.sort((a,b)=>b.score-a.score)
}
if(typeof module!=='undefined')Object.assign(module.exports,{ruleStep,matchedRuns,responseStats,specStats,rankChecks})
function compareBand(points,signal,low,high){
 if(!Number.isFinite(low)||!Number.isFinite(high)||low>high)throw Error('Check the known-good minimum and maximum.')
 const reference=(low+high)/2,tolerance=(high-low)/2
 const rows=points.filter(p=>Number.isFinite(p.values[signal])).map(p=>({current:p.values[signal],reference,delta:p.values[signal]-reference,t:p.t}))
 if(!rows.length)throw Error('No readings for that parameter.')
 const flags=rows.filter(r=>r.current<low||r.current>high).length
 const peak=rows.reduce((a,b)=>Math.abs(a.delta)>Math.abs(b.delta)?a:b)
 return {flags,tolerance,result:{rows,n:rows.length,peak},signal,low,high}
}
if(typeof module!=='undefined')module.exports.compareBand=compareBand
function medianValue(values){
 const sorted=[...values].sort((a,b)=>a-b),i=Math.floor(sorted.length/2)
 return sorted.length%2?sorted[i]:(sorted[i]+sorted[i-1])/2
}
function traceSymptom(session,event){
 const indexed=session.indexed,unit=indexed?1:1000
 const source=session.points.some(p=>p.source==='CSV')?'CSV':null
 const points=source?session.points.filter(p=>p.source===source):session.points
 const channels=new Map()
 for(let p of points)for(let [key,v] of Object.entries(p.values)){
  if(!Number.isFinite(v))continue
  if(!channels.has(key))channels.set(key,[])
  channels.get(key).push({t:p.t,v})
 }
 const peers=session.events.filter(e=>e.name.toLowerCase()===event.name.toLowerCase()&&e.source===event.source)
 const normal=session.events.filter(e=>/^normal$/i.test(e.name))
 const changes=[]
 for(let [key,readings] of channels){
  let lo=Infinity,hi=-Infinity
  for(let p of readings){lo=Math.min(lo,p.v);hi=Math.max(hi,p.v)}
  if(hi===lo)continue
  function detect(e){
   const base=[],window=[]
   for(let p of readings){
    let dt=(p.t-e.t)/unit
    if(dt>=-10&&dt< -3)base.push(p.v)
    if(dt>=-3&&dt<=2)window.push(p)
   }
   if(base.length<3||window.length<2)return null
   const center=medianValue(base),mad=medianValue(base.map(v=>Math.abs(v-center)))
   const threshold=Math.max(4*mad,0.15*(hi-lo))
   let first=null,peak=null
   for(let i=1;i<window.length;i++){
    const a=window[i-1],b=window[i]
    if(b.t-a.t>1.5*unit||a.t===b.t)continue
    const da=a.v-center,db=b.v-center
    if(Math.abs(da)<threshold||Math.abs(db)<threshold||da*db<=0)continue
    if(!first)first=a
    if((first.v-center)*da<0)continue
    for(let p of [a,b])if(!peak||Math.abs(p.v-center)>Math.abs(peak.v-center))peak=p
   }
   return {center,first,peak}
  }
  const hit=detect(event)
  if(!hit?.first)continue
  const direction=Math.sign(hit.first.v-hit.center)
  function count(marks){
   let eligible=0,hits=0
   for(let m of marks){
    const result=m===event?hit:detect(m)
    if(!result)continue
    eligible++
    if(result.first&&Math.sign(result.first.v-result.center)===direction)hits++
   }
   return {eligible,hits}
  }
  changes.push({key,offset:hit.first.t-event.t,t:hit.first.t,center:hit.center,peak:hit.peak.v,direction,peers:count(peers),normal:count(normal)})
 }
 return changes.sort((a,b)=>a.offset-b.offset)
}
function suggestedSignals(name){
 let plan=[['Engine RPM',/engine speed|engine rpm|^rpm/i],['Vehicle speed',/vehicle speed|^speed/i],['Engine load',/load/i]]
 if(/shudder|shift|tcc|vibrat|transmission/i.test(name))plan.push(['Current gear',/gear/i],['Actual converter slip',/^(?:actual )?(?:tcc|converter|torque converter clutch) slip/i],['Desired slip',/desired.*slip|slip.*desired|commanded.*slip/i],['Lockup command',/lock.?up|tcc.*command/i],['Transmission fluid temperature',/transmission.*temp|atf.*temp|tft/i])
 if(/misfire|hesitat|stall|rough|power|rpm/i.test(name))plan.push(['Cylinder misfire counts',/misfire/i],['Short term fuel trim',/short.*trim|stft/i],['Long term fuel trim',/long.*trim|ltft/i],['Fuel pressure',/fuel.*pressure/i],['Throttle position',/throttle/i])
 if(/speed|bounce|abs/i.test(name))for(let pos of ['left front','right front','left rear','right rear'])plan.push([pos+' wheel speed',new RegExp(pos+'|'+pos.split(' ').reverse().join(' '),'i')])
 return plan
}
if(typeof module!=='undefined')Object.assign(module.exports,{traceSymptom,suggestedSignals})

// Evaluate each PID on its own sampling cadence. Never infer a pulse across a gap.
function intermittentScan(points,events=[],indexed=false){
 const series=new Map(),stats=new Map(),groups=[]
 for(const p of points)for(const [key,v] of Object.entries(p.values)){
  if(!Number.isFinite(v))continue
  if(!series.has(key))series.set(key,[])
  series.get(key).push(p)
 }
 const marks=events.filter(e=>e.source==='Manual'&&!/^normal$/i.test(e.name))
 const normals=events.filter(e=>e.source==='Manual'&&/^normal$/i.test(e.name))
 const median=list=>{
  list.sort((a,b)=>a-b)
  const i=list.length>>1
  return list.length%2?list[i]:((list[i-1]+list[i])/2||0)
 }
 let eligible=0
 for(const [key,rows] of series){
  const n=rows.length,dt=[],steps=[],byType=new Map()
  let low=Infinity,high=-Infinity
  for(let i=0;i<n;i++){
   const v=rows[i].values[key]
   low=Math.min(low,v);high=Math.max(high,v)
   if(i){
    const interval=rows[i].t-rows[i-1].t
    if(interval>0)dt.push(interval)
    steps.push(Math.abs(v-rows[i-1].values[key]))
   }
  }
  const cadence=median(dt),noise=median(steps),span=high-low
  stats.set(key,{cadence,span,n})
  if(n<7||!cadence)continue
  eligible++
  function record(type,a,b,c,score){
   if(!byType.has(type))byType.set(type,{key,type,count:0,hits:[],near:0,normal:0})
   const group=byType.get(type)
   const mark=!indexed&&marks.find(e=>b.t>=e.t-2000&&b.t<=e.t+(e.duration||0)+2000)
   group.count++
   if(mark)group.near++
   if(!indexed&&normals.some(e=>b.t>=e.t-2000&&b.t<=e.t+(e.duration||0)+2000))group.normal++
   group.hits.push({a,b,c,score,mark})
  }
  const maxInterval=cadence*3
  for(let i=1;i<n;i++){
   const a=rows[i-1],b=rows[i],gap=b.t-a.t
   if(gap>=maxInterval){
    record('Sampling gap',a,b,null,gap/cadence)
    continue
   }
   if(gap<=0||span===0||i<2||i+1>=n)continue
   const base=a.values[key],v=b.values[key],jump=Math.abs(v-base)
   if(jump===0||jump<Math.max(noise*6,span*.15))continue
   const before=rows[i-2]
   if(a.t<=before.t||a.t-before.t>=maxInterval||Math.abs(before.values[key]-base)>jump*.3)continue
   for(let j=i+1;j<n&&j<=i+3;j++){
    const c=rows[j],delta=c.values[key]-base
    if(c.t<=rows[j-1].t||c.t-rows[j-1].t>=maxInterval)break
    if(Math.abs(delta)<=jump*.25){
     const type=v===0&&base!==0?'Zero dropout':v>base?'Brief spike':'Brief dip'
     record(type,a,b,c,jump/span)
     i=j
     break
    }
    if(delta*(v-base)<=0||Math.abs(delta)<jump*.5)break
   }
  }
  for(const group of byType.values()){
   group.hits.sort((x,y)=>Number(!!y.mark)-Number(!!x.mark)||y.score-x.score)
   group.hits=group.hits.slice(0,20)
   groups.push(group)
  }
 }
 groups.sort((a,b)=>b.near-a.near||Number(!!b.hits[0].c)-Number(!!a.hits[0].c)||b.count-a.count||b.hits[0].score-a.hits[0].score)
 return {groups,stats,eligible}
}
function simultaneousChanges(scan,key,hit){
 if(!hit.c)return []
 const changes=[]
 for(const [name,value] of Object.entries(hit.b.values)){
  const prior=hit.a.values[name],span=scan.stats.get(name)?.span
  if(name===key||!span||!Number.isFinite(prior)||!Number.isFinite(value))continue
  const fraction=Math.abs(value-prior)/span
  if(fraction>=.1)changes.push({name,prior,value,fraction})
 }
 return changes.sort((a,b)=>b.fraction-a.fraction).slice(0,3)
}
if(typeof module!=='undefined')Object.assign(module.exports,{intermittentScan,simultaneousChanges})

function trackingPair(keys){
 const tcc=k=>/(tcc|torque.?converter|lock.?up).*slip|slip.*(tcc|torque.?converter|lock.?up)/i.test(k)
 const cmd=/desir(?:ed|e)?|command(?:ed)?|target|specified|request(?:ed)?|set.?point/i
 const clean=k=>k.toLowerCase().replace(cmd,'').replace(/actual|measured|[\s:_-]/g,'')
 const targets=keys.filter(k=>cmd.test(k)).sort((a,b)=>Number(tcc(b))-Number(tcc(a)))
 for(const reference of targets){
  const candidates=keys.filter(k=>!cmd.test(k)&&!/limit|threshold|error|status/i.test(k))
  const actual=candidates.find(k=>clean(k)===clean(reference))||(tcc(reference)&&candidates.find(tcc))
  if(actual)return {actual,reference}
 }
 return null
}
function trackingData(points,signal,referenceName,tolerance){
 if(!signal||!referenceName||signal===referenceName)throw Error('Choose two different parameters.')
 const unit=k=>k.match(/(?:^|[\s\[(])(rpm|r\/min|kpa|mpa|bar|psi|pa|%|v|mv|a|ma|mph|km\/h|°c|°f|ms|s)\s*[\])]?$|$/i)?.[1]?.toLowerCase().replace('r/min','rpm')
 const a=unit(signal),b=unit(referenceName)
 if(a&&b&&a!==b)throw Error('Different units detected. Select two signals in the same units.')
 if(tolerance!=null&&(!Number.isFinite(tolerance)||tolerance<0))throw Error('Enter a nonnegative tolerance or leave it blank.')
 let rows=[],peak,total=0,flags=0
 for(const p of points){
  const current=p.values[signal],reference=p.values[referenceName]
  if(!Number.isFinite(current)||!Number.isFinite(reference))continue
  const delta=current-reference,row={current,reference,delta,t:p.t}
  rows.push(row);total+=Math.abs(delta)
  if(!peak||Math.abs(delta)>Math.abs(peak.delta))peak=row
  if(tolerance!=null&&Math.abs(delta)>tolerance)flags++
 }
 if(!rows.length)throw Error('No rows contain both readings. Record both parameters together.')
 const n=rows.length
 return {tracking:true,signal,referenceName,tolerance,flags:tolerance==null?null:flags,result:{rows,n,eligible:points.length,peak},summary:signal+' minus '+referenceName+' · '+n+' paired rows · '+(points.length-n)+' excluded · Mean absolute difference '+Number((total/n).toPrecision(5))+(tolerance==null?'':' · '+flags+' outside ±'+tolerance)+'. Each step is one paired row. Check for missing samples and normal response delays.'}
}
if(typeof module!=='undefined')Object.assign(module.exports,{trackingPair,trackingData})

// Screen only the rows supplied by the comparison, preserving breaks in the capture.
function scanGaps(c,points){
 const rows=c.result.rows,learned=c.tolerance==null
 const errors=rows.map(r=>Math.abs(r.delta))
 const median=medianValue(errors)
 const limit=learned?median+Math.max(4.5*medianValue(errors.map(x=>Math.abs(x-median))),median):c.tolerance
 const groups=[]
 let last=-2,index=0,group
 const intervals=[]
 for(let i=1;i<points.length;i++){
  const dt=points[i].t-points[i-1].t
  if(dt>0)intervals.push(dt)
 }
 const gap=intervals.length?medianValue(intervals)*4:Infinity
 rows.forEach((r,i)=>{
  while(index<points.length&&points[index].t<r.t)index++
  if(points[index]?.t!==r.t||errors[i]<=(r.limit??limit)||learned&&rows.length<8){group=null;return}
  if(!group||index!==last+1||r.t-rows[i-1].t>gap||r.t<=rows[i-1].t||Math.sign(r.delta)!==Math.sign(rows[i-1].delta)){
   group={start:i,end:i,peak:i}
   groups.push(group)
  }
  group.end=i
  if(errors[i]>errors[group.peak])group.peak=i
  last=index
 })
 groups.sort((a,b)=>errors[b.peak]-errors[a.peak])
 return {groups,limit,learned,median}
}
function gapPattern(rows,g){
 const start=rows[g.start],end=rows[g.end],before=rows[g.start-1]
 const swing=end.reference-(before||start).reference
 const response=end.current-(before||start).current
 const peak=rows[g.peak].delta
 if(g.end===g.start)return 'Single reading. Check for a missed frame, a short transient or sensor noise. Repeat at a higher sample rate.'
 if(before&&Math.abs(swing)>=Math.abs(peak)*.5){
  if(Math.abs(response)<Math.abs(swing)*.2)return 'Reference moved with little measured response. Check enable conditions, actuator command and feedback with an independent measurement.'
  if(response*swing<0)return 'The measurement moved against the reference. Verify PID direction, units and control strategy before checking the actuator.'
  return 'Both changed in the same direction. Check normal response delay and overshoot before suspecting a fault.'
 }
 return 'The gap persisted with little net reference movement. Check load changes, sensor bias and whether the actuator reached its operating limit.'
}
if(typeof module!=='undefined')Object.assign(module.exports,{scanGaps,gapPattern})
