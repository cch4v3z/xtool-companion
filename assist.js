// Derived readings are kept apart from acquired channels.
function scannerCue(d,raw,at){
 const playback=/playback|replay|recorded data|play back|回放/i.test(raw)
 const rec=/\bstop recording\b|\brecording in progress\b|^\s*(?:rec|recording)\s*\d+:\d+/im.test(raw)
 if(playback||rec||/start recording|recording stopped/i.test(raw)){
  d.cue=playback?'Playback':/start recording|recording stopped/i.test(raw)?'':'REC seen'
  d.cueAt=at
 }
}
function screenGuess(raw,hasValues=false){
 const states=[
  ['Playback',/playback|replay|recorded data|play back|回放/i],
  ['Freeze frame',/freeze[ -]?frame/i],
  ['Active test',/actuator test|active test|bi.directional|output control/i],
  ['Special functions',/special function|service reset|relearn/i],
  ['Trouble codes',/read codes|trouble codes|dtc list|fault codes/i],
  ['Module selection',/module selection|system selection|control units|system scan/i],
  ['Recording indicator',/stop recording|recording in progress|^recording\s*\d+:/im],
  ['Graph view',/data view|multi axes|view axes|waveform|graph view/i],
  ['Live readings',/live data|data stream|data list/i]
 ]
 return states.find(([,re])=>re.test(raw))?.[0]||(hasValues?'Numeric readings':'Unknown screen')
}
function assistScreen(d,state,t){
 if(d.paused)return
 if(d.screen===state){d.screenAt=t;d.pendingScreen='';return}
 if(d.pendingScreen!==state){d.pendingScreen=state;d.confirm=0}
 if(++d.confirm<2&&d.screen&&t-d.screenAt<3000)return
 d.screen=state;d.screenAt=t;d.pendingScreen=''
 if(d===live&&recording){
  const history=s.screenLog||=[]
  if(history.at(-1)?.name!==state)history.push({name:state,t})
 }
}
function screenText(text,ts){
 if(!recording||!live||ts<base||live.paused)return
 const before=live.cue
 scannerCue(live,text,ts)
 const state=screenGuess(text)
 const changed=state!=='Unknown screen'&&live.mode!=='Graph'&&live.screen!==state
 if(changed)assistScreen(live,state,ts-base)
 if(changed||before!==live.cue||(live.cueAt===ts&&ts-(live.sentCue||0)>1000)){
  live.sentCue=ts;liveSend()
 }
}
function assistPlan(keys){
 const names=keys.filter(k=>!k.startsWith('ƒ ')&&!k.startsWith('Good · '))
 const m=labMap(names)
 let id=m.slip||m.desired?0:issueFor(names.join(' '))
 if(id<0&&m.pressure)id=1
 if(id<0)return {name:'PID review',missing:[],why:'Select related signals with matching operating conditions.'}
 const groups=relatedGroups(id,names)
 const ordered=[...groups].sort((a,b)=>b.found.length-a.found.length)
 return {name:issuePlans[id][0],missing:[...new Set(ordered.flatMap(g=>g.missing))].slice(0,5),why:ordered[0].why}
}
function assistPoint(d,p){
 const prev=d.points.at(-1),keys=Object.keys(p.values),m=labMap(keys)
 const rows=prev&&!p.breakBefore?[prev,p]:[p]
 const calc=labVirtual(rows,m,false,0).points.at(-1)
 const target=keys.find(k=>/line pressure/i.test(k)&&/desired|command|target/i.test(k))
 const u=labUnit(target)
 if(u&&m.pressure&&u===labUnit(m.pressure))calc.values['ƒ Pressure error ('+u+')']=p.values[m.pressure]-p.values[target]
 const derived=Object.fromEntries(Object.entries(calc.values).filter(([k,v])=>k.startsWith('ƒ ')&&Number.isFinite(v)))
 if(Object.keys(derived).length)p.derived=derived
 if(d.reference){
  const ref=d.reference,{signal,conditions}=ref
  const match=labExpected([p],ref.points,signal,conditions,ref)[0]
  if(match){
   calc.values[ref.key]=match.value
   p.expected={signal,value:match.value,n:match.n}
  }
  d.match=match?'Good Δ '+matchNumber(p.values[signal]-match.value)+' · '+match.n+' matches':'No good match'
 }
 return calc
}
function assistStatus(d,model){
 const last=d.points.at(-1)
 const keys=d.mode==='Graph'&&d.graphFrame?d.graphFrame.tracks.map(t=>t.name):Object.keys(last?.values||{})
 const plan=assistPlan(keys)
 const active=d===live&&recording
 const left=active?Math.ceil(((d.until||0)-elapsed())/1000):0
 if(active){
  const graph=d.mode==='Graph'&&!d.numericView
  if(!graph&&d.points.length){
   const end=d.points.at(-1).t
   model.marks=s.events.slice(-40).filter(e=>e.source!=='System'&&e.t>=end-30000&&e.t<=end+5000).map(e=>Math.min(1,1+(e.t-end)/30000))
  }
  const sample=graph?d.graphFrame:d.points.at(-1)
  if(sample&&base+sample.t>=(d.since||0)&&(!graph||sample.tracks?.length)){
   model.sampleAt=base+sample.t
   model.feed=graph?'Graph':(sample.source==='Accessibility'?'Text':'OCR')+' · '+Object.keys(sample.values).filter(k=>!k.startsWith('ƒ ')&&!k.startsWith('Good · ')).length+' PIDs'
  }
  model.cue=d.cue||'';model.cueAt=d.cueAt
 }
 model.screen=(d.screen||'Waiting for screen')+' · inferred'
 const recent=d.points.slice(-20)
 const hz=recent.length>1?(recent.length-1)*1000/(last.t-recent[0].t):0
 const coverage=recent.length&&d.keys?.length?Math.round(100*recent.reduce((n,p)=>n+d.keys.filter(k=>Number.isFinite(p.values[k])).length,0)/(recent.length*d.keys.length)):null
 const quality=d.mode==='Graph'||!hz?'':hz.toFixed(1)+' Hz'+(coverage==null?'':' · '+coverage+'% PID coverage')+(hz<2?' · Slow feed may miss spikes':'')+' · Check OCR against scanner\n'
 model.tip=quality+plan.name+'\n'+(plan.missing.length?'Also capture '+plan.missing.join(', ')+'\n':'')+plan.why
 model.readings=Object.entries(last?.values||{}).filter(([k])=>k.startsWith('ƒ ')).map(([k,v])=>k+'  '+matchNumber(v)).join('\n')
 model.context=[d.guidance||'',left>0?'Black box · '+left+'s remaining':'',d.match||''].filter(Boolean).join('  ')
 model.ghost=d.reference?model.rows.find(r=>r.name===d.reference.key)?.index??-1:-1
 if(model.ghost>=0)model.title='Good vs actual'
 if(d.paused)model.title='Paused'
 if(!model.tone)model.tone=d.paused?'idle':d.notice?.startsWith('Flag')?'alert':d.points.length?'tracking':'waiting'
 return model
}
let assistFile
async function assistLoad(file){
 if(!file)return
 const el=$('#referenceFields'),submit=$('#liveMessage')?.previousElementSibling?.querySelector('button')
 assistFile=null;el.textContent='Reading reference…';if(submit)submit.disabled=true
 try{
  const parsed=parseCSV(decodeCSV(await file.arrayBuffer()))
  if(!el.isConnected)return
  const keys=[...new Set(parsed.points.flatMap(p=>Object.keys(p.values)))]
  if(keys.length<2||parsed.points.length<3)throw Error('Choose at least two numeric signals and three rows.')
  const m=labMap(keys)
  assistFile={name:file.name,points:parsed.points}
  el.innerHTML=pick('Signal to compare','goodPID',keys,m.slip||m.pressure||keys[0])+
    [m.gear,m.speed,m.torque||keys.find(k=>/load/i.test(k))].map((v,j)=>'<div class=assistPair>'+pick('Condition '+(j+1),'refC'+j,['',...keys],v)+field('Tolerance ±','refT'+j,[0,2,10][j],'number')+'</div>').join('')+
    '<label><input type=checkbox id=verifiedRef> I verified this normal run, the PID names, units and operating conditions.</label>'
 }catch(e){el.textContent=e.message}finally{if(submit)submit.disabled=false}
}
function assistSettings(){
 assistFile=null
 return '<details class=assistSetup><summary>Black box & known-good overlay</summary><p>Each flag keeps the surrounding readings in this session. Continue recording through recovery.</p><div class=assistPair>'+field('Before (s)','bbPre',recording?(live?.pre??30):30,'number')+field('After (s)','bbPost',recording?(live?.post??15):15,'number')+'</div><p>Optional numeric reference · Select a verified normal CSV. Names and units must match exactly. Choose independent conditions. A thin green line shows the median of 3–9 comparable readings. Missing matches leave gaps.</p><label>Known-good CSV<input type=file onchange="assistLoad(this.files[0])"></label><div id=referenceFields></div>'+(recording&&live?.reference?'<label><input type=checkbox id=clearGood> Remove current reference</label>':'')+'</details>'
}
function assistOptions(method){
 const pre=$('#bbPre').valueAsNumber,post=$('#bbPost').valueAsNumber
 if(![pre,post].every(n=>n>=0&&n<=300))throw Error('Use 0–300 seconds for each capture window.')
 let reference=recording&&!$('#clearGood')?.checked?live?.reference:null
 if(assistFile){
  const signal=$('#goodPID').value,conditions=[0,1,2].map(j=>({pid:$('#refC'+j).value,tol:$('#refT'+j).valueAsNumber})).filter(c=>c.pid)
  if(!$('#verifiedRef').checked)throw Error('Confirm the normal recording and units first.')
  if(!conditions.length||conditions.some(c=>c.pid===signal||!(c.tol>=0))||new Set(conditions.map(c=>c.pid)).size!==conditions.length)throw Error('Select distinct conditions other than the target and set their tolerances.')
  reference={...assistFile,signal,conditions,key:'Good · '+signal}
 }
 if(reference&&method===2&&!visionProfile()?.regions.pids)throw Error('The live reference needs the numeric PID region in Graph setup, or choose Auto or OCR only.')
 return {pre,post,reference}
}
function assistFlag(e){
 if(!recording||!live||!e||e.source==='System'||e.source==='Graph timer')return
 const start=Math.max(0,e.t-(live.pre??30)*1000),end=e.t+(e.duration||0)+(live.post??15)*1000
 e.box={start,end,screen:live.screen||'Unknown',pre:live.pre??30,post:live.post??15}
 live.until=Math.max(live.until||0,end)
}
function boxReview(){
 const events=s.events.map((e,i)=>({...e,i})).filter(e=>e.box)
 if(!events.length&&!s.screenLog?.length)return ''
 return card(row(title('Diagnostic black box'),'<span class=pill>'+events.length+' flags</span>')+
 '<p>Review recorded samples before and after each flag. Times include pauses and gaps. Screen names are estimates.</p><div class="flex wrap space">'+events.slice().reverse().map(e=>btn(clock(e.t)+' · '+html(e.name),'boxShow('+e.i+')','flag')).join('')+'</div>'+
 (s.screenLog?.length?'<details class=space><summary>Detected screen history</summary>'+s.screenLog.map(q=>'<p>'+clock(q.t)+' · '+html(q.name)+'</p>').join('')+'</details>':''))
}
function boxRows(e){
 return s.points.filter(p=>p.t>=e.box.start&&p.t<=e.box.end&&['Live OCR','Accessibility','OCR'].includes(p.source)).map(p=>({...p,values:{...p.values,...p.derived,...(p.expected?{['Good · '+p.expected.signal]:p.expected.value}:{})}}))
}
function boxShow(i){
 const e=s.events[i],{start,end,screen}=e.box,points=boxRows(e),frames=(s.graphFrames||[]).map((f,j)=>({...f,j})).filter(f=>f.t>=start&&f.t<=end)
 const before=points.filter(p=>p.t<e.t).length
 const after=points.filter(p=>p.t>e.t+(e.duration||0)).length
 const nearest=points.reduce((a,b)=>!a||Math.abs(a.t-e.t)>Math.abs(b.t-e.t)?b:a,null)
 const plan=assistPlan(Object.keys(nearest?.values||{}))
 pop(html(e.name),flagPanel()+' <div class=liveIntro>'+icon('history')+'<div><b>'+clock(start)+' → '+clock(Math.min(end,s.end))+'</b><small>'+html(screen)+' · inferred</small></div></div><p>'+before+' samples before · '+after+' after · '+frames.length+' graph frames</p><p>'+((e.t<e.box.pre*1000||s.end<end)?'Partial capture · session boundary. ':'')+'Requested '+e.box.pre+' s before and '+e.box.post+' s after.</p><div class="flex wrap space">'+(points.length>1?btn('Inspect window','boxLab('+i+')','activity','primary'):'')+(frames.length?btn('Replay frames','dialog.close();visionReplay('+frames[0].j+','+frames.at(-1).j+')','play'):'')+btn('Marker details','dialog.close();detail('+i+')','flag')+'</div>'+
 (nearest?'<h3 class=space>Nearest reading · '+matchNumber(nearest.t-e.t)+' ms</h3>'+Object.entries(nearest.values).map(([k,v])=>row(html(k),matchNumber(v))).join('')+'<p>'+html(plan.why)+'</p>':'<p>No numeric capture in this window.</p>'))
 flagOpen(i)
}
function boxLab(i){
 const e=s.events[i]
 dialog.close();go(10);labOpen({name:'Event · '+e.name,events:[e],points:boxRows(e),indexed:false})
 bench.i=labIndex(e.t);labTab(1);labReview(bench.i)
}

