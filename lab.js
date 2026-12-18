// Source values remain untouched. All lab calculations use a separate working set.
const labUnits=[
 {'kPa':1,psi:6.894757293,bar:100,MPa:1000,inHg:3.386389,Pa:.001},
 {'N·m':1,'lb-ft':1.355817948},
 {'°C':1,'°F':5/9},{'km/h':1,mph:1.609344,'m/s':3.6},
 {V:1,mV:.001},{A:1,mA:.001},{s:1,ms:.001,'µs':1e-6},
 {'g/s':1,'kg/h':1/3.6,'lb/min':453.59237/60},{Hz:1,kHz:1000},{rpm:1,'rev/s':60}
]
const labUnitCache=new Map()
function labUnit(k=""){
 if(labUnitCache.has(k))return labUnitCache.get(k)
 const suffix=k.trim().replace(/[\])]$/,'').toLowerCase().replace(/lb[ .·]ft$/,'lb-ft').replace(/n[ .]?m$/,'n·m').replace(/r\/min$/,'rpm').replace(/μs$/,'µs')
 const unit=labUnits.flatMap(group=>Object.keys(group)).sort((a,b)=>b.length-a.length).find(u=>{
  const i=suffix.length-u.length
  return i>=0&&suffix.endsWith(u.toLowerCase())&&(!i||/[\s[(]/.test(suffix[i-1]))
 })
 labUnitCache.set(k,unit);return unit
}
function labConvert(x,from,to){
 const group=labUnits.find(g=>Object.hasOwnProperty.call(g,from)&&Object.hasOwnProperty.call(g,to))
 if(!group||!Number.isFinite(x))return NaN
 return (x-(from==='°F'?32:0))*group[from]/group[to]+(to==='°F'?32:0)
}
const labRoles={
 rpm:/engine (speed|rpm)|^rpm\b/i,speed:/vehicle speed|^vss\b|^speed\b/i,torque:/engine torque/i,
 pressure:/line pressure|pressure line/i,gear:/^(?:(?:pcm|tcm) )?(?:current |actual )?gear\b/i,input:/transmission input speed|turbine speed|input shaft speed/i,
 output:/output (shaft )?speed/i,slip:/(?:tcc|converter).*slip/i,desired:/(?:tcc|converter).*slip/i,lock:/lock ?up|tcc.*(duty|command|apply)/i,
 throttle:/accelerator pedal|throttle position/i,brake:/brake.*(switch|pedal|applied)/i,temp:/coolant temp|^ect\b/i,fluid:/transmission.*temp|^tft|atf.*temp/i,
 volts:/system voltage|battery voltage|^voltage/i,misfire:/misfire/i,stft:/short.*trim|stft/i,ltft:/long.*trim|ltft/i
}
function labMap(keys){
 const m={},cmd=/command|desired|target|request|specified/i
 for(const [id,pattern] of Object.entries(labRoles))m[id]=keys.find(k=>pattern.test(k.replace(/_/g,' '))&&(id==='desired'?cmd.test(k):id==='lock'?!/slip/i.test(k):!cmd.test(k)))
 return m
}
function labPhases(points,m,indexed){
 let last,prior
 const runs=[],tags=[]
 const read=(p,id,unit)=>{const k=m[id],v=p?.values[k];return unit?labConvert(v,labUnit(k),unit):v}
 points.forEach((p,i)=>{
  const v=read(p,'speed','km/h'),r=read(p,'rpm'),gear=read(p,'gear'),temp=read(p,'temp','°C')
  const dt=last?(p.t-last.t)/1000:0
  const rate=!indexed&&dt>0&&dt<=2?(v-read(last,'speed','km/h'))/dt:NaN
  const tagsHere=[]
  if(last&&Number.isFinite(gear)&&Number.isFinite(prior)&&gear!==prior)tagsHere.push('Gear change')
  if(read(p,'brake')>0)tagsHere.push('Braking')
  if(!indexed&&p.t-points[0].t<60000&&temp<40&&r>400&&v<2)tagsHere.push('Possible cold start')
  else if(temp>=70&&r>400&&r<1200&&v<2)tagsHere.push('Warm idle')
  if(rate>1)tagsHere.push(rate>=5?'Heavy acceleration':'Light acceleration')
  else if(rate< -1)tagsHere.push('Deceleration')
  else if(v>15&&Math.abs(rate)<=1)tagsHere.push('Steady cruise')
  if(v>20&&Math.abs(read(p,'slip'))<=30&&/rpm|r\/min/i.test(m.slip))tagsHere.push('Low slip · check lockup')
  if(!tagsHere.length)tagsHere.push('Unclassified')
  tags.push(tagsHere)
  for(const tag of tagsHere){
   const previous=runs.slice(-8).find(q=>q.name===tag&&q.end===i-1)
   if(previous&&(indexed||dt<=2))previous.end=i
   else runs.push({name:tag,start:i,end:i})
  }
  prior=gear;last=p
 })
 return {tags,runs}
}
function labVirtual(points,m,indexed,ratio){
 const names=new Set()
 const wheels=Object.keys(points[0]?.values||{}).filter(k=>/wheel.*speed|speed.*wheel|\bwss\b/i.test(k))
 const compatible=(a,b)=>labUnit(a||'')&&labUnit(a)===labUnit(b||'')
 return {points:points.map((p,i)=>{
  const values=Object.assign(Object.create(null),p.values),before=points[i-1],dt=before&&!indexed?(p.t-before.t)/1000:0
  const add=(k,v)=>{if(Number.isFinite(v)){names.add(k);values[k]=v}}
  const v=id=>values[m[id]]
  if(compatible(m.rpm,m.input))add('ƒ Converter difference ('+labUnit(m.rpm)+')',v('rpm')-v('input'))
  if(compatible(m.input,m.output)&&Math.abs(v('output'))>0){
   const actual=v('input')/v('output')
   add('ƒ Input / output ratio',actual)
   if(ratio>0)add('ƒ Ratio error (%)',100*(actual/ratio-1))
  }
  if(v('rpm')>0&&compatible(m.rpm,m.slip))add('ƒ TCC slip (%)',100*v('slip')/v('rpm'))
  if(compatible(m.slip,m.desired))add('ƒ Slip error ('+labUnit(m.slip)+')',v('slip')-v('desired'))
  if(wheels.length>=2&&wheels.every(k=>compatible(k,wheels[0]))){
   const w=wheels.map(k=>values[k])
   add('ƒ Wheel spread ('+labUnit(wheels[0])+')',Math.max(...w)-Math.min(...w))
  }
  if(dt>0&&dt<=2){
   const speed=m.speed
   if(speed)add('ƒ Acceleration (m/s²)',labConvert(v('speed')-before.values[speed],labUnit(speed),'m/s')/dt)
   for(const key of Object.keys(values).filter(k=>/misfire/i.test(k)&&/count|cyl/i.test(k))){
    const diff=values[key]-before.values[key]
    if(diff>=0)add('ƒ '+key+' per second',diff/dt)
   }
  }
  for(const trim of [/stft|short.*trim/i,/ltft|long.*trim/i]){
   const find=b=>Object.keys(p.values).find(k=>trim.test(k)&&new RegExp('(?:bank *|b)'+b,'i').test(k)&&k.includes('%'))
   const a=find(1),b=find(2)
   if(a&&b)add('ƒ '+(trim.source.startsWith('stft')?'STFT':'LTFT')+' B1 − B2 (pp)',values[a]-values[b])
  }
  return {...p,values}
 }),names}
}
function labStats(rows,k){
 let n=0,mean=0,ss=0,min=Infinity,max=-Infinity
 for(const p of rows){
  const v=p.values[k]
  if(!Number.isFinite(v))continue
  const d=v-mean;mean+=d/++n;ss+=d*(v-mean);min=Math.min(min,v);max=Math.max(max,v)
 }
 return n?{n,mean,min,max,sd:Math.sqrt(ss/n)}:null
}
function labExpected(points,ref,signal,conditions,prepared=null){
 if(!conditions.length||conditions.some(c=>!c.pid||c.pid===signal||!(c.tol>=0)||!Number.isFinite(c.tol)))throw Error('Select at least one independent operating condition and a valid tolerance.')
 const valid=p=>Number.isFinite(p.values[signal])&&conditions.every(c=>Number.isFinite(p.values[c.pid]))
 const buckets=prepared?.buckets||new Map(),index=(p,c)=>c.tol?Math.floor(p.values[c.pid]/c.tol):p.values[c.pid]
 if(!prepared?.buckets)for(const q of ref)if(valid(q)){
  const key=conditions.map(c=>index(q,c)).join('|')
  if(!buckets.has(key))buckets.set(key,[])
  buckets.get(key).push(q)
 }
 if(prepared)prepared.buckets=buckets
 let work=0;const cache=new Map()
 return points.map(p=>{
  if(!valid(p))return null
  const id=conditions.map(c=>p.values[c.pid]).join('|')
  if(cache.has(id))return cache.get(id)
  let ids=['']
  for(const c of conditions){
   const v=index(p,c)
   ids=ids.flatMap(s=>(c.tol?[v,v-1,v+1]:[v]).map(n=>s+(s?'|':'')+n))
  }
  const near=[]
  for(const key of ids)for(const q of buckets.get(key)||[]){
   let d=0
   if(++work>10000000)throw Error("Narrow the tolerances or use a shorter reference.")
   for(const c of conditions){
    const gap=Math.abs(p.values[c.pid]-q.values[c.pid])
    if(gap>c.tol){d=Infinity;break}
    d+=(gap/(c.tol||1))**2
   }
   if(!Number.isFinite(d)||near.length===9&&near[8].d<=d)continue
   near.push({d,v:q.values[signal]});near.sort((a,b)=>a.d-b.d)
   if(near.length>9)near.pop()
  }
  const sorted=near.map(q=>q.v).sort((a,b)=>a-b),n=sorted.length
  const result=n<3?null:{value:(sorted[n>>1]+sorted[(n-1)>>1])/2,n,lo:sorted[0],hi:sorted[n-1]}
  cache.set(id,result);return result
 })
}
function labSpectrum(rows,k){
 let n=1
 while(n*2<=Math.min(rows.length,65536))n*=2
 if(n<32)throw Error('Select at least 32 consecutive timed readings.')
 const a=rows.slice(0,n),dt=(a[n-1].t-a[0].t)/(n-1),rate=1000/dt
 if(!(dt>0)||a.some((p,i)=>!Number.isFinite(p.values[k])||i&&Math.abs((p.t-a[i-1].t)/dt-1)>.02))throw Error('FFT needs continuous readings with regular timing (within 2%).')
 const mean=labStats(a,k).mean,re=new Float64Array(n),im=new Float64Array(n)
 for(let i=0,j=0;i<n;i++){
  re[j]=(a[i].values[k]-mean)*(.5-.5*Math.cos(2*Math.PI*i/(n-1)))
  let b=n>>1
  while(b&&j&b){j^=b;b>>=1}
  j^=b
 }
 for(let len=2;len<=n;len*=2)for(let start=0;start<n;start+=len)for(let j=0;j<len/2;j++){
  const angle=-2*Math.PI*j/len,u=start+j,v=u+len/2
  const r=re[v]*Math.cos(angle)-im[v]*Math.sin(angle),m=re[v]*Math.sin(angle)+im[v]*Math.cos(angle)
  re[v]=re[u]-r;im[v]=im[u]-m;re[u]+=r;im[u]+=m
 }
 const bins=[]
 for(let i=1;i<n/2;i++)bins.push({hz:i*rate/n,amp:4*Math.hypot(re[i],im[i])/(n-1)})
 return {bins,n,rate,peak:bins.reduce((x,y)=>x.amp>=y.amp?x:y)}
}
function labFingerprint(rows,k){
 if(rows.length<16||rows.some(p=>!Number.isFinite(p.values[k])))return null
 const {mean,sd}=labStats(rows,k)
 return sd?Array.from({length:32},(_,i)=>(rows[Math.round(i*(rows.length-1)/31)].values[k]-mean)/sd):null
}
if(typeof module!=='undefined')module.exports={labUnit,labConvert,labMap,labPhases,labVirtual,labExpected,labStats,labSpectrum,labFingerprint}

let bench,labObserver
const labTabs=['Scope','Time machine','Known good','3D correlation','System map','Case library','Difference scan']
function labOpen(source,ratio=0){
 labObserver?.disconnect()
 const keys=[...new Set(source.points.flatMap(p=>Object.keys(p.values)))],m=labMap(keys)
 const {points,names}=labVirtual(source.points,m,source.indexed,ratio)
 bench={source,points,keys:[...keys,...names],m,k:m.slip||keys[0],b:m.desired||'',a:0,i:points.length-1,l:0,r:points.length-1,gain:1,tab:0,phase:labPhases(points,m,source.indexed)}
 $('section').innerHTML='<div id=bench>'+card(title('Oscilloscope · '+html(source.name))+'<div class=controls><label>Open scope CSV / TXT<input type=file onchange="labFile(this.files[0])"></label>'+btn('Use session','labOpen(s)')+btn('Waveforms','openTool(5)')+'</div><small>Local preview only · Numeric exports with column headers. Use CSV imports to save a session.</small>')+'<div id=work></div></div>'
 if(!keys.length||points.length<2){$('#work').innerHTML=card('Open a file with at least two samples.');return}
 $('#work').innerHTML='<div class=card id=scope><div class=controls>'+btn('Expand','labExpand(this)','maximize')+btn('−','labZoom(2)')+btn('+','labZoom(.5)')+btn('Fit','bench.gain=1;labZoom(Infinity)')+btn('Set A','bench.a=bench.i;labDraw()')+'</div><canvas id=screen></canvas><canvas id=rail></canvas><output id=meter></output><div class=controls>'+pick('Signal A → B','signal',bench.keys,bench.k)+pick('Compare','second',['',...bench.keys],bench.b)+'<div id=units></div></div><small>Drag to measure B · Pinch across for time or vertically for gain · Drag lower strip to pan · Double tap to fit · Three fingers to open case library</small></div><div class=controls id=labTabs></div><div class=card id=panel></div>'
 $('#signal').onchange=()=>labSelect($('#signal').value)
 $('#second').onchange=()=>{bench.b=$('#second').value;labTab(bench.tab)}
 labTouch()
 labSelect(bench.k)
 labObserver=new ResizeObserver(labDraw);labObserver.observe($('#screen'))
}
async function labFile(f,ref=false){
 if(!f)return
 try{
  const d=parseCSV(decodeCSV(await f.arrayBuffer()))
  if(ref){const refData=labReference(d.points,bench.keys);bench.ref=refData.points;bench.converted=refData.conversions;bench.good=null;labTab(2)}
  else labOpen({...d,name:f.name})
  notify(d.points.length+' samples · '+d.skipped+' skipped')
 }catch(e){notify(e.message)}
}
function labSelect(k){
 const u=labUnit(k)
 bench.k=k;bench.unit=u;bench.good=null;$('#signal').value=k
 $('#units').innerHTML=u?pick('Display','unit',Object.keys(labUnits.find(g=>g[u])),u):''
 if(u)$('#unit').onchange=()=>{bench.unit=$('#unit').value;labDraw()}
 labTab(bench.tab);labDraw()
}
function labExpand(el){
 el.textContent=$('#scope').classList.toggle('big')?'Close':'Expand'
}
function labZoom(f,center=bench.i){
 if($('#spectrum'))$('#spectrum').textContent=""
 const d=bench,n=d.points.length-1,len=Math.min(n,Math.max(1,Math.round((d.r-d.l)*f)))
 d.l=Math.max(0,Math.min(n-len,Math.round(center-len/2)));d.r=d.l+len
 labDraw()
}
function labTouch(){
 const c=$('#screen'),d=bench,held=new Map()
 let last,tap=0
 const pos=e=>(e.clientX-e.target.getBoundingClientRect().left)/e.target.clientWidth
 c.onpointerdown=e=>{
  c.setPointerCapture(e.pointerId);held.set(e.pointerId,e);last=null
  if(held.size===3){labTab(5);if($('#scope').classList.contains('big'))labExpand($('#scope button'));$('#caseNote').focus()}
  if(held.size===1){
   if(Date.now()-tap<300){d.gain=1;labZoom(Infinity)}
   tap=Date.now();c.onpointermove(e)
  }
 }
 c.onpointerup=c.onpointercancel=e=>{held.delete(e.pointerId);last=null}
 c.onpointermove=e=>{
  if(!held.has(e.pointerId))return
  held.set(e.pointerId,e)
  if(held.size===1){
   const t=d.points[d.l].t+Math.max(0,Math.min(1,pos(e)))*(d.points[d.r].t-d.points[d.l].t)
   d.i=labIndex(t);labDraw()
  }else if(held.size===2){
   const [a,b]=held.values(),x=Math.abs(a.clientX-b.clientX),y=Math.abs(a.clientY-b.clientY)
   if(last&&x>=y&&x>8&&last.x>8)labZoom(last.x/x,(d.l+d.r)/2)
   else if(last&&y>x&&last.y>8){d.gain=Math.max(.1,Math.min(50,d.gain*y/last.y));labDraw()}
   last={x,y}
  }
 }
 const r=$('#rail')
 r.onpointerdown=e=>{r.setPointerCapture(e.pointerId);r.onpointermove(e)}
 r.onpointermove=e=>{if(r.hasPointerCapture(e.pointerId)){d.i=Math.max(0,Math.min(d.points.length-1,Math.round(pos(e)*(d.points.length-1))));labZoom(1)}}
}
function labIndex(t){
 const p=bench.points
 let a=0,b=p.length-1
 while(a<b){const mid=(a+b)>>1;if(p[mid].t<t)a=mid+1;else b=mid}
 return a&&t-p[a-1].t<p[a].t-t?a-1:a
}
function labDraw(){
 const c=$('#screen')
 if(!c)return
 const d=bench,{points:p,k,b,l,r,i,a,unit,good}=d,w=c.clientWidth,h=c.clientHeight,g=plotContext(c,w,h),rows=p.slice(l,r+1)
 const x=j=>(p[j].t-p[l].t)/(p[r].t-p[l].t)*w,raw=labUnit(k),cv=v=>raw?labConvert(v,raw,unit):v,F=matchNumber
 const split=b&&(!raw||labUnit(b)!==raw),v=p[i].values[k],ref=good?good[i]?.value:(!split?p[i].values[b]:undefined)
 g.fillStyle='#1b304b'
 for(let j=1;j<12;j++)g.fillRect(w*j/12,0,1,h)
 for(let j=1;j<10;j++)g.fillRect(0,h*j/10,w,1)
 function trace(key,lower){
  const stat=labStats(rows,key)
  if(!stat)return
  let {min,max}=stat
  if(!lower)for(let j=l;j<=r;j++){
   for(const v of [good?.[j]?.value,!split?p[j].values[b]:undefined])if(Number.isFinite(v)){min=Math.min(min,v);max=Math.max(max,v)}
  }
  const H=split?h/2:h,Y=lower?H:0,mid=(min+max)/2,span=(max-min||1)/d.gain
  g.save();g.beginPath();g.rect(0,Y,w,H);g.clip()
  function line(get,color,size){
   g.beginPath();g.strokeStyle=color;g.lineWidth=size
   let pen=false
   for(let j=l;j<=r;j++){
    const val=get(j)
    if(!Number.isFinite(val)){pen=false;continue}
    g[pen?'lineTo':'moveTo'](x(j),Y+H*(.5-.8*(val-mid)/span));pen=true
   }
   g.stroke()
  }
  if(!lower&&good)line(j=>good[j]?.value,'#79ffb3c9',1.15)
  if(!lower&&b&&!split)line(j=>p[j].values[b],'#ffc668',1.35)
  line(j=>p[j].values[key],lower?'#ffc668':'#40dcff',1.65)
  g.fillStyle='#e5f2ff';g.font='12px monospace'
  for(const sign of [1,-1])g.fillText(F(lower?mid+sign*span/2:cv(mid+sign*span/2)),7,Y+(sign===1?13:H-5))
  g.restore()
 }
 trace(k,false);if(split)trace(b,true)
 for(const j of [a,i]){g.fillStyle=j===i?'#fff':'#c79aff';g.fillRect(x(j),0,1,h)}
 const rail=$('#rail'),z=plotContext(rail,w,35)
 if(good)for(let j=0;j<p.length;j++)if(good[j]){
  z.fillStyle=p[j].values[k]<good[j].lo||p[j].values[k]>good[j].hi?'#fb714f':'#32b58e'
  z.fillRect(j*w/p.length,10,Math.ceil(w/p.length),15)
 }
 z.fillStyle='#92c7ff66';z.fillRect(w*l/p.length,0,w*(r-l+1)/p.length,35)
 z.fillStyle='white';z.fillRect(i*w/p.length,0,2,35)
 const time=d.source.indexed?' samples':' ms'
 $('#meter').textContent='B '+F(p[i].t)+time+' · Δt '+F(p[i].t-p[a].t)+time+' · Cyan '+F(cv(v))+' '+(unit||'')+' · ΔB−A '+F(cv(v)-cv(p[a].values[k]))+(b?' · Amber '+F(p[i].values[b])+' '+(split?labUnit(b)||'':raw):'')+(good?' · Green '+F(cv(ref)):'')+((good||b&&!split)?' · Error '+F(cv(v)-cv(ref)):'')+' · '+d.phase.tags[i].join(' / ')
 if($('#stats')){
  const t=labStats(rows,k)
  $('#stats').textContent=t?t.n+' readings · Peak–peak '+F(t.max-t.min)+' · RMS '+F(Math.hypot(t.mean,t.sd))+' · Mean '+F(t.mean)+' '+(raw||'')+' · Span '+F(p[r].t-p[l].t)+time:'No readings'
 }
}
function labTab(tab){
 const d=bench,{keys,k,m,source,points:p,i}=d
 d.tab=tab
 $('#panel').onchange=null;document.getElementById('panel').oninput=null
 $('#labTabs').innerHTML=labTabs.map((n,j)=>btn(n,'labTab('+j+')',['activity','history','git-compare','box','workflow','folder-open','scan-search'][j],tab===j?'primary':'')).join('')
 let body=''
 if(tab===0)body='<output id=stats></output><div class=controls>'+field('Trigger · source units','level',0,'number')+pick('Edge','edge',['Rising','Falling'])+btn('Next edge','labTrigger()')+btn('Pulse width','labMeasurePulse()')+btn('Spectrum FFT','labFFT()','activity','primary')+'</div><div id=spectrum></div>'+(source.indexed?field('Known sample rate (Hz)','rate','','number')+btn('Apply time base','labRate()'):'')+'<p>Statistics and FFT use the visible interval and original units. Zoom in for individual pulses.</p>'+field('Expected gear ratio','ratio','','number')+btn('Calculate virtual PIDs','labOpen(bench.source,+document.getElementById(\'ratio\').value)')+'<p>Choose calculated signals marked ƒ in the signal menu. Evaluate ratio error in the selected gear only.</p>'
 if(tab===1){
  const events=source.events||[],u=source.indexed?' samples':' s'
  body=btn('Investigate cursor B','labReview(bench.i)','history','primary')+'<div class=strip>'+events.map(e=>btn(html(e.name),'labReview(labIndex('+Number(e.t)+'))')).join('')+'</div><div id=review></div>'+title('Detected conditions · estimates')+'<div class=controls>'+[...new Set(d.phase.runs.map(q=>q.name))].map((n,j)=>btn('Next '+html(n),'labPhase('+j+')')).join('')+'</div>'
 }
 if(tab===2){
  const common=keys.filter(v=>v!==k&&d.ref?.some(q=>Number.isFinite(q.values[v])))
  body='<label>Load your verified good CSV<input type=file onchange="labFile(this.files[0],true)"></label><p>Use the same vehicle configuration, PID names and units. Choose independent conditions. Green shows the median of 3–9 nearby readings. Red on the strip means outside their observed range. Gaps mean insufficient matches.</p>'
  if(d.good)body+=btn('Remove reference','bench.good=null;labTab(2)')
  if(d.ref)body+='<p>'+d.converted.map(([a,b])=>html(a)+' → '+html(b)).join(' · ')+'</p>'+[m.gear,m.speed,m.torque].map((v,j)=>'<div class=controls>'+pick('Condition '+(j+1),'cond'+j,['',...common],v)+field('± tolerance','tol'+j,[0,2,10][j],'number')+'</div>').join('')+btn('Match conditions','labGood()','git-compare','primary')+'<output id=coverage></output>'
 }
 if(tab===3)body='<div class=controls>'+[m.torque,m.pressure,m.slip].map((v,j)=>pick('XYZ'[j],'axis'+j,keys,v||keys[j%keys.length])).join('')+'</div><canvas id=cloud></canvas><p>Drag to rotate. Tap a point to inspect it. Blue to red tracks low to high Z. Each axis uses its own range.</p>'
 if(tab===4)body='<p>Tap a reading to inspect its waveform. Values reflect B when this map opens. Check the vehicle’s service data before drawing conclusions.</p>'+[
 ['Engine · check load and combustion',['rpm','torque','throttle','misfire','stft','ltft']],
 ['Control → converter · verify apply command before judging slip',['lock','desired','slip','brake']],
 ['Hydraulics · compare measured pressure with demand at similar torque',['pressure','fluid']],
 ['Driveline · check speed ratio in steady gear',['gear','input','output','speed']],
 ['Electrical · verify supply during the event',['volts']]
 ].map(([n,ids])=>title(n)+'<div class=controls>'+ids.map(id=>m[id]?btn(html(m[id])+' · '+matchNumber(p[i].values[m[id]]),'labSelect(bench.keys['+keys.indexOf(m[id])+'])'):'<small>Missing '+id+'</small>').join('')+'</div>').join('')+(source===s?btn('Response time','openTool(2)'):'')
 if(tab===6)body=labDifference()
 if(tab===5)body='<p>Save the visible shape with repair notes locally. Match scans the same PID in overlapping windows of equal sample count. Compare similar sampling rates. A similar shape cannot confirm a fault.</p>'+field('Case / verified repair','caseNote')+btn('Save visible shape','labSave()','save','primary')+labCases().map((c,j)=>'<p>'+html(c.note)+' · '+html(c.k)+' · '+c.n+' samples</p>'+btn('Find closest','labFind('+j+')')+btn('Delete','labDelete('+j+')')).join('')+'<output id=score></output>'
 $('#panel').innerHTML=row(title(labTabs[tab]),btn('Watch example','lessonOpen()','play','guideLink'))+body
 if(tab===6)$('#panel').oninput=()=>$('#diffResults').textContent=''
 if(tab===3)labCloud()
 if(tab===0)$('#level').oninput=()=>$('#spectrum').textContent=''
 if(tab===2)$('#panel').oninput=e=>{if(e.target.type!=='file'){d.good=null;$('#coverage').textContent='Match again to apply changes';labDraw()}}
 labDraw()
}
function labRate(){
 const rate=+$('#rate').value
 if(rate>0&&isFinite(rate))labOpen({...bench.source,indexed:false,events:[],points:bench.source.points.map((p,i)=>({...p,t:i*1000/rate}))})
}
function labTrigger(){
 const d=bench,{points:p,k}=d,t=+$('#level').value,rise=$('#edge').value==='Rising'
 for(let j=1;j<p.length;j++){
  const i=(d.i+j-1)%(p.length-1)+1,a=p[i-1].values[k],b=p[i].values[k]
  if(rise?a<t&&b>=t:a>t&&b<=t){d.i=i;labZoom(1);return}
 }
 notify('No matching edge')
}
function labFFT(){
 const d=bench,out=$('#spectrum')
 try{
  if(d.source.indexed)throw Error('Enter the known sample rate first.')
  const {bins,n,peak,rate}=labSpectrum(d.points.slice(d.l,d.r+1),d.k)
  if(!peak.amp)throw Error('No AC component')
  out.innerHTML='<output>Peak '+matchNumber(peak.hz)+' Hz · amplitude ≈ '+matchNumber(peak.amp)+' · first '+n+' readings at '+matchNumber(rate)+' Hz · bin width '+matchNumber(rate/n)+' Hz</output><canvas id=fft></canvas>'
  const c=$('#fft'),w=c.clientWidth,h=c.clientHeight,g=plotContext(c,w,h)
  g.fillStyle='#4be4cd'
  bins.forEach(({amp,hz})=>g.fillRect(w*hz*2/rate,h-25,Math.max(1,w/bins.length),-(h-40)*amp/peak.amp))
  for(let j=0;j<4;j++)g.fillText(matchNumber(rate*j/8)+' Hz',w*j/4+3,h-7)
 }catch(e){out.textContent=e.message}
}
function labReview(i){
 const d=bench,{points:p,source,k}=d,t=p[i].t,scale=source.indexed?1:1000,u=source.indexed?' samples':' s'
 const changes=traceSymptom({...source,events:source.events||[]},{t,name:'Review'})
 d.i=i;labZoom(1)
 $('#review').innerHTML='<div class=controls>'+[-30,-10,-3,0,3,10].map(dt=>{
  const at=t+dt*scale,j=labIndex(at)
  return at<0||at>p.at(-1).t?'':btn(dt+u+' · '+matchNumber(p[j].values[k]),'bench.i='+j+';labZoom(1)')
 }).join('')+'</div>'+title('First sustained changes near B')+(changes.map(q=>'<p>'+matchNumber(q.offset/scale)+u+' · '+html(q.key)+' · '+matchNumber(q.center)+' → '+matchNumber(q.peak)+'</p>').join('')||'No sustained changes found or too little baseline.')
}
function labPhase(j){
 const d=bench,r=d.phase.runs,name=[...new Set(r.map(q=>q.name))][j],hit=r.find(q=>q.name===name&&q.start>d.i)||r.find(q=>q.name===name)
 d.i=hit.start;labZoom(1)
}
function labGood(){
 const d=bench
 d.good=null;labDraw()
 try{
  const conditions=[0,1,2].map(j=>({pid:$('#cond'+j).value,tol:$('#tol'+j).valueAsNumber})).filter(c=>c.pid)
  d.good=labExpected(d.points,d.ref,d.k,conditions)
  $('#coverage').textContent=d.good.filter(Boolean).length+' / '+d.points.length+' matched · '+d.k
  $('#coverage').insertAdjacentHTML('beforeend',btn('Scan differences','labTab(6)')+btn('Clear','bench.good=null;labTab(2)'))
  labDraw()
 }catch(e){notify(e.message)}
}
function labCases(){return JSON.parse(localStorage.labCases||'[]')}
function labSave(){
 const d=bench,rows=d.points.slice(d.l,d.r+1),shape=labFingerprint(rows,d.k),note=$('#caseNote').value.trim()
 if(!shape||!note)return notify('Enter a note and select 16+ changing readings without gaps')
 localStorage.labCases=JSON.stringify([...labCases(),{note,k:d.k,n:rows.length,shape}]);labTab(5)
}
function labDelete(j){
 const cases=labCases()
 if(confirm('Delete this saved shape?')){cases.splice(j,1);localStorage.labCases=JSON.stringify(cases);labTab(5)}
}
function labFind(j){
 const d=bench,{shape,k,n}=labCases()[j]
 let best=Infinity,idx
 for(let i=0;i<=d.points.length-n;i+=Math.max(1,Math.floor(n/10))){
  const f=labFingerprint(d.points.slice(i,i+n),k)
  if(!f)continue
  const dist=Math.sqrt(f.reduce((a,x,j)=>a+(x-shape[j])**2,0)/32)
  if(dist<best){best=dist;idx=i}
 }
 if(idx===undefined)return notify('No complete matching channel window')
 d.l=d.i=idx;d.r=idx+n-1;labSelect(k);$('#score').textContent='Standardized RMS difference '+matchNumber(best)+' · zero is closest'
}
function labCloud(){
 const d=bench,c=$('#cloud'),w=c.clientWidth,h=c.clientHeight,g=plotContext(c,w,h)
 let angle=.6,tilt=.4,start,dots=[]
 function drawCloud(){
  g.clearRect(0,0,w,h);dots=[]
  const keys=[0,1,2].map(j=>$('#axis'+j).value),stats=keys.map(k=>labStats(d.points,k))
  function project(x,y,z){
   const size=Math.min(w,h)*.57,u=x*Math.cos(angle)-y*Math.sin(angle),v=x*Math.sin(angle)+y*Math.cos(angle)
   return [w/2+size*u,h/2-size*(z*Math.cos(tilt)+v*Math.sin(tilt))]
  }
  g.strokeStyle='#7389a9';g.fillStyle='white'
  for(let j=0;j<3;j++){
   const a=[-.5,-.5,-.5];g.beginPath();g.moveTo(...project(...a));a[j]=.5
   g.lineTo(...project(...a));g.stroke();g.fillText('XYZ'[j],...project(...a))
  }
  d.points.forEach((p,i)=>{
   const v=keys.map((k,j)=>(p.values[k]-stats[j].min)/(stats[j].max-stats[j].min||1)-.5)
   if(!v.every(Number.isFinite))return
   const [x,y]=project(...v);dots.push({x,y,i})
   g.fillStyle='hsl('+(215*(.5-v[2]))+',95%,63%)';g.fillRect(x,y,3,3)
  })
  if(!dots.length)g.fillText('No simultaneous readings',12,20)
 }
 $('#panel').onchange=drawCloud
 c.onpointerdown=e=>{start=e;c.setPointerCapture(e.pointerId)}
 c.onpointermove=e=>{if(start){angle+=e.movementX*.01;tilt+=e.movementY*.01;drawCloud()}}
 c.onpointercancel=()=>start=null
 c.onpointerup=e=>{
  if(start&&dots.length&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<6){
   const dist=q=>Math.hypot(q.x-e.offsetX,q.y-e.offsetY)
   d.i=dots.reduce((a,b)=>dist(a)<dist(b)?a:b).i;labZoom(1)
  }
  start=null
 }
 drawCloud()
}
function labPulse(rows,k,level){
 let start,fall,count=0,period=0,high=0
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1].values[k],b=rows[i].values[k]
  if(!Number.isFinite(a)||!Number.isFinite(b)){start=fall=undefined;continue}
  if((a<level)===(b<level))continue
  const t=rows[i-1].t+(level-a)/(b-a)*(rows[i].t-rows[i-1].t)
  if(b<a)fall=t
  else{
   if(fall>start&&t>fall){count++;period+=t-start;high+=fall-start}
   start=t
  }
 }
 return count?{count,ms:period/count,width:high/count,duty:100*high/period,hz:1000*count/period}:null
}
function labMeasurePulse(){
 const d=bench,t=labPulse(d.points.slice(d.l,d.r+1),d.k,$('#level').valueAsNumber),f=matchNumber
 $('#spectrum').textContent=d.source.indexed?'Supply the known sample rate first.':t?t.count+' cycles · '+f(t.hz)+' Hz · period '+f(t.ms)+' ms · high '+f(t.width)+' ms · duty '+f(t.duty)+'% · interpolated at trigger level':'Need two rising crossings. Set the trigger between low and high.'
}
function labReference(points,keys){
 const base=k=>k.replace(/[\s[(]+[^\s[(]+[\])]?$|$/,'').trim().toLowerCase()
 const headers=[...new Set(points.flatMap(p=>Object.keys(p.values)))]
 const conversions=[]
 for(const k of keys){
  if(headers.includes(k)||!labUnit(k)||!base(k))continue
  const options=headers.filter(h=>base(h)===base(k)&&Number.isFinite(labConvert(1,labUnit(h),labUnit(k))))
  if(options.length===1)conversions.push([options[0],k,labUnit(options[0]),labUnit(k)])
 }
 return {conversions,points:points.map(p=>{
  const values=Object.assign(Object.create(null),p.values)
  for(const [from,to,u,v] of conversions)if(Number.isFinite(values[from]))values[to]=labConvert(values[from],u,v)
  return {...p,values}
 })}
}
if(typeof module!=='undefined')Object.assign(module.exports,{labPulse,labReference})

// Compare contemporaneous readings. Never shift or interpolate missing reference values.
function labDeviations(points,signal,reference,limit,minSpan,gap){
 let count=0,sum=0,squares=0,peak=0,current
 const events=[],diff=points.map((p,i)=>{
  const v=p.values[signal]-reference(i)
  if(!Number.isFinite(v)){current=null;return null}
  const size=Math.abs(v)
  count++;sum+=v;squares+=v*v;peak=Math.max(peak,size)
  if(size<=limit)current=null
  else{
   if(!current||p.t-points[i-1].t>gap||Math.sign(current.error)!==Math.sign(v)){
    current={start:i,end:i,index:i,error:v,span:0};events.push(current)
   }
   current.end=i;current.span=p.t-points[current.start].t
   if(size>Math.abs(current.error)){current.error=v;current.index=i}
  }
  return v
 })
 return {count,mean:sum/count,rms:Math.sqrt(squares/count),peak,diff,events:events.filter(e=>e.span>=minSpan).sort((a,b)=>Math.abs(b.error)-Math.abs(a.error))}
}
if(typeof module!=='undefined')module.exports.labDeviations=labDeviations
function labDifference(){
 const d=bench,u=labUnit(d.k),good=d.good
 if(!good&&(!u||u!==labUnit(d.b)||d.b===d.k))return '<p>Choose two different signals with the same recognized unit or match a known-good recording. Confirm the same physical quantity and pressure convention.</p>'
 return '<p>'+html(d.k)+' minus '+(good?'matched good':html(d.b))+'. Positive means actual is higher. Limits use original units. Choose a tolerance for your test.</p><div class=controls>'+field('Absolute tolerance '+html(u||''),'errLimit',0,'number')+field('Minimum span '+(d.source.indexed?'(samples)':'(ms)'),'errDuration',0,'number')+btn('Scan differences','labScanDiff()','scan-search','primary')+'</div><div id=diffResults></div>'
}
function labScanDiff(){
 const d=bench,{points:p,k,b,good}=d,out=$('#diffResults'),limit=$('#errLimit').valueAsNumber,span=$('#errDuration').valueAsNumber
 if(!(limit>=0&&span>=0))return out.textContent='Use nonnegative limits.'
 const times=p.slice(1).map((q,i)=>q.t-p[i].t).sort((a,b)=>a-b),gap=times[times.length>>1]*3
 const r=labDeviations(p,k,i=>good?good[i]?.value:p[i].values[b],limit,span,gap)
 if(!r.count)return out.textContent='No paired readings.'
 const F=matchNumber,u=d.source.indexed?' samples':' ms'
 out.innerHTML='<output>'+r.count+' paired · mean error '+F(r.mean)+' · RMS error '+F(r.rms)+' · peak magnitude '+F(r.peak)+'</output><canvas id=diffPlot></canvas><p>Full recording · orange above tolerance, cyan within. Tap to inspect. Runs split on sign changes, missing pairs or gaps over '+F(gap)+u+'.</p>'+title(r.events.length+' excursions · largest first')+'<div class=controls>'+r.events.slice(0,25).map(e=>btn((e.error>0?'+':'')+F(e.error)+' at '+F(p[e.index].t)+u+' · span '+F(e.span)+u,'labInspect('+e.index+','+e.start+','+e.end+')')).join('')+'</div>'
 const c=$('#diffPlot'),w=c.clientWidth,h=c.clientHeight,g=plotContext(c,w,h),scale=h*.43/(Math.max(r.peak,limit)||1),x=i=>w*(p[i].t-p[0].t)/(p.at(-1).t-p[0].t)
 g.fillStyle='#153c4e';g.fillRect(0,h/2-limit*scale,w,2*limit*scale)
 g.fillStyle='#91acbf';g.fillRect(0,h/2,w,1)
 r.diff.forEach((v,i)=>{
  if(v===null)return
  const y=h/2-v*scale
  g.fillStyle=g.strokeStyle=Math.abs(v)>limit?'#ff995b':'#39deff'
  g.fillRect(x(i)-1,y-1,2,2)
  if(i&&r.diff[i-1]!==null&&p[i].t-p[i-1].t<=gap){
   g.beginPath();g.moveTo(x(i-1),h/2-r.diff[i-1]*scale);g.lineTo(x(i),y);g.stroke()
  }
 })
 c.onclick=e=>labInspect(labIndex(p[0].t+e.offsetX/w*(p.at(-1).t-p[0].t)))
}
function labInspect(i,start=i,end=i){
 const d=bench,pad=Math.max(10,Math.ceil((end-start)/2))
 d.l=Math.max(0,start-pad);d.r=Math.min(d.points.length-1,end+pad)
 d.a=start;d.i=i;d.gain=1;labDraw();$('#scope').scrollIntoView({block:'start'})
}
