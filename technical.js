// Read-only adapter for the current session. A and B always index the source rows.
Appearance.modules.Signals={title:'Synchronized signals',mount(root){
 const rows=s.points.slice(),keys=parameters(),last=rows.length-1
 if(!keys.length||last<0){root.innerHTML='<p>Import numeric data or open a demo session to inspect samples.</p>';return}
 const first=selection.find(k=>keys.includes(k))||keys[0]
 const B=cursor==null?last:Math.max(0,rows.indexOf(nearest(cursor)))
 root.innerHTML='<h2>Signal inspection</h2><p>'+html(s.demo?'Simulated recording':s.name)+(recording?' · Frozen at opening':'')+' · '+(s.indexed?'Sample order only · timing unknown':'Session elapsed time · original samples')+'</p><div class=vFields>'+pick('Signal 1','vOne',keys,first)+pick('Signal 2','vTwo',keys,keys.find(k=>k!==first)||first)+'</div><canvas aria-label="Synchronized readings. Drag to move cursor B or use sliders."></canvas><div id=vRead></div><div class=vFields>'+['A','B'].map((n,i)=>'<label>Cursor '+n+'<input type=range id=v'+n+' min=0 max='+last+' value='+(i?B:Math.max(0,B-10))+'></label>').join('')+'</div><div class=vRow><button id=vBack>← Pan</button><button id=vIn>Zoom +</button><button id=vOut>Zoom −</button><button id=vNext>Pan →</button><button id=vFit>Fit all</button></div><p>Amber lines mark events. Each lane has an independent scale. Δ is B minus A. Rate is the average over the selected interval, including gaps.</p>'
 const get=id=>root.querySelector('#v'+id),c=root.querySelector('canvas')
 let start=0,count=rows.length,frame=0,axis
 const position=i=>s.indexed?i:rows[i].t
 function paint(){
  frame=0
  if(!root.isConnected||!c.isConnected||!c.clientWidth)return
  const a=+get('A').value,b=+get('B').value,w=c.clientWidth,h=c.clientHeight,g=plotContext(c,w,h)
  const end=start+count-1,min=position(start),span=position(end)-min
  const x=i=>12+(w-24)*(span?(position(i)-min)/span:(i-start)/Math.max(1,count-1))
  axis=x
  const dt=position(b)-position(a)
  let read='<b>Δ '+dt+(s.indexed?' samples':' ms')+'</b> · '+(dt&&!s.indexed?(Math.abs((b-a)*1000/dt)).toFixed(3)+' Hz avg':'Rate unavailable')
  for(const [name,i] of [['A',a],['B',b]])read+='<p>'+name+' · #'+(i+1)+(s.indexed?'':' · '+rows[i].t+' ms')+' · '+html(s.demo?'Simulated':rows[i].source||'Session')+(i<start||i>end?' · offscreen':'')+'</p>'
  g.fillStyle='#193451'
  for(let i=0;i<12;i++)g.fillRect(i*w/12,0,1,h)
  g.fillRect(0,h/2,w,1)
  g.fillStyle='#ffaa42'
  for(const e of s.events)if(e.t>=min&&e.t<=min+span)g.fillRect(12+(w-24)*(e.t-min)/(span||1),0,2,h)
  for(const [n,k] of [get('One').value,get('Two').value].entries()){
   let low=Infinity,high=-Infinity
   for(let i=start;i<=end;i++){const v=rows[i].values[k];if(Number.isFinite(v)){low=Math.min(low,v);high=Math.max(high,v)}}
   const y=v=>n*h/2+31+(h/2-49)*(low===high?.5:(high-v)/(high-low))
   g.strokeStyle=g.fillStyle=n?'#72f0bc':'#64ceff';g.lineWidth=1.6;g.font='bold 12px Inter,sans-serif'
   g.fillText((n+1)+' · '+k,12,18+n*h/2,w-24)
   // Preserve first, last and both extrema in chronological order per display column.
   let bucket=[],col=null,pen=false
   function flush(){
    if(!bucket.length)return
    for(const i of new Set(bucket.sort((a,b)=>a-b))){
     const v=rows[i].values[k]
     if(!pen)g.fillRect(x(i)-1,y(v)-1,2,2)
     g[pen?'lineTo':'moveTo'](x(i),y(v));pen=true
    }
    bucket=[]
   }
   g.beginPath()
   for(let i=start;i<=end;i++){
    const v=rows[i].values[k],px=Math.floor(x(i)*2)
    if(rows[i].breakBefore||!Number.isFinite(v)){flush();pen=false}
    if(!Number.isFinite(v))continue
    if(col!==px){flush();col=px}
    if(!bucket.length)bucket=[i,i,i,i]
    if(rows[bucket[1]].values[k]>v)bucket[1]=i
    if(rows[bucket[2]].values[k]<v)bucket[2]=i
    bucket[3]=i
   }
   flush();g.stroke()
   const u=rows[a].values[k],v=rows[b].values[k],num=v=>Number.isFinite(v)?String(v):'—'
   read+='<p><b>'+html(k)+'</b> · A '+num(u)+' · B '+num(v)+' · Δ '+num(v-u)+'</p>'
   const expected=rows[b].expected
   if(expected?.signal===k){
    const meta=s.refInfo
    read+='<p>Known-good estimate at B · '+html(meta?.name||'Saved reference')+' · '+num(expected.value)+' from '+num(expected.n)+' matches. Conditions · '+html(meta?.conditions?.map(c=>typeof c==='string'?c:c.pid+' ± '+c.tol).join(', ')||'Check original setup')+'</p>'
   }
   for(const spec of s.specs||[])if(spec.pid===k){
    const result=specStats([rows[b]],spec),unit=labUnit(k)
    const status=!unit||unit.toLowerCase()!==spec.units.toLowerCase()?'Check units':!result.total?'Not eligible':result.n?'Outside entered limits':'Inside entered limits'
    read+='<p>'+html(status+' at B · '+spec.min+'–'+spec.max+' '+spec.units+' · '+(result.verified?'User verified':'Unverified')+' · '+[spec.source,spec.page,spec.conditions].filter(Boolean).join(' · '))+' · Verify operating conditions.</p>'
   }
   for(const i of [a,b])if(i>=start&&i<=end&&Number.isFinite(rows[i].values[k])){
    g.fillStyle=i===b?'#fff':'#f8bcff';g.beginPath();g.arc(x(i),y(rows[i].values[k]),4,0,Math.PI*2);g.fill()
   }
  }
  for(const i of [a,b])if(i>=start&&i<=end){g.fillStyle=i===b?'#fff':'#f8bcff';g.fillRect(x(i),0,1,h);g.fillText(i===b?'B':'A',x(i)-5,h-4)}
  get('Read').innerHTML=read
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(paint)}
 function windowAt(i){start=Math.max(0,Math.min(rows.length-count,Math.round(i)));schedule()}
 for(const n of ['One','Two','A','B'])get(n).oninput=()=>{const i=+get(n).value;if(i<start||i>=start+count)windowAt(i-count/2);else schedule()}
 get('Back').onclick=()=>windowAt(start-Math.ceil(count/3));get('Next').onclick=()=>windowAt(start+Math.ceil(count/3))
 for(const [id,f] of [['In',.5],['Out',2],['Fit',Infinity]])get(id).onclick=()=>{count=Math.min(rows.length,Math.max(2,Math.ceil(count*f)));windowAt(+get('B').value-count/2)}
 function move(ev){
  const tx=ev.clientX-c.getBoundingClientRect().left
  let lo=start,hi=start+count-1
  while(lo<hi){const m=(lo+hi)>>1;if(axis(m)<tx)lo=m+1;else hi=m}
  get('B').value=lo>start&&tx-axis(lo-1)<axis(lo)-tx?lo-1:lo;schedule()
 }
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);move(e)}
 c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId))move(e)}
 const resize=new ResizeObserver(()=>{if(c.isConnected)schedule();else resize.disconnect()})
 resize.observe(c);paint()
}}

