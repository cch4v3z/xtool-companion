// Module headings indicate where to look in the scan tool. PID names vary by OEM.
const pidLibrary={
 rpm:['Engine RPM',/engine (speed|rpm)|^(?:(?:pcm|ecm|ecu) )?rpm$/,/slip|shaft|wheel|turbine|motor|fan|idle|desired|target|compressor|pump|speed.*rpm.*rpm/],
 speed:['Vehicle speed',/vehicle speed|\bvss\b|^speed\b/],
 load:['Engine load',/engine load|calculated load|^load\b/],
 throttle:['Throttle position',/throttle.*(position|angle)|\btps\b/],
 pedal:['Accelerator pedal',/accelerator.*(position|pedal)|\bapp\d?\b/],
 torque:['Engine torque',/engine torque|torque.*engine/],
 misfire:['Cylinder misfire counts',/misfire/,/threshold|limit|enable/],
 stft:['Short-term trim',/short.*trim|\bstft/],
 ltft:['Long-term trim',/long.*trim|\bltft/],
 maf:['Airflow',/\bmaf\b|mass air/],
 map:['Manifold pressure',/\bmap\b|manifold.*pressure/],
 rail:['Fuel rail pressure',/fuel.*pressure|rail.*pressure|\bfrp\b/],
 boost:['Boost pressure',/boost.*pressure|pressure.*boost/],
 waste:['Wastegate position or duty',/waste ?gate|vgt/],
 sync:['Cam/crank synchronization',/cam.*crank|crank.*cam|sync/],
 ect:['Coolant temperature',/coolant.*temp|\bect\b/],
 fan:['Cooling fan',/fan.*(speed|command|duty|request|status)/],
 slip:['Actual TCC slip',/(tcc|converter|lock ?up).*slip|slip.*(tcc|converter)/,/desir|command|request|target|limit|error|specified/],
 target:['Desired TCC slip',/(tcc|converter|lock ?up).*slip|slip.*(tcc|converter)/,null,/desir|command|request|target|specified/],
 lock:['Lockup command',/tcc.*(command|duty|apply|status)|lock ?up/,/slip/],
 gear:['Gear',/\bgear\b/,/ratio|oil/],
 input:['Input shaft speed',/input.*speed|turbine.*speed|\biss\b/],
 output:['Output shaft speed',/output.*speed|\boss\b/],
 pressure:['Transmission line pressure',/line pressure|pressure line|transmission.*pressure/],
 atf:['Fluid temperature',/\btft\b|atf.*temp|transmission.*temp/],
 brake:['Brake switch',/brake.*(switch|pedal|applied|status)|stop lamp/],
 hydraulic:['Brake pressure',/brake.*pressure|master cylinder.*pressure/],
 angle:['Steering angle',/steering.*angle|\bsas\b/],
 yaw:['Yaw rate',/yaw/],
 assist:['Steering assist current',/assist.*current|eps.*current|steering.*current/],
 steerTorque:['Steering torque',/steering.*torque|torsion bar/],
 traction:['Traction intervention',/traction.*(active|status|intervention)|tcs active|esc active/],
 awd:['Coupling or clutch duty',/(awd|coupling|transfer|4wd).*(duty|current|clutch|torque)/],
 voltage:['Supply voltage',/(battery|module|system|supply|ignition|control unit|ecu).*volt|\bvbat\b|^voltage\b/,/pack|high voltage|hybrid|cell/],
 charging:['Alternator command',/alternator|generator.*(duty|command|voltage|load)/],
 draw:['Battery current',/battery.*current/,/hybrid|pack|high voltage/],
 start:['Start request or relay',/start(er)?.*(request|relay|enable|permission)/],
 ac:['A/C request',/(ac|a c|compressor).*(request|command|clutch)/],
 refrigerant:['Refrigerant pressure',/refrigerant.*pressure|a c.*pressure|ac pressure/],
 evap:['Evaporator temperature',/evaporator.*temp/],
 soc:['Traction battery state of charge',/state of charge|\bsoc\b/],
 pack:['Pack voltage or current',/(pack|high voltage|hybrid battery).*(voltage|current)/],
 cell:['Cell voltage or spread',/(cell|block).*volt/],
 temp:['Battery temperature',/(battery|cell|pack).*temp/],
 motor:['Drive motor torque',/(drive motor|electric motor|mg[12]).*torque/],
 ignition:['Ignition state',/ignition.*(state|status|switch)|terminal 15/],
 network:['Network status',/can bus|communication status|bus off|network status/]
}
for(const [id,side,abbr] of [['fl','front left','fl|lf'],['fr','front right','fr|rf'],['rl','rear left','rl|lr'],['rr','rear right','rr']]){
 const pos=side+'|'+side.split(' ').reverse().join(' ')+'|'+abbr
 pidLibrary[id]=[side+' wheel speed',new RegExp('\\b('+pos+')\\b'),null,/wheel.*speed|speed.*wheel|\bwss\b|\bspeed\b/]
}
const issuePlans=[
 ['Shudder or converter slip',/shudder|converter|tcc|p074[0-4]/i,
  ['TCM','slip target lock gear atf pressure input','Check for slip swings with steady lockup demand and gear.'],
  ['ECM','rpm load misfire torque','Look for misfire increases or a load change at the same moment.'],
  ['ABS / BCM','brake speed','Check whether a brake input coincides with lockup release.']],
 ['Hard shift or RPM flare',/shift|flare|p073\d|p07[12]\d/i,
  ['TCM','gear input output pressure atf','Check gear change timing against shaft speeds and pressure response.'],
  ['ECM','rpm torque throttle','Check how engine torque changes through the shift.'],
  ['ABS','speed brake','Compare runs at similar road speed and brake input.']],
 ['Rough idle or misfire',/misfire|rough|p03[01]\d|shake/i,
  ['ECM','misfire rpm stft ltft maf rail','Check which cylinder counts rise and whether trims change at the same load.'],
  ['TCM','gear lock','Compare idle load in different recorded gear states.'],
  ['HVAC / BCM','ac voltage','Check for compressor engagement or supply changes.']],
 ['Hesitation or reduced power',/hesitat|power loss|reduced power|accelerat|p21[23]\d/i,
  ['ECM','pedal throttle rpm rail maf load','Follow pedal demand through throttle and fuel delivery.'],
  ['ABS / ESC','brake traction','Look for brake input or a traction intervention that could explain reduced torque.'],
  ['TCM','gear input','Check for a downshift before attributing a delay to the engine.']],
 ['Lean or rich fuel mixture',/lean|rich|fuel trim|p017[1245]/i,
  ['ECM','stft ltft rpm maf map ect','Compare both banks at warm closed-loop idle and steady higher RPM.'],
  ['ECM / fuel pump module','rail voltage','Check fuel pressure against demand and module supply.']],
 ['Boost or turbo response',/boost|turbo|p0299|p0234/i,
  ['ECM','boost map waste rpm load','Compare actual and requested boost with the same absolute or gauge pressure convention.'],
  ['TCM','gear','Match the gear before comparing boost response.'],
  ['ABS / ESC','traction speed','Check for intervention or a change in road speed.']],
 ['ABS or wheel speed',/abs|wheel speed|traction|c00[3456]\d/i,
  ['ABS / ESC','fl fr rl rr hydraulic','Look for one wheel diverging on a straight section. Turns and tire size affect speed.'],
  ['EPS','angle','Use steering angle to distinguish turns from a wheel speed discrepancy.'],
  ['ECM / BCM','speed brake','Cross-check vehicle speed and brake switch timing.']],
 ['Steering assist or stability',/steer|eps|stability|yaw/i,
  ['EPS','angle steerTorque assist voltage','Compare steering effort with assist current and supply voltage.'],
  ['ABS / ESC','yaw fl fr speed','Check whether yaw and wheel speeds agree with the turn.']],
 ['AWD binding or driveline vibration',/awd|4wd|binding|transfer case/i,
  ['AWD / transfer case','awd','Check coupling demand when binding occurs.'],
  ['ABS / ESC','fl fr rl rr angle','Compare axle speeds on straight sections and turns separately.'],
  ['TCM / ECM','gear torque','Check for a shift or torque change.']],
 ['No start or stalling',/no start|crank|stall|p0335|p0340/i,
  ['BCM','start ignition voltage','Check that start authorization and voltage are present during the event.'],
  ['ECM','rpm sync rail','Look for engine speed, synchronization and pressure during cranking.'],
  ['TCM','gear','Review the recorded range selection and start permission.']],
 ['Charging or voltage drop',/charging|voltage|battery drain|alternator|p056[023]/i,
  ['BCM / battery sensor','voltage draw ignition','Compare supply and current before and during the load change.'],
  ['ECM','charging rpm voltage','Check generator demand and RPM against measured voltage.']],
 ['Cooling or overheating',/overheat|coolant|cooling|p0217|p048\d/i,
  ['ECM','ect fan load rpm','Look for fan request and response as coolant temperature rises.'],
  ['HVAC','ac refrigerant','A/C pressure can also trigger cooling fan demand.'],
  ['BCM','voltage','Check supply changes as the fans engage.']],
 ['A/C performance',/a\/?c |hvac|air condition|compressor|p053\d/i,
  ['HVAC','ac refrigerant evap','Follow compressor request, refrigerant pressure and evaporator temperature.'],
  ['ECM','rpm fan ect','Check whether cooling demand or engine conditions restrict compressor operation.'],
  ['BCM','voltage','Check for electrical load changes.']],
 ['Hybrid or EV power limitation',/hybrid|ev power|traction battery|p0a80/i,
  ['BMS','soc pack cell temp','Compare cell spread and temperature under similar charge and load.'],
  ['Hybrid control / inverter','motor pedal','Check whether torque follows pedal demand.'],
  ['ABS / ESC','traction speed','Look for torque reduction associated with traction control.']],
 ['Module communication loss',/network|communication|can bus|u0[01][0-9a-f]{2}/i,
  ['Gateway / BCM','network ignition voltage','Look for a network state change, ignition transition or shared supply dip.'],
  ['ECM / TCM','rpm gear','Compare the last available samples from each module. A gap can also reflect scanner polling.'],
  ['ABS','speed fl fr','Check whether wheel and engine data stopped updating together.']],
 ['Line pressure, torque and slip',/line.?pressure|pressure.?line|torque.*slip|p0868/i,
  ['TCM','pressure input slip target gear lock atf','Compare line pressure and input speed through the slip event. Calculated pressure is an estimate. Verify measured pressure separately if needed.'],
  ['ECM','torque rpm load','Compare similar torque and engine speed in the same gear. A pressure rise with demand can be normal.'],
  ['ABS / PCM','speed brake','Check road speed and brake application before interpreting a lockup change.']]
]
function relatedGroups(id,keys,states=[]){
 const names=[...new Set([...keys,...states])]
 const labels=names.map(k=>k.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim())
 return issuePlans[id].slice(2).map(([module,list,why])=>{
  const found=[],missing=[]
  for(const pid of list.split(' ')){
   const [label,pattern,exclude,required]=pidLibrary[pid]
   const matches=names.filter((k,i)=>pattern.test(labels[i])&&!exclude?.test(labels[i])&&(!required||required.test(labels[i])))
   if(!matches.length)missing.push(label)
   for(const k of matches)if(!found.includes(k))found.push(k)
  }
  return {module,why,found,missing}
 })
}
function issueFor(text){
 const codes=String(text).match(/\b[pcbu][0-9a-f]{4}\b/ig)||[]
 for(const code of codes){
  const match=issuePlans.findIndex(([,pattern])=>pattern.test(code))
  if(match>=0)return match
 }
 const matches=issuePlans.map(([name,test],i)=>({i,hit:test.exec(text)?.[0]})).filter(r=>r.hit)
 return matches.sort((a,b)=>b.hit.length-a.hit.length)[0]?.i??(/vibrat/i.test(text)?0:-1)
}
if(typeof module!=='undefined')module.exports={issuePlans,issueFor,relatedGroups}

