// Keep the floating graph small. Full-resolution accepted samples remain in the session.
let live,simLoop
function liveNew(){
 return {keys:[],auto:true,paused:false,points:[],flags:0,notice:'',mode:'Auto',since:0}
}
function liveAuto(keys){
 const roles=labMap(keys)
 if(roles.slip)return [...new Set([roles.slip,roles.desired,roles.pressure,roles.torque,roles.speed,roles.gear].filter(Boolean))]
 const issue=issueFor(keys.join(' '))
 const group=issue<0?[]:relatedGroups(issue,keys).flatMap(g=>g.found)
 return [...new Set(group.length>=2?group:keys)]
}
function livePush(state,p){
 const prior=state.points.at(-1)
 if(prior&&p.t<=prior.t)return false
 state.points.push(p)
 if(state.points.length>120)state.points.shift()
 if(state.auto){
  const names=[...new Set(state.points.slice(-6).flatMap(q=>Object.keys(q.values)))]
  state.keys=state.reference?[state.reference.signal,state.reference.key]:liveAuto(names.filter(k=>!k.startsWith('ƒ ')))
 }
 state.notice=''
 return true
}
function liveModel(d){
 const last=d.points.at(-1),until=last?.t||0,pts=d.points.filter(p=>p.t>=until-30000)
 const keys=[...new Set([...d.keys,...pts.flatMap(p=>Object.keys(p.values))])]
 const scale=new Map()
 for(const k of d.keys){
  const unit=labUnit(k)||(k===d.reference?.key?d.reference.signal:k),stats=labStats(pts,k)
  if(!stats)continue
  const old=scale.get(unit)||[Infinity,-Infinity]
  scale.set(unit,[Math.min(old[0],stats.min),Math.max(old[1],stats.max)])
 }
 const traces=d.keys.map(k=>{
  const [lo,hi]=scale.get(labUnit(k)||(k===d.reference?.key?d.reference.signal:k))||[0,1],points=[]
  pts.forEach((p,i)=>{
   const v=p.values[k]
   if(i&&(p.breakBefore||p.t-pts[i-1].t>5000))points.push(null)
   points.push(Number.isFinite(v)?[(p.t-until)/30000+1,hi===lo?.5:(v-lo)/(hi-lo)]:null)
  })
  return points
 })
 const rows=keys.map(k=>({name:k,index:d.keys.indexOf(k),value:matchNumber(last?.values[k])}))
 const m=labMap(keys),unit=labUnit(m.slip),gap=last?.values[m.slip]-last?.values[m.desired]
 const delta=Number.isFinite(gap)&&unit&&unit===labUnit(m.desired)?' · Δ slip '+matchNumber(gap)+' '+unit:''
 return {title:(d.paused?'Paused':!last?'Waiting':d.auto?'Auto':'Custom')+' · '+d.keys.length+' PIDs',summary:(d.notice||((last?.source||'Waiting for XTOOL')+' · '+d.points.length+' recent'+delta))+'\n30 s · scales by unit · '+d.flags+' flags',paused:d.paused,traces,rows}
}
function liveSend(){
 if(!live||!recording)return
 if(native?.liveData){
  const graph=live.mode==='Graph'&&!live.numericView
  native.liveData(JSON.stringify(assistStatus(live,graph?visionModel(live):liveModel(live))))
 }
 if($('#liveState'))$('#liveState').innerHTML=icon('radio')+(live.paused?'Paused':'Live controls')
}
function liveApply(){
 if(!live)return
 selection=live.keys.filter(k=>!k.startsWith('ƒ ')&&!k.startsWith('Good · '))
 if($('#channels')&&!document.hidden)draw()
 liveSend()
}
function liveStamp(name,ms=0){
 if(!recording||!live)return
 if(live.mode==='Graph'){
  live.graphNote='Flag saved · '+name
  if(live.graphFrame)visionStore(live,true)
  else live.graphNote='Flag only · waiting for graph'
 }
 mark(name,'Manual',ms)
 live.flags=s.events.length;live.notice='Flag saved · '+name
 liveSend()
}
function liveChoose(d,action,key){
 if(action==='auto'){
  d.auto=true;d.keys=d.reference?[d.reference.signal,d.reference.key]:liveAuto([...new Set(d.points.slice(-6).flatMap(p=>Object.keys(p.values)))].filter(k=>!k.startsWith('ƒ ')))
 }else if(action==='toggle'){
  if(!d.points.some(p=>Object.hasOwnProperty.call(p.values,key))&&!d.keys.includes(key))return
  if(d.keys.includes(key)&&d.keys.length===1){d.notice='Keep at least one PID';return}
  d.auto=false;d.keys=d.keys.includes(key)?d.keys.filter(k=>k!==key):[...d.keys,key]
 }
 d.notice=''
}
function liveAction(action,key){
 if(!live||!recording)return
 if(action==='view'&&live.mode==='Graph'){
  live.numericView=!live.numericView
  if(live.numericView&&!live.points.length)live.notice='Set a numeric PID region for this view'
  liveSend();return
 }
 if(action==='freeze'){liveStamp(live.mode==='Graph'?'Graph freeze':'Numeric snapshot');return}
 if(action==='finish'){
  const keys=live.keys.filter(k=>!k.startsWith('ƒ ')&&!k.startsWith('Good · '))
  stop()
  if(s.points.length||s.graphFrames?.length){combined=true;go(2);selection=keys;draw()}
  else notify('Session saved with no readings. Check the XTOOL package and OCR layout.')
  return
 }
 if(live.mode==='Graph'&&!live.numericView&&['auto','toggle','freeze'].includes(action)){visionToggle(action,key);liveSend();return}
 if(action==='pause'){
  live.paused=!live.paused;native?.hold?.(live.paused)
  live.cue="";live.cueAt=0;live.since=mono();live.breakBefore=true;live.over=null
  resetRules();rule={...settings}
  mark(live.paused?'Capture paused':'Capture resumed','System');live.flags=s.events.length
  save()
 }else if(action!=='refresh')liveChoose(live,action,key)
 liveApply()
}
function liveSetup(){
 pause()
 const ready=native?.liveStatus?.()
 pop('Live test','<div class=liveIntro>'+icon('activity')+'<div><b>Record while XTOOL is open</b><small>Layout · '+html(ocrProfile())+' · '+html(settings.hint)+'</small></div></div>'+
 btn('Live settings help','lessonOpen(4)','circle-help','guideLink')+btn('Floating button · Show me','floatingGuide()','pointer','fgLaunch').replace('<button ','<button id=fgLaunch ')+
 '<div class="visionStart">'+btn('Graph setup','visionSetup()','chart-no-axes-combined')+'<small>'+ (visionProfile()?visionProfile().tracks.length+' saved colors · select Graph in Detection':'Trace colored waveforms directly from XTOOL Data View')+'</small></div>'+
 (native?'<p>Only operate while parked or as a passenger. Screen sharing can expose notifications. Keep the panel away from PID rows and stop sharing after the test.</p>'+
 (ready?'':btn('Enable Android accessibility','native.accessibility()','settings','space')+'<p>Enable Companion on a trusted tablet, then come back and tap Start. Accessibility identifies the selected app.</p>')+
 (recording?'':field('Test name','vehicle','XTOOL road test'))+
 pick('Detection','liveMethod',['Auto · text first, OCR fallback','OCR only · use saved crop','Graph · colored traces'],live?.mode==='Graph'?'Graph · colored traces':live?.mode==='OCR'?'OCR only · use saved crop':'Auto · text first, OCR fallback')+
 assistSettings()+field('Optional TCC gap flag · rpm','liveLimit',recording&&live?.limit||'','number')+
 '<small>Blank disables this extra flag. Requires actual and desired slip above the absolute gap limit for two samples within 4 seconds. Other enabled rules still apply.</small>'+
 '<p>Allow the overlay and screen capture, then switch to XTOOL live data. Look at the bottom right. Drag the floating button away from readings, tap to expand or hold and release to flag. Tap the title to shrink.</p>'+
 '<details><summary>How do I know it is recording?</summary><p>Green means fresh data reached Companion in the last five seconds. Text uses accessibility. OCR reads pixels. Amber means waiting, paused or playback. Red marks a flag.</p><p>REC seen is an estimate from visible XTOOL recording text. Check XTOOL’s timer yourself. A graphic icon alone cannot confirm saving. Playback can still be logged. Pause Companion before replay.</p></details>'+
 '<div class="flex wrap space">'+btn(recording?'Show live panel':'Start live test','liveStart()','radio','primary')+(recording?btn(live?.paused?'Resume':'Pause','dialog.close();liveAction(&quot;pause&quot;)')+btn('Finish & review','dialog.close();liveAction(&quot;finish&quot;)','square'):'')+'</div><p id=liveMessage role=status></p>':'<p>The floating panel requires the Android APK. Try a simulated transmission test here.</p>')+
 '<div class="flex wrap space">'+(!recording?btn('Try live demo','liveDemo()','play')+btn('Set OCR area','dialog.close();go(4)','scan-text')+btn('Auto flags','dialog.close();go(6)','flag'):'')+btn('Setup & status','dialog.close();go(7)','settings')+'</div><p>Drag the top bar to move it or tap to minimize. Tap Flag for an instant marker. Hold a symptom under Flags to mark duration.</p>')
}
function liveStart(){
 if(!native?.liveStatus?.())return $('#liveMessage').textContent='Enable Companion accessibility first.'
 const limit=+$('#liveLimit').value
 if(!Number.isFinite(limit)||limit<0)return $('#liveMessage').textContent='Use a positive gap or leave it blank.'
 const method=$('#liveMethod').selectedIndex,ocr=method!==0,graph=method===2?visionProfile():null
 if(method===2&&!graph)return $('#liveMessage').textContent='Use Graph setup to save a plot area and colors first.'
 let opts
 try{opts=assistOptions(method)}catch(e){$('#liveMessage').textContent=e.message;return}
 if(!recording)start()
 else dialog.close()
 if(live.paused)liveAction('pause')
 if(live.reference!==opts.reference){live.points=[];live.keys=[];live.auto=true;live.match=''}
 Object.assign(live,opts);live.numericView=false
 if(opts.reference){const {name,signal,conditions}=opts.reference;s.refInfo={name,signal,conditions}}
 live.limit=limit;live.mode=graph?'Graph':ocr?'OCR':'Auto';live.graph=graph;live.graphNames=null;live.graphFrame=null;live.graphNote='';live.clock=null
 combined=true;go(0);liveApply();native.liveTest(ocr)
}
let rehearsal
function liveDemo(){
 clearInterval(simLoop)
 const d=rehearsal=liveNew()
 d.events=[]
 pop('Simulated live test','<div id=sim><div class=row><b id=simTitle></b>'+btn('Flag','simAction(3)','flag','primary')+'</div><canvas></canvas><div id=simStatus></div><div class=simBar>'+btn('Auto','simAction(0)','scan-line')+btn('PIDs','simAction(1)','sliders-horizontal')+btn('Flags','simAction(2)','flag')+btn('Guide','simAction(7)','book-open')+btn('Pause','simAction(4)','pause')+'</div><div id=simRows></div><div id=simCoach hidden></div></div><p>Simulated TCC event · Tap a PID to customize the graph. Finish opens a temporary Lab recording.</p>'+btn('Finish & review','simAction(5)','activity','primary space'))
 const sample=()=>{
  const i=d.index++,x= Math.sin(i/10),slip=15+4*x+95*Math.exp(-(((i%48-26)/4)**2))
  const raw='TCC Slip\n'+slip.toFixed(1)+' rpm\nDesired TCC Slip\n15 rpm\nLine Pressure\n'+(120+10*x-slip*.1).toFixed(1)+' psi\nEngine torque\n'+(140+40*x).toFixed(1)+' lb-ft\nVehicle speed\n'+(52+4*x).toFixed(1)+' mph\nGear 5'
  const p={t:i*500,values:readText(raw).values,source:'Simulation'}
  assistScreen(d,'Graph · changing',p.t);livePush(d,assistPoint(d,p));d.history.push(p)
 }
 d.index=0;d.history=[]
 d.reference={signal:'TCC Slip (rpm)',key:'Good · TCC Slip (rpm)',conditions:[{pid:'Vehicle speed (mph)',tol:2},{pid:'Gear',tol:0}],points:Array.from({length:100},(_,j)=>({values:{'TCC Slip (rpm)':14+Math.sin(j/9)*3,'Vehicle speed (mph)':47+j/10,Gear:5}}))}
 for(let j=0;j<36;j++)sample()
 simDraw()
 simLoop=setInterval(()=>{
  if(!dialog.open||!$('#sim')||d!==rehearsal){clearInterval(simLoop);return}
  if(!d.paused&&d.history.length<7200){sample();simDraw()}
 },500)
}
function simAction(n,key){
 const d=rehearsal
 if(n===0)liveChoose(d,'auto')
 if(n<=2||n===7){d.showFlags=n===2;d.guide=n===7}
 if(n===3){d.events.push({t:d.points.at(-1).t,name:key||'Flag',source:'Manual'});d.flags++;d.notice='Saved · '+(key||'Flag')}
 if(n===4)d.paused=!d.paused
 if(n===5){
  clearInterval(simLoop);dialog.close();go(10)
  labOpen({points:d.history.map(p=>({...p,values:{...p.values,...p.derived,...(p.expected?{[d.reference.key]:p.expected.value}:{})}})),name:'Simulation · live test',events:d.events,practice:true,indexed:false})
  bench.k=d.keys[0];bench.b=d.keys[1]||'';$('#second').value=bench.b;labSelect(bench.k)
  labTab(1);return
 }
 if(n===6)liveChoose(d,'toggle',key)
 simDraw()
}
function simDraw(){
 const d=rehearsal,m=assistStatus(d,liveModel(d)),colors=['#4edcfa','#ffbf62','#a48aff','#53edb9','#ff889a']
 $('#simTitle').textContent=m.title
 $('#simStatus').textContent=m.summary
 $('#simCoach').textContent=[m.screen,m.tip,m.readings,m.context].filter(Boolean).join('\n')
 $('#simCoach').hidden=!d.guide;$('#simRows').hidden=!!d.guide
 $('.simBar button:last-child').innerHTML=d.paused?icon('play')+'Resume':icon('pause')+'Pause'
 Array.from($('.simBar').children).forEach((el,i)=>el.classList.toggle('chosen',i===(d.showFlags?2:d.guide?3:d.auto?0:1)))
 const c=$('#sim canvas'),w=c.clientWidth,h=c.clientHeight,g=plotContext(c,w,h)
 g.fillStyle='#25405b'
 for(let i=1;i<6;i++)g.fillRect(0,h*i/6,w,1)
 for(let i=1;i<10;i++)g.fillRect(w*i/10,0,1,h)
 m.traces.forEach((pts,i)=>{
  g.beginPath();g.strokeStyle=i===m.ghost?'#7bffafbb':colors[i%5];g.lineWidth=i===m.ghost?1.2:2
  for(const p of pts)if(p)g.lineTo(w*p[0],h*(.9-.8*p[1]))
  g.stroke()
 })
 const list=$('#simRows'),names=d.showFlags?settings.names:m.rows.map(r=>r.name)
 if(list.dataset.key!==JSON.stringify(names)){
  list.dataset.key=JSON.stringify(names);list.innerHTML=''
  names.forEach(name=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>simAction(d.showFlags?3:6,name);list.append(b)})
 }
 if(!d.showFlags)m.rows.forEach((r,i)=>{
  const b=list.children[i];b.textContent=(r.index>=0?'● ':'○ ')+r.name+'   '+r.value;b.style.color=r.index>=0&&r.index===m.ghost?'#7bffaf':colors[r.index%5]||'#cad7ee'
 })
}