// Event inspector. Keep acquisition time and the user's chosen sample independent.
function flagPanel(){
 return '<section id="flagScope"><div id="flagFields"></div><canvas hidden aria-label="Flag waveform. Drag to inspect samples"></canvas><div id="flagInfo" aria-live="polite"></div><div class="flex wrap" id="flagTools"></div></section>'
}
async function flagOpen(i,mode){
 const root=$('#flagScope'),session=s,e=s.events[i]
 if(!root||!e)return
 dialog.scrollTop=0
 const fields=$('#flagFields'),info=$('#flagInfo'),tools=$('#flagTools'),c=$('#flagScope canvas')
 const start=e.box?.start??e.t-(s.indexed?100:15000),end=e.box?.end??e.t+(e.duration||0)+(s.indexed?100:15000)
 let rows=s.points.filter(p=>p.t>=start&&p.t<=end).map(p=>({t:p.t,breakBefore:p.breakBefore,v:{...p.values,...p.derived,...(p.expected?{['Good · '+p.expected.signal]:p.expected.value}:{})}}))
 let keys=[...new Set(rows.flatMap(p=>Object.keys(p.v)))],frame=null,origin=e.t
 const numeric=keys.length
 const f=(s.graphFrames||[]).filter(f=>f.flag&&Math.abs(f.t-e.t)<=5000).sort((a,b)=>Math.abs(a.t-e.t)-Math.abs(b.t-e.t))[0]
 if(!numeric||f&&(mode==='graph'||!mode&&e.wavePin?.frame)){
  if(!f){info.textContent='No waveform samples near this flag.';return}
  frame=await data(f.key)
  if(!root.isConnected||s!==session)return
  if(!frame){info.textContent='Frozen frame unavailable on this device.';return}
  keys=frame.tracks.map(t=>t.name)
  rows=Array.from({length:Math.max(...frame.tracks.map(t=>t.ys.length))},(_,t)=>({t,v:Object.fromEntries(frame.tracks.map(tr=>[tr.name,tr.ys[t]==null?null:tr.ys[t]/10]))}))
  origin=null
 }
 const pin=e.wavePin,first=pin?.key||s.guided?.find(r=>r.id===e.ruleId)?.expectation.key||selection.find(k=>keys.includes(k))||keys.find(k=>/slip/i.test(k))
 fields.innerHTML=pick('Inspect waveform','flagPid',keys,first)+(frame?'<small>Frozen XTOOL plot · height % by image column. Exact flag position unavailable.</small>':'<small>Amber flag · green high · pink low · white cursor</small>')
 if(numeric&&f){
  const change=document.createElement('button')
  change.textContent=frame?'Show recorded PIDs':'Show frozen graph'
  change.onclick=()=>{root.outerHTML=flagPanel();flagOpen(i,frame?'numeric':'graph')}
  fields.prepend(change)
 }
 const select=$('#flagPid')
 let pts,view,left,right,low,high,jump,current,zoom,center
 const time=t=>frame?'Column '+t:s.indexed?'#'+(t+1):clock(t)+'.'+String(Math.floor(t%1000)).padStart(3,'0')
 const offset=t=>frame?'':(t>=origin?'+':'')+matchNumber(s.indexed?t-origin:(t-origin)/1000)+(s.indexed?' samples':' s')
 const gap=(a,b)=>b.skip||(!frame&&!s.indexed&&b.t-a.t>4000)
 const near=t=>pts.reduce((a,b)=>Math.abs(t-b.t)<Math.abs(t-a.t)?b:a)
 function renderPlot(g,w,h){
  const x=t=>14+(w-28)*(t-left)/(right-left),y=v=>h-38-(h-80)*(high.v===low.v?.5:(v-low.v)/(high.v-low.v))
  g.fillStyle='#08172c';g.fillRect(0,0,w,h)
  g.lineWidth=1;g.strokeStyle='#1b3650'
  for(let j=1;j<10;j++){g.beginPath();g.moveTo(j*w/10,0);g.lineTo(j*w/10,h);g.stroke()}
  for(let j=1;j<7;j++){g.beginPath();g.moveTo(0,j*h/7);g.lineTo(w,j*h/7);g.stroke()}
  g.font='bold 12px sans-serif'
  if(origin!=null&&origin>=left&&origin<=right){
   const a=x(origin)
   g.fillStyle='#ffbc481c';g.fillRect(a,0,Math.max(2,x(Math.min(right,origin+(e.duration||0)))-a),h)
   g.fillStyle='#ffbc48';g.fillRect(a-1,0,2,h);g.fillText('⚑ Flag',Math.min(a+4,w-46),17)
  }
  const dot=(p,color,r)=>{g.fillStyle=color;g.beginPath();g.arc(x(p.t),y(p.v),r,0,Math.PI*2);g.fill()}
  g.strokeStyle='#41d9ff';g.lineWidth=1.9;g.lineJoin='round';g.beginPath()
  view.forEach((p,j)=>{g[j&&!gap(view[j-1],p)?'lineTo':'moveTo'](x(p.t),y(p.v))})
  g.stroke()
  if(view.length<160)for(const p of view)dot(p,'#6eeaff',2.1)
  for(const [p,color,dy] of [[high,'#4ef4ac',-10],[low,'#ff7eaa',20]]){
   dot(p,color,5);g.fillStyle=color;g.fillText(matchNumber(p.v),Math.min(w-70,x(p.t)),y(p.v)+dy,65)
  }
  if(jump){g.strokeStyle='#ffac57';g.lineWidth=3;g.beginPath();g.moveTo(x(jump.prev.t),y(jump.prev.v));g.lineTo(x(jump.t),y(jump.v));g.stroke()}
  g.fillStyle='#ffffff80';g.fillRect(x(current.t),0,1,h);dot(current,'white',7);dot(current,'#076bdf',4)
  g.fillStyle='#a6c3e0';g.font='11px monospace';g.fillText(time(left),5,h-6);g.textAlign='right';g.fillText(time(right),w-5,h-6);g.textAlign='left'
 }
 function draw(){
  if(!current||!c.clientWidth)return
  renderPlot(plotContext(c,c.clientWidth,c.clientHeight),c.clientWidth,c.clientHeight)
  info.textContent=time(current.t)+'  ·  '+matchNumber(current.v)+(frame?' %':'  ·  '+offset(current.t))+(current===jump?'  ·  Δ '+matchNumber(current.v-jump.prev.v):'')
 }
 function range(){
  const a=Math.min(pts[0].t,origin??Infinity),b=Math.max(pts.at(-1).t,origin??-Infinity)
  const width=Math.max(1,Math.ceil((b-a)/zoom))
  left=Math.max(a,Math.min(b-width,Math.round(center-width/2)));right=left+width
  view=pts.filter(p=>p.t>=left&&p.t<=right)
  low=high=view[0];jump=null
  view.forEach((p,j)=>{
   if(p.v>high.v)high=p
   if(p.v<low.v)low=p
   if(j&&!gap(view[j-1],p)){
    p.prev=view[j-1]
    if(p.v!==p.prev.v&&(!jump||Math.abs(p.v-p.prev.v)>Math.abs(jump.v-jump.prev.v)))jump=p
   }
  })
  tools.innerHTML=''
  function add(label,action){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;tools.append(b)}
  function focus(p){current=p;draw()}
  add('↑ Peak',()=>focus(high));add('↓ Dip',()=>focus(low))
  if(jump)add('Largest change',()=>focus(jump))
  if(!frame)add('⚑ Nearest',()=>{zoom=1;current=near(origin);center=current.t;range()})
  add('Zoom +',()=>{zoom=Math.min(128,zoom*2);center=current.t;range()})
  add('Zoom −',()=>{zoom=Math.max(1,zoom/2);center=current.t;range()})
  if(!s.demo)add('Save point',async()=>{
   const saved={key:select.value,t:current.t,value:current.v,zoom,center,frame:!!frame}
   e.wavePin=saved;save()
   try{await data(session.id,session);notify('Waveform point saved with this flag')}catch{notify('Storage failed. Export your session.')}
  })
  add('4K PNG',()=>{
   const out=document.createElement('canvas');out.width=3840;out.height=2160
   const g=out.getContext('2d');g.scale(4,4);g.fillStyle='#08172c';g.fillRect(0,0,960,540)
   g.fillStyle='white';g.font='bold 18px sans-serif';g.fillText(e.name+' · '+select.value+' · '+time(current.t)+' · '+matchNumber(current.v)+(frame?' % height':' · '+offset(current.t)+' from flag'),16,29,920)
   g.translate(0,44);renderPlot(g,960,496)
   if(native?.exportPng)native.exportPng(out.toDataURL().split(',')[1],false)
   else out.toBlob(blob=>download(blob,'flag-'+e.t+'-4K.png'))
  })
  draw()
 }
 function loadSignal(){
  let skip=true;pts=[]
  for(const row of rows){
   const v=row.v[select.value]
   if(Number.isFinite(v)){pts.push({v,t:row.t,skip:skip||row.breakBefore});skip=false}else skip=true
  }
  c.hidden=!pts.length
  if(!pts.length){tools.innerHTML='';info.textContent='No numeric samples for this PID.';current=null;return}
  const saved=e.wavePin?.key===select.value&&e.wavePin.frame===!!frame?e.wavePin:null
  current=near(saved?.t??current?.t??origin??pts.at(-1).t)
  zoom=saved?.zoom||1;center=saved?.center??current.t
  if(Math.abs(center-current.t)>Math.ceil((pts.at(-1).t-pts[0].t)/zoom/2))center=current.t
  range()
 }
 select.onchange=loadSignal
 c.onpointerdown=ev=>{c.setPointerCapture(ev.pointerId);scrub(ev)}
 c.onpointermove=ev=>{if(c.hasPointerCapture(ev.pointerId))scrub(ev)}
 function scrub(ev){
  const t=left+(right-left)*(ev.clientX-c.getBoundingClientRect().left-14)/(c.clientWidth-28)
  current=view.reduce((a,b)=>Math.abs(t-b.t)<Math.abs(t-a.t)?b:a);draw()
 }
 loadSignal()
 dialog.scrollTop=0
 const observer=new ResizeObserver(()=>{if(root.isConnected&&dialog.open)draw();else observer.disconnect()})
 observer.observe(c)
}
