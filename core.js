function decodeCSV(bytes){
 const b=new Uint8Array(bytes)
 if(b[0]===255&&b[1]===254||b[1]===0)return new TextDecoder('utf-16le').decode(b)
 if(b[0]===254&&b[1]===255||b[0]===0)return new TextDecoder('utf-16be').decode(b)
 try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}
 catch{return new TextDecoder('windows-1252').decode(b)}
}
function reading(cell){
 let text=(cell||'').trim().replace(/−/g,'-').replace(/(\d)[ \u00a0](?=\d{3}\b)/g,'$1')
 let m=text.match(/^([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+-]?\d+)?)\s*([a-zA-Z°℃℉%µΩ][\w°℃℉%µΩ./²³^ -]*)?$/i)
 if(!m)return null
 let n=Number(m[1].replace(',','.'))
 return Number.isFinite(n)?[n,m[2]||'']:null
}
function csvTime(text,header){
 let t=(text||'').trim().replace(',','.')
 if(!t)return NaN
 let n=reading(t)
 if(n)return n[0]*(/ns\b/i.test(n[1]||header)?1e-6:/[uµμ]s\b/i.test(n[1]||header)?1e-3:/ms\b|millis/i.test(n[1]||header)||n[0]>1e12?1:1000)
 if(/^\d{1,3}:\d\d(?::\d\d)?(?:\.\d+)?$/.test(t))return Math.round(t.split(':').reduce((a,x)=>60*a+Number(x),0)*1000)
 return /[\/-]/.test(t)?Date.parse(t):NaN
}
const timeLabel=/^(?:(?:record(?:ing)?|sample|relative|absolute|date\s*(?:and|\/)?|elapsed|log|capture|test|run)\s*)?(?:time(?:\s*stamp)?|elapsed|seconds?|milliseconds?|t|ms|[uµμn]s|sec|时间|temps|zeit|tiempo|tempo)(?:$|[\s([/:_-])/i
const nameLabel=/^(?:pid|parameter|item|signal|sensor|data stream|data|description|name|parameter description|参数)(?:\s*name)?$/i
const valueLabel=/^(?:(?:current|actual|measured|data|parameter|pid)\s*)?(?:value|reading|result|数值|值)$/i
const unitLabel=/^(?:units?|uom|单位)$/i
const sampleLabel=/^(?:#|no\.?|index|sample(?: no\.?| number)?|frame(?: no\.?)?|serial no\.?|date|序号)$/i
function parseCSV(raw){
 raw=raw.replace(/^\uFEFF/,'').trim().replace(/^sep=.\r?\n/i,'')
 let best=null
 for(let delimiter of [',',';','\t','|']){
  let preview=Papa.parse(raw,{delimiter,preview:100,skipEmptyLines:'greedy'}).data
  preview.forEach((row,i)=>{
   if(row.length<2)return
   let labels=row.map(x=>x.trim()),names=labels.filter(x=>x&&!reading(x)&&!isFinite(csvTime(x,''))).length
   if(!names)return
   let next=preview.slice(i+1,i+7),count=next.filter(r=>r.some(x=>reading(x))&&Math.abs(r.length-row.length)<=1).length
   let named=labels.some(x=>nameLabel.test(x)),time=labels.some(x=>timeLabel.test(x))
   let score=(named&&labels.some(x=>valueLabel.test(x))?100:0)+(time&&count?35:0)+(named&&count?22:0)+Math.min(names,16)+count*4
   if(!best||score>best.score)best={delimiter,i,score}
  })
 }
 if(!best)throw Error('No parameter columns found. Choose a delimited CSV or TXT export.')
 const r=Papa.parse(raw,{delimiter:best.delimiter,skipEmptyLines:'greedy'})
 let h=r.data[best.i].map(x=>x.trim()),rows=r.data.slice(best.i+1)
 let k=h.findIndex(x=>timeLabel.test(x)),name=h.findIndex(x=>nameLabel.test(x)),val=h.findIndex(x=>valueLabel.test(x)),unit=h.findIndex(x=>unitLabel.test(x))
 let long=name>=0&&val>=0,transposed=name>=0&&!long&&h.some((x,i)=>i!==name&&i!==unit&&isFinite(csvTime(x,'')))
 if(transposed){
  let cols=h.map((x,i)=>i).filter(i=>i!==name&&i!==unit&&isFinite(csvTime(h[i],'')))
  let source=rows.filter(row=>row[name])
  let timed=cols.some(i=>h[i].includes(':'))
  rows=cols.map(i=>[h[i],...source.map(row=>row[i]||'')])
  h=[timed?'Time':'Index',...source.map(row=>withUnit(row[name],row[unit]))]
  k=timed?0:-1
 }
 function withUnit(label,u){
  let key=label.trim(),suffix=(u||'').trim().replace(/^[([]|[)\]]$/g,'')
  if(!suffix||suffix==='-'||key.toLowerCase().endsWith(suffix.toLowerCase())||key.toLowerCase().includes('('+suffix.toLowerCase()+')')||key.toLowerCase().includes('['+suffix.toLowerCase()+']'))return key
  return key+' ('+suffix+')'
 }
 let units=[],first=rows[0]||[]
 if(!long&&first.some(x=>/^(?:rpm|r\/min|km\/h|mph|°[cf]|℃|℉|%|v|kpa|psi|bar|g\/s|ms|[uµμn]s|mA|s)$/i.test(x.trim()))&&!first.some(x=>reading(x))){
  units=rows.shift()
  if(k>=0)h[k]=withUnit(h[k],units[k])
 }
 const useTime=k>=0&&rows.slice(0,100).some(row=>isFinite(csvTime(row[k],h[k])))
 const points=[],names=new Set(),states=new Map(),unitMap=new Map(),columns=new Map()
 let skipped=0,start,duplicates=0
 h.forEach((x,j)=>{
  if(j===k||!x||sampleLabel.test(x)||unitLabel.test(x))return
  let key=withUnit(x,units[j])
  if([...columns.values()].includes(key))key+=' #'+(j+1)
  columns.set(j,key)
 })
 for(let row of rows){
  let ms=useTime?csvTime(row[k],h[k]):points.length
  if(!isFinite(ms)||start!=null&&ms<start+points.at(-1).t){skipped++;continue}
  let values=Object.create(null),labels=Object.create(null)
  function add(label,cell,u){
   let text=(cell||'').trim()
   if(!label||!text||/^(?:n\/a|--+|null|x|not available)$/i.test(text))return
   let v=reading(text)
   if(!v){if(text.length<=64)labels[label]=text;return}
   let suffix=u||v[1]||unitMap.get(label)
   if(suffix)unitMap.set(label,suffix)
   values[withUnit(label,suffix)]=v[0]
  }
  if(long)add(row[name]?.trim(),row[val],row[unit])
  else for(let [j,key] of columns)add(key,row[j])
  if(!Object.keys(values).length&&!Object.keys(labels).length){skipped++;continue}
  if(start==null)start=ms
  let last=points.at(-1)
  if(last&&ms===start+last.t){
   if(Object.keys(values).some(key=>key in last.values)||Object.keys(labels).some(key=>key in (last.labels||{}))){duplicates++;skipped++;continue}
   Object.assign(last.values,values)
   if(Object.keys(labels).length)Object.assign(last.labels||=Object.create(null),labels)
  }else points.push({t:ms-start,values,...(Object.keys(labels).length?{labels}:{})})
  for(let key of Object.keys(values))names.add(key)
  for(let key of Object.keys(labels))states.set(key,true)
 }
 if(!points.length)throw Error('No readings found below the detected header. Check the export for data rows.')
 return {points,start,skipped,duplicates,errors:r.errors.length,indexed:!useTime,parameters:[...new Set([...names,...states.keys()])],header:best.i+1}
}
function readText(raw,aliases={}){
 const values={},rows=[],lines=raw.split(/\r?\n/).map(v=>v.trim().replace(/[−–]/g,'-').replace(/\s+/g,' ')).filter(Boolean)
 const units=/^(?:rpm|r\/min|psi|kpa|mpa|pa|bar|mbar|inhg|mmhg|mph|km\/h|kmh|m\/s²?|lb[ .·-]?ft|n[ .·]?m|°?[cf]|℃|℉|%|mv|v|ma|a|ms|s|hz|khz|g\/s|kg\/h|mg\/str|counts?|deg|°|λ|Ω)$/i
 const number=/^([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+))\s*(.*)$/
 const label=v=>/^[a-z]/i.test(v)&&!/^([pcbu][0-3][0-9a-f]{3}\b|frame\b|time\b|page\b|legend$|data view$|data card$|multi axes$|view axes$|x axes$|recording$|chart$)/i.test(v)
 for(let i=0;i<lines.length;i++){
  const line=lines[i]
  if(!label(line))continue
  let name=line,match=lines[i+1]?.match(number),stack=!!match
  if(!match){
   const pair=line.match(/^(.+?)(?:\s*[:=|]\s*|\s+)([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)\s*[^\d]*)$/)
   if(!pair)continue
   name=pair[1];match=pair[2].match(number)
   if(!match||!label(name)||/\b(?:bank|cyl(?:inder)?|sensor|channel|module|gear ratio for gear)$/i.test(name)&&!match[2]&&!/[:=]/.test(line))continue
  }
  name=name.replace(/[:=|]+$/,'').trim()
  if(stack)i++
  let unit=match[2].trim()
  if(!unit&&units.test(lines[i+1]||''))unit=lines[++i]
  const keyed=name.match(/^(.*?)\s*[(\[]([^()\[\]]+)[)\]]$/)
  if(keyed&&units.test(keyed[2])&&(!unit||unit.toLowerCase()===keyed[2].toLowerCase())){name=keyed[1];unit=keyed[2]}
  if(unit&&!units.test(unit)&&!/^[-a-z°%/·.]{1,10}$/i.test(unit))continue
  const key=name+(unit?' ('+unit+')':''),learned=Object.prototype.hasOwnProperty.call(aliases,key),pid=learned?aliases[key]:key
  const value=Number(match[1].replace(',','.'))
  if(!Number.isFinite(value))continue
  const warning=unit&&!units.test(unit)?'Check unit':/[,\.]\d{3}$/.test(match[1])&&match[1].includes(',')?'Check decimal':!unit?'No unit':''
  rows.push({key,pid,value,stack,learned,warning})
 }
 const seen=new Set()
 for(const r of rows){
  if(seen.has(r.pid)){r.warning='Duplicate PID';rows.find(x=>x.pid===r.pid).warning=r.warning;delete values[r.pid];continue}
  seen.add(r.pid)
  if(!r.warning||r.warning==='No unit')Object.defineProperty(values,r.pid,{value:r.value,enumerable:true,configurable:true})
 }
 const modules=[['Transmission',/tcc|transmission|line pressure|gear|converter|turbine|\btcm\b/i],['Engine',/engine|misfire|fuel|boost|throttle|coolant|\b(?:ecm|stft|ltft|maf|map)\b/i],['ABS / ESC',/wheel speed|\b(?:abs|esc|wss)\b|brake/i],['HVAC',/hvac|evaporator|refrigerant|compressor/i],['Electrical',/battery|alternator|charging|system voltage/i]].filter(([,re])=>re.test(raw+' '+Object.keys(values).join(' '))).map(([m])=>m)
 return {values,rows,modules,codes:Array.from(new Set(raw.toUpperCase().match(/\b[PCBU][0-3][0-9A-F]{3}\b/g)||[]))}
}
function slip(values){return Object.entries(values).find(([k])=>/^(actual )?(tcc|converter|torque converter clutch) slip( speed| actual)?( \(rpm\)| rpm)?$/i.test(k))?.[1]}
function trigger(rule,p){
 if(slip(p.values)>rule.limit){
 if(rule.since==null||p.t-rule.last>4000)rule.since=p.t
 rule.last=p.t
 if(!rule.on&&p.t-rule.since>=rule.duration&&p.t-(rule.fired??-Infinity)>=rule.cooldown){rule.on=true;rule.fired=p.t;return true}
 }else {rule.since=null;if(slip(p.values)<=rule.limit-rule.margin)rule.on=false}
 return false
}
;if(typeof module!='undefined')module.exports={decodeCSV,parseCSV,readText,slip,trigger}

// Evidence only. No universal pass/fail thresholds or component scores.
function inspectSignals(points,events,indexed=false){
 const signals=new Map(),pairs=[],findings=[]
 const display=v=>Number(v.toPrecision(4)).toString()
 for(let p of points)for(let [key,v] of Object.entries(p.values)){
  let m=signals.get(key)
  if(!m){m={lo:v,hi:v,last:v,t:p.t,count:0,jump:0};signals.set(key,m)}
  let change=Math.abs(v-m.last)
  if(change>m.jump){m.jump=change;m.at=p.t;m.from=m.last;m.to=v;m.gap=p.t-m.t}
  m.lo=Math.min(m.lo,v);m.hi=Math.max(m.hi,v);m.last=v;m.t=p.t;m.count++
 }
 const keys=[...signals.keys()]
 const clean=k=>k.toLowerCase().replace(/\b(actual|desired|commanded|target|requested|measured)\b/g,'').replace(/[_\s:–-]+/g,'')
 const desired=/\b(desired|commanded|target|requested)\b/i
 for(let target of keys.filter(k=>desired.test(k))){
  const choices=keys.filter(k=>!desired.test(k)&&clean(k)===clean(target))
  if(choices.length!==1||!clean(target))continue
  const actual=choices[0]
  let max=-1,count=0,sum=0,peak
  for(let p of points){
   let a=p.values[actual],b=p.values[target]
   if(!Number.isFinite(a)||!Number.isFinite(b))continue
   let gap=Math.abs(a-b);sum+=gap;count++
   if(gap>max){max=gap;peak=p}
  }
  if(count)pairs.push({title:'Command and response',keys:[actual,target],t:peak.t,
   text:actual+' was '+display(peak.values[actual])+' while '+target+' was '+display(peak.values[target])+'. Largest absolute gap '+display(max)+', average '+display(sum/count)+' across '+count+' pairs.',
   next:'Verify matching units. Check if the gap persists after the command settles under stable load.'})
 }
 const slipKey=keys.find(k=>slip({[k]:1})===1)
 const auto=events.filter(e=>e.source==='Auto'&&/tcc slip/i.test(e.name))
 if(auto.length&&slipKey&&!indexed){
  let near=events.filter(e=>e.source==='Manual'&&!/^normal$/i.test(e.name)).map(e=>({e,hit:auto.find(a=>Math.abs(a.t-e.t)<=5000)})).filter(x=>x.hit)
  let hit=near[0]?.hit||auto[0]
  findings.push({title:'TCC slip and symptoms',t:hit.t,keys:[slipKey,...keys.filter(k=>/vehicle speed|gear|desired.*slip/i.test(k)).slice(0,2)],
   text:auto.length+' slip rule match(es). '+(near.length?near[0].e.name+' was marked '+display(Math.abs(near[0].e.t-hit.t)/1000)+' s '+(near[0].e.t>=hit.t?'after':'before')+' a match.':'No symptom mark within 5 seconds.'),
   next:'Compare with a normal run in the same gear at similar speed and load. Check commanded lockup and desired slip. Slip can be normal with the clutch released.'})
 }
 for(let key of keys.filter(k=>/misfire/i.test(k)&&/count|cyl/i.test(k))){
  let prev,peak=0,t
  for(let p of points){let v=p.values[key];if(v==null)continue;if(v-prev>peak){peak=v-prev;t=p.t}prev=v}
  if(peak)findings.push({title:'Misfire reading increased',text:key+' rose by '+display(peak)+' between samples.',keys:[key,...keys.filter(k=>/rpm|load/i.test(k)).slice(0,2)],t,next:'Check counter reset behavior, cylinder-specific codes and freeze-frame load. Compare other cylinders at the same point.'})
 }
 findings.push(...pairs)
 if(!indexed){
  let e=events.slice().reverse().find(e=>e.source==='Manual'&&!/^normal$/i.test(e.name))
  if(e){
   let local=points.filter(p=>p.t>=e.t-5000&&p.t<=e.t+Math.max(2000,e.duration||0))
   let changes=[]
   for(let [key,m] of signals){
    let before=[],during=[]
    for(let p of local)if(Number.isFinite(p.values[key]))(p.t<e.t?before:during).push(p.values[key])
    if(before.length<2||!during.length||m.hi===m.lo)continue
    let avg=a=>a.reduce((x,y)=>x+y,0)/a.length
    let a=avg(before),b=avg(during)
    if(a!==b)changes.push({key,a,b,score:Math.abs(a-b)/(m.hi-m.lo)})
   }
   let top=changes.sort((x,y)=>y.score-x.score).slice(0,3)
   if(top.length)findings.unshift({title:'At the '+e.name+' mark',t:e.t,keys:top.map(x=>x.key),text:top.map(x=>x.key+' '+display(x.a)+' → '+display(x.b)).join(' · '),next:'Means over the previous 5 s and the first '+display(Math.max(2000,e.duration||0)/1000)+' s from the mark. Ranked by change relative to each recorded range. Check for normal speed or load changes.'})
  }
 }
 let jumps=[...signals].filter(([,m])=>m.count>=3&&m.jump>0).sort(([,a],[,b])=>b.jump/(b.hi-b.lo)-a.jump/(a.hi-a.lo))
 if(jumps.length){
  let [key,m]=jumps[0]
  findings.push({title:'Largest step relative to recorded range',keys:[key],t:m.at,text:key+' changed from '+display(m.from)+' to '+display(m.to)+(indexed?' between readings.':' over '+display(m.gap/1000)+' s.'),next:'Check the surrounding samples for a data gap or expected operating change before treating this as a fault.'})
 }
 return findings
}
if(typeof module!=='undefined')module.exports.inspectSignals=inspectSignals
