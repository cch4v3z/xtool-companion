// Select a few related channels, then inspect only the selected group.
function readingPlans(keys,findings){
 const clean=k=>k.toLowerCase().replace(/[_-]+/g,' ')
 const command=/desired|target|request|command|specified|set ?point/
 const find=(re,exclude=command)=>keys.find(k=>re.test(clean(k))&&!exclude.test(clean(k)))
 const rpm=find(/engine (?:speed|rpm)|^rpm\b/),speed=find(/vehicle speed|^speed\b|^vss\b/),load=find(/engine load|calculated load|^load\b/)
 const gear=find(/current gear|actual gear|^gear\b/,/ratio|command|target|desired/)
 const slip=/\b(?:tcc|converter|lock ?up).*slip|slip.*(?:tcc|converter|lock ?up)/
 const actual=find(slip,/desired|target|request|command|specified|limit|threshold|error|status/)
 const desired=keys.find(k=>slip.test(clean(k))&&command.test(clean(k)))
 const lock=find(/tcc.*(?:command|duty|apply)|lock ?up.*(?:command|duty|status)/,/slip/)
 const plans=[]
 function add(title,pids,read,next,missing=[],mode='step'){
  const group=[...new Set(pids.filter(Boolean))].slice(0,3)
  if(group.length)plans.push({title,group,read,next,missing:missing.filter(Boolean),mode})
 }
 if(actual){
  add('Shudder · converter slip',[actual,desired,lock,gear,speed,rpm,load],
   'Start with actual slip. Look for repeated swings around the shudder while gear and lockup demand stay steady. A shift or commanded release can explain a spike.',
   'Repeat at similar speed, load and fluid temperature without the symptom. Check misfire counters over the same interval.',
   [!desired&&'desired TCC slip',!lock&&'lockup command',!gear&&'current gear',!speed&&'vehicle speed',!load&&'engine load'],'peak')
  if(speed||gear||load)add('Shudder · operating conditions',[actual,gear,speed,load],'Check whether the slip change starts during a shift or a speed change. Hold the cursor on the spike and read each value.','Compare with a steady interval in the same gear. Confirm lockup demand before interpreting slip.',[!lock&&'lockup command'],'peak')
 }
 for(const f of findings.filter(f=>f.title==='Command and response')){
  add('Target tracking · '+f.keys[0],[...f.keys,load||rpm],
   'Read the target first. Does the measured value catch up after the target settles? A short gap during a change can be normal.',
   'Verify both units and sensor definitions. Compare a sustained gap against a known-good run at similar load.',[!load&&'engine load'],'gap')
 }
 const misses=keys.filter(k=>/misfire/i.test(k)&&!/limit|threshold|enable|status/i.test(k))
 if(misses.length)add('Rough running · misfire counts',[misses[0],misses[1],rpm,load],
  'Look for a counter that increases as the engine runs rough. A high count that stays flat may be historical.',
  'Compare cylinders at similar RPM and load. Check for counter resets and confirm freeze-frame conditions.',[!rpm&&'engine RPM',!load&&'engine load'],'rise')
 const trims=keys.filter(k=>/stft|ltft|(?:short|long).*trim/i.test(k))
 const bank=k=>clean(k).match(/(?:bank\s*|b|stft|ltft)([12])/)?.[1]||'?'
 for(const b of new Set(trims.map(bank))){
  const list=trims.filter(k=>bank(k)===b),st=list.find(k=>/stft|short/i.test(k)),lt=list.find(k=>/ltft|long/i.test(k))
  add('Fuel trims · '+(b==='?'?'verify bank':'bank '+b),[st,lt,rpm,load],
   'In warm closed loop, positive trim means fuel is being added. Compare short-term corrections with the learned long-term trend for the same bank.',
   'Compare stable idle with steady higher RPM. A correction strongest at idle warrants checking for unmetered air. Confirm fuel system status first.',
   [!st&&'short-term trim',!lt&&'long-term trim',!rpm&&'engine RPM','fuel system status (verify closed loop)'],'peak')
 }
 const wheels=keys.filter(k=>/wheel.*speed|speed.*wheel|(?:fl|fr|rl|rr) speed/i.test(clean(k)))
 if(wheels.length)add('Wheel speed · dropouts',[...wheels,speed],'Look for one wheel dropping while the others remain steady on a straight section. Turns and tire size can cause differences.','Swap the third trace for any remaining wheel. Verify equal units and rule out missing samples.',[wheels.length<4&&'all four wheel speeds'])
 const air=find(/\bmaf\b|mass air|air flow/),map=find(/\bmap\b|manifold.*pressure/),throttle=find(/throttle.*(?:angle|position)|\btps\b/),pedal=find(/accelerator.*(?:position|pedal)|\bapp\b/)
 if(air||map)add('Airflow · engine demand',[air,map,throttle,rpm,load],'Look for repeatable changes in airflow or manifold pressure when demand rises. Compare timing and direction across the traces.','Check for a flat or intermittent response at comparable RPM and load. Verify the pressure reference and units.',[!throttle&&'throttle position',!rpm&&'engine RPM'])
 if(pedal||throttle)add('Hesitation · pedal response',[pedal,throttle,rpm,load],'Follow pedal movement, then throttle and RPM. Electronic throttle control can deliberately limit or delay opening.','Check commanded throttle and engine load before interpreting a delay.',[!pedal&&'accelerator pedal position',!throttle&&'actual throttle position',!rpm&&'engine RPM'])
 if((rpm||speed||load||gear)&&(!plans.length||[rpm,speed,load,gear].filter(Boolean).length>=2))add('Driving conditions',[rpm,speed,gear,load],'Check whether RPM changes with speed or gear. A downshift can raise RPM quickly.','Compare the same speed and gear on a normal run. For shudder, add actual and desired converter slip.',[!rpm&&'engine RPM',!speed&&'vehicle speed',!gear&&'current gear',!load&&'engine load'])
 if(!plans.length&&keys.length)add('Explore your signals',keys,'These labels have no recognized pairing. Check the parameter definitions and units in XTOOL. Use Parameters to choose a measured signal, its target and a load signal.','Mark the symptom and compare with a normal interval. A large step alone can be a sampling gap or a normal transition.')
 return plans.filter((p,i)=>!plans.slice(0,i).some(q=>JSON.stringify(q.group)===JSON.stringify(p.group)))
}
function guideWindow(points,plan){
 const [a,b]=plan.group
 let best=-Infinity,pick,previous,count=0,shared=0,from
 for(const p of points){
  const v=p.values[a],target=p.values[b]
  if(!Number.isFinite(v))continue
  count++
  if(plan.group.every(k=>Number.isFinite(p.values[k])))shared++
  let score=plan.mode==='gap'?Number.isFinite(target)?Math.abs(v-target):-Infinity:
   plan.mode==='peak'?Math.abs(v):previous?(plan.mode==='rise'?v-previous.values[a]:Math.abs(v-previous.values[a])):-Infinity
  if(score>best){best=score;pick=p;from=previous}
  previous=p
 }
 const label={gap:'Largest target gap',peak:'Largest absolute reading',step:'Largest change',rise:'Largest increase'}[plan.mode]
 return {pick:pick||previous,count,shared,from,label:best>0?label:'Review sample',best}
}
let guidePlans=[],guideFocus
function guidePanel(){
 guidePlans=readingPlans(parameters(),evidence)
 if(!guidePlans.length)return ''
 return card('<div id=guide>'+title('What should I graph?')+'<select aria-label="Choose a waveform guide" onchange="showGuide(+this.value)">'+guidePlans.map((p,i)=>'<option value="'+i+'">'+html(p.title)+'</option>').join('')+'</select><div id=lesson>'+lesson(0)+'</div></div>')
}
function showGuide(i){$('#lesson').innerHTML=lesson(i)}
function lesson(i){
 const plan=guidePlans[i],{pick,count,shared,label,from,best}=guideWindow(s.points,plan)
 if(!pick)return '<p>No numeric readings available.</p>'
 guideFocus={plan,t:pick.t}
 const names=plan.group.map((k,j)=>'<div><b>'+(j+1)+'</b> '+html(k)+'<strong>'+html(matchNumber(pick.values[k]))+'</strong></div>').join('')
 const sparse=shared<count&&plan.group.length>1
 const jump=from&&best>0&&['step','rise'].includes(plan.mode)?'<p>'+html(plan.group[0])+' moved from '+matchNumber(from.values[plan.group[0]])+' to '+matchNumber(pick.values[plan.group[0]])+' since '+matchPosition(from.t,s.indexed)+'.</p>':''
 return '<p>'+label+' · '+matchPosition(pick.t,s.indexed)+(s.demo?' · Demo':'')+'</p><div class=guideRows>'+names+'</div>'+jump+
 (count<2?'<p>Only one reading for the first signal. Record a longer interval to see a trend.</p>':'')+
 (sparse?'<p>Only '+shared+' of '+count+' rows with the first signal contain all selected values. A dash means missing. Avoid inferring timing from gaps.</p>':'')+
 (s.indexed?'<p>Sample order only. Record timestamps to measure delays.</p>':'')+
 '<p><b>What to watch</b> · '+html(plan.read)+'</p>'+btn('Graph these signals','graphGuide()','activity','primary')+
 '<details><summary>Next test in XTOOL</summary><p>'+html(plan.next)+'</p>'+(plan.missing.length?'<p><b>Also check</b> · '+html(plan.missing.join(', '))+'</p>':'')+'<p>Use a small set of live data parameters for faster sampling. Each trace has its own scale. Compare changes along the time axis and read the values at the cursor. A peak alone cannot identify the cause.</p></details>'
}
function graphGuide(){
 pause();selection=guideFocus.plan.group.slice();cursor=guideFocus.t
 range=s.indexed?0:30;zoomLevel=1
 const menu=$('select[aria-label="Time window"]')
 if(menu)menu.value=range
 const tool=$('.scopeTools')
 tool.innerHTML=icon('book-open')+'Guide'
 tool.onclick=explainCursor
 wideMode(true)
}
function explainCursor(){
 pause()
 const {plan}=guideFocus,p=nearest(cursor??s.end)
 const previous=s.points[s.points.indexOf(p)-1]
 const rows=plan.group.map((k,i)=>{
  const v=p.values[k],before=previous?.values[k]
  return '<div><b>'+(i+1)+'</b> '+html(k)+'<strong>'+(previous?matchNumber(before)+' → ':'')+matchNumber(v)+'</strong></div>'
 }).join('')
 const [a,b]=plan.group,delta=p.values[a]-p.values[b]
 const difference=plan.mode==='gap'&&Number.isFinite(delta)?'<p>Actual minus target · '+matchNumber(delta)+' in the recorded units</p>':''
 pop(html(plan.title),'<p>'+(previous?matchPosition(previous.t,s.indexed)+' → ':'')+matchPosition(p.t,s.indexed)+'</p><div class=guideRows>'+rows+'</div>'+difference+
 '<p><b>What to watch</b> · '+html(plan.read)+'</p><p><b>Next test</b> · '+html(plan.next)+'</p>'+
 '<p>These are the original guide signals at the nearest recorded sample. A dash means missing data.</p>'+btn('Back to graph','dialog.close()','activity','primary'))
}
