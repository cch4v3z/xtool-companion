let toolIndex=0,targets=[],activeRules=[]
const toolNames=['Ranked checks','Compare runs','Response time','Factory limits','Rule builder','Waveforms','Follow a symptom']
const toolIcons=['list-ordered','git-compare','timer','book-open','workflow','audio-lines','scan-search']
function toolbox(){
 return '<div class=toolbox>'+btn('Follow a symptom','openTool(6)','scan-search','symptomAction')+toolNames.slice(0,6).map((name,i)=>btn(name,'openTool('+i+')',toolIcons[i],page===9&&toolIndex===i?'selected':'')).join('')+'</div>'
}
function openTool(i){
 if(recording&&i!==4)return notify('Stop recording to run diagnostics')
 toolIndex=i;go(9)
}
function pick(label,id,options,selected){
 return '<label>'+label+'<select id="'+id+'">'+options.map(v=>'<option '+(selected===v?'selected':'')+' value="'+html(v)+'">'+html(v||'None')+'</option>').join('')+'</select></label>'
}
function signal(label,id,pattern,optional=false){
 let options=parameters()
 return pick(label,id,optional?['',...options]:options,options.find(v=>pattern?.test(v)))
}
function val(id){return $('#'+id).value.trim()}
function number(id){
 let v=val(id)
 if(v===''||!Number.isFinite(+v))throw Error('Enter a number for '+$('#'+id).parentNode.textContent.trim())
 return +v
}
function requireText(id){
 if(!val(id))throw Error('Complete '+$('#'+id).parentNode.textContent.trim())
 return val(id)
}
function runTool(fn){
 try{fn()}catch(e){$('#feedback').textContent=e.message;$('#feedback').scrollIntoView({block:'center'})}
}
function jump(t,keys){
 if(t==null)return ''
 let i=targets.push({t,keys:keys.slice(0,3)})-1
 return btn('Inspect '+(s.indexed?'#'+(t+1):clock(t)),'jumpTo('+i+')','activity','link')
}
function jumpTo(i){
 let target=targets[i]
 go(2);selection=target.keys;cursor=target.t;range=s.indexed?0:30;render();if($('.dark'))wideMode(true)
}
function ranked(){
 let checks=rankChecks(s,s.specs||[])
 return '<p>Ordered by supporting observations. Counts are not probabilities. A symptom can have several causes.</p>'+ (checks.map((c,i)=>'<article><h3>'+ (i+1)+'. '+html(c.name)+'</h3><p><b>Support ('+c.score+')</b> · '+html(c.forList.join(' '))+'</p><p><b>Conflicting evidence</b> · '+html(c.against.join(' ')||'None identified in these checks')+'</p><p><b>Missing evidence</b> · '+html(c.missing.join(', ')||'Independent confirmation')+'</p><p><b>Confirm</b> · '+html(c.next)+'</p>'+jump(c.t,c.pids)+'</article>').join('')||'<p>No supported component checks yet. Add a sourced limit for a measured parameter, or capture misfire counters or TCC slip and a symptom mark.</p>')+btn('Review limits','openTool(3)','book-open','link')
}
function toolPage(){
 targets=[]
 return toolbox()+card(row(title(toolNames[toolIndex]),btn('Analysis','go(2)','arrow-right','link'))+'<div class=tools>'+([ranked,compareForm,responseForm,limitsForm,rulesForm,waveForm,symptomPage][toolIndex]())+'</div><p id=feedback role=alert></p><div id=result></div>')
}
function demoReference(){
 return {name:'Simulated reference',points:demo().points.map(p=>({t:p.t,values:{...p.values,'TCC Slip (rpm)':15+Math.round(2*Math.sin(p.t/1000)),'Actual pressure (kPa)':p.values['Desired pressure (kPa)']}}))}
}
function demoBad(){
 return {name:'Simulated shudder',points:demo().points.map((p,i)=>({t:p.t,values:{...p.values,'Actual pressure (kPa)':p.values['Desired pressure (kPa)']-18,'Engine speed (rpm)':p.values['Engine speed (rpm)']+160,'TCC Slip (rpm)':Math.round(46+4*Math.sin(i/7)+61*Math.exp(-(((i-140)/11)**2))+33*Math.exp(-(((i-60)/9)**2)))}}))}
}
function referencePicker(bad,list){
 const id=bad?'badRef':'ref',input=bad?'badFile':'reference'
 const sample=s.demo?'<option value="demo">'+(bad?'Simulated shudder':'Simulated normal')+'</option>':''
 const none=bad?'<option value="">None · compare good only</option>':''
 const options=list.map(([id,name])=>'<option value="'+Number(id)+'">'+html(name)+' · '+new Date(+id).toLocaleString()+'</option>').join('')
 return '<div class="refCard '+(bad?'faultRef':'normalRef')+'"><label>'+(bad?'Known bad · optional':'Known good')+'<select id="'+id+'">'+sample+none+options+'<option value="file">Choose a CSV below</option></select></label><input aria-label="'+(bad?'Known bad':'Known good')+' CSV" type=file id="'+input+'" onchange="chooseReference(this)"></div>'
}
function chooseReference(input){if(input.files.length)$(input.id==='reference'?'#ref':'#badRef').value='file'}
async function readRun(id,bad){
 if(!id)return null
 if(id==='demo')return bad?demoBad():demoReference()
 if(id!=='file'){
  const run=await data(+id)
  if(!run)throw Error('Saved reference unavailable.')
  return run
 }
 const file=$(bad?'#badFile':'#reference').files[0]
 if(!file)throw Error('Choose a known-'+(bad?'bad':'good')+' CSV or saved session.')
 if(referenceCache.has(file))return referenceCache.get(file)
 const raw=decodeCSV(await file.arrayBuffer())
 const parsed={name:file.name,raw,...parseCSV(raw)}
 referenceCache.set(file,parsed)
 return parsed
}
const referenceCache=new WeakMap()
function compareForm(){
 let list=Object.entries(JSON.parse(localStorage.list||'{}')).filter(([id])=>+id!==s.id)
 return pick('Compare this measurement','measure',parameters(),comparisonPID||s.comparison?.signal||parameters().find(k=>/^(actual )?tcc slip/i.test(k)))+referenceMenu()+'<div id=runSource>'+ '<p>Actual · '+html(s.name)+'. Add a normal run and optionally a run with a confirmed fault. Use the same vehicle, column names and units. Each reference reading is used at most once.</p><div class="pair references">'+referencePicker(false,list)+referencePicker(true,list)+'</div>'+'<details><summary>Use a known-good range without a CSV</summary><p>Applies to every reading. Use only for conditions where this range is valid.</p><div class=pair>'+field('Minimum','bandMin','','number')+field('Maximum','bandMax','','number')+'</div>'+field('Source and operating conditions','bandSource')+btn('Compare to range','runTool(manualBand)','activity','primary')+'</details>'+field('Allowed deviation ± in the selected units (optional)','allowed',s.demo?20:'','number')+'<p>Only use a confirmed known-good reference. Red markers indicate deviations beyond the tolerance you enter. Demo uses an illustrative tolerance.</p>'+
 [['Speed',/vehicle speed|^speed/i,2],['Gear',/^gear|current gear/i,0],['Load',/load/i,5]].map(([name,re,tol],i)=>'<div class=pair>'+signal(name,'match'+i,re,true)+field('Tolerance ±','tol'+i,tol,'number')+'</div>').join('')+
 '<label class=matchStrict><input type=checkbox checked id=matchStrict>Strict three-way conditions</label><small>After matching good to actual, require bad to be within tolerance of both. This may reduce coverage. Set condition tolerances to zero for exact matches.</small><p>Tap a value card to hide its trace. Play steps through eight matched readings per second. Only rows matching every selected run are shown. Gear defaults to exact matching. Missing conditions reduce confidence.</p>'+btn('Compare matched samples','compareNow()','git-compare','primary space')+'</div>'
}
async function compareNow(quick=false){
 const session=s,control=$('#ref')
 if(control.disabled)return
 control.disabled=true
 stopMatch()
 try{
  let tolerance=val('allowed')===''?null:number('allowed');if(tolerance<0)throw Error('Tolerance must be nonnegative.')
  let id=val('ref'),signal=val('measure'),conditions=[0,1,2].filter(i=>val('match'+i)&&val('match'+i)!==signal).map(i=>({pid:val('match'+i),tol:number('tol'+i)}))
  if(new Set(conditions.map(c=>c.pid)).size!==conditions.length)throw Error('Choose a different parameter for each match condition.')
  const badId=val('badRef')
  if(badId===id&&!['file','demo'].includes(id))throw Error('Choose two distinct reference sessions.')
  const [ref,bad]=await Promise.all([readRun(id,false),readRun(badId,true)])
  if(bad&&ref.raw&&ref.raw===bad.raw)throw Error('Both CSV files are identical. Choose a separate known-bad recording.')
  if(session!==s||control!==$('#ref'))return
  if(!ref)throw Error('Recording unavailable.')
  const strict=$('#matchStrict').checked
  const result=matchedRuns(s.points,ref.points,signal,conditions,bad?.points,true,strict)
  if(!result.n)throw Error('No comparable samples. Check identical column names, units and operating ranges.')
  const flags=tolerance==null?null:result.rows.filter(p=>Math.abs(p.delta)>tolerance).length
  const extra=bad?(strict?'Strict conditions. ':'Matched to actual only. ')+'Known bad · '+bad.name+'. '+result.counts.good+' closer to good, '+result.counts.bad+' closer to bad and '+result.counts.tie+' tied. Numerical similarity cannot identify a fault. ':''
  const summary=extra+(flags==null?'':flags+' of '+result.n+' outside ±'+tolerance+'. ')+signal+' · current mean '+fmt(result.current)+' vs '+fmt(result.reference)+' in '+ref.name+'. Difference '+fmt(result.delta)+'. '+result.n+' paired samples from '+result.eligible+' eligible current samples. '+conditions.map(c=>c.pid+' ±'+c.tol).join(', ')+'. '+(conditions.length<3?'Partial matching only. ':'')+'A change alone cannot verify a repair.'
  s.comparison={summary,signal,result,conditions,tolerance,flags,referenceName:ref.name,referenceIndexed:ref.indexed,badName:bad?.name,badIndexed:bad?.indexed};save()
  if(!quick)matchTolerances.clear()
  matchTolerances.set(signal,tolerance);loadedComparison=s.comparison
  if(quick&&$('#overlayPlot.expanded')){
   $('#result').innerHTML=comparisonPanel()
   $('#overlayPlot').classList.add('expanded');$('.cmpExpand').innerHTML=icon('minimize')+'Close'
  }else output(comparisonPanel())
  plotComparison()
 }catch(e){if(control===$('#ref')){$('#feedback').textContent=e.message;if(!quick)$('#result').innerHTML='';else notify(e.message)}}
 finally{control.disabled=false}
}
function output(body){$('#feedback').textContent='';$('#result').innerHTML=body;$('#result').scrollIntoView({block:'nearest'})}
function responseForm(){
 return '<p>Choose a command and the corresponding response in identical units. Set a meaningful command step and settling band. Values below are examples.</p><div class=pair>'+signal('Command','command',/desired|target|commanded/i)+signal('Actual','actual',/actual/i)+'</div><div class=pair>'+field('Minimum step','step',5,'number')+field('Settling band ±','band',2,'number')+'</div><p>Delay starts at the command step and ends at the first movement in that direction of at least 10% of the minimum step. Settling requires three consecutive readings in band. A dash means insufficient evidence.</p>'+btn('Measure response','runTool(measureResponse)','timer','primary space')
}
function measureResponse(){
 const a=val('command'),b=val('actual'),step=number('step'),band=number('band')
 const unit=k=>k.match(/[\[(]([^\])]+)[\])]$/)?.[1].toLowerCase()
 if(unit(a)&&unit(b)&&unit(a)!==unit(b))throw Error('Signal units differ.')
 const result=responseStats(s.points,a,b,step,band,s.indexed)
 const count=result.transitions.filter(x=>x.settling!=null).length
 let summary=a+' vs '+b+' · '+result.n+' pairs. Mean absolute error '+fmt(result.mean)+', peak '+fmt(result.peak)+'. '+count+' of '+result.transitions.length+' steps settled within ±'+band+' at minimum step '+step+'.'
 s.response={summary,step,band,a,b,result};save()
 let unitTime=s.indexed?'samples':'ms'
 output('<p>'+html(summary)+'</p>'+jump(result.t,[a,b])+(result.transitions.length?'<div class=review><table><tr><th>Step</th><th>Delay ('+unitTime+')</th><th>Overshoot</th><th>Settled ('+unitTime+')</th></tr>'+result.transitions.slice(0,100).map(r=>'<tr><td>'+jump(r.t,[a,b])+'</td><td>'+fmt(r.delay)+'</td><td>'+fmt(r.overshoot)+'</td><td>'+fmt(r.settling)+'</td></tr>').join('')+'</table></div><p>Showing up to 100 steps.</p>':'<p>No qualifying command changes.</p>'))
}
function specReport(){
 return (s.specs||[]).map((spec,i)=>{
  let result=specStats(s.points,spec)
  return '<article><h3>'+html(spec.component)+' · '+html(spec.pid)+'</h3><p>'+html(spec.system)+' · '+html(spec.min+' to '+spec.max+' '+spec.units)+' · '+html(spec.conditions)+'</p><p>'+html(spec.source+' '+spec.page)+' · '+(result.verified?'User verified':'Unverified')+'</p><p>'+result.n+' outside limits / '+result.total+' eligible readings'+(result.n?' · worst reading '+fmt(result.value):'')+'</p>'+jump(result.t,[spec.pid])+(page===9?btn('Remove','removeLimit('+i+')','trash-2','link'):'')+'</article>'
 }).join('')
}
function removeLimit(i){s.specs.splice(i,1);save();render()}
function limitsForm(){
 return guidedEntry()+'<p>Enter a limit from a service manual for this vehicle. Limits apply only to this session. Free-text conditions require your review. The optional numeric condition filters eligible samples.</p>'+specReport()+
 '<div class=pair>'+field('System','system')+field('Component','component')+'</div>'+signal('Measured parameter','specPid')+field('Units as recorded','units')+
 '<div class=pair>'+field('Minimum','min','','number')+field('Maximum','max','','number')+'</div>'+field('Operating conditions','conditions')+signal('Apply only when this parameter is in range','condition',null,true)+'<div class=pair>'+field('From','low','','number')+field('To','high','','number')+'</div>'+field('Source title','source')+field('Page or reference','refPage')+field('Confirmation test','next')+'<label><input id=verified type=checkbox> I verified this source and its application to this vehicle</label>'+btn('Save and check','runTool(addLimit)','check','primary')
}
function addLimit(){
 let spec={system:requireText('system'),component:requireText('component'),pid:requireText('specPid'),units:requireText('units'),conditions:requireText('conditions'),min:number('min'),max:number('max'),condition:val('condition'),source:val('source'),page:val('refPage'),next:val('next'),verified:$('#verified').checked}
 if(spec.verified&&(!spec.source||!spec.page))throw Error('Verified entries need the source title and reference.')
 if(spec.condition){spec.low=number('low');spec.high=number('high')}
 if(spec.min>spec.max||spec.low>spec.high)throw Error('Check minimum and maximum.')
 ;(s.specs||=[]).push(spec);save();render();window.scrollTo(0,0)
}
function savedRules(){return JSON.parse(localStorage.diagnosticRules||'[]')}
function resetRules(){activeRules=savedRules().filter(r=>r.enabled).map(config=>({config,state:{}}))}
function evaluateRules(p,indexed=false){
 for(let r of activeRules)if(ruleStep(r.config,r.state,p,indexed))appendRuleEvent(r.config,p)
}
function appendRuleEvent(config,p){
 if(s.events.some(e=>e.ruleId===config.id&&e.t===p.t))return
 let wall=s.start+p.t
 s.events.push({ruleId:config.id,name:config.name,source:'Auto',t:p.t,wall,utc:new Date(wall).toISOString(),values:p.values})
 if(recording){assistFlag(s.events.at(-1));save();notify('Auto · '+config.name)}
}
function editRule(i,action){
 let rules=savedRules(),rule=rules[i]
 if(action===0)rule.enabled=!rule.enabled
 if(action===1)rules.splice(i,1)
 if(action===2){
  if(recording)return notify('Stop recording before rescanning')
  if(s.indexed&&(rule.duration||rule.cooldown||rule.groups.flat().some(c=>c.mode==='rate')))return notify('Timing and rate need a timed recording.')
  let state={},n=s.events.length
  for(let p of s.points)if(ruleStep(rule,state,p,s.indexed))appendRuleEvent(rule,p)
  save();go(1);notify((s.events.length-n)+' new marks');return
 }
 localStorage.diagnosticRules=JSON.stringify(rules);resetRules();render()
}
function ruleList(){
 return savedRules().map((r,i)=>'<article><h3>'+html(r.name)+'</h3><p>'+html(r.groups.map(g=>g.map(c=>c.pid+(c.mode==='gap'?' absolute difference from '+c.other:c.mode==='rate'?' per second':'')+' '+c.op+' '+c.limit).join(' AND ')).join(' OR '))+'</p><p>'+r.duration+' ms · '+r.samples+' samples · '+r.cooldown+' ms cooldown</p><div class="flex wrap">'+btn(r.enabled?'Disable':'Enable','editRule('+i+',0)','','link')+btn('Scan this run','editRule('+i+',2)','scan','link')+btn('Delete','editRule('+i+',1)','trash-2','link')+'</div></article>').join('')
}
let serial=0
function ruleCondition(){
 const i=serial++,options=Array.from(new Set([...parameters(),...s.points.flatMap(p=>Object.keys(p.labels||{}))]))
 return '<div class=condition data-id="'+i+'">'+pick('Parameter','pid'+i,options)+pick('Measurement','mode'+i,['value','rate','gap'])+pick('Other PID for absolute gap','other'+i,['',...parameters()])+'<div class=pair>'+pick('Operator','op'+i,['>','>=','<','<=','==','!=','contains'])+field('Threshold or text','threshold'+i)+'</div>'+field('Reset margin','margin'+i,0,'number')+btn('Remove condition','this.parentElement.remove()','','link')+'</div>'
}
function ruleGroup(){return '<fieldset><legend>All conditions</legend>'+ruleCondition()+btn('Add AND condition','this.insertAdjacentHTML(&quot;beforebegin&quot;,ruleCondition())','plus','link')+'</fieldset>'}
function rulesForm(){
 return guidedEntry()+guidedReport()+'<p>Guided rules stay in this session. For reusable rules with AND / OR groups, use the controls below.</p>'+title('Advanced rule')+'<p>Enabled rules run on new captures and CSV imports with matching column names. Scan this run adds matching marks to the current timeline. Rates use units per second. Gaps require matching units.</p>'+ruleList()+field('New event name','ruleTitle')+'<div id=groups>'+ruleGroup()+'</div>'+btn('Add OR group','document.getElementById(&quot;groups&quot;).insertAdjacentHTML(&quot;beforeend&quot;,ruleGroup())','plus','link')+'<div class=pair>'+field('Duration (ms)','durationMs',0,'number')+field('Cooldown (ms)','cooldownMs',0,'number')+'</div>'+field('Minimum consecutive samples','samples',1,'number')+'<label><input type=checkbox id=once> Trigger only once per recording</label>'+btn('Save rule','runTool(createRule)','save','primary')
}
function createRule(){
 let config={name:requireText('ruleTitle'),id:Date.now(),enabled:true,once:$('#once').checked,samples:number('samples'),duration:number('durationMs'),cooldown:number('cooldownMs')}
 if(!Number.isInteger(config.samples)||config.samples<1||config.cooldown<0||config.duration<0)throw Error('Check timing and minimum samples.')
 config.groups=Array.from(document.querySelectorAll('#groups fieldset'),g=>Array.from(g.querySelectorAll('.condition'),div=>{
  let i=div.dataset.id,op=val('op'+i),mode=val('mode'+i),pid=requireText('pid'+i),other=val('other'+i),margin=number('margin'+i)
  if(mode==='gap'&&(!other||other===pid))throw Error('Select a different second parameter for gap.')
  if(margin<0||op==='contains'&&mode!=='value')throw Error('Check margin and operator.')
  return {pid,other,op,mode,margin,limit:op==='contains'?requireText('threshold'+i):number('threshold'+i)}
 })).filter(g=>g.length)
 if(!config.groups.length)throw Error('Add a condition.')
 localStorage.diagnosticRules=JSON.stringify([...savedRules(),config]);resetRules();render();window.scrollTo(0,0)
}
function advancedReport(){
 targets=[]
 if(!s.traceNotes?.length&&!s.repair&&!s.comparison&&!s.response&&!s.specs?.length&&!s.measurements?.length&&!s.events.some(e=>e.source==='Auto'))return ''
 return card(title('Diagnostic review')+(s.comparison?btn('Known good vs actual','openTool(1)','git-compare','link'):'')+[...(s.traceNotes||[]),s.repair?'Repair note · '+s.repair.fix+' · Verification · '+s.repair.proof:'',s.comparison?.summary,s.response?.summary,...(s.measurements||[])].filter(Boolean).map(v=>'<p>'+html(v)+'</p>').join('')+specReport()+ranked())
}
let zoomLevel=1
function wideMode(on){
 document.body.classList.toggle('wide',on)
 if(native)native.immersive(on)
 else if(on)document.documentElement.requestFullscreen?.()?.catch(()=>{})
 else if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 if($('#expand'))$('#expand').innerHTML=icon(on?'minimize':'maximize')+(on?'Close':'Full screen')
 if(!on){
  bindReview(null);measurePair=null
  if($('.dark.maxPlot'))focusPlot($('.dark .focusMode'),false,false)
  zoomLevel=1
  const tool=$('.scopeTools')
  if(tool){tool.innerHTML=icon('workflow')+'Tools';tool.onclick=()=>openTool(0)}
 }
 requestAnimationFrame(draw)
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&document.body.classList.contains('wide'))wideMode(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.open&&document.body.classList.contains('wide'))wideMode(false)})
function zoom(factor){
 zoomLevel=Math.max(1,Math.min(64,zoomLevel*factor))
 draw()
}
function scope(g,c,keys,p,w,h){
 const first=s.points[0]?.t||0,last=s.points.at(-1)?.t??first
 const extent=Math.max(1,last-first)
 const span=Math.max(1,Math.min(extent,range&&!s.indexed?range*1000:extent)/zoomLevel)
 const pos=Math.max(first,Math.min(last,cursor??last))
 const left=Math.max(first,Math.min(last-span,pos-span/2))
 const right=left+span
 const edge=w>600?62:43,top=32,bottom=h-28,stack=!combined&&(keys.length>3||compactTraces()),band=combined?bottom-top:Math.max(stack?84:0,(bottom-top)/Math.max(1,keys.length))
 const x=t=>edge+(t-left)/span*(w-edge-14)
 const label=t=>s.indexed?'#'+(1+Math.round(t)):clock(t)+(span<10000?'.'+String(Math.floor(Math.abs(t)%1000)).padStart(3,'0'):'')
 let start=0,end=s.points.length
 while(start<end){let m=(start+end)>>1;if(s.points[m].t<left)start=m+1;else end=m}
 let visible=[]
 for(let j=start;j<s.points.length&&s.points[j].t<=right;j++)visible.push(s.points[j])
 if(reviewRun){
  const r=reviewRun
  for(const event of r.events){
   if(event.end<left||event.start>right)continue
   const a=x(Math.max(left,event.start)),b=x(Math.min(right,event.end))
   g.fillStyle=event===r.events[r.index]?'#ffac4036':'#ffac4012'
   g.fillRect(a,top,b-a,bottom-top)
  }
 }
 g.font=(w>600?'12':'10')+'px Inter, sans-serif'
 let ticks=w>800?8:w>480?5:3
 for(let j=0;j<=ticks;j++){
  let t=left+span*j/ticks,u=x(t)
  g.fillStyle='#213450';g.fillRect(u,top,1,bottom-top)
  g.fillStyle='#a5b8d6';g.textAlign=j===0?'left':j===ticks?'right':'center';g.fillText(label(t),u,h-6)
 }
 g.save();g.beginPath();g.rect(0,top,w,bottom-top);g.clip()
 keys.forEach((k,i)=>{
  const color=traceColor(i),y0=combined?top:top+i*band-c.parentElement.scrollTop
  if(y0+band<top||y0>bottom)return
  if(stack){
   g.fillStyle=color;g.textAlign='left';g.font='600 12px Inter, sans-serif'
   g.fillText((i+1)+'  '+k,edge,y0+15,w-edge-102)
   g.textAlign='right';g.fillText(matchNumber(graphValue(p,k)),w-14,y0+15,80)
   g.font='10px Inter, sans-serif'
  }
  let [lo,hi]=limits.get(k)||[0,1]
  const y=v=>y0+(stack?18:0)+(band-(stack?18:0))*(lo===hi?.5:.88-.76*(v-lo)/(hi-lo))
  if(!combined||!i){
  g.fillStyle='#34425d';g.fillRect(edge,y0,w-edge-14,1)
  g.fillStyle='#23334c';g.fillRect(edge,y0+band/2,w-edge-14,1)
  if(combined){
   g.fillStyle='#b2c7df';g.textAlign='right'
   for(let j=0;j<=4;j++){
    const row=top+band*(.88-.19*j)
    g.fillRect(edge,row,w-edge-14,.25)
    g.fillText(j*25+'%',edge-5,row+3)
   }
  }else{
  g.fillStyle=color;g.textAlign='right';g.fillText(fmt(hi),edge-7,y(hi)+3,edge-8)
  if(hi!==lo)g.fillText(fmt(lo),edge-7,y(lo)+3,edge-8)
  }}
  let pts=visible.filter(q=>Number.isFinite(graphValue(q,k)))
  if(!pts.length)return
  g.save();g.beginPath();g.lineWidth=2.3;g.lineJoin='round';g.strokeStyle=color
  if(combined)g.globalAlpha=(channelOpacity.get(k)??100)/100
  if(combined&&focusTrace>=0){
   if(focusTrace===i)g.lineWidth=3.2
   else g.globalAlpha*=.19
  }
  const stats=scanPoints===s.points&&page===2?scanReport?.stats.get(k):null
  const gapLimit=stats?.n>=7&&stats.cadence?stats.cadence*3:Infinity
  let interrupted=false
  for(let j=0;j<pts.length;j++){
   const q=pts[j],px=x(q.t),py=y(graphValue(q,k))
   if(j&&q.t-pts[j-1].t>=gapLimit){
    interrupted=true;g.moveTo(px,py)
    g.fillStyle=color;g.fillRect(px-2,py-2,4,4)
    g.fillRect(x(pts[j-1].t)-2,y(graphValue(pts[j-1],k))-2,4,4)
   }else g.lineTo(px,py)
  }
  g.stroke()
  g.lineTo(x(pts.at(-1).t),y0+band);g.lineTo(x(pts[0].t),y0+band);g.closePath()
  let gradient=g.createLinearGradient(0,y0,0,y0+band)
  gradient.addColorStop(0,color+'48');gradient.addColorStop(1,color+'02');g.fillStyle=gradient;if(!combined&&!interrupted)g.fill()
  if(p&&Number.isFinite(graphValue(p,k))){
   g.fillStyle=color;g.beginPath();g.arc(x(p.t),y(graphValue(p,k)),5,0,Math.PI*2);g.fill()
   g.fillStyle='#fff';g.beginPath();g.arc(x(p.t),y(graphValue(p,k)),2.3,0,Math.PI*2);g.fill()
  }
  g.restore()
 })
 g.restore()
 let prev=-Infinity
 for(let e of s.events.filter(e=>e.t>=left&&e.t<=right).sort((a,b)=>a.t-b.t)){
  let u=x(e.t)
  g.fillStyle='#ffa34755';g.fillRect(u,top,Math.max(1,x(e.t+(e.duration||0))-u),bottom-top)
  if(u>prev+75){g.fillStyle='#ffc274';g.textAlign='left';g.fillText(e.name.slice(0,19),Math.min(u,w-95),18,92);prev=u}
 }
 if(measurePair){
  const a=x(measurePair.a.t),b=x(measurePair.b.t)
  g.fillStyle='#42dec02b';g.fillRect(a,top,b-a,bottom-top)
  g.fillStyle='#61ffda';g.fillRect(a,top,2,bottom-top);g.fillRect(b,top,2,bottom-top)
  g.fillStyle='#071527';g.fillRect(edge,0,w-edge,top-1)
  g.fillStyle='#61ffda';g.textAlign='left'
  g.fillText('A → B   '+matchNumber(Math.abs(measurePair.b.t-measurePair.a.t))+(s.indexed?' steps':' ms'),edge,20)
 }
 let u=x(pos),shine=g.createLinearGradient(u-38,0,u,0)
 shine.addColorStop(0,'#b5ecff00');shine.addColorStop(1,'#b5ecff19')
 g.fillStyle=shine;g.fillRect(u-38,top,38,bottom-top);g.fillStyle='#e4f7ff';g.fillRect(u,top,1.4,bottom-top)
 $('#readout').textContent=label(pos)+(stack?' · '+keys.length+' signals · Scroll vertically':'')+' · '+Number(zoomLevel.toFixed(2))+'× '+(combined?'· 0–100% of each recorded range ':'')+'· Hold to freeze · Hold and drag to measure · Double-tap to fit'
 const scrub=e=>seek(Math.min(last,Math.max(first,left+span*(e.clientX-c.getBoundingClientRect().left-edge)/(w-edge-14))))
 const sample=clientX=>nearest(left+span*Math.max(0,Math.min(1,(clientX-c.getBoundingClientRect().left-edge)/(w-edge-14))))
 c.oncontextmenu=e=>e.preventDefault()
 chartTouch(c,{hold:s.points.length&&document.body.classList.contains('wide')?clientX=>{
   const a=sample(clientX)
   measurePair={a,b:a};draw()
  }:null,
  slide(clientX){if(measurePair){measurePair.b=sample(clientX);draw()}},
  finish(){if(measurePair){cursor=measurePair.b.t;readInterval(keys)}},
  cancel(){measurePair=null;draw()},
  full:!stack&&document.body.classList.contains("wide"),edge,width:w-edge-14,stop:pause,tap:scrub,
  reset(){range=0;zoomLevel=1;const menu=$('select[aria-label="Time window"]');if(menu)menu.value=0;draw()},
  move(dx,f,u){
   const z=Math.min(64,Math.max(1,extent*f/span)),size=Math.max(1,extent/z)
   range=0;zoomLevel=z
   const menu=$('select[aria-label="Time window"]');if(menu)menu.value=0
   seek(Math.max(first,Math.min(last,size>=extent?left+(u+dx)*span:left+u*span+(.5-u-dx)*size)))
  }})
 c.onpointerdown=e=>{if(e.pointerType==='touch')return;c.setPointerCapture(e.pointerId);scrub(e)}
 c.onpointermove=e=>{if(e.pointerType!=='touch'&&c.hasPointerCapture(e.pointerId))scrub(e)}
 c.onclick=null
}
async function storeWave(){
 if(!waveFile)return notify('Load a waveform first')
 const id='wave-'+Date.now(),name=waveFile.name
 try{
  await data(id,waveFile)
  const items=JSON.parse(localStorage.waveLibrary||'[]')
  items.push({id,name});localStorage.waveLibrary=JSON.stringify(items)
  if($('#library'))$('#library').add(new Option(name,id))
  notify('Reference saved')
 }catch{notify('Unable to save image on this device')}
}
let comparisonIndex=0,comparisonPID=''
function compareSelected(){
 comparisonPID=selection[0]||parameters()[channel]||''
 openTool(1)
}
function comparisonWide(){
 let panel=$('#overlayPlot'),on=panel.classList.toggle('expanded')
 document.body.classList.toggle('comparing',on)
 if(native)native.immersive(on)
 else if(on)document.documentElement.requestFullscreen?.()?.catch(()=>{})
 else if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 $('.cmpExpand').innerHTML=icon(on?'minimize':'maximize')+(on?'Close':'Full screen')
 requestAnimationFrame(plotComparison)
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&$('#overlayPlot.expanded'))comparisonWide()})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#overlayPlot.expanded'))comparisonWide()})
function inspectActual(){
 if($('#overlayPlot.expanded'))comparisonWide()
 const {signal,result,tracking,referenceName}=activeMatch()
 go(2);cursor=result.rows[comparisonIndex].t;selection=tracking?[signal,referenceName]:[signal];range=30;render();$('.dark')?.scrollIntoView({block:'start'})
}
function manualBand(){
 const signal=requireText('measure'),min=number('bandMin'),max=number('bandMax'),source=requireText('bandSource')
 const comparison=compareBand(s.points,signal,min,max)
 comparison.referenceName=source
 comparison.summary=signal+' · '+comparison.flags+' of '+comparison.result.n+' outside '+min+' to '+max+'. Green line shows the center of the entered range. User reference · '+source+'. Check operating conditions before interpreting.'
 s.comparison=comparison;save()
 output(comparisonPanel());plotComparison()
}
let focusId=null,traceRows=[],replayEnd=null
function followSymptom(i){
 if(dialog.open)dialog.close()
 if(recording)return notify('Stop the session before reviewing the symptom')
 focusId=i;openTool(6)
}
function cases(){return JSON.parse(localStorage.caseNotes||'[]')}
function planKey(name){return name.trim().toLowerCase()}
function symptomPage(){
 const marks=s.events.map((e,i)=>({e,i})).filter(({e})=>['Manual','Auto'].includes(e.source)&&!/^normal$/i.test(e.name)).sort((a,b)=>b.e.t-a.e.t)
 if(!marks.length)return '<p>Pause playback where the symptom occurs, then choose Markers and tap the symptom. Mark a normal section for a cross-check.</p>'+btn('Go to playback','go(0)','activity','primary space')+caseShelf('')
 if(!marks.some(m=>m.i===focusId))focusId=marks.find(m=>m.e.source==='Manual')?.i??marks[0].i
 const event=s.events[focusId],name=event.name
 const offset=v=>(v>0?'+':'')+fmt(s.indexed?v:v/1000)+(s.indexed?' samples':' s')
 traceRows=traceSymptom(s,event)
 let rows=traceRows.map((r,i)=>'<article><div class=row><h3>'+html(r.key)+'</h3><span class=pill>'+offset(r.offset)+'</span></div><p>Baseline '+fmt(r.center)+' → peak '+fmt(r.peak)+' · '+(r.direction>0?'Rising':'Falling')+'</p><p>Same direction at '+r.peers.hits+' of '+r.peers.eligible+' usable '+html(name)+' marks. '+(r.normal.eligible?'Also at '+r.normal.hits+' of '+r.normal.eligible+' usable Normal marks.':'No usable Normal mark for comparison.')+'</p>'+(r.normal.hits?'<p><b>Counterexample</b> · This change also occurs without the reported symptom.</p>':'')+'<div class="flex wrap">'+jump(r.t,[r.key])+btn('Compare known good','compareChange('+i+')','git-compare','link')+btn('Create rule','seedRule('+i+')','workflow','link')+'</div></article>').join('')
 return '<label>Investigate a symptom<select id=focus onchange="focusId=+this.value;render()">'+marks.map(({e,i})=>'<option value="'+i+'" '+(i===focusId?'selected':'')+'>'+html(e.name)+' · '+(s.indexed?'#'+(e.t+1):clock(e.t))+' · '+html(e.source)+'</option>').join('')+'</select></label>'+
 '<div class="flex wrap">'+(s.points.length>1?btn('Replay symptom','symptomReplay()','play','primary'):'')+btn('Related PIDs','relatedFromMarker()','workflow')+btn('Save to report','pinTrace()','bookmark')+'</div><h2 class=space>What changed first?</h2><p>Ordered by the earliest sustained change near your mark. A lead in time does not prove a cause. Check speed, load and gear before drawing conclusions.</p>'+
 (rows||'<p>No sustained changes with enough samples. Record at least 10 seconds before and 2 seconds after the mark, with the PIDs below.</p>')+
 '<details><summary>How the timing is measured</summary><p>CSV is preferred when present. The baseline is the median from 10 to 3 seconds before the mark. From −3 to +2 seconds, two consecutive readings must differ in the same direction by at least four median absolute deviations and 15% of the recorded range. Timed samples must be at most 1.5 seconds apart. Untimed files use sample counts. Marks may be delayed by human reaction time.</p></details>'+testPlan(name)+caseShelf(name)
}
function compareChange(i){comparisonPID=traceRows[i].key;openTool(1)}
function seedRule(i){
 const r=traceRows[i],name=s.events[focusId].name
 openTool(4)
 $('.condition select').value=r.key
 const id=$('.condition').dataset.id
 $('#op'+id).value=r.direction>0?'>':'<'
 $('#threshold'+id).value=Number(((r.center+r.peak)/2).toPrecision(5))
 $('#ruleTitle').value=name+' · '+r.key
 $('#samples').value=2
 $('#feedback').textContent='Draft threshold halfway between baseline and peak. Review the value, units and operating conditions before saving.'
 $('#ruleTitle').scrollIntoView({block:'center'})
}
function symptomReplay(){
 const event=s.events[focusId],factor=s.indexed?1:1000
 const start=Math.max(s.points[0].t,event.t-5*factor),end=Math.min(s.points.at(-1).t,event.t+5*factor+(event.duration||0))
 if(end<=start)return notify('No overlapping samples at this mark')
 const keys=traceRows.slice(0,3).map(r=>r.key)
 go(1);selection=keys;range=30;cursor=start;speed=0.5;render();wideMode(true);zoomLevel=Math.max(1,Math.min(30,Math.min(30000,s.end-s.points[0].t)/(end-start)))
 togglePlay();replayEnd=end
}
function pinTrace(){
 const e=s.events[focusId]
 const note=e.name+' · '+(s.indexed?'#'+(e.t+1):clock(e.t))+' · '+(traceRows.slice(0,5).map(r=>r.key+' '+fmt(r.center)+' → '+fmt(r.peak)+' at '+fmt(s.indexed?r.offset:r.offset/1000)+(s.indexed?' samples':' s')+', repeated '+r.peers.hits+'/'+r.peers.eligible+', Normal '+r.normal.hits+'/'+r.normal.eligible).join(' | ')||'No sustained changes detected.')
 s.traceNotes=Array.from(new Set([...(s.traceNotes||[]),note]));save();notify('Added to diagnostic review')
}
function testPlan(name){
 const saved=JSON.parse(localStorage.plans||'{}')[planKey(name)]
 const list=Array.isArray(saved)?saved.map(k=>[k,null]):suggestedSignals(name)
 const channels=parameters()
 const items=list.map(([k,pattern])=>{
  const found=channels.find(c=>pattern?pattern.test(c):planKey(c)===planKey(k))
  return {key:found||k,found}
 })
 return '<h2 class=space>What to record next</h2><p>For '+html(name)+' · '+items.filter(x=>!x.found).length+' labels missing. Verify aliases in XTOOL. Keep the next recording focused on these signals.</p>'+items.map(x=>'<div class=item>'+icon(x.found?'circle-check':'circle-plus')+html(x.key)+'<small class=right>'+(x.found?'Recorded':'Look for this PID')+'</small></div>').join('')+'<details><summary>Customize my '+html(name)+' test plan</summary><label>Exact PID labels, one per line<textarea id=plan>'+html(items.map(x=>x.key).join('\n'))+'</textarea></label>'+btn('Remember plan','savePlan()','save','primary')+'</details>'
}
function savePlan(){
 const names=val('plan').split('\n').map(n=>n.trim()).filter(Boolean)
 if(!names.length)return notify('Enter at least one signal')
 const key=planKey(s.events[focusId].name)
 localStorage.plans=JSON.stringify({...JSON.parse(localStorage.plans||'{}'),[key]:names});render();notify('Saved on this device')
}
function caseShelf(name){
 const matches=cases().map((c,i)=>({c,i})).filter(({c})=>!name||planKey(c.symptom)===planKey(name))
 return '<h2 class=space id=repairHeading>My repair notes</h2><p>Past jobs with the same symptom are leads to check. They do not establish the cause on this vehicle.</p>'+matches.map(({c,i})=>'<article><h3>'+html(c.vehicle)+' · '+html(c.symptom)+'</h3><p>'+html(c.fix)+'</p><p>Verification · '+html(c.proof)+'</p>'+btn('Remove note','removeCase('+i+')','trash-2','link')+'</article>').join('')+
 (name&&!s.demo?field('Vehicle and test conditions','caseVehicle',s.name)+field('What fixed it','caseFix')+field('How you verified it','caseProof')+btn('Save repair note','runTool(saveCase)','save','primary'):s.demo?'<p>Open a real session to save a repair note.</p>':'')
}
function saveCase(){
 const entry={vehicle:requireText('caseVehicle'),symptom:s.events[focusId].name,fix:requireText('caseFix'),proof:requireText('caseProof'),session:s.id}
 localStorage.caseNotes=JSON.stringify([entry,...cases()]);s.repair=entry;save();render();notify('Saved to this device and session')
}
function removeCase(i){
 let list=cases();list.splice(i,1);localStorage.caseNotes=JSON.stringify(list);render();notify('Removed from local list. Session report retained.')
}