Appearance.modules.Circuit={title:'Circuit walkthrough',mount(root){
 const notes={
  DMM:'For a verified low-voltage DC circuit, select DC volts and the voltage input. Use rated leads. Never use the current jack across a supply.',
  'Power Probe Hook':'Use voltage sensing only. Do not inject power or ground into unknown wiring, controllers or communication lines.',
  'Test light':'Verify allowable loading first. A conventional lamp can damage signal circuits. Use only where the service procedure permits.',
  'Decade box':'Resistance simulation requires an isolated, de-energized connection and a specified resistance range and power rating.',
  'Variable load':'Use only an approved load and a protected supply with known ratings. Respect current, thermal and duty-cycle limits.'
 }
 const steps=[
  ['Identify','Identify source, fuse, load and return on the correct service schematic. Confirm tool ratings and circuit protection before testing.',0,3],
  ['Supply drop','Illustrative DMM positions across the feed under approved load. Compare the reading with the service limit for that load.',0,1],
  ['Load voltage','Read voltage across the load. Record the operating state before comparing with a known-good capture.',1,2],
  ['Return drop','Illustrative DMM positions across the return under approved load. Repeat under identical conditions after repair.',2,3]
 ]
 const terminals=[[60,60],[310,60],[310,180],[60,180]]
 root.innerHTML='<h2>Voltage drop walkthrough</h2><b>Simulated low-voltage circuit · no vehicle pinout or factory limits</b><div class=vRow id=vSequence></div><div class=vCard><svg viewBox="0 0 370 240" role=img aria-label="Protected supply, fuse, load and return with selected DMM probes"><g fill="none" stroke="currentColor" stroke-width="3"><path d="M60 60H310V180H60Z"/><path id=vPath stroke="var(--v-accent)" stroke-width="6"/><path stroke="var(--v-panel)" stroke-width="10" d="M60 96V145"/><path d="M39 112H81M48 129H72"/><rect x="146" y="49" width="62" height="22" rx="6"/><circle cx="310" cy="120" r="22" fill="var(--v-panel)"/><path d="M295 105l30 30m-30 0l30-30"/></g><g font-size="13" fill="currentColor" text-anchor="middle"><text x="178" y="35">Fuse</text><text x="180" y="123">DMM · V DC</text><text x="310" y="90">Load</text><text x="180" y="219">Return</text><text x="24" y="125">DC</text></g><g id=vProbes></g></svg><p id=vNote aria-live=polite></p></div>'+pick('Tool guidance','vTool',Object.keys(notes),'DMM')+'<p id=vToolNote></p><b>Never energize unknown circuits. Exclude high voltage, airbags and safety systems. Follow the vehicle procedure and fuse and tool ratings.</b>'
 function step(i){
  const [,text,a,b]=steps[i]
  root.querySelector('#vNote').textContent=text
  root.querySelector('#vPath').setAttribute('d',i?'M'+terminals[a]+'L'+terminals[b]:'M60 60H310V180H60Z')
  root.querySelector('#vProbes').innerHTML=i?[a,b].map((n,j)=>{
   const [x,y]=terminals[n]
   return '<path d="M'+(j?205:155)+' 133L'+x+' '+y+'" stroke="'+(j?'#778599':'#f14a61')+'" stroke-width="2" stroke-dasharray="4 3"/><circle cx="'+x+'" cy="'+y+'" r="9" fill="'+(j?'#192437':'#c93448')+'" stroke="white"/><text x="'+x+'" y="'+(y+4)+'" fill="white" text-anchor="middle" font-weight="bold">'+(j?'−':'+')+'</text>'
  }).join(''):''
  root.querySelectorAll('#vSequence button').forEach((el,n)=>el.setAttribute('aria-pressed',String(n===i)))
 }
 steps.forEach(([name],i)=>{const el=document.createElement('button');el.textContent=(i+1)+' · '+name;el.onclick=()=>step(i);root.querySelector('#vSequence').append(el)})
 const tool=root.querySelector('#vTool')
 tool.onchange=()=>root.querySelector('#vToolNote').textContent=notes[tool.value]
 tool.onchange();step(0);circuitPreview(root)
 const notesKey='xtool.circuit.v1.'+s.id
 root.insertAdjacentHTML('beforeend','<div class=vRow>'+pick('Annotate terminal','vTerminal',['Source +','Load +','Load −','Return'],'Source +')+'<button id=vAnnotate>Save annotation</button></div><label>Local test note<textarea maxlength=300 id=vAnnotation></textarea></label><output id=vAnnotationStatus role=status></output>')
 const term=root.querySelector('#vTerminal'),text=root.querySelector('#vAnnotation')
 const ring=document.createElementNS('http://www.w3.org/2000/svg','circle')
 ring.setAttribute('r','15');ring.setAttribute('stroke','currentColor');ring.setAttribute('stroke-width','2');ring.setAttribute('fill','none')
 root.querySelector('svg').append(ring)
 term.onchange=()=>{
  const [x,y]=terminals[term.selectedIndex]
  ring.setAttribute('cx',x);ring.setAttribute('cy',y)
  text.value=localStorage.getItem(notesKey+'.'+term.selectedIndex)||''
  root.querySelector('#vAnnotationStatus').textContent=''
 }
 term.onchange()
 root.querySelector('#vAnnotate').onclick=()=>{
  try{localStorage.setItem(notesKey+'.'+term.selectedIndex,text.value);root.querySelector('#vAnnotationStatus').textContent='Saved on this device'}catch{root.querySelector('#vAnnotationStatus').textContent='Unable to save'}
 }
}}
Appearance.modules.Evidence={title:'Evidence tree',mount(root){
 const key='xtool.evidence.v1.'+s.id,types=['Evidence','Hypothesis','Next test','Result','Repair verification']
 let nodes=[]
 try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved)&&saved.every((n,i)=>types.includes(n.type)&&typeof n.text==='string'&&Number.isInteger(n.parent)&&n.parent>=-1&&n.parent<i))nodes=saved}catch{}
 let chosen=-1
 root.innerHTML='<h2>Evidence tree</h2><p>'+html(s.name)+' · Local working notes. Hypotheses need independent verification.</p><div id=vTree></div><div id=vForm></div><output role=status id=vStatus></output>'
 const form=root.querySelector('#vForm'),tree=root.querySelector('#vTree')
 function show(){
  tree.replaceChildren()
  nodes.forEach((n,i)=>{
   const b=document.createElement('button')
   b.textContent=(n.parent>=0?'↳ From #'+(n.parent+1)+' · ':'')+'#'+(i+1)+' '+n.type+' · '+n.text
   b.setAttribute('aria-pressed',String(i===chosen))
   b.onclick=()=>{chosen=i;show();form.querySelector('textarea').focus()}
   tree.append(b)
  })
  const current=nodes[chosen]
  form.innerHTML=pick('Kind of entry','vKind',types,current?.type||types[0])+'<label>Observation or next step<textarea maxlength="900">'+html(current?.text||'')+'</textarea></label><div class=vRow><button class=vPrimary>'+(current?'Save changes':'Add evidence')+'</button>'+(current?'<button id=vChild>Add branch</button><button id=vNew>New root</button>':'')+'</div>'
  const status=root.querySelector('#vStatus')
  function persist(next){try{localStorage.setItem(key,JSON.stringify(next));nodes=next;status.textContent='Saved locally';show()}catch{status.textContent='Unable to save. Check local storage.'}}
  form.querySelector('.vPrimary').onclick=()=>{
   const text=form.querySelector('textarea').value.trim()
   if(!text){status.textContent='Enter a note first.';return}
   const next=nodes.slice()
   next[current?chosen:next.length]={type:form.querySelector('select').value,text,parent:current?.parent??-1}
   if(!current)chosen=next.length-1
   persist(next)
  }
  if(current){
   form.querySelector('#vChild').onclick=()=>{
    const parent=chosen;chosen=nodes.length
    persist([...nodes,{type:types[Math.min(4,1+types.indexOf(current.type))],parent,text:''}])
    form.querySelector('textarea').focus()
   }
   form.querySelector('#vNew').onclick=()=>{chosen=-1;show()}
  }
 }
 show()
}}