let pidContext
function relatedPanel(states,codes){
 const keys=parameters()
 const marker=s.events.slice().reverse().find(e=>e.source==='Manual'&&issueFor(e.name)>=0)
 const hint=marker?.name||[...codes].find(c=>issueFor(c)>=0)||''
 let id=issueFor(hint)
 if(id<0){
  const inputs=keys.concat([...states.keys()]).join(' ').toLowerCase()
  const rules=[[/line.?pressure|pressure.?line/,15],[/tcc.*slip|converter.*slip/,0],[/wheel.*speed|wss\b/,6],[/misfire/,2],[/stft|ltft|fuel trim/,4],[/boost|turbo/,5],[/steering/,7],[/atf|shaft speed/,1],[/refrigerant|evaporator/,12],[/coolant/,11],[/cell voltage|pack voltage/,13],[/alternator|battery voltage/,10]]
  id=rules.find(([re])=>re.test(inputs))?.[1]??-1
 }
 pidContext={keys,states,marker,groups:[],selected:[],id}
 const options=issuePlans.map(([name],i)=>'<option value="'+i+'" '+(id===i?'selected':'')+'>'+html(name)+'</option>').join('')
 return card('<div id=pidCoach>'+title('Related PIDs by issue')+'<div class=issueSearch><input id=issueQuery aria-label="Symptom or trouble code" placeholder="e.g. shudder, P0301, ABS" value="'+html(hint)+'" onkeydown="if(event.key===&quot;Enter&quot;)findIssue()">'+btn('Find','findIssue()','search')+'</div>'+
 '<select id=issueChoice aria-label="Diagnostic issue" onchange="chooseIssue(+this.value,true)"><option value="-1">Choose an issue or system</option>'+options+'</select><small id=issueHint role=status>'+(hint?'Suggested from '+html(hint)+'. Confirm the issue before testing.':id>=0?'Suggested from your PID names. Choose the symptom that fits.':'Choose a symptom to see which modules and signals to check.')+'</small><div id=pidPlan>'+(id>=0?pidPlan(id):correlationPanel())+'</div></div>')
}
function findIssue(){
 const text=$('#issueQuery').value.trim(),id=issueFor(text)
 chooseIssue(id,false)
 $('#issueHint').textContent=id<0?'No matching guide. Choose a related system from the list.':'Suggested from '+text+'. Confirm the code definition for this vehicle.'
}
function chooseIssue(id,manual){
 $('#issueChoice').value=id
 if(manual){$('#issueQuery').value='';$('#issueHint').textContent=''}
 if(id<0){pidContext.selected=[];pidContext.pair=null;pidContext.marker=null}
 $('#pidPlan').innerHTML=id<0?correlationPanel():pidPlan(id)
 refreshRelations()
}
function pidPlan(id){
 const ctx=pidContext,{keys,states}=ctx
 ctx.id=id
 ctx.groups=relatedGroups(id,keys,[...states.keys()])
 ctx.marker=s.events.slice().reverse().find(e=>e.source==='Manual'&&issueFor(e.name)===id)
 const selected=ctx.selected=[...new Set(ctx.groups.flatMap(g=>g.found.filter(k=>keys.includes(k))))]
 const pair=ctx.pair=trackingPair(selected)
 const blocks=ctx.groups.map(({module,why,found,missing})=>{
  const checks=found.map(k=>{
   const i=selected.indexOf(k)
   return i<0?'<small>'+html(k)+' · State only · '+html([...states.get(k).keys()].slice(0,4).join(' / '))+'</small>':'<label><input type=checkbox value="'+i+'" checked onchange="syncRelated(this)">'+html(k)+'</label>'
  }).join('')
  return '<div class=pidGroup><strong>'+html(module)+'</strong><p>'+html(why)+'</p>'+checks+(missing.length?'<p class=missingPID><b>Look for</b> · '+html(missing.join(', '))+'</p>':'')+'</div>'
 }).join('')
 return '<p>'+selected.length+' related numeric signals found. Module names suggest where to look. Verify labels and units for your vehicle.</p>'+(keys.length>1?btn('Find correlations','showCorrelations()','chart-line','link'):'')+blocks+
 (selected.length?'<div class="flex wrap">'+btn('Graph selected','graphRelated()','activity','primary')+(pair?btn('Overlay target pair','overlayRelated()','git-compare'):'')+'</div><p id=pidFeedback role=status></p>':'<p>Record the listed signals together in XTOOL, then import that recording.</p>')+
 (pair?'<small>Target pair · '+html(pair.reference)+' → '+html(pair.actual)+'</small>':'')+
 correlationPanel()+'<details><summary>Recording tips</summary><p>Start with the first module and add one related signal from another module if supported. Fewer PIDs can improve sample rate. Mark the symptom and a normal interval. For separate recordings, verify alignment before interpreting timing.</p></details>'
}
function syncRelated(el){
 for(const other of document.querySelectorAll('#pidPlan input'))if(other.value===el.value)other.checked=el.checked
}
function graphRelated(){
 const keys=[...new Set(Array.from(document.querySelectorAll('#pidPlan input:checked'),el=>pidContext.selected[+el.value]))]
 if(!keys.length){$('#pidFeedback').textContent='Select at least one recorded signal.';return}
 const samples=s.points.filter(p=>keys.every(k=>Number.isFinite(p.values[k])))
 if(!samples.length&&keys.length>1){
  const warning=$('#pidFeedback')
  if(warning.dataset.ack!==JSON.stringify(keys)){
   warning.dataset.ack=JSON.stringify(keys)
   warning.textContent='No row contains every selected reading. Check alignment. Tap Graph selected again for a visual review only. Avoid inferring timing across gaps.'
   return
  }
 }
 const mark=pidContext.marker
 const t=mark?.t??samples[Math.floor(samples.length/2)]?.t??s.points[Math.floor(s.points.length/2)].t
 pause();focusTrace=-1;selection=keys;cursor=t;range=mark&&!s.indexed?30:0;zoomLevel=1
 const menu=$('select[aria-label="Time window"]')
 if(menu)menu.value=range
 $('.traceScroll').scrollTop=0
 $('#pidFeedback').textContent=samples.length+' of '+s.points.length+' rows contain all selected signals.'+(s.indexed?' Sample order only.':'')
 wideMode(true)
}
function overlayRelated(){
 const {actual,reference}=pidContext.pair
 $('#targetPID').value=reference;$('#actualPID').value=actual
 $('#targetTolerance').value=''
 runTracking()
}
function relatedFromMarker(){
 const name=s.events[focusId]?.name||''
 go(2)
 $('#issueQuery').value=name
 findIssue()
 $('#pidCoach').scrollIntoView({block:'start'})
}

