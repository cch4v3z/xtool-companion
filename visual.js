// The visual dialog owns its controls. Closing it releases all module DOM.
function visualOpen(tab='Appearance'){
 pause()
 const a=Appearance
 let host=document.getElementById('visual')
 if(!host){
  host=document.createElement('dialog');host.id='visual';host.setAttribute('aria-label','Appearance and diagnostic tools')
  document.body.append(host)
  host.onclose=()=>{host.replaceChildren();visualVisibility();draw()}
 }
 const modules={Appearance:{mount:visualEditor},...a.modules}
 host.innerHTML='<div class="vBar"><div class="vTabs"></div><button aria-label="Close appearance" id=vClose>'+icon('x')+'</button></div><div id=vBody></div>'
 const body=host.querySelector('#vBody')
 host.querySelector('#vClose').onclick=()=>host.close()
 for(const [name,module] of Object.entries(modules)){
  const b=document.createElement('button')
  b.hidden=name==='Gallery'?!a.active.gallery:name!=='Appearance'&&!a.active.tools;b.textContent=name;b.setAttribute('aria-pressed',String(name===tab))
  b.onclick=()=>visualOpen(name)
  host.querySelector('.vTabs').append(b)
 }
 if(!host.open)host.showModal()
 host.scrollTop=0
 modules[tab].mount(body)
}
function visualVisibility(){
 const button=document.getElementById('inspectRaw')
 if(button)button.hidden=!Appearance.active.tools||!Appearance.active.inspect.includes(page)||!s.points.length
}
function visualEditor(root){
 const a=Appearance,undo=[],library='xtool.savedVisuals.v1'
 let saved={}
 try{const value=JSON.parse(localStorage.getItem(library)||'{}');for(const [k,v] of Object.entries(value))if(/^[a-zA-Z0-9 _-]{1,36}$/.test(k)&&k!=='__proto__')saved[k]=a.validate(v)}catch{}
 const names={fontSize:'Text size',cornerRadiusPx:'Corners',motionSpeed:'Motion speed',panelOpacity:'Panel opacity',intensity:'Gallery intensity',performanceMode:'Performance',reducedMotion:'Motion preference',tools:'Technical tools',gallery:'Effects gallery',original:'Original app styling',feedback:'Press feedback',entrance:'Panel entrance'}
 const label=k=>names[k]||k[0].toUpperCase()+k.slice(1)
 const field=k=>'<label>'+label(k)+(a.options[k]?'<select data-pref="'+k+'">'+a.options[k].map(v=>'<option>'+v+'</option>').join('')+'</select>':a.ranges[k]?'<output id="out'+k+'"></output><input type=range data-pref="'+k+'" min="'+a.ranges[k][0]+'" max="'+a.ranges[k][1]+'" step="'+a.ranges[k][2]+'">':'<input data-pref="'+k+'" type="'+(typeof a.active[k]==='boolean'?'checkbox':'color')+'">')+'</label>'
 root.innerHTML='<div class=vRow><div><h2>Appearance</h2><p>Live preview · saved on this device</p></div><div class=vRow><button id=vUndo>Undo</button><button id=vReset>Reset</button></div></div>'+
 '<div class=vThemes>'+Object.entries(a.colors).map(([name,c])=>'<button data-theme-name="'+name+'" style="background:'+c[0]+';color:'+c[2]+'"><span style="background:'+c[5]+'"></span>'+label(name)+'</button>').join('')+'</div>'+
 '<div class=vPreview><b>'+icon('activity')+' Signal monitor</b><span>Simulated</span><svg viewBox="0 0 300 48" aria-hidden="true"><path d="M0 29H25L30 18L36 33L40 29H72L80 10L90 38L99 29H143L153 4L165 44L175 29H221L231 16L245 29H300" fill="none" stroke="var(--v-accent)" stroke-width="2"/></svg><div class=vRow>'+['success','warning','error'].map((k,i)=>'<b style="border-left:5px solid var(--v-'+k+');padding-left:6px">'+['Ready','Review','Fault'][i]+'</b>').join('')+'</div></div>'+
 '<div id=vMessage role=status></div>'+
 [['Color and layout',['accent','success','warning','error','font','density','fontSize','spacing','cornerRadiusPx','panelOpacity','shadow','glow']],['Motion and performance',['performanceMode','reducedMotion','motionSpeed','intensity','feedback','entrance']],['Features and rollback',['gallery','tools','original']]].map(([n,keys],i)=>'<details '+(i===0?'open':'')+'><summary>'+n+'</summary><div class=vFields>'+keys.map(field).join('')+(i===2?[0,1,2].map(j=>'<label>Inspect · '+pages[j]+'<input type=checkbox data-route="'+j+'"></label>').join(''):'')+'</div></details>').join('')+
 '<div class=vRow><input id=vName aria-label="Preset name" maxlength=36 placeholder="Preset name"><button id=vSave>Save preset</button><select aria-label="Saved presets" id=vSaved></select></div><div class=vRow><button id=vExport>Export JSON</button><button id=vImport>Import JSON</button><input hidden type=file accept=".json,application/json" id=vFile></div>'
 const q=id=>root.querySelector('#v'+id),say=text=>q('Message').textContent=text
 const list=()=>q('Saved').innerHTML='<option value="">Load preset…</option>'+Object.keys(saved).map(k=>'<option>'+html(k)+'</option>').join('')
 list()
 function sync(){
  const p=a.active
  q('Undo').disabled=!undo.length
  root.querySelectorAll('[data-theme-name]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeName===p.preset)))
  root.querySelectorAll('[data-pref]').forEach(el=>{
   const k=el.dataset.pref
   if(el.type==='checkbox')el.checked=p[k];else el.value=p[k]
   if(a.ranges[k])root.querySelector('#out'+k).textContent=p[k]
  })
  root.querySelectorAll('[data-route]').forEach(el=>el.checked=p.inspect.includes(+el.dataset.route))
  for(const [k,b] of Object.entries({Gallery:p.gallery,Signals:p.tools,Circuit:p.tools,Evidence:p.tools})){
   const tab=[...document.querySelectorAll('#visual .vTabs button')].find(el=>el.textContent===k)
   if(tab)tab.hidden=!b
  }
  visualVisibility()
 }
 function commit(next,remember=true){
  const prev=a.active
  try{
   a.validate(next)
   a.apply(next)
   if(remember){undo.push(prev);if(undo.length>60)undo.shift()}
   say('')
  }catch(err){a.apply(prev,false);say(err.message)}
  sync()
 }
 root.querySelectorAll('[data-theme-name]').forEach(b=>b.onclick=()=>commit({...a.preset(b.dataset.themeName),...Object.fromEntries(['tools','gallery','inspect','reducedMotion','performanceMode'].map(k=>[k,a.active[k]]))}))
 for(const el of root.querySelectorAll('[data-pref]')){
  let changing=false
  el.oninput=()=>{
   const val=el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value
   commit({...a.active,[el.dataset.pref]:val},!changing);changing=true
  }
  el.onchange=()=>changing=false
 }
 root.querySelectorAll('[data-route]').forEach(el=>el.onchange=()=>commit({...a.active,inspect:[...root.querySelectorAll('[data-route]:checked')].map(b=>+b.dataset.route)}))
 q('Undo').onclick=()=>{if(undo.length)commit(undo.pop(),false)}
 q('Reset').onclick=()=>commit(a.preset())
 q('Save').onclick=()=>{
  const k=q('Name').value.trim()
  if(!/^[a-zA-Z0-9 _-]{1,36}$/.test(k)||k==='__proto__')return say('Use letters, digits, spaces, dashes or underscores.')
  try{const next={...saved,[k]:a.active};localStorage.setItem(library,JSON.stringify(next));saved=next;list();say('Saved '+k)}catch{say('No storage available. Export JSON instead.')}
 }
 q('Saved').onchange=e=>{if(e.target.value)commit(saved[e.target.value])}
 q('Export').onclick=()=>download(new Blob([JSON.stringify(a.active,null,2)],{type:'application/json'}),'xtool-appearance.json')
 q('Import').onclick=()=>q('File').click()
 q('File').onchange=async ev=>{
  const file=ev.target.files[0];ev.target.value=''
  if(!file)return
  try{if(file.size>8192)throw Error('Maximum size is 8 KB');const p=a.validate(JSON.parse(await file.text()));if(root.isConnected)commit(p)}catch(err){say('Import rejected. '+err.message)}
 }
 sync()
}

const visualEffects={
 'Panel transition':'Tap the preview to show or hide the status card.',
 'Expandable section':'Reveal the second line of test instructions.',
 'Counter':'Animate a simulated count. Actual PID values never use this transition.',
 'Press feedback':'Hover or press the card to confirm input.',
 'Glass':'Frosted panel with a solid fallback.',
 'Illuminated border':'Emphasize a selected panel.',
 'Gradient':'Preview an accent wash behind the panel.',
 'Spotlight':'Drag across the stage or use the position control.',
 'Tilt':'Inspect the card from another angle.',
 'Scan beam':'Run one sweep of the simulated capture area.',
 'Particles':'A short, local particle burst for advanced mode.',
 'SVG path':'Trace a simulated signal path once.',
 'Waveform':'Move a sample cursor using position. Use Signals for actual recordings.',
 'Workflow':'Select a diagnostic step to reveal the next check.',
 '3D component':'Rotate a local CSS model of a relay housing. No pin assignments.'
}
Appearance.modules.Gallery={title:'Effects gallery',mount(root){
 const p=Appearance.active,lite=p.performanceMode==='lightweight',reduce=Appearance.reduced()
 root.innerHTML='<h2>Effects gallery</h2><div class=vRow>'+pick('Preview','vEffect',Object.keys(visualEffects),'Panel transition')+'<span>'+p.performanceMode+' · '+(reduce?'reduced motion':'motion enabled')+'</span></div><p id=vDesc></p><div id=vScene><button id=vDemo></button></div><div id=vSteps class=vRow></div><label>Position and intensity<input id=vAmount type=range min=0 max=100 value="'+Math.round(p.intensity*100)+'"></label><div class=vRow><button id=vAgain>Replay</button><button id=vDefault>Reset effect</button><button id=vCopy>Copy configuration</button></div><output id=vConfig></output>'
 const get=id=>root.querySelector('#v'+id),stage=get('Scene'),slider=get('Amount'),demo=get('Demo')
 let expanded=false
 function show(){
  const name=get('Effect').value,v=+slider.value/100
  const disabled=lite&&['Tilt','3D component','Illuminated border','Glass','Particles'].includes(name)||name==='Particles'&&p.performanceMode!=='advanced'
  get('Desc').textContent=visualEffects[name]+(disabled?' Effect disabled in this mode. Choose Advanced in Appearance.':'')
  get('Config').textContent=JSON.stringify({effect:name,intensity:v,performanceMode:p.performanceMode,motionSpeed:p.motionSpeed})
  stage.className='';stage.style.setProperty('--amount',v);stage.style.setProperty('--pos',v*100+'%')
  get('Steps').replaceChildren()
  demo.getAnimations?.().forEach(m=>m.cancel())
  demo.style.cssText='';demo.innerHTML='Simulated · 4 PIDs'
  if(disabled)return
  stage.className='fx'+Object.keys(visualEffects).indexOf(name)
  if(name==='Panel transition')demo.style.opacity=expanded?'.1':'1'
  if(name==='Expandable section')demo.innerHTML='Check signal '+(expanded?'−<br>Compare the command and actual reading.':'+')
  if(name==='Counter'){
   demo.innerHTML='<span class=vCount>'+Array.from({length:11},(_,i)=>'<span>'+i+'</span>').join('')+'</span> simulated events'
  }
  if(name==='Particles')demo.innerHTML+=' '+Array.from({length:12},(_,i)=>'<i style="--a:'+i*30+'deg"></i>').join('')
  if(['SVG path','Waveform'].includes(name))demo.innerHTML='Simulated signal<svg viewBox="0 0 260 80"><path pathLength="1" fill="none" stroke="currentColor" stroke-width="3" d="M0 46H30L48 24L62 56L80 46H108L125 7L141 71L155 46H210L235 29L260 46"/>'+(name==='Waveform'?'<path stroke="#ffca61" stroke-width="3" d="M'+v*260+' 0v80"/>':'')+'</svg>'
  if(name==='Workflow'){
   const steps=['Evidence','Hypothesis','Test','Verify']
   demo.textContent=['Record the symptom','List possible causes','Test one cause','Repeat the original conditions'][Math.round(v*3)]
   steps.forEach((n,i)=>{const b=document.createElement('button');b.textContent=n;b.setAttribute('aria-pressed',String(Math.round(v*3)===i));b.onclick=()=>{slider.value=Math.round(i*100/3);show();get('Steps').children[i].focus()};get('Steps').append(b)})
  }
  if(name==='3D component')demo.innerHTML='<span class=vCube>'+['Relay','A','Back','B','Top','Base'].map((t,i)=>'<span style="transform:rotate'+(i<4?'Y('+i*90:'X('+(i===4?90:-90))+'deg) translateZ(45px)">'+t+'</span>').join('')+'</span>'
 }
 demo.onclick=()=>{expanded=!expanded;show()}
 stage.onpointermove=e=>{if(!['Tilt','Spotlight','3D component','Waveform'].includes(get('Effect').value)||!e.buttons)return;slider.value=100*(e.clientX-stage.getBoundingClientRect().left)/stage.clientWidth;show()}
 slider.oninput=show
 get('Effect').onchange=get('Default').onclick=()=>{slider.value=p.intensity*100;expanded=false;show()}
 get('Again').onclick=()=>{stage.className='';void stage.offsetWidth;show()}
 get('Copy').onclick=async()=>{const o=get('Config');try{await navigator.clipboard.writeText(o.textContent);get('Copy').textContent='Copied'}catch{const r=document.createRange();r.selectNodeContents(o);getSelection().removeAllRanges();getSelection().addRange(r);get('Copy').textContent='Text selected'}}
 show()
}}
