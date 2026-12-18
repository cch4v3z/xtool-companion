// Controlled English only. Reject anything we cannot translate completely.
function guideUnit(k=""){
 return labUnit(k)||k.match(/[([]([^()\[\]]+)[)\]]$/)?.[1]||''
}
function guideName(k){return k.replace(/\s*[(\[][^()\[\]]+[)\]]$/,'').trim()}
function guideParse(input,keys){
 const norm=s=>s.toLowerCase().replace(/[_\s]+/g,' ').trim()
 const aliases={slip:['tcc slip','converter slip'],desired:['desired tcc slip','target tcc slip'],gear:['gear'],rpm:['engine rpm','engine speed'],speed:['vehicle speed'],pressure:['line pressure'],fluid:['transmission temperature','atf temperature']}
 function pid(text){
  const name=norm(text)
  let hits=keys.filter(k=>norm(k)===name)
  if(!hits.length)hits=keys.filter(k=>norm(guideName(k))===name)
  if(!hits.length)for(const [role,names] of Object.entries(aliases))if(names.includes(name))hits=keys.filter(k=>labMap([k])[role]===k)
  if(hits.length!==1)throw Error('Choose an exact recorded PID for “'+text+'”. '+(hits.length?'Several match.':'No unique match.'))
  return hits[0]
 }
 function unit(k,u){
  if(u&&norm(u)!==norm(guideUnit(k)))throw Error('Unit mismatch for '+k+'. Enter the value in its recorded unit.')
 }
 let text=input.trim().replace(/[.]$/,'').replace(/−/g,'-').replace(/\s+/g,' ')
 text=text.replace(/,?\s*(?:flag|alert)(?: me)?(?: the event)? if it persists for /i,' for ').replace(/\b(one|two|three|four|five) seconds?$/i,(_,n)=>({one:1,two:2,three:3,four:4,five:5})[n.toLowerCase()]+' seconds')
 text=text.replace(/\.\s*for /i,' for ')
 const lead=text.match(/^when (.+),\s*(.+? (?:should|must|shall) .+)$/i)
 if(lead){
  const guard=lead[1].replace(/(?:the )?transmission is in (first|second|third|fourth|fifth|sixth|seventh|eighth) gear/i,(_,n)=>'Gear is '+('first second third fourth fifth sixth seventh eighth'.split(' ').indexOf(n.toLowerCase())+1)).replace(/,\s*(and )?/gi,' and ').replace(/ is (above|below|at least|at most) /gi,' $1 ')
  text=lead[2].replace(/ for ([\d.]+) (seconds?|ms)$/i,' when '+guard+' for $1 $2')
  if(!/ when /i.test(text))text+=' when '+guard
 }
 text=text.replace(/should follow (.+?) within ([\d.]+) (\S+)/i,'should be within $2 $3 of $1')
 const time=text.match(/\s+for (\d+(?:\.\d+)?)\s*(milliseconds?|ms|seconds?|sec|s)$/i)
 const duration=time?Math.round(+time[1]*(/^m/i.test(time[2])?1:1000)):0
 if(time)text=text.slice(0,-time[0].length)
 const pieces=text.split(/\s+(?:when|while|if)\s+/i)
 if(pieces.length>2||!text)throw Error('Enter one expectation followed by optional “when” conditions.')
 const clause=pieces[0].replace(/\s+(?:should|must|shall)(?:\s+(?:stay|be|remain))?\s+/i,' ').replace(/\s+(?:stays?|remains?)\s+/i,' ')
 const guards=[]
 let result
 const gap=clause.match(/^(.+?) within (\d+(?:\.\d+)?)\s*([^ ]*) of (.+)$/i)
 const band=clause.match(/^(.+?) between (-?\d+(?:\.\d+)?) (?:and|to) (-?\d+(?:\.\d+)?)\s*(\S*)$/i)
 const single=clause.match(/^(.+?) (below|above|at most|at least|under|over|<=|>=|<|>) (-?\d+(?:\.\d+)?)\s*(\S*)$/i)
 if(gap){
  const key=pid(gap[1]),other=pid(gap[4]);unit(key,gap[3])
  result={key,other,kind:'gap',limit:+gap[2]}
 }else if(band){
  const key=pid(band[1]);unit(key,band[4])
  result={key,kind:'band',low:+band[2],limit:+band[3]}
 }else if(single){
  const key=pid(single[1]);unit(key,single[4])
  const kind=({'at most':'max','<=':'max','at least':'min','>=':'min',below:'below',under:'below','<':'below',above:'above',over:'above','>':'above'})[norm(single[2])]
  result={key,kind,limit:+single[3]}
 }else throw Error('Try “TCC Slip should be at most 50 rpm when Gear is 5 for 1 second”. Use exact PID names and numeric limits.')
 if(pieces[1])for(const part of pieces[1].split(/\s+and\s+/i)){
  const match=part.match(/^(.+?) (is|equals|above|below|at least|at most|>=|<=|>|<|=|==) (-?\d+(?:\.\d+)?)\s*(\S*)$/i)
  if(!match)throw Error('I could not interpret “'+part+'”. Use a numeric condition like “Gear is 5”.')
  const key=pid(match[1]);unit(key,match[4])
  const op=({is:'==',equals:'==','=':'==',above:'>',below:'<','at least':'>=','at most':'<='})[norm(match[2])]||match[2]
  guards.push({key,op,value:+match[3]})
 }
 return {...result,duration,guards}
}
const guideKinds={band:'Inside a range',gap:'Follow a target',max:'At most (≤)',min:'At least (≥)',below:'Below (<)',above:'Above (>)'}
function guideConfig(d){
 if(!d.key||!Number.isFinite(d.limit)||!Number.isFinite(d.duration)||d.duration<0)throw Error('Choose a PID, enter a limit and set a nonnegative duration.')
 if(d.kind==='gap'&&(!d.other||d.other===d.key||!guideUnit(d.key)||guideUnit(d.key)!==guideUnit(d.other)||d.limit<0))throw Error('Choose different signals with matching recorded units and a nonnegative gap.')
 if(d.kind==='band'&&(!Number.isFinite(d.low)||d.low>d.limit))throw Error('Enter an ordered minimum and maximum.')
 if(d.guards.some(g=>!g.key||!Number.isFinite(g.value)))throw Error('Complete or remove each operating condition.')
 const guard=d.guards.map(g=>({pid:g.key,mode:'value',op:g.op,limit:g.value,margin:0}))
 const c={pid:d.key,other:d.other,mode:d.kind==='gap'?'gap':'value',margin:0,limit:d.limit,op:({gap:'>',max:'>',min:'<',below:'>=',above:'<=',band:'>'})[d.kind]}
 const groups=[[...guard,c]]
 if(d.kind==='band')groups.push([...guard,{...c,limit:d.low,op:'<'}])
 return {name:d.name||guideName(d.key)+' outside expectation',id:Date.now(),enabled:true,once:false,samples:1,duration:d.duration,cooldown:0,groups,expectation:d}
}
function guideSummary(d){
 const u=guideUnit(d.key)
 const condition=d.guards.map(g=>g.key+' '+g.op+' '+g.value).join(' and ')
 const value=d.kind==='band'?'between '+d.low+' and '+d.limit+' '+u:d.kind==='gap'?'within '+d.limit+' '+u+' of '+d.other:guideKinds[d.kind]+' '+d.limit+' '+u
 return (condition?'When '+condition+', ':'')+d.key+' should stay '+value+'. Flag '+(d.duration?'after '+d.duration+' ms continuously outside this expectation.':'on the first violation.')
}
let guideDraft,guideSerial=0
function guideEdit(i){
 const old=s.guided[i],d=old.expectation
 guidedOpen()
 guideDraft.old=old
 $('#guideTitle').value=d.name||''
 $('#guideSource').value=d.source||''
 $('#guidePage').value=d.page||''
 $('#specPick').open=!!d.source
 guideFill(d)
 $('#interpretNote').textContent='The current rule stays active until you confirm. Earlier flags keep the original limits.'
 $('#guideBuild button.space').textContent='Replace for new readings'
}
function guidedOpen(){
 if(dialog.open)dialog.close()
 pause()
 const keys=parameters(),m=labMap(keys)
 guideDraft={keys,m,session:s}
 pop('Guided rule','<div id=guideBuild><p>Use a recorded numeric PID. This check applies only to '+html(s.name)+'.</p>'+
 '<div class=guideOptions>'+[['activity','Limit','max'],['sliders-horizontal','Range','band'],['git-compare','Target gap','gap']].map(([ic,n,k])=>btn(n,"guidePreset('"+k+"')",ic)).join('')+'</div>'+
 '<label>Describe the expected behavior<textarea id=expectText placeholder="TCC Slip should be at most 50 rpm when Gear is 5 for 1 second"></textarea></label>'+
 '<div class="flex wrap">'+btn('Dictate','speechStart(&quot;rule&quot;)','radio')+btn('Interpret','guideInterpret()','scan-search','primary')+btn('Example','guideExample()','book-open')+btn('Watch rule','ruleMovie()','play')+'</div><p id=interpretNote role=status></p>'+
 '<details id=specPick><summary>Use factory information</summary><p>Only use specifications for the vehicle and test conditions. Check units, engine temperature and gear.</p>'+
 (s.specs||[]).map((q,i)=>btn(html(q.component+' · '+q.pid),'guideImport('+i+')','book-open')).join('')+
 field('Service manual or source','guideSource')+field('Page / section','guidePage')+'<label><input id=guideVerified type=checkbox> I verified the source, units and applicability.</label></details>'+
 '<h3>1 · Review the expected waveform</h3>'+pick('Measured PID','guidePid',keys,m.slip||keys[0])+
 '<label>Expected behavior<select id=guideKind>'+Object.entries(guideKinds).map(([k,n])=>'<option value="'+k+'">'+n+'</option>').join('')+'</select></label>'+
 '<div id=guideTarget>'+pick('Reference PID','guideOther',['',...keys],m.desired)+'</div><div class=assistPair><div id=guideLowBox>'+field('Minimum','guideLow','','number')+'</div><div>'+field('<span id=limitLabel>Limit</span>','guideLimit','','number')+'</div></div>'+
 '<h3>2 · When should it apply?</h3><div id=guideWhen></div>'+btn('Add operating condition','guideGuard();guideRefresh()','plus')+
 field('Time outside expectation (ms)','guideDuration',0,'number')+'<div class="flex wrap">'+[0,500,1000,2000].map(n=>btn(n?n/1000+' s':'Immediate','guideTime('+n+')')).join('')+'</div>'+
 '<h3>3 · Preview before enabling</h3>'+field('Flag name (optional)','guideTitle')+'<p id=guideRead></p><canvas id=guidePlot hidden></canvas><div id=guideCount></div><p id=guideCheck></p><label><input type=checkbox id=guideConfirm> I checked the interpreted conditions and units.</label>'+btn(recording?'Enable for this test':'Apply to this session','guideEnable()','check','primary space')+'<p id=guideError role=alert></p></div>')
 const root=$('#guideBuild')
 root.oninput=e=>{
  if(e.target.id==='guideConfirm')return
  if(e.target.id==='expectText'){guideDraft.pending=true;$('#guideConfirm').checked=false;$('#interpretNote').textContent='Tap Interpret before applying.';return}
  if(e.target.id!=='guideVerified')$('#guideVerified').checked=false
  guideRefresh()
 }
 guidePreset('max')
 if(!keys.length)$('#interpretNote').textContent='Capture numeric readings or import a CSV first. The animation works without data.'
}
function guideTime(ms){$('#guideDuration').value=ms;guideRefresh()}
function guidePreset(kind){
 $('#guideVerified').checked=false
 $('#guideKind').value=kind
 const {m,keys}=guideDraft
 if(kind==='gap'){
  let a=m.slip,b=m.desired
  if(!b){a=keys.find(k=>/actual.*pressure/i.test(k));b=keys.find(k=>/desired.*pressure/i.test(k))}
  if(a&&b){$('#guidePid').value=a;$('#guideOther').value=b}
 }
 $('#guideLimit').value='';$('#guideLow').value=''
 guideRefresh()
}
function guideGuard(g={}){
 const id=guideSerial++
 $('#guideWhen').insertAdjacentHTML('beforeend','<div class=gGate data-num="'+id+'">'+pick('Only when','guardPID'+id,guideDraft.keys,g.key||guideDraft.m.gear)+pick('Operator','guardOp'+id,['==','>','>=','<','<='],g.op)+field('Value','guardNum'+id,g.value??'','number')+btn('Remove','this.parentNode.remove();guideRefresh()','x','link')+'</div>')
}
function guideFill(d){
 $('#guidePid').value=d.key;$('#guideOther').value=d.other||'';$('#guideKind').value=d.kind
 $('#guideLimit').value=d.limit;$('#guideLow').value=d.low??'';$('#guideDuration').value=d.duration
 $('#guideWhen').innerHTML='';d.guards.forEach(guideGuard)
 guideDraft.pending=false;guideRefresh()
}
function guideExample(){
 $('#guideSource').value=$('#guidePage').value=''
 const {m,keys}=guideDraft
 if(!keys.length)return ruleMovie()
 const k=m.slip||keys[0]
 $('#expectText').value=k+' should be '+(m.slip&&m.desired?'within 50 '+guideUnit(k)+' of '+m.desired:'at most 50 '+guideUnit(k))+(m.gear?' when '+m.gear+' is '+(s.points.find(p=>Number.isFinite(p.values[m.gear]))?.values[m.gear]??5):'')+' for 1 second'
 guideInterpret()
 $('#interpretNote').textContent='Illustrative values only. Replace with the correct limits and gear.'
}
function guideInterpret(){
 $('#guideVerified').checked=false
 guideDraft.pending=true;$('#guideConfirm').checked=false
 try{
  const d=guideParse(val('expectText'),guideDraft.keys)
  guideConfig(d);guideFill(d)
  $('#interpretNote').textContent='Translated. Check the PID names, units and trigger timing below.'
 }catch(e){$('#interpretNote').textContent=e.message+' Edit the text or clear it for manual setup.'}
}
function guideImport(i){
 const q=s.specs[i]
 $('#guideSource').value=q.source||'';$('#guidePage').value=q.page||'';$('#guideVerified').checked=false
 $('#expectText').value=''
 guideFill({key:q.pid,kind:'band',low:q.min,limit:q.max,duration:0,guards:q.condition?[{key:q.condition,op:'>=',value:q.low},{key:q.condition,op:'<=',value:q.high}]:[]})
 $('#interpretNote').textContent='Manual condition notes · '+q.conditions+' · Units '+q.units+'. Add all required operating conditions before applying.'
 if(q.units&&q.units.toLowerCase()!==guideUnit(q.pid).toLowerCase()){$('#guideLimit').value='';guideRefresh();$('#interpretNote').textContent+=' Unit mismatch. Convert limits before use.'}
}
function guideRead(){
 const n=id=>$('#'+id).valueAsNumber
 const d={key:val('guidePid'),kind:val('guideKind'),low:n('guideLow'),limit:n('guideLimit'),other:val('guideOther'),duration:n('guideDuration'),name:val('guideTitle'),source:val('guideSource'),page:val('guidePage'),verified:$('#guideVerified').checked,guards:Array.from(document.querySelectorAll('.gGate'),el=>{
  const id=el.dataset.num
  return {key:val('guardPID'+id),op:val('guardOp'+id),value:n('guardNum'+id)}
 })}
 if(s.indexed&&d.duration)throw Error('Untimed data supports immediate checks only.')
 return guideConfig(d)
}
function guideMeasure(d,p){
 const v=p.values[d.key]
 return d.kind==='gap'?Math.abs(v-p.values[d.other]):v
}
function guideEligible(d,p){
 return Number.isFinite(guideMeasure(d,p))&&d.guards.every(g=>{
  const a=p.values[g.key],b=g.value
  return Number.isFinite(a)&&({'==':a===b,'>':a>b,'<':a<b,'>=':a>=b,'<=':a<=b})[g.op]
 })
}
function guideScan(config,points){
 const state={},hits=[],d=config.expectation
 let eligible=0
 points.forEach((p,i)=>{
  if(p.breakBefore){state.count=0;state.active=false}
  if(guideEligible(d,p))eligible++
  if(ruleStep(config,state,p,s.indexed))hits.push(i)
 })
 return {eligible,hits,state}
}
function guideDraw(c,config,points,hits){
 if(!points.length){c.hidden=true;return}
 c.hidden=false
 const w=c.clientWidth,h=c.clientHeight,g=plotContext(c,w,h),d=config.expectation
 const values=points.map(p=>guideMeasure(d,p))
 let lo=d.limit,hi=d.limit
 if(d.kind==='band')lo=d.low
 for(const v of values)if(Number.isFinite(v)){lo=Math.min(lo,v);hi=Math.max(hi,v)}
 const span=hi-lo||1
 const x=i=>12+(w-24)*(points[i].t-points[0].t)/(points.at(-1).t-points[0].t||1)
 const y=v=>h-30-(h-67)*(v-lo)/span
 g.fillStyle='#10233e';g.fillRect(0,0,w,h)
 g.fillStyle='#205148'
 const top=['min','above'].includes(d.kind)?25:y(d.limit),bottom=d.kind==='band'?y(d.low):['min','above'].includes(d.kind)?y(d.limit):h-16
 g.fillRect(10,top,w-20,bottom-top)
 g.strokeStyle='#ffbd68';g.lineWidth=1.4;g.setLineDash([6,5])
 for(const v of d.kind==='band'?[d.low,d.limit]:[d.limit]){g.beginPath();g.moveTo(10,y(v));g.lineTo(w-10,y(v));g.stroke()}
 g.setLineDash([])
 g.font='12px Arial';g.fillStyle='#d7eeff'
 g.fillText((d.kind==='gap'?'Absolute gap':'Measured')+' · '+guideUnit(d.key)+'    '+(d.kind==='band'?d.low+' – ':'')+d.limit,12,17,w-24)
 let previous=false
 values.forEach((v,i)=>{
  if(Number.isFinite(v)){
   g.strokeStyle=g.fillStyle=guideEligible(d,points[i])?'#51dfff':'#8493a7'
   if(previous&&!points[i].breakBefore){g.beginPath();g.moveTo(x(i-1),y(values[i-1]));g.lineTo(x(i),y(v));g.stroke()}
   else g.fillRect(x(i)-1,y(v)-1,3,3)
  }
  previous=Number.isFinite(v)
 })
 g.fillStyle='#ff7f70'
 for(const i of hits){g.fillRect(x(i),25,1,h-40);g.beginPath();g.arc(x(i),y(values[i]),5,0,7);g.fill()}
}
function guideRefresh(){
 $('#guideConfirm').checked=false
 const kind=val('guideKind')
 $('#guideTarget').hidden=kind!=='gap';$('#guideLowBox').parentElement.firstElementChild.hidden=kind!=='band'
 $('#guideLowBox').parentElement.style.gridTemplateColumns=kind==='band'?'1fr 1fr':'1fr'
 $('#limitLabel').textContent=(kind==='gap'?'Maximum absolute gap':kind==='band'?'Maximum':'Limit')+' · '+(guideUnit(val('guidePid'))||'recorded value')
 $('#guidePlot').hidden=true;$('#guideCount').textContent='';$('#guideCheck').textContent='';$('#guideError').textContent=''
 try{
  const config=guideRead(),d=config.expectation
  $('#guideRead').textContent=guideSummary(d)
  const {eligible,hits}=guideScan(config,s.points)
  guideDraw($('#guidePlot'),config,s.points,hits)
  $('#guideCount').textContent=eligible+' eligible samples · '+hits.length+' flags in this recording'
  $('#guideCheck').textContent=eligible?'Green is the expected band. Gray samples are outside the operating conditions. Red marks show triggers.':'No eligible readings. Verify the selected PIDs and operating conditions.'
 }catch(e){$('#guideRead').textContent=e.message}
}
function guideEnable(){
 try{
  if(guideDraft.session!==s)throw Error('Reopen for the current session.')
  if(guideDraft.pending&&val('expectText'))throw Error('Interpret your sentence or clear it before using the fields.')
  const c=guideRead(),d=c.expectation
  if(d.verified&&(!d.source||!d.page))throw Error('Enter the source and page before marking verified.')
  if(!$('#guideConfirm').checked)throw Error('Check the interpreted rule and units before enabling.')
  c.start=recording?elapsed():null
  c.state={}
  const old=guideDraft.old
  if(old){
   if(!recording||old.completed||!old.enabled)throw Error('Test changed. Reopen the rule.')
   old.end=c.start;old.completed=true;old.enabled=false
   c.replaces=old.id
  }
  ;(s.guided||=[]).push(c)
  if(!recording){
   for(const i of guideScan(c,s.points).hits)appendRuleEvent(c,s.points[i])
   c.completed=true
  }
  dialog.close();save()
  if(recording){render();notify('Monitoring new readings for '+c.name)}
  else go(2)
 }catch(e){$('#guideError').textContent=e.message}
}
function guidedStep(p){
 if(!recording)return
 const updates=[]
 for(const c of s.guided||[]){
  if(!c.enabled||c.completed||p.t<c.start)continue
  if(p.breakBefore)c.state={}
  const hit=ruleStep(c,c.state,p,s.indexed)
  const state=!guideEligible(c.expectation,p)?'Waiting':c.state.active?'Flagged':c.state.count?'Timing':'In range'
  updates.push(state+' · '+c.name)
  if(hit)appendRuleEvent(c,p)
 }
 if(live)live.guidance=updates.join(' / ')
}
function guideDisable(i){
 s.guided[i].end=elapsed();s.guided[i].completed=true;s.guided[i].enabled=false
 if(live)live.guidance=''
 save();render()
}
function guidedReport(){
 if(!s.guided?.length)return ''
 return card(title('Expected behavior')+s.guided.map((c,i)=>{
  const d=c.expectation,flags=s.events.map((e,j)=>({...e,j})).filter(e=>e.ruleId===c.id)
  const span=c.start==null?'Session scan':(c.completed?'Archived':'Monitoring')+' · '+(c.start/1000).toFixed(1)+' s'+(c.end!=null?' – '+(c.end/1000).toFixed(1)+' s':'')
  return '<article><small>'+span+'</small><h3>'+html(c.name)+'</h3><p>'+html(guideSummary(d))+'</p><p>'+html(d.verified?'User verified · '+d.source+' '+d.page:d.source?'Unverified · '+d.source:'User expectation · no verified specification')+'</p><div class="flex wrap">'+(recording&&c.enabled&&!c.completed?btn('Edit condition','guideEdit('+i+')','sliders-horizontal')+btn('Disable','guideDisable('+i+')'):'')+btn('Inspect evidence · '+flags.length,'guideEvidence('+i+')','scan-search')+'</div></article>'
 }).join(''))
}
function guideEvidence(i){
 const c=s.guided[i],d=c.expectation,events=s.events.filter(e=>e.ruleId===c.id)
 const pts=s.points.filter(p=>p.t>=(c.start??0)&&(!c.end||p.t<=c.end))
 const {eligible,hits}=guideScan(c,pts)
 const ev=events[0],keys=[...new Set(pts.flatMap(p=>Object.keys(p.values)))]
 const plan=assistPlan([d.key,...keys])
 const changes=ev?traceSymptom({...s,points:pts},ev).slice(0,5):[]
 const roles=labMap(keys)
 let clue='Check the measurement against an independent source, then compare it with the command under the same load.'
 if(d.key===roles.slip){
  const command=roles.lock&&ev?.values?.[roles.lock]
  clue='Check TCC apply status, gear changes and brake input first. If lockup was requested, compare pressure response and shaft speeds before suspecting converter slip.'+(Number.isFinite(command)?' Recorded '+roles.lock+' = '+command+'. Verify the command convention.':' Apply status is unconfirmed.')
 }else if(/pressure/i.test(d.key))clue='Compare the pressure command and measured response. Check supply and sensor accuracy before interpreting a persistent shortfall as hydraulic.'
 else if(/wheel.*speed/i.test(d.key))clue='Compare all four wheels on a straight section. Check tire size and sensor dropout before suspecting an ABS fault.'
 pop('Evidence review','<p>'+html(guideSummary(d))+'</p><canvas id=guidePlot></canvas><p>'+eligible+' eligible samples · '+events.length+' saved flags</p>'+
 (ev?'<h3 class=space>First flag · '+html(matchPosition(ev.t,s.indexed))+'</h3><p>'+html(d.key)+' = '+matchNumber(ev.values[d.key])+(d.kind==='gap'?' · '+html(d.other)+' = '+matchNumber(ev.values[d.other])+' · gap '+matchNumber(guideMeasure(d,ev)):'')+'</p>'+title('Changes near the flag')+(changes.map(r=>'<p>'+html(r.key)+' · '+matchNumber(r.offset)+(s.indexed?' sample steps':' ms')+' · '+matchNumber(r.center)+' → '+matchNumber(r.peak)+'</p>').join('')||'<p>Insufficient evidence to order the changes.</p>')+'<p>'+html(clue)+'</p>':'<p>No recorded violation. Check coverage before ruling anything out.</p>')+
 '<p>'+html(plan.why)+'</p>'+(plan.missing.length?'<p>Also capture '+html(plan.missing.join(', '))+'</p>':'')+'<p>Timing alone cannot establish a cause. Confirm with service tests.</p>'+events.slice(0,12).map(e=>btn('Inspect '+html(matchPosition(e.t,s.indexed)),'dialog.close();detail('+s.events.indexOf(e)+')','flag','space')).join(''))
 guideDraw($('#guidePlot'),c,pts,hits)
}
function guidedEntry(){
 return '<div class=ruleStart>'+btn('Describe a rule','guidedOpen()','message-square','primary')+btn('Waveform example','ruleMovie()','play')+'</div>'
}
function ruleMovie(){
 if($('#tutorial'))lessonSeek(lessonState.time,false)
 const modal=document.createElement('dialog')
 modal.id='ruleWalk'
 modal.innerHTML=row(title('Rule Builder · Interactive example'),btn('Close','this.closest(&quot;dialog&quot;).close()','x','link'))+'<iframe title="TCC slip rule simulation"></iframe>'
 document.body.append(modal)
 modal.onclose=()=>modal.remove()
 modal.querySelector('iframe').srcdoc=ruleWalkContent
 modal.showModal()
}
const ruleWalkContent="<!doctype html><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta charset=utf-8><title>Rule Builder \u2022 TCC slip</title>\n<style>\nbody{background:#050e1b;color:white;font:16px system-ui;margin:0 auto;width:min(100%,660px,66vh)}canvas{width:100%;display:block}section{padding:10px;display:grid;grid-template-columns:auto 1fr;gap:9px;align-items:center}button,select{color:white;background:#1d4376;border:none;border-radius:9px;padding:10px;font:inherit}input{width:97%;accent-color:#54dbff}label{font-size:14px}\n@media(max-height:490px) and (min-width:530px){body{display:flex;align-items:center;width:100%}canvas{width:75vh}section{flex:1;grid-template-columns:auto minmax(0,1fr)}select{min-width:0}}\n</style>\n<canvas width=1080 height=1350></canvas>\n<section><button id=play>Pause</button><input id=seek type=range min=0 max=36 step=\".01\" value=0 aria-label=\"Playback position\">\n<label for=limit>Gap above</label><select id=limit><option>25 rpm</option><option selected>50 rpm</option><option>100 rpm</option><option>125 rpm</option></select>\n<label for=hold>Duration</label><select id=hold><option>0 ms</option><option>200 ms</option><option selected>1000 ms</option><option>2000 ms</option><option>3000 ms</option></select></section>\n<script>\nfunction ruleStep(config,state,p,indexed=false){\n const prev=state.previous\n state.previous=p\n const dt=prev?p.t-prev.t:0\n if(dt>4000&&!indexed||dt<0){state.count=0;state.active=false}\n function check(c){\n  let value=p.values[c.pid]\n  if(c.op==='contains')return String(p.labels?.[c.pid]??value??'').toLowerCase().includes(String(c.limit).toLowerCase())\n  if(!Number.isFinite(value))return false\n  if(c.mode==='rate'){\n   if(indexed||dt<=0||dt>4000)return false\n   value=(value-prev.values[c.pid])*1000/dt\n  }\n  if(c.mode==='gap')value=Math.abs(value-p.values[c.other])\n  if(!Number.isFinite(value))return false\n  const margin=state.active?c.margin||0:0,n=+c.limit\n  return {'>':value>n-margin,'>=':value>=n-margin,'<':value<n+margin,'<=':value<=n+margin,'==':value===n,'!=':value!==n}[c.op]\n }\n const hit=config.groups.some(group=>group.length&&group.every(check))\n if(!hit){state.active=false;state.count=0;return false}\n if(!state.count)state.start=p.t\n state.count=(state.count||0)+1\n if(state.active||config.once&&state.fired!=null||state.count<config.samples)return false\n if(indexed&&(config.duration||config.cooldown))return false\n if(p.t-state.start<config.duration||p.t-(state.fired??-Infinity)<config.cooldown)return false\n state.active=true;state.fired=p.t;return true\n}\nconst rows=[[0,19,15],[100,20,15],[200,22,16],[300,22,16],[400,21,16],[500,19,16],[600,19,17],[700,19,17],[800,20,17],[900,21,17],[1000,22,17],[1100,23,17],[1200,23,17],[1300,22,17],[1400,20,17],[1500,19,17],[1600,19,17],[1700,20,16],[1800,27,16],[1900,43,16],[2000,70,16],[2100,99,15],[2200,112,15],[2300,97,15],[2400,65,14],[2500,38,14],[2600,24,14],[2700,20,14],[2800,19,13],[2900,19,13],[3000,19,13],[3100,18,13],[3200,16,13],[3300,15,13],[3400,15,13],[3500,16,13],[3600,17,13],[3700,18,13],[3800,19,13],[3900,20,14],[4000,19,14],[4100,17,14],[4200,16,14],[4300,17,15],[4400,18,15],[4500,19,15],[4600,21,16],[4700,22,16],[4800,22,16],[4900,58,16],[5000,119,17],[5100,110,17],[5200,101,17],[5300,98,17],[5400,100,17],[5500,107,17],[5600,113,17],[5700,116,17],[5800,115,17],[5900,110,17],[6000,106,17],[6100,105,16],[6200,110,16],[6300,117,16],[6400,123,16],[6500,123,15],[6600,117,15],[6700,107,15],[6800,98,14],[6900,94,14],[7000,96,14],[7100,103,14],[7200,109,13],[7300,113,13],[7400,111,13],[7500,107,13],[7600,103,13],[7700,53,13],[7800,15,13],[7900,15,13],[8000,16,13],[8100,17,13],[8200,19,13],[8300,20,14],[8400,20,14],[8500,18,14],[8600,17,14],[8700,17,15],[8800,17,15],[8900,18,15],[9000,20,16],[9100,22,16],[9200,22,16],[9300,22,16],[9400,21,17],[9500,20,17],[9600,19,17],[9700,19,17],[9800,20,17],[9900,21,17],[10000,23,17]]\nconst g=document.querySelector('canvas').getContext('2d'),white='#f4f8ff',muted='#a4b9d3',blue='#56defc',mint='#62efb1',amber='#ffbe64',red='#ff846f',panel='#10223b'\nfunction rect(x,y,w,h,r,c){g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}\nfunction line(x,y,a,b,c,width=2){g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()}\nfunction label(s,x,y,size,c=white,bold=600,align='left',max=980){g.fillStyle=c;g.font=bold+' '+size+'px Arial,sans-serif';g.textAlign=align;g.fillText(s,x,y,max)}\nfunction dot(x,y,r,c){g.beginPath();g.fillStyle=c;g.arc(x,y,r,0,Math.PI*2);g.fill()}\nfunction tap(x,y,t){if(t<0||t>1)return;g.save();g.globalAlpha=Math.min(1,(1-t)*5);dot(x,y,21+40*t,'#77c8ff44');dot(x,y,21,'white');dot(x,y,13,'#246aff');g.restore()}\nconst x=i=>127+i*8.7,y=v=>720-v*2.8\nlet gap,ms,events,history\nfunction compute(){\n gap=parseInt(limit.value);ms=parseInt(hold.value);events=[];history=[]\n const state={},config={groups:[[{mode:'gap',op:'>',pid:'a',other:'b',limit:gap,margin:0}]],duration:ms,samples:1,cooldown:0}\n for(const [t,a,b] of rows){\n const fire=ruleStep(config,state,{t,values:{a,b}})\n if(fire)events.push(t/100)\n history.push({count:state.count,duration:state.count?t-state.start:0,active:state.active,start:state.start,fire})\n }\n}\nfunction draw(t){\n const step=Math.min(7,Math.floor(t/4)),stage=t<16?step:t<22?4:t<26?5:t<32?6:7\n const sample=Math.max(0,Math.min(100,(t-16)*6.25)),i=Math.floor(sample),[time,a,b]=rows[i],v=a-b,H=history[i],replay=t>=16\n const titles=['Name your event','Pair the two signals','Set the gap limit','Require persistence','Watch the short spike','Time the larger gap','Check the trigger','Review the timeline']\n const clock=s=>(s/10).toFixed(1)+' s'\n rect(0,0,1080,1350,0,'#071428')\n rect(46,43,68,62,16,'#2166ff')\n g.lineJoin='round';g.lineCap='round'\n for(const [p,q,r,s] of [[56,76,68,76],[68,76,75,56],[75,56,84,92],[84,92,91,72],[91,72,104,72]])line(p,q,r,s,white,5)\n label('XTOOL  /  RULE BUILDER',139,85,34,white,700)\n label('SIMULATION',1032,84,26,blue,700,'right')\n for(let j=0;j<8;j++)rect(48+124*j,137,112,8,4,j<stage?mint:j===stage?blue:'#213651')\n label(String(stage+1).padStart(2,'0'),49,222,53,blue,700)\n label(titles[stage],143,222,56,white,700)\n rect(43,264,994,555,32,panel)\n for(const [n,s,c] of [[91,'Actual slip',blue],[390,'Desired slip',mint],[720,'Gap limit',amber]]){\n  if(n===720&&stage<2)continue\n  line(n,322,n+42,322,c,6);label(s,n+57,332,31,c)\n }\n for(let val=0;val<=120;val+=30){\n  line(127,y(val),997,y(val),'#263e5e');label(val,104,y(val)+10,25,muted,500,'right')\n }\n label('rpm',77,375,23,muted,500,'center')\n for(let j=0;j<=100;j+=20){line(x(j),365,x(j),720,'#263e5e');label(j/10+' s',x(j),770,26,muted,500,'center')}\n function trace(f,c,width,end,dashed=false){\n  g.beginPath();g.setLineDash(dashed?[12,10]:[])\n  for(let j=0;j<=end;j++)g.lineTo(x(j),y(f(rows[j])))\n  g.strokeStyle=c;g.lineWidth=width;g.stroke();g.setLineDash([])\n }\n if(stage>=2)trace(r=>r[2]+gap,amber,3,100,true)\n if(replay)for(let j=0;j<=i;j++)if(history[j].count)rect(x(j)-4.4,366,8.9,354,0,history[j].active?'#ff826322':'#ffbf5619')\n const end=replay?i:Math.min(100,t*50)\n for(const [k,c,w] of [[2,mint,4],[1,blue,6]]){\n  if(replay)trace(r=>r[k],c+'39',w,100)\n  g.shadowBlur=10;g.shadowColor=c+'52';trace(r=>r[k],c,w,end);g.shadowBlur=0\n }\n if(replay){\n  if(t<32){line(x(i),365,x(i),720,'#d3e9ff99',2);dot(x(i),y(a),10,blue);dot(x(i),y(b),8,mint)}\n  for(const j of events)if(j<=i){\n   line(x(j),372,x(j),720,red,4)\n   rect(x(j)-68,351,136,45,11,red);label(clock(j),x(j),384,29,'#1d1622',750,'center')\n   dot(x(j),y(rows[j][1]),11,white);dot(x(j),y(rows[j][1]),7,red)\n  }\n }\n rect(43,849,994,302,28,panel)\n function field(n,s,x,y,w,active){\n  rect(x,y,w,101,14,active?'#204983':'#192f4d')\n  label(n,x+20,y+34,24,active?blue:muted,600,'left',w-36)\n  label(s,x+20,y+79,34,white,700,'left',w-38)\n }\n let l1='',l2=''\n if(stage===0){\n  field('1   Menu','Guided diagnostics',73,879,491,false)\n  field('2   Open','Rule builder',583,879,422,t<2)\n  field('New event name','TCC slip gap'.slice(0,Math.max(0,Math.floor((t-1.6)*10))),73,1008,932,t>=2)\n  tap(941,935,t-.6)\n  l1='Load the sample CSV, then open Rule builder.';l2='Name the event so you can find it in Timeline.'\n }else if(stage===1){\n  field('Parameter','TCC Slip (rpm)',73,879,515,t<5.3)\n  field('Measurement','gap',606,879,399,t>=5.3&&t<6.6)\n  field('Other PID for absolute gap','Desired TCC Slip (rpm)',73,1008,932,t>=6.6)\n  tap(536,944,t-4);tap(929,941,t-5.3);tap(928,1064,t-6.6)\n  l1='Choose gap to compare actual and desired slip.';l2='The rule uses the absolute difference in rpm.'\n }else if(stage===2){\n  field('Operator','>   Greater than',73,879,429,t<9.5)\n  field('Threshold or text',gap+'',519,879,486,t>=9.5)\n  field('Reset margin','0',73,1008,290,false)\n  label('Upper boundary = desired + '+gap,396,1070,32,amber,650,'left',590)\n  tap(883,930,t-9.5)\n  l1='The rule checks both directions.';l2='The dashed line shows the upper limit in this example.'\n }else if(stage===3){\n  field('Duration (ms)',String(ms),73,879,325,true)\n  field('Cooldown (ms)','0',415,879,270,false)\n  field('Min. samples','1',702,879,303,false)\n  for(const [j,name] of ['Save rule','Scan this run'].entries()){\n   const z=73+j*475;rect(z,1008,457,101,16,t>=13+j?'#1d68f3':'#213954');label(name,z+228,1072,36,white,700,'center')\n   tap(z+398,1057,t-13-j)\n  }\n  l1='Save the rule, then tap Scan this run.';l2='The gap must stay above '+gap+' rpm for '+ms+' ms.'\n }else if(stage===7){\n  label(events.length+' automatic '+(events.length===1?'flag':'flags'),83,916,41,white)\n  label(events.length?events.map(clock).join('    \u2022    '):'No qualifying event',83,989,46,red,700)\n  label('Timeline   \u2192   Select event   \u2192   View on graph',83,1091,35,blue)\n  l1='Check gear, lockup command and engine load.';l2='A flag marks evidence to inspect. It does not prove a fault.'\n }else{\n  const color=H.active?red:H.count?amber:mint\n  label('GAP     | '+a+' \u2212 '+b+' |',82,910,31,muted)\n  label(v+' rpm',82,982,54,color,700)\n  label('TIME ABOVE LIMIT',570,910,29,muted)\n  label(H.duration+' / '+ms+' ms',570,982,45,color,700)\n  rect(83,1014,912,15,7,'#2c415c')\n  if(H.count)rect(83,1014,912*Math.min(1,ms?H.duration/ms:1),15,7,color)\n  label(H.active?'FLAGGED':H.count?'TIMING':'BELOW LIMIT',83,1103,36,color)\n  label('Test time   '+clock(i),995,1103,32,white,600,'right')\n  const first=events.some(j=>j<35)\n  if(i<35){\n   l1=first&&i>=events[0]?'The short spike qualifies at these settings.':'Watch what happens as the cyan trace rises.'\n   l2='The timer starts at the first sample above the limit.'\n  }else if(i<50){\n   l1=first?'The first event is marked.':gap===50&&ms===1000?'The spike lasted only 400 ms above the limit.':'The short spike did not qualify.'\n   l2='The gap drops back below the limit. Timing resets.'\n  }else if(H.active){\n   l1='The rule fired at '+clock(events.find(j=>j>=50))+'.';l2='The marker stays at the first qualifying sample.'\n  }else if(i<77){\n   l1='Now the actual slip rises for longer.';l2='Watch the gap and the timer together.'\n  }else{\n   l1=events.some(j=>j>=50)?'The second event is marked.':'The second rise did not meet both conditions.'\n   l2='The rule resets when the gap falls back within range.'\n  }\n }\n label(l1,49,1210,36,white,650,'left',985);label(l2,49,1263,32,muted,500,'left',985)\n label('Illustrative settings only   \u2022   Verify against service data',49,1320,25,amber,500)\n rect(0,1341,1080*t/36,9,0,blue)\n}\nlet current=0,run=true,prev=performance.now()\nfunction loop(now){if(run){current=Math.min(36,current+(now-prev)/1000);seek.value=current;draw(current);if(current>=36){run=false;play.textContent='Replay'}}prev=now;requestAnimationFrame(loop)}\nplay.onclick=()=>{if(current>=36)current=0;run=!run;play.textContent=run?'Pause':'Play'}\nseek.oninput=()=>{current=+seek.value;run=false;play.textContent='Play';draw(current)}\nlimit.onchange=hold.onchange=()=>{compute();current=16;run=true;play.textContent='Pause'}\ncompute();draw(0);if(matchMedia('(prefers-reduced-motion: reduce)').matches){run=false;play.textContent='Play'}requestAnimationFrame(loop)\n</script>\n"