function circuitPreview(root){
 const panel=document.createElement('div')
 panel.className='vCard'
 panel.innerHTML=`<h3>Simulate a resistive load</h3>
 <p>Illustrative 12 V DC circuit · 4 Ω load · isolated simulation. Select a channel to highlight the measurement above.</p>
 <div class=vRow><button>CH1 · Feed drop</button><button>CH2 · Load</button><button>CH3 · Return drop</button></div>
 <label>Fault<select><option>Extra feed resistance</option><option>Extra return resistance</option><option>Intermittent feed</option><option>Pressure loss · separate sensor example</option><option>Delayed response · generic signal</option></select></label>
 <label>Severity<input type=range min=0 max=100 value=50></label>
 <svg viewBox="0 0 330 118" style="width:100%;background:#09172d;border-radius:12px" fill="none"><path stroke="#273f54" d="M10 18H320M10 63H320M10 108H320"/><path stroke="#ff858d" stroke-width="2.5"/><path stroke="#84ffd5" stroke-width="1.6" stroke-dasharray="1 5" stroke-linecap="round"/></svg>
 <p></p>`
 root.append(panel)
 let channel=1
 const buttons=panel.querySelectorAll('button'),select=panel.querySelector('select')
 function draw(){
  const mode=select.selectedIndex,f=+panel.querySelector('input').value/100
  buttons.forEach((el,i)=>{el.disabled=mode>2;el.setAttribute('aria-pressed',String(channel===i&&mode<3))})
  const read=(i,x)=>{
   if(i<15||i>85)return 0
   if(mode===3)return 12*(1-x)
   if(mode===4)return i<15+40*x?0:12
   const resistance=mode===2&&i>=45&&i<=60&&x>0?1e7:mode===2?0:x*4
   const current=12/(4+resistance)
   return current*[mode===1?0:resistance,4,mode===1?resistance:0][channel]
  }
  const paths=panel.querySelectorAll('path')
  ;[f,0].forEach((x,j)=>paths[j+1].setAttribute('d','M'+Array.from({length:101},(_,i)=>(10+i*3)+' '+(108-read(i,x)*7.5)).join('L')))
  panel.lastElementChild.textContent='Dotted normal · solid simulated · '+(mode<3?buttons[channel].textContent+' at midpoint '+read(50,f).toFixed(2)+' V'+(mode===2?' · interruption on/off': ' · added '+(4*f).toFixed(2)+' Ω'):mode===3?'Loss '+Math.round(f*100)+'%':'Delay '+Math.round(f*40)+' steps')
 }
 buttons.forEach((el,i)=>el.onclick=()=>{channel=i;root.querySelectorAll('#vSequence button')[i+1].click();draw()})
 root.querySelectorAll('#vSequence button').forEach((el,i)=>el.addEventListener('click',()=>{if(i){channel=i-1;draw()}}))
 panel.oninput=draw
 buttons[1].click()
}