// Online covariance of paired readings. Differences require consecutive usable rows.
function pidCorrelation(points,base,other,changes=false,gear=null,mark=null){
 let n=0,mx=0,my=0,xx=0,yy=0,xy=0,prev=null
 const value=(p,k)=>typeof k==='string'?p.values[k]:p.values[k.actual]-p.values[k.reference]
 for(const p of points){
  const a=value(p,base),b=value(p,other)
  if(!Number.isFinite(a)||!Number.isFinite(b)||(gear&&p.values[gear.key]!==gear.v)||(mark&&Math.abs(p.t-mark.t)>mark.span)){
   prev=null;continue
  }
  let x=a,y=b
  if(changes){
   const last=prev;prev={a,b,t:p.t}
   if(!last||last.t>=p.t)continue
   x-=last.a;y-=last.b
  }
  n++
  const dx=x-mx,dy=y-my
  mx+=dx/n;my+=dy/n
  xx+=dx*(x-mx);yy+=dy*(y-my);xy+=dx*(y-my)
 }
 const r=n>=6&&xx>0&&yy>0?Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))):null
 return {r,n}
}
if(typeof module!=='undefined')module.exports.pidCorrelation=pidCorrelation
function relationName(k){return typeof k==='string'?k:'TCC slip error · actual − desired'}
function correlationPanel(){
 const ctx=pidContext
 if(ctx.keys.length<2)return ''
 const all=ctx.candidates=[...new Set([...ctx.selected,...ctx.keys])]
 const pair=ctx.pair
 if(pair&&/tcc|converter|lock.?up/i.test(pair.actual)&&/slip/i.test(pair.actual)){
  try{trackingData(s.points,pair.actual,pair.reference,null);all.push(pair)}catch{}
 }
 const gear=ctx.keys.find(k=>/^(?:(?:tcm|pcm)[: _-]+)?(?:current |actual )?gear(?:\s*\(.*\))?$/i.test(k))
 ctx.gear=gear
 const gears=gear?[...new Set(s.points.map(p=>p.values[gear]).filter(Number.isFinite))].sort((a,b)=>a-b):[]
 const options=all.map((k,i)=>'<option value="'+i+'">'+html(relationName(k))+'</option>').join('')
 return '<div id=correlations><h3>Find PIDs to combine</h3><label>Compare with<select id=relBase onchange="refreshRelations()">'+options+'</select></label>'+
 '<div class=pair><label>Compare<select id=relMode onchange="refreshRelations()"><option value="values">Readings</option><option value="changes">Changes between rows</option></select></label>'+
 (gears.length?'<label>Gear filter<select id=relGear onchange="refreshRelations()"><option value="">All gears</option>'+gears.map(v=>'<option>'+v+'</option>').join('')+'</select></label>':'')+'</div>'+
 '<label class=relToggle><input type=checkbox id=relAll onchange="refreshRelations()" '+(ctx.selected.length<2?'checked':'')+'>Include other numeric PIDs</label>'+
 '<small>Select signals to combine. + moves together · − moves oppositely. Correlation alone cannot identify the cause. TCC slip error is actual minus desired. Verify matching units before use.</small><div id=relList></div><div id=relAction>'+btn('Combine selected','combineRelations()','chart-line','primary')+'<span id=relCount role=status></span></div>'+
 '<div class=breakControls><select aria-label="Rows per window" id=scanSize onchange="relationCount()"><option value=12>12 rows</option><option selected value=24>24 rows</option><option value=48>48 rows</option></select>'+btn('Scan for changes','reviewRelationships()','scan-search','breakScan')+btn('Scatter and timing','openScatter()','activity','scatterOpen')+'</div><div id=relReview></div>'+
 '<details><summary>How to read the score</summary><p>Pearson r uses paired rows. Near +1 means the two signals tend to rise together. Near −1 means they move in opposite directions. Near zero means little linear association. Six pairs are required. A flat signal has no score.</p><p>Compare changes to reduce the influence of long trends. A shared load change, scanner timing or a calculated PID can create correlation. Verify with a normal recording. The gear filter applies to scores. The graph keeps surrounding rows for context.</p></details></div>'
}
function showCorrelations(){$('#correlations').scrollIntoView({block:'start'})}
function refreshRelations(){
 const list=$('#relList')
 if(!list)return
 const ctx=pidContext,base=+$('#relBase').value,all=ctx.candidates
 const gear=$('#relGear')?.value
 const filter=gear?{key:ctx.gear,v:+gear}:null
 const changes=$('#relMode').value==='changes'
 const rows=[]
 for(let i=0;i<all.length;i++){
  if(i===base||(!$('#relAll').checked&&typeof all[i]==='string'&&!ctx.selected.includes(all[i])))continue
  const {r,n}=pidCorrelation(s.points,all[base],all[i],changes,filter)
  rows.push({i,r,n})
 }
 rows.sort((a,b)=>(b.r==null?-1:Math.abs(b.r))-(a.r==null?-1:Math.abs(a.r)))
 ctx.relBase=all[base]
 list.innerHTML=rows.map(({i,r,n})=>{
  const label=r==null?(n<6?'Too few pairs':'Flat signal'):(r>=0?'+':'')+r.toFixed(2)
  const color=r==null?'#63738a':r>=0?'#087865':'#ab5012'
  return '<label class=relation><input type=checkbox value="'+i+'" onchange="relationCount()" '+(!n?'disabled':'')+'><span>'+html(relationName(all[i]))+'<small>'+n+' paired '+(changes?'changes':'rows')+'</small></span><b style="color:'+color+'">'+label+'</b></label>'
 }).join('')||'<p>No other related signals. Include other numeric PIDs to expand this list.</p>'
 relationCount()
}
function relationKeys(){
 const ctx=pidContext
 return [ctx.relBase,...Array.from(document.querySelectorAll('#relList input:checked'),el=>ctx.candidates[+el.value])]
}
function relationCount(){
 const keys=relationKeys()
 $('#relCount').textContent=keys.length===1?'Select a related signal to scan':keys.length+' signals'
 $('#relAction button').disabled=keys.length<2
 $('.breakScan').disabled=keys.length<2
 $('.scatterOpen').disabled=keys.length<2
 $('#relReview').innerHTML=''
 pidContext.review=null
}
function combineRelations(review=null,override=null){
 bindReview(null)
 const keys=override||relationKeys(),ctx=pidContext
 const names=[...new Set(keys.flatMap(k=>typeof k==='string'?[k]:[k.actual,k.reference]))]
 const gear=$('#relGear')?.value
 const available=s.points.filter(p=>(!gear||p.values[ctx.gear]===+gear)&&names.every(k=>Number.isFinite(p.values[k])))
 if(!available.length&&!review){$('#relCount').textContent='No common rows. Select fewer signals.';return}
 pause();focusTrace=-1;selection=keys.map(k=>typeof k==='string'?k:errorChannel(k));zoomLevel=1;range=0
 const menu=$('select[aria-label="Time window"]')
 if(menu)menu.value=0
 const mark=ctx.marker
 cursor=review?review.events[0].start:mark?available.reduce((a,b)=>Math.abs(b.t-mark.t)<Math.abs(a.t-mark.t)?b:a).t:available[Math.floor(available.length/2)].t
 if(review)bindReview(review)
 switchPlot($('.plotFrame .plotModes button'),true,false)
 wideMode(true)
}