// Keep the original viewport for the duration of a gesture, even across redraws.
function chartTouch(el,view){
 el.touchView=view
 if(el.hasGestures)return
 el.hasGestures=true
 let base,lastTap,holdTimer
 function coords(e){
  const [a,b]=e.touches
  return {x:b?(a.clientX+b.clientX)/2:a.clientX,y:a.clientY,d:b?Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)):0}
 }
 el.addEventListener('touchstart',e=>{
  clearTimeout(holdTimer)
  if(base?.held)base.v.cancel()
  const v=el.touchView
  if(!v)return
  v.stop()
  base={...coords(e),v,moved:e.touches.length>1}
  if(base.moved){lastTap=null;e.preventDefault()}
  else if(v.hold)holdTimer=setTimeout(()=>{
   if(!base||base.moved||!el.isConnected||!document.body.classList.contains('wide'))return
   base.held=true;lastTap=null;v.hold(base.x)
  },450)
 },{passive:false})
 el.addEventListener('touchmove',e=>{
  if(!base||!e.cancelable)return
  const {x,y,d}=coords(e),{v}=base,dx=x-base.x,dy=y-base.y
  if(base.held){e.preventDefault();v.slide(x);return}
  if(!base.moved){
   if(Math.hypot(dx,dy)<5)return
   clearTimeout(holdTimer)
   if(Math.abs(dy)>Math.abs(dx)&&!v.full){base=null;return}
  }
  e.preventDefault()
  base.moved=true;lastTap=null
  const fraction=(base.x-el.getBoundingClientRect().left-v.edge)/v.width
  v.move(dx/v.width,d&&base.d?d/base.d:1,Math.max(0,Math.min(1,fraction)))
 },{passive:false})
 el.addEventListener('touchcancel',()=>{
  clearTimeout(holdTimer)
  if(base?.held)base.v.cancel()
  base=lastTap=null
 })
 el.addEventListener('touchend',e=>{
  if(!base)return
  e.preventDefault()
  clearTimeout(holdTimer)
  const {x,y,v,moved,held}=base
  base=null
  if(held){v.finish();return}
  if(moved)return
  const time=performance.now()
  if(lastTap&&time-lastTap.time<330&&Math.hypot(lastTap.x-x,lastTap.y-y)<32){
   lastTap=null;v.reset()
  }else{lastTap={x,y,time};v.tap({clientX:x})}
 },{passive:false})
}