function liveGapCheck(d,p){
 const m=labMap(Object.keys(p.values))
 const error=p.values[m.slip]-p.values[m.desired]
 if(!d.limit||labUnit(m.slip)!=='rpm'||labUnit(m.desired)!=='rpm'||!Number.isFinite(error)||Math.abs(error)<=d.limit){
  d.over=null;d.latched=false;return false
 }
 const prior=d.over;d.over=p.t
 if(prior==null||p.t-prior>4000){d.latched=false;return false}
 if(d.latched||p.t-(d.lastFlag??-Infinity)<10000)return false
 d.latched=true;d.lastFlag=p.t
 return true
}
function liveSummary(){
 if(!s.liveKeys?.length)return ''
 const points=s.points.filter(p=>['Live OCR','Accessibility'].includes(p.source)),flags=s.events.map((e,i)=>({...e,i})).filter(e=>e.source!=='System')
 if(!points.length)return ''
 const span=points.at(-1).t-points[0].t
 const rate=span>0?((points.length-1)*1000/span).toFixed(2)+' samples/s average including pauses':'Single observation'
 return card('<div class=liveIntro>'+icon('activity')+'<div><b>Live test review · '+points.length+' readings</b><small>'+rate+' · '+flags.length+' flags</small></div></div><p>'+s.liveKeys.map(html).join(' · ')+'</p><div class="flex wrap space">'+btn('Combined graph','liveInspect()','activity','primary')+btn('All markers','go(1)','flag')+btn('Diagnostic Lab','go(10)','scan-search')+'</div><div class="flex wrap space">'+flags.slice(-6).reverse().map(e=>btn(clock(e.t)+' · '+html(e.name),'liveInspect('+e.i+')','flag')).join('')+'</div><p>Tap a flag to center the graph. Check original XTOOL data for fast changes or OCR errors.</p>')
}
function liveInspect(i){
 pause();combined=true;selection=s.liveKeys.filter(k=>parameters().includes(k))
 range=i==null?0:30;cursor=i==null?null:s.events[i].t
 render()
 $('.dark')?.scrollIntoView({block:'start'})
}