// Keep computed errors out of the recorded values and original CSV.
let slipErrorTrace
function graphValue(point,key){
 if(!point)return undefined
 if(slipErrorTrace?.name===key&&slipErrorTrace.source===s.points){
  const {actual,reference}=slipErrorTrace
  const v=point.values[actual]-point.values[reference]
  return Number.isFinite(v)?v:undefined
 }
 return point.values[key]
}
function errorChannel(pair){
 let name='Δ TCC slip (actual − desired)'
 while(parameters().includes(name))name+=' *'
 slipErrorTrace={...pair,name,source:s.points}
 let low=Infinity,high=-Infinity
 for(const point of s.points){
  const v=graphValue(point,name)
  if(Number.isFinite(v)){low=Math.min(low,v);high=Math.max(high,v)}
 }
 limits.set(name,[low,high])
 return name
}

// Sliding windows stay inside one continuous run. Compare against the typical
// correlation for that pair in the same gear, never a factory threshold.
function relationshipScan(points,keys,{size=24,gear,filter,changes=false}={}){
 const median=values=>{
  const a=values.slice().sort((a,b)=>a-b),m=a.length>>1
  return a.length?(a[m]+a[a.length-1-m])/2:0
 }
 const intervals=[]
 for(let i=1;i<points.length;i++){
  const dt=points[i].t-points[i-1].t
  if(dt>0)intervals.push(dt)
 }
 const limit=3*median(intervals),pairs=[],events=[]
 for(const other of keys.slice(1)){
  const segments=[],byGear=new Map(),windows=[]
  let run=[]
  const flush=()=>{if(run.length>=size)segments.push(run);run=[]}
  for(const p of points){
   const prev=run.at(-1),g=gear?p.values[gear]:0
   const valid=k=>typeof k==='string'?Number.isFinite(p.values[k]):Number.isFinite(p.values[k.actual])&&Number.isFinite(p.values[k.reference])
   if(!valid(keys[0])||!valid(other)||!Number.isFinite(g)||(filter!=null&&g!==filter)){flush();continue}
   if(prev&&(p.t<=prev.t||p.t-prev.t>=limit||(gear&&prev.values[gear]!==g)))flush()
   run.push(p)
  }
  flush()
  for(const segment of segments){
   const g=gear?segment[0].values[gear]:0
   if(!byGear.has(g))byGear.set(g,[])
   for(let j=0;j+size<=segment.length;j+=size/2){
    const chunk=segment.slice(j,j+size)
    const {r}=pidCorrelation(chunk,keys[0],other,changes)
    if(r!=null)byGear.get(g).push(r)
    windows.push({start:chunk[0].t,end:chunk.at(-1).t,r,g,other})
   }
  }
  const typical=new Map()
  for(const [g,values] of byGear)if(values.length>=5)typical.set(g,median(values))
  let last=null,valid=0
  const hits=[]
  for(const w of windows){
   const m=typical.get(w.g)
   if(w.r==null||m==null||Math.abs(m)<.7){last=null;continue}
   valid++
   w.normal=m
   w.drop=Math.abs(m)-Math.sign(m)*w.r
   if(w.drop<.5){last=null;continue}
   w.flag=true
   if(last&&w.start<=last.end&&last.g===w.g){
    last.end=w.end
    if(w.drop>last.drop){last.drop=w.drop;last.r=w.r}
   }else{last={...w};hits.push(last);events.push(last)}
  }
  pairs.push({other,windows,valid,hits})
 }
 return {pairs,events:events.sort((a,b)=>a.start-b.start||b.drop-a.drop),gear,size,changes}
}
if(typeof module!=='undefined')module.exports.relationshipScan=relationshipScan