function referenceMenu(){
 const keys=parameters(),pair=trackingPair(keys)
 return `<label>Normal waveform source<select id=normalSource onchange="changeNormal()">
 <option value=run>Known-good recording · match conditions</option>
 <option value=pid>Desired / commanded PID${pair?' · pair detected':''}</option>
 <option value=spec>My specification · fixed or conditional</option></select></label>
 <div id=customNormal hidden>
 <div id=pidSource>${pair?btn('Use '+html(pair.actual)+' ↔ '+html(pair.reference),'useDetectedPair()'):''}${pick('Desired PID','normalPID',keys,pair?.reference||keys.find(k=>/desired|target|command|request/i.test(k)))}
 <p>Check units and command strategy. Positive delay pairs each actual reading with an earlier command. Start at zero to see response delays.</p>
 ${field('Delay in recorded rows','normalLag',0,'number')}
 <button onclick="runTool(suggestReplayLag)">Suggest alignment</button><p id=lagNote></p></div>
 <div id=specSource>${field('Expected value in measured units','normalValue','','number')}
 ${field('Source or service procedure','normalOrigin')}</div>
 ${field('Allowed deviation ±','normalTol','','number')+field('Add % of absolute reference (optional)','normalPercent','','number')}
 <p>Leave tolerance empty for visual comparison only. For a range of 40–60, enter 50 ±10.</p>
 <div id=normalGates></div><button onclick="addGate()">+ Operating condition</button>
 <p>All conditions must hold. Only matching samples appear, in recording order. Gaps are compressed.</p>
 <button class=primary onclick="runTool(useNormal)">Compare waveform</button></div>
 <div id=adaptiveRun><button onclick="adaptiveKeys()">Match RPM, load &amp; temperature</button><small id=adaptiveNote></small></div>`
}
function changeNormal(){
 const mode=val('normalSource'),pair=trackingPair(parameters())
 for(const id of ['runSource','adaptiveRun'])$('#'+id).hidden=mode!=='run'
 $('#customNormal').hidden=mode==='run'
 $('#pidSource').hidden=mode!=='pid'
 $('#specSource').hidden=mode!=='spec'
 if(mode==='pid'&&pair&&pair.actual===val('measure'))$('#normalPID').value=pair.reference
 $('#result').innerHTML='';stopMatch()
}
function adaptiveKeys(){
 const keys=parameters().filter(k=>k!==val('measure'))
 const found=[/engine speed|engine rpm|^rpm/i,/load/i,/coolant.*temp|transmission.*temp|fluid.*temp|^ect/i].map(re=>keys.find(k=>re.test(k)))
 found.forEach((k,i)=>{$('#match'+i).value=k||'';$('#tol'+i).value=[100,5,3][i]})
 $('#adaptiveNote').textContent=found.filter(Boolean).length+' of 3 conditions found. Review suggested tolerances in your recorded units before comparing.'
}
function addGate(){
 const el=document.createElement('div')
 el.className='normalGate'
 el.innerHTML=pick('When this PID is in range','gate'+(++gateNumber),parameters(),parameters().find(k=>k!==val('measure')))+'<div class=pair><label>Minimum<input type=number step=any></label><label>Maximum<input type=number step=any></label></div><button onclick="this.parentNode.remove()">Remove condition</button>'
 $('#normalGates').append(el)
}
let gateNumber=0
function suggestReplayLag(){
 const a=val('measure'),b=val('normalPID')
 trackingData(s.points,a,b,null)
 let best=Infinity,delay=0,second=Infinity
 const max=Math.min(30,Math.floor(s.points.length/4))
 const samples=[]
 for(let i=max;i<s.points.length;i++){
  if(!Number.isFinite(s.points[i].values[a]))continue
  let j=0
  while(j<=max&&Number.isFinite(s.points[i-j].values[b]))j++
  if(j>max)samples.push(i)
 }
 if(samples.length<10)throw Error('Need at least ten complete response windows.')
 for(let j=0;j<=max;j++){
  const error=samples.reduce((sum,i)=>sum+Math.abs(s.points[i].values[a]-s.points[i-j].values[b]),0)/samples.length
  if(error<best){second=best;best=error;delay=j}else second=Math.min(second,error)
 }
 if(second===best)throw Error('No unique alignment. Keep zero delay.')
 $('#normalLag').value=delay
 $('#lagNote').textContent='Lowest mean absolute error at '+delay+' rows over '+samples.length+' windows. Review before applying. Alignment can hide real lag.'
}
function useNormal(){
 const signal=val('measure'),pid=val('normalSource')==='pid',lag=pid?number('normalLag'):0
 if(!Number.isInteger(lag)||lag<0||lag>=s.points.length)throw Error('Choose a whole delay within the recording.')
 const target=pid?val('normalPID'):'__spec__',value=pid?null:number('normalValue')
 const source=pid?target+' · delay '+lag+' rows':value+' · '+requireText('normalOrigin')
 const gates=Array.from(document.querySelectorAll('.normalGate'),el=>{
  const key=el.querySelector('select').value,[lo,hi]=Array.from(el.querySelectorAll('input'),e=>e.valueAsNumber)
  if(!Number.isFinite(lo)||!Number.isFinite(hi)||lo>hi)throw Error('Enter both limits in ascending order.')
  return {key,lo,hi}
 })
 const points=[]
 s.points.forEach(({values,t},i)=>{
  if(i<lag||!gates.every(({key,lo,hi})=>Number.isFinite(values[key])&&values[key]>=lo&&values[key]<=hi))return
  points.push({t,values:{[signal]:values[signal],[target]:pid?s.points[i-lag].values[target]:value}})
 })
 const c=trackingData(points,signal,target,val('normalTol')===''&&!$('#normalTol').validity.badInput?null:number('normalTol'))
 if(val('normalPercent')||$('#normalPercent').validity.badInput){
  const percent=number('normalPercent')
  if(percent<0)throw Error('Enter a nonnegative percentage.')
  c.tolerance=c.tolerance??0
  c.percent=percent
  c.flags=0
  for(const r of c.result.rows){
   r.limit=c.tolerance+Math.abs(r.reference)*percent/100
   if(!Number.isFinite(r.limit))throw Error('Percentage too large.')
   if(Math.abs(r.delta)>r.limit)c.flags++
  }
  c.summary=c.summary.split(' · Mean absolute difference')[0]+' · '+c.flags+' outside ±('+c.tolerance+' + '+percent+'% of absolute reference).'
 }
 c.referenceName=source
 c.result.eligible=s.points.length
 c.summary=source+' · '+gates.map(g=>g.key+' '+g.lo+'–'+g.hi).join(', ')+' · '+c.summary.replace('__spec__','entered specification')+' '+(s.points.length-points.length)+' rows excluded by conditions or delay.'
 s.comparison=c;save();output(comparisonPanel());plotComparison()
}

function useDetectedPair(){
 const pair=trackingPair(parameters())
 if(!pair)return
 $('#measure').value=pair.actual
 $('#normalPID').value=pair.reference
 $('#normalLag').value=0
 $('#lagNote').textContent=''
}
