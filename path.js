// Task-led navigation. Keep the same session, scanner and diagnostic algorithms.
let walkState
document.addEventListener('close',e=>{
 if(e.target!==dialog||dialog.open||!dialog.querySelector('#walk'))return
 const card=document.querySelector('.pathCard')
 if(card){card.outerHTML=pathCard();pathLayout()}
},true)
function pathMode(){
 return localStorage.getItem('xtool.pathMode')!=='all'
}
function pathToggle(){
 localStorage.setItem('xtool.pathMode',pathMode()?'all':'guided')
 if(dialog.open)dialog.close()
 pathLayout()
}
function pathLayout(){
 if(walkState&&walkState.session!==s)walkState=null
 document.body.classList.toggle('pathMode',pathMode())
 document.querySelectorAll('.pathToggle').forEach(b=>b.textContent=pathMode()?'Show all controls':'Simplify controls')
}
function pathCard(){
 const ready=walkState?.session===s&&walkState.step>0
 const head=recording?'Flag it when you feel it':ready?'Continue your check':s.demo?'Practice finding a shudder':parameters().length?'What did you notice?':'Start with a recording'
 const hint=recording?'A passenger can mark a symptom. Review it after stopping.':ready?issuePlans[walkState.id][0]:s.demo?'Use the demo, or load your own XTOOL data.':parameters().length?'Pick a symptom to see which signals to compare.':'Choose live data, a CSV or a screenshot.'
 return '<div class=pathCard><div class=pathTop><div><small>'+ (s.demo?'GUIDED DEMO':'GUIDED CHECK')+'</small><h2>'+html(head)+'</h2><p>'+html(hint)+'</p></div>'+btn(recording?'Mark symptom':ready?'Continue':'Guide me',recording?'markPanel()':'pathStart()','arrow-right','primary')+'</div><div class=pathLinks>'+
 (recording?btn('Recording tips','lessonOpen(5)','book-open'):btn('Load data','pathLoad()','folder-open'))+btn('Find a tool','pathSearch()','search')+btn('','pathToggle()','','pathToggle')+'</div></div>'
}
function pathDialog(titleText,content){
 pause()
 if(dialog.open)dialog.close()
 pop(titleText,'<div id=walk>'+content+'</div>')
 dialog.scrollTop=0
 dialog.querySelector('button').setAttribute('aria-label','Close guide')
}
function pathLoad(){
 const options=[['radio','Capture live readings','Android tablet · record visible XTOOL values','liveSetup()',4],['file-spreadsheet','Open a CSV','Best for reviewing a complete test','go(5)',1],['scan-text','Read a screenshot','Extract visible numbers with OCR','go(4)',2],['folder-open','Resume a recording','Open a session saved on this device','go(3)',8]]
 pathDialog('Where is your data?',options.map(([ic,n,tip,act,l])=>'<div class=pathOption>'+btn(icon(ic)+'<span>'+n+'<small>'+tip+'</small></span>','dialog.close();'+act)+btn('Show me',l===4?'floatingGuide()':'lessonOpen('+l+')','play')+'</div>').join('')+btn('Back','pathStart()','arrow-left'))
}
function pathSearch(){
 pathDialog('Find a tool or lesson','<label>What do you want to do?<input id=walkSearch type=search placeholder="Try shudder, flags, compare, pressure…"></label><div id=walkTools></div>')
 const search=$('#walkSearch')
 const tags=['record new car','csv file import','photo android screenshot','ocr layout','live data','flags','flags setup','flags review','save backup','combine plot','zoom','oscilloscope ruler','scope images','png 4k','good bad actual','reference','target tcc slip','measure','pulse','frequency','math','replay','good bad match','error','compare','modules','case library','symptom','pressure','shudder jerks','causes','delay','manual specs','conditions','print','full screen','good bad','spikes dips dropout','fix','pan','graph','live compare','flags peaks','button overlay']
 function show(){
  const raw=search.value.trim().toLowerCase(),words=raw.split(/\s+/)
  const rows=lessons.map((l,i)=>({n:l[2],i,text:[l[0],l[2],tags[i]].join(' ').toLowerCase()})).filter(r=>words.every(w=>r.text.includes(w)))
  const id=raw?pathMatch(raw):-1
  const tools=[
   ['Floating button guide','android overlay live ocr xtool scanner practice','floatingGuide()'],
   ['Colors, fonts and animations','appearance themes dark light design','visualOpen()'],
   ['Saved sessions','recordings backup history','go(3)'],
   ['Troubleshoot screen capture','ocr system monitor permission','go(7)'],
   ['Edit marker names','flags settings customize','go(8)'],
   ['Live controls','record scanner test','liveSetup()'],
   ['Rules and conditions','factory threshold limits','go(6)']
  ]
  if(Appearance.active.tools)tools.push(['Circuit and probe placement','voltage drop test dmm diagram multimeter','visualOpen(&quot;Circuit&quot;)'],['Evidence tree','notes causes repair tests','visualOpen(&quot;Evidence&quot;)'],['Inspect samples','cursor readings waveform','visualOpen(&quot;Signals&quot;)'])
  const matched=raw?tools.filter(([n,t])=>words.every(w=>(n+' '+t).toLowerCase().includes(w))):tools.slice(0,1)
  const result=$('#walkTools')
  result.innerHTML=(id>=0&&!recording?btn('Check '+html(issuePlans[id][0]),'pathStart('+id+')','scan-search','primary'):'')+
   matched.map(([n,t,act])=>btn(n,'dialog.close();'+act,'arrow-right')).join('')+
   (raw?'':'<small>Frequent tasks</small>')+(raw?rows:rows.filter(r=>[1,4,9,14,27,29,33,37,42].includes(r.i))).map(r=>btn(html(r.n),'lessonOpen('+r.i+')','play')).join('')+
   (!rows.length&&!matched.length&&id<0?'<p>No matching lesson. Try a short phrase such as “CSV” or “flags”.</p>':'')+
   (!raw?'<details><summary>All '+lessons.length+' illustrated lessons</summary>'+rows.map(r=>btn(html(r.n),'lessonOpen('+r.i+')','play')).join('')+'</details>':'')+
   btn('Browse all tools','dialog.close();launchMenu()','layout-grid')
 }
 search.oninput=show;show();search.focus()
}
function pathMatch(text){
 if(/jerk.*shift|kick.*gear|bang.*shift|shift.*jerk/i.test(text))return 1
 if(/won.t start|doesn.t start|will not start|cuts out/i.test(text))return 9
 if(/running hot|temp.*high/i.test(text))return 11
 if(/shak.*idle|idle.*shak/i.test(text))return 2
 if(/sluggish|bogs down/i.test(text))return 3
 return issueFor(text)
}
function pathStart(id){
 if(recording)return markPanel()
 if(walkState?.session!==s)walkState={session:s,id:-1,step:0}
 if(Number.isInteger(id)){walkState.id=id;walkState.step=1;walkState.mark=null}
 pathShow(walkState.step)
}
function pathProgress(step){
 return '<div class=pathProgress>'+['Symptom','Readings','Next check'].map((n,i)=>'<span '+(i===step?'aria-current=step':'')+'>'+(i+1)+' · '+n+'</span>').join('')+'</div><small>'+html(s.demo?'Simulated data':s.name)+' · '+s.points.length+' samples</small>'
}
function pathShow(step){
 const w=walkState
 if(w.session!==s)return pathStart()
 w.step=step
 const id=w.id,keys=parameters(),name=issuePlans[id]?.[0]
 const before=pathProgress(step)
 if(!step){
  const suggested=pathMatch([...s.events].reverse().find(e=>pathMatch(e.name)>=0)?.name||'')
  const top=[...new Set([suggested,0,1,2,3,6,9].filter(n=>n>=0))]
  pathDialog('What do you feel?',before+
   '<form id=walkForm><label>Symptom or trouble code<input id=walkQuery placeholder="Jerks when shifting, P0301…"></label>'+btn('Find','', 'search','primary')+'</form><p id=walkHint role=status></p>'+
   '<div class=walkChoices>'+top.map(n=>btn(html(issuePlans[n][0]),'pathStart('+n+')',({0:'activity',1:'settings-2',2:'gauge',3:'trending-down',6:'circle-dot',9:'battery'})[n]||'scan-search')).join('')+'</div>'+
   '<label>Other symptoms and systems<select id=walkAll><option value="">Choose from all '+issuePlans.length+' guides</option>'+issuePlans.map(([t],i)=>'<option value="'+i+'">'+html(t)+'</option>').join('')+'</select></label>'+
   '<div class=flex>'+btn('Load data','pathLoad()','folder-open')+btn('Scan recording','pathScan()','scan-search')+'</div>')
  $('#walkAll').onchange=e=>{if(e.target.value!=='')pathStart(+e.target.value)}
  $('#walkForm').onsubmit=e=>{
   e.preventDefault()
   const n=pathMatch($('#walkQuery').value)
   if(n>=0)pathStart(n)
   else $('#walkHint').textContent='No direct match. Select the closest symptom below or scan the recording.'
  }
  return
 }
 const states=new Set()
 for(const p of s.points)for(const k in p.labels)states.add(k)
 const groups=relatedGroups(id,keys,[...states])
 const found=[...new Set(groups.flatMap(g=>g.found.filter(k=>keys.includes(k))))]
 const missing=[...new Set(groups.flatMap(g=>g.missing))]
 const marks=s.events.map((e,i)=>({e,i})).filter(({e})=>['Manual','Auto'].includes(e.source)&&!/^normal$/i.test(e.name)).sort((a,b)=>b.e.t-a.e.t)
 if(w.mark==null)w.mark=marks.find(({e})=>pathMatch(e.name)===id)?.i??-1
 const event=s.events[w.mark]
 const intro=before+'<h3>'+html(name)+'</h3>'
 const back=btn('Back','pathShow('+(step-1)+')','arrow-left')
 if(step===1){
  pathDialog('Which readings help?',intro+'<p>Confirm the symptom and any code definition for your vehicle. A PID is one scanner reading.</p>'+
   '<div class=walkBlock><b>'+found.length+' related numeric readings</b><p>'+html(found.join(' · ')||'No matching numbers in this session.')+'</p></div>'+
   '<div class=walkBlock><b>Start with '+html(groups[0].module)+'</b><p>'+html(groups[0].why)+'</p>'+(missing.length?'<p><b>Look for in XTOOL</b> · '+html(missing.slice(0,4).join(', '))+'</p>':'')+'</div>'+
   (marks.length?'<label>Where did it happen?<select id=walkMark><option value="-1">Whole recording</option>'+marks.map(({e,i})=>'<option value="'+i+'" '+(w.mark===i?'selected':'')+'>'+html(e.name)+' · '+matchPosition(e.t,s.indexed)+'</option>').join('')+'</select></label>':'<small>No symptom flag yet. You can inspect the full recording.</small>')+
   '<div class="flex wrap">'+back+btn(found.length?'See next check':'Plan what to record','pathShow(2)','arrow-right','primary')+'</div>'+btn('Show how to pick PIDs','lessonOpen(27)','play'))
  if($('#walkMark'))$('#walkMark').onchange=e=>w.mark=+e.target.value
  return
 }
 const changes=event&&found.length?traceSymptom(s,event).filter(c=>found.includes(c.key)):[]
 const lead=changes[0]
 w.keys=[...new Set([...changes.map(c=>c.key),...found])]
 const signal=w.keys[0]
 const part=event?'<p>'+html(event.name)+' · '+matchPosition(event.t,s.indexed)+'</p>':''
 let observation=''
 if(signal){
  observation=part+pathTrace(signal,event,lead)+
   (lead?'<p><b>'+html(lead.key)+'</b> moved from a baseline of '+matchNumber(lead.center)+' to '+matchNumber(lead.peak)+'. The first sustained change was '+matchNumber(Math.abs(lead.offset)/(s.indexed?1:1000))+(s.indexed?' samples':' s')+(lead.offset<0?' before':lead.offset>0?' after':' at')+' the flag.</p>':'<p>'+(event?'No sustained change was isolated near this flag. Check sample coverage.':'No flag selected. Compare these signals over the same interval.')+'</p>')
 }
 if(w.keys.length>1&&!s.points.some(p=>w.keys.every(k=>Number.isFinite(p.values[k]))))observation+='<p>These readings do not all share a sample. Verify clock alignment before comparing timing.</p>'
 const next=groups.find(g=>g.found.includes(signal))||groups[0]
 pathDialog('What should I check?',intro+observation+
  '<div class=walkBlock><b>'+(signal?'Compare next':'Record these together')+'</b><p>'+html(next.why)+'</p><p>'+html((signal?next.found:missing).slice(0,5).join(' · '))+(signal&&next.missing.length?'</p><p>Also record '+html(next.missing.slice(0,2).join(' and ')):'')+'</p></div>'+
  '<small>Timing alone cannot identify a failed part. Repeat under similar conditions and mark a normal interval too.</small>'+
  '<div class="flex wrap">'+back+(signal?btn('Compare signals','pathGraph()','activity','primary'):btn('Load data','pathLoad()','folder-open','primary'))+'</div>'+
  '<div class="flex wrap">'+(event?btn('Inspect flag','dialog.close();detail('+w.mark+')','flag'):'')+btn('Full PID guide','pathPlan()','list-checks')+btn('Change symptom','pathShow(0)','rotate-ccw')+'</div>')
}
function pathTrace(key,event,lead){
 const dx=s.indexed?1:1000
 const csv=lead&&s.points.some(p=>p.source==='CSV')
 const pts=event?s.points.filter(p=>(!csv||p.source==='CSV')&&p.t>=event.t-10*dx&&p.t<=event.t+5*dx):s.points
 const values=pts.filter(p=>Number.isFinite(p.values[key]))
 if(!values.length)return '<p>No matching readings near this flag.</p>'
 const min=values.reduce((a,p)=>Math.min(a,p.values[key]),Infinity),max=values.reduce((a,p)=>Math.max(a,p.values[key]),-Infinity)
 const start=event?event.t-10*dx:pts[0].t,span=event?15*dx:Math.max(1,pts.at(-1).t-start)
 const x=t=>10+300*(t-start)/span
 // At most four vertices per half-pixel bucket per uninterrupted segment.
 let path='',prev=null,bucket=[],column=-1,pen=false
 function flush(){
  for(const p of new Set(bucket.sort((a,b)=>a.t-b.t))){
   path+=(pen?'L':'M')+x(p.t).toFixed(2)+' '+(max===min?60:95-65*(p.values[key]-min)/(max-min)).toFixed(2)
   if(!pen)path+='h.7'
   pen=true
  }
  bucket=[]
 }
 for(const p of pts){
  const value=p.values[key],col=Math.floor(x(p.t)*2)
  if(!Number.isFinite(value)||p.breakBefore||prev&&!s.indexed&&p.t-prev.t>4000){flush();pen=false}
  if(!Number.isFinite(value)){prev=null;continue}
  if(col!==column){flush();column=col}
  if(!bucket.length)bucket=[p,p,p,p]
  if(value<bucket[1].values[key])bucket[1]=p
  if(value>bucket[2].values[key])bucket[2]=p
  bucket[3]=p;prev=p
 }
 flush()
 const line=(t,n,color)=>'<path d="M'+x(t)+' 23V104" stroke="'+color+'" stroke-dasharray="3 2"/><text x="'+x(t)+'" y="'+(n==='Flag'?117:16)+'" text-anchor="middle" fill="'+color+'">'+n+'</text>'
 return '<div class=pathTrace><b>'+html(key)+'</b><svg viewBox="0 0 320 122" aria-label="Recorded waveform" role=img><path d="M10 30H310M10 62H310M10 95H310" stroke="#324866"/><path class=pathCurve d="'+path+'" fill="none" stroke="#66e8ff" stroke-width="2" stroke-linejoin="round"/>'+(event?line(event.t,'Flag','#ffd275'):'')+(lead?line(lead.t,'Change','#8affbd'):'')+'</svg><span>Low '+matchNumber(min)+' · High '+matchNumber(max)+' · '+values.length+' readings</span></div>'
}
function pathAnalysis(){
 dialog.close();go(2)
}
function pathPlan(){
 pathAnalysis()
 chooseIssue(walkState.id,true)
 $('#pidCoach').scrollIntoView({block:'start'})
}
function pathGraph(){
 const w=walkState
 pathAnalysis()
 selection=w.keys;combined=true;range=s.events[w.mark]&&!s.indexed?30:0;cursor=s.events[w.mark]?.t??null;zoomLevel=1
 const menu=$('select[aria-label="Time window"]')
 if(menu)menu.value=range
 draw();$('.dark').scrollIntoView({block:'start'})
}
function pathScan(){
 if(!parameters().length)return pathLoad()
 pathAnalysis()
 const el=scanReport?.groups.length?$('#autoScan'):$('.priority')||$('#autoScan')
 el?.scrollIntoView({block:'start'})
}