let reviewRun=null,measurePair=null
function reviewRelationships(){
 const keys=relationKeys(),ctx=pidContext
 if(keys.length<2)return
 const gear=$('#relGear')?.value
 const result=relationshipScan(s.points,keys,{size:+$('#scanSize').value,gear:ctx.gear,filter:gear?+gear:null,changes:$('#relMode').value==='changes'})
 ctx.review={...result,keys}
 const groups=result.pairs.map(pair=>{
  const summary=!pair.valid?'No stable baseline':pair.hits.length+' changes'
  return '<div class=relPair><strong>'+html(relationName(pair.other))+'</strong><small>'+summary+' · '+pair.windows.length+' windows</small>'+relationshipTimeline(pair)+'</div>'
 }).join('')
 $('#relReview').innerHTML='<strong>'+result.events.length+' changes to review</strong> · '+html(relationName(keys[0]))+'<small>Teal · usual pattern   /   Amber · change   /   Gray · insufficient evidence</small><small>Tap a strip to inspect its nearest change. Swipe the change counter to step through events.</small>'+groups+
 (result.events.length?btn('Inspect changes','openChange(0)','activity','primary'):'<p>Try a smaller window or longer recording. Flat signals and gaps limit detection.</p>')+
 '<details><summary>How changes are flagged</summary><p>Half-overlapping windows use continuous paired rows and stay in the same numeric gear when available. At least five scored windows and a median correlation magnitude of 0.70 are required. A fall of 0.50 or more in the usual direction is highlighted. A reversal also qualifies. Overlapping flags for a pair are grouped.</p><p>These are screening rules. A shift in load, sensor lag or different driving conditions can change correlation. Check the original values and repeat under comparable conditions.</p></details>'
}
function openChange(i){
 const r=pidContext.review
 combineRelations(r)
 if(reviewRun)jumpChange(i)
}
function jumpChange(index){
 const r=reviewRun
 if(!r||!r.events.length)return
 pause()
 r.index=(index+r.events.length)%r.events.length
 const e=r.events[r.index]
 cursor=(e.start+e.end)/2
 range=0
 zoomLevel=Math.min(64,Math.max(1,(s.points.at(-1).t-s.points[0].t)/Math.max(1,2.8*(e.end-e.start))))
 const strip=$('.changeStrip')
 const menu=$('select[aria-label="Time window"]')
 if(menu)menu.value=0
 strip.querySelector('button:nth-child(2)').textContent=(r.index+1)+'/'+r.events.length+' · r '+e.normal.toFixed(2)+' → '+e.r.toFixed(2)+(r.gear?' · G'+e.g:'')
 strip.querySelector('small').textContent=relationName(r.keys[0])+' ↔ '+relationName(e.other)
 draw()
}
function changeDetail(){
 const r=reviewRun,e=r.events[r.index]
 const event={name:'Relationship change',source:'Review',t:e.start}
 const timeline=traceSymptom({...s,events:[event]},event).filter(c=>selection.includes(c.key))
 const lead=timeline.length?'<h3>First sustained changes</h3><p>Relative to the start of the flagged window. Ordering alone cannot identify a cause.</p>'+timeline.map(c=>'<p>'+html(c.key)+' · '+(c.offset>0?'+':'')+matchNumber(c.offset)+(s.indexed?' sample steps':' ms')+'</p>').join(''):'<p>No sustained changes found with enough baseline data near this window.</p>'
 pop('Relationship change','<p>'+html(relationName(r.keys[0]))+' ↔ '+html(relationName(e.other))+'</p><p>'+matchPosition(e.start,s.indexed)+' – '+matchPosition(e.end,s.indexed)+'</p><p>Typical r '+e.normal.toFixed(2)+' · Largest departure '+e.r.toFixed(2)+' · '+r.size+' rows per window · '+(r.changes?'Changes':'Readings')+'</p>'+lead+'<p>Inspect demand, gear and command timing. Hold the graph and drag between two samples to compare their readings.</p>'+btn('Return to graph','dialog.close()','activity','primary'))
}
function reviewStrip(){
 return '<div class=changeStrip hidden><button aria-label="Previous change" onclick="jumpChange(reviewRun.index-1)">‹</button><button onclick="changeDetail()"></button><button aria-label="Next change" onclick="jumpChange(reviewRun.index+1)">›</button><small></small></div>'
}
function bindReview(r){
 reviewRun=r
 const strip=$('.changeStrip')
 if(!strip)return
 strip.hidden=!r
 let start=null
 strip.ontouchstart=e=>{start=e.touches.length===1?e.touches[0].clientX:null}
 strip.ontouchend=e=>{
  if(start==null||!reviewRun)return
  const dx=e.changedTouches[0].clientX-start
  e.preventDefault()
  if(Math.abs(dx)>32)jumpChange(reviewRun.index+(dx<0?1:-1))
  else if(Math.abs(dx)<10)e.target.closest('button')?.click()
  start=null
 }
}
function readInterval(keys){
 const {a,b}=measurePair
 measurePair=null
 const elapsed=Math.abs(b.t-a.t)
 const rows=keys.map(k=>{
  const x=graphValue(a,k),y=graphValue(b,k)
  const delta=Number.isFinite(x)&&Number.isFinite(y)?y-x:null
  return '<div class=intervalRow><strong>'+html(k)+'</strong><div>'+matchNumber(x)+(elapsed?' → '+matchNumber(y)+' · Δ '+(delta>0?'+':'')+matchNumber(delta):'')+'</div></div>'
 }).join('')
 pop(elapsed?'Measure A → B':'Frozen readings','<p>'+matchPosition(a.t,s.indexed)+(elapsed?' → '+matchPosition(b.t,s.indexed)+' · '+matchNumber(elapsed)+(s.indexed?' sample steps':' ms'):'')+'</p>'+rows+btn('Back to graph','dialog.close();draw()','activity','primary'))
 draw()
}

function relationshipTimeline(pair){
 const bins=Array(72).fill(0),from=s.points[0].t,span=Math.max(1,s.points.at(-1).t-from)
 for(const w of pair.windows){
  const start=Math.floor(71*(w.start-from)/span),end=Math.floor(71*(w.end-from)/span)
  const level=w.flag?3:w.normal!=null?2:1
  for(let i=start;i<=end;i++)bins[i]=Math.max(bins[i],level)
 }
 const colors=['#cdd6e2','#97abc0','#207b82','#e38820']
 const blocks=bins.map((v,i)=>'<rect x="'+i+'" width="1.02" height="1" fill="'+colors[v]+'"/>').join('')
 const attr=pair.hits.length?'onclick="timelineJump(event,'+pidContext.review.pairs.indexOf(pair)+')"':'disabled'
 return '<button class=windowMap aria-label="Review changes for '+html(relationName(pair.other))+'" '+attr+'><svg width="100%" height="14" viewBox="0 0 72 1" preserveAspectRatio="none">'+blocks+'</svg></button>'
}
function timelineJump(event,i){
 const box=event.currentTarget.getBoundingClientRect(),r=pidContext.review
 const t=s.points[0].t+(s.points.at(-1).t-s.points[0].t)*(event.detail?(event.clientX-box.left)/box.width:0)
 const distance=e=>Math.max(0,e.start-t,t-e.end)
 const hit=r.pairs[i].hits.reduce((a,b)=>distance(a)<=distance(b)?a:b)
 openChange(r.events.indexOf(hit))
}

// Pair rows without interpolation and split at missing values, gaps and gear changes.
function pairSeries(points,base,other,gear,filter,changes){
 const intervals=[]
 for(let i=1;i<points.length;i++){
  const dt=points[i].t-points[i-1].t
  if(dt>0)intervals.push(dt)
 }
 intervals.sort((a,b)=>a-b)
 const dt=intervals[Math.floor(intervals.length/2)]||1
 const value=(p,k)=>typeof k==='string'?p.values[k]:p.values[k.actual]-p.values[k.reference]
 let prev=null,segment=0
 const data=[]
 for(const p of points){
  const x=value(p,base),y=value(p,other),g=gear?p.values[gear]:null
  if(!Number.isFinite(x)||!Number.isFinite(y)||(filter!=null&&g!==filter)){prev=null;continue}
  if(!prev||p.t<=prev.t||p.t-prev.t>=3*dt||g!==prev.g){
   segment++;prev=null
  }
  if(!changes||prev)data.push({x:changes?x-prev.x:x,y:changes?y-prev.y:y,t:p.t,segment})
  prev={x,y,t:p.t,g}
 }
 return data
}
function lagProfile(data){
 const scores=[]
 // Positive offset compares X now with Y later in the same segment.
 for(let shift=-10;shift<=10;shift++){
  let n=0,mx=0,my=0,xx=0,xy=0,yy=0,time=0
  for(let i=0;i<data.length;i++){
   const a=data[i],b=data[i+shift]
   if(!b||a.segment!==b.segment)continue
   const dx=a.x-mx,dy=b.y-my
   n++;mx+=dx/n;my+=dy/n;xx+=dx*(a.x-mx);yy+=dy*(b.y-my);xy+=dx*(b.y-my)
   time+=b.t-a.t
  }
  if(n>=Math.max(12,data.length*.7)&&xx>0&&yy>0)scores.push({shift,r:Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))),n,delay:time/n})
 }
 return scores.sort((a,b)=>Math.abs(b.r)-Math.abs(a.r)||Math.abs(a.shift)-Math.abs(b.shift))
}
if(typeof module!=='undefined')Object.assign(module.exports,{pairSeries,lagProfile})
function openScatter(){
 const keys=relationKeys()
 pop('Scatter and timing','<p>X · '+html(relationName(keys[0]))+'</p><label>Y · second signal<select id=scatterPID onchange="scatterPlot()">'+keys.slice(1).map((k,i)=>'<option value="'+(i+1)+'">'+html(relationName(k))+'</option>').join('')+'</select></label><div id=scatterBody></div>')
 scatterPlot()
}
function scatterPlot(){
 const keys=relationKeys(),xKey=keys[0],yKey=keys[+$('#scatterPID').value]
 const changes=$('#relMode').value==='changes',gear=$('#relGear')?.value
 const data=pairSeries(s.points,xKey,yKey,pidContext.gear,gear?+gear:null,changes)
 const panel=$('#scatterBody')
 if(!data.length){panel.textContent='No usable paired rows for this selection.';return}
 const scores=lagProfile(data),best=scores[0],zero=scores.find(v=>!v.shift)
 let lo=Infinity,hi=-Infinity,low=Infinity,high=-Infinity
 for(const p of data){
  lo=Math.min(lo,p.x);hi=Math.max(hi,p.x);low=Math.min(low,p.y);high=Math.max(high,p.y)
 }
 const caption=!best?'Lag unavailable. Use at least 12 paired rows with variation in both signals.':
 'Same row r '+zero.r.toFixed(3)+' · Strongest |r| at '+(best.shift>0?'Y later by ':best.shift<0?'Y earlier by ':'')+Math.abs(best.shift)+(Math.abs(best.shift)===1?' row':' rows')+(s.indexed||!best.shift?'':' (mean '+Math.abs(best.delay).toFixed(1)+' ms)')+' · r '+best.r.toFixed(3)+' · '+best.n+' pairs.'
 panel.innerHTML='<small>'+data.length+' pairs · '+(changes?'Changes between rows':'Readings')+(gear?' · Gear '+html(gear):'')+'</small><canvas aria-label="Paired samples scatter plot"></canvas><div id=pointValue></div>'+btn('Inspect this sample','', 'activity','primary scatterInspect')+'<p>'+caption+'</p><small>Tap a dot to see its source row. Timing checks up to 10 rows either way, using at least 70% of the pairs. Irregular scanning and common trends can create apparent delays. Verify against timestamps.</small>'
 const canvas=panel.querySelector('canvas'),w=canvas.clientWidth,h=canvas.clientHeight
 const g=plotContext(canvas,w,h)
 const X=v=>56+(w-79)*(hi===lo?.5:(v-lo)/(hi-lo)),Y=v=>23+(h-64)*(high===low?.5:(high-v)/(high-low))
 const tick=v=>Number(v.toPrecision(4))
 function show(p){
  g.clearRect(0,0,w,h);g.font='11px Arial';g.fillStyle='#aec6df';g.strokeStyle='#233854'
  for(let i=0;i<=4;i++){
   const a=lo+(hi-lo)*i/4,b=low+(high-low)*i/4
   g.beginPath()
   if(hi!==lo||i===0){g.moveTo(X(a),12);g.lineTo(X(a),h-32);g.textAlign=i===4?'right':'center';g.fillText(tick(a),X(a),h-12,45)}
   if(high!==low||i===0){g.moveTo(48,Y(b));g.lineTo(w-12,Y(b));g.textAlign='right';g.fillText(tick(b),44,Y(b)+3,42)}
   g.stroke()
  }
  g.fillStyle='#60ddeb99'
  for(const q of data)g.fillRect(X(q.x)-1.6,Y(q.y)-1.6,3.2,3.2)
  g.strokeStyle='#ffbf51';g.beginPath();g.arc(X(p.x),Y(p.y),6,0,Math.PI*2);g.stroke()
  $('#pointValue').textContent=matchPosition(p.t,s.indexed)+' · X '+matchNumber(p.x)+' · Y '+matchNumber(p.y)
  $('.scatterInspect').onclick=()=>{
   dialog.close();combineRelations(null,[xKey,yKey])
   cursor=p.t;draw()
  }
 }
 canvas.onclick=e=>{
  const box=canvas.getBoundingClientRect()
  const dist=p=>Math.hypot(X(p.x)-(e.clientX-box.left)*w/box.width,Y(p.y)-(e.clientY-box.top)*h/box.height)
  show(data.reduce((a,b)=>dist(a)<=dist(b)?a:b))
 }
 show(data[Math.floor(data.length/2)])
}
