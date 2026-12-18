// One destination per lessons[] entry. Selectors are local constants, never user input.
const lessonLinks=[
 ['New session','start','#vehicle'],
 ['CSV file picker','5','section input[type=file]'],
 ['Screenshot picker','4','section input[type=file]'],
 ['OCR layout','4','#layoutName'],
 ['Detection mode','live','#liveMethod'],
 ['Marker buttons','marks','dialog .stamps button'],
 ['Marker names','8','#names'],
 ['Event timeline','1','section .item'],
 ['Session backup','3','section button[onclick="download()"]'],
 ['Signal selector','signals','#choices input'],
 ['Zoom controls','w5','.zoomIn'],
 ['Measurement ruler','w5','.probeMode'],
 ['Reference image','w5','#library'],
 ['4K export','w5','.pngOut'],
 ['Known-good recording','w1','#ref'],
 ['Shadow opacity','shadow','#shadowBox .goodStyle'],
 ['Desired signal','2','#targetPID'],
 ['Set cursor A','l0','#scope button[onclick^="bench.a="]'],
 ['Trigger threshold','l0','#level'],
 ['Spectrum FFT','l0','#panel button[onclick="labFFT()"]'],
 ['Virtual PID settings','l0','#ratio'],
 ['Investigate cursor B','l1','#panel button[onclick^="labReview"]'],
 ['Known-good CSV','l2','#panel input[type=file]'],
 ['Difference tolerance','l6','#errLimit'],
 ['3D axes','l3','#axis0'],
 ['System map','l4','#panel .controls button'],
 ['Case notes','l5','#caseNote'],
 ['Symptom or code','2','#issueQuery'],
 ['Correlation reference','2','#relBase'],
 ['Symptom marker','w6','#focus'],
 ['Ranked checks','w0','.tools'],
 ['Command signal','w2','#command'],
 ['Factory limit entry','w3','#specPid'],
 ['Guided rule','rule','#expectText'],
 ['Report controls','2','.actions button[onclick="report()"]'],
 ['Overlay controls','plot','.plotModes .opacityEdit'],
 ['Reference opacity','w1','#result .goodStyle'],
 ['Intermittent scan','2','#autoScan'],
 ['Repair notes','w6','#caseFix'],
 ['Fit scope','l0','#scope button[onclick*="labZoom(Infinity)"]'],
 ['Graph setup','graph','#visionEdit input[type=file],dialog input[onchange^="visionFile"]'],
 ['Live reference CSV','live','.assistSetup input[type=file]'],
 ['Before and after','live','#bbPre'],
 ['Floating controls','live','#fgLaunch']
]
const extraLinks=[
 ['Settings','8','#hint'],['Time around a flag','8','#before'],['System monitor','7','#status,section .liveLaunch'],
 ['Rules','6','#limit'],['Appearance','visual:Appearance','#visual [data-pref=accent]'],
 ['Effect gallery','visual:Gallery','#vEffect'],['Signal cursors','visual:Signals','#vOne'],
 ['Circuit walkthrough','visual:Circuit','#vSequence button'],['Evidence tree','visual:Evidence','#vKind'],
 ['Find an issue','walk','#walkQuery'],['Live setup','live','#fgLaunch'],['Graph display','plot','.plotModes button'],
 ['Pulse width','l0','#panel button[onclick="labMeasurePulse()"]'],['Waveform thickness','w5','#lineWeight'],
 ['Reference conditions','w1','#matchStrict'],['Screen text','4','#raw'],
 ['Trigger edge','l0','#edge'],['Scope signal','l0','#signal'],['Second signal','l0','#second'],
 ['Known bad','w1','#badRef'],['Speed tolerance','w1','#tol0'],
 ['Timing band','w2','#band'],['Actual response','w2','#actual'],
 ['Minimum','w3','#min'],['Maximum','w3','#max'],['Operating conditions','w3','#conditions'],
 ['Rule duration','rule','#guideDuration'],['Service manual','rule','#guideSource'],
 ['Actual signal','2','#actualPID'],['Target tolerance','2','#targetTolerance'],
 ['Full screen waveform','w5','#waveFull'],['Live TCC gap','live','#liveLimit'],
 ['Live recovery time','live','#bbPost'],['Capture layout','4','#layoutName'],
 ['Text size','visual:Appearance','[data-pref=fontSize]'],['Motion settings','visual:Appearance','[data-pref=reducedMotion]'],
 ['Performance','visual:Appearance','[data-pref=performanceMode]'],['Feature switches','visual:Appearance','[data-pref=tools]']
]
function shortcutBlocked(route){
 return recording&&!(route==='live'||route==='marks'||route==='rule'||route==='signals'||route==='plot'||route.startsWith('visual:')||['0','1','4','7','8','6'].includes(route))
}
function shortcutLabel(link){
 const [name,route]=link
 if(shortcutBlocked(route))return 'Available after recording'
 if(route==='live'&&!native)return 'Live demo & setup'
 if(route==='shadow'&&!s.comparison)return 'Choose reference'
 if(route==='live'&&name==='Floating controls'&&recording&&native)return 'Show floating button'
 if(route==='w6'&&name==='Repair notes'&&s.demo)return 'Repair example'
 return name
}
function shortcutUpdate(n){
 if($('#jumpMore')?.open)shortcutDirectory()
 const entry=lessonLinks[n],blocked=shortcutBlocked(entry[1])
 for(const el of document.querySelectorAll('#lessonJump,#lessonEnd button:last-child')){
  el.disabled=blocked;el.innerHTML=icon('arrow-up-right')+html(shortcutLabel(entry))
 }
 $('#jumpStatus').textContent=blocked?'Finish the test yourself when ready. Live controls remain available below.':''
}
function shortcutDirectory(){
 const picker=$('#jumpList'),q=$('#jumpSearch').value.trim().toLowerCase()
 picker.replaceChildren()
 const entries=[...extraLinks,...lessonLinks]
 const here=lessonLinks[lessonState.n][1]
 const matches=route=>route===here||route==='live'&&['graph','marks'].includes(here)
 const sorted=[...entries.entries()].sort((a,b)=>Number(matches(b[1][1]))-Number(matches(a[1][1])))
 for(const [i,entry] of sorted){
  const n=i-extraLinks.length
  const label=entry[0]+(n>=0?' · '+lessons[n][2]:'')
  if(q&&!q.split(/\s+/).every(w=>label.toLowerCase().includes(w)))continue
  const b=document.createElement('button')
  b.textContent=label;b.classList.toggle('jumpRelated',matches(entry[1]));b.disabled=shortcutBlocked(entry[1])
  if(b.disabled)b.textContent+=' · after recording'
  b.onclick=()=>jumpToControl(entry,n>=0?n:lessonState.n)
  picker.append(b)
 }
 if(!picker.children.length)picker.textContent='No matching controls. Try a shorter name.'
}
function setupShortcuts(){
 $('#topic').insertAdjacentHTML('afterend','<div id=jumpBox><button class=primary id=lessonJump onclick="lessonGo()"></button><details id=jumpMore><summary>All shortcuts</summary><input id=jumpSearch type=search aria-label="Find controls" placeholder="Try pressure, FFT, marker or settings"><div id=jumpList></div></details></div><small id=jumpStatus role=status></small>')
 $('#jumpMore').ontoggle=()=>{if($('#jumpMore')?.open)shortcutDirectory()}
 $('#jumpSearch').oninput=shortcutDirectory
 $('#tutorial').addEventListener('input',e=>{if(e.target.id==='topic')$('#jumpMore').open=false})
}
function clearJump(){
 $('.lessonSpot')?.classList.remove('lessonSpot')
 $('#jumpBack')?.remove()
}
function showControl(target,n,caption){
 clearJump()
 if(!target){notify(caption);return}
 for(let parent=target.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true
 if(!target.getClientRects().length)target=target.closest('label')||target.parentElement
 const modal=target.closest('dialog')
 const bar=document.createElement('div')
 bar.dataset.time=lessonState?.n===n?Math.floor(lessonState.time/5000)*5000:0
 bar.id='jumpBack'
 bar.innerHTML='<span role=status>'+html(caption)+'</span>'+btn('Help','returnToLesson('+n+')','circle-help')+'<button aria-label="Dismiss shortcut" onclick="clearJump()">'+icon('x')+'</button>'
 ;(modal||document.body).append(bar)
 if(modal)modal.addEventListener('close',()=>{if(bar.isConnected&&!modal.open)clearJump()},{once:true})
 target.classList.add('lessonSpot')
 if(target.tabIndex<0&&!target.hasAttribute('tabindex'))target.tabIndex=-1
 target.focus({preventScroll:true})
 target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})
}
function returnToLesson(n){
 const time=Number($('#jumpBack')?.dataset.time)||0
 clearJump();lessonOpen(n);lessonSeek(Math.min(time,10000),false)
}
function jumpToControl(entry,n,guideStep){
 let [caption,route,selector]=entry
 if(shortcutBlocked(route)){if(guideStep!=null)$('#fgFeedback').textContent='Finish recording before opening this tool.';else shortcutUpdate(n);return}
 const visibleDialog=dialog.open
 const same=visibleDialog&&({live:'#fgLaunch',rule:'#guideBuild',signals:'#choices',graph:'#visionEdit',start:'#vehicle',marks:'.stamps'})[route]
 const keep=same&&dialog.querySelector(same)&&!(route==='start'&&dialog.querySelector('#fgLaunch'))
 const dirty=container=>[...container.querySelectorAll('input,textarea,select')].some(el=>el.dataset.helpEdited)
 const needsPage=route==='signals'&&!$('.dark canvas')||route==='plot'&&!$('.plotModes')||route.startsWith('l')&&route!=='live'||/^w\d/.test(route)||/^\d+$/.test(route)||route==='shadow'
 const current=route===String(page)||route==='w'+toolIndex&&page===9||route==='l'+bench?.tab&&page===10
 if((visibleDialog&&!keep&&!$('#walk')&&dirty(dialog))||(needsPage&&!current&&dirty($('section')))){
  if(!confirm('Switching tools can discard unsaved form entries. Continue?'))return
 }
 if(guideStep!=null)$('#floatGuide')?.close()
 $('#tutorial')?.close()
 clearJump()
 pause()
 if(visibleDialog&&!keep)dialog.close()
 if($('#visual')?.open&&!route.startsWith('visual:'))$('#visual').close()
 const fallback=(sel,msg)=>{selector=sel;caption=msg}
 const goto=i=>{if(page!==i)go(i)}
 const tool=i=>{if(page!==9||toolIndex!==i)openTool(i)}
 if(route==='live'){
  if(recording&&entry===lessonLinks[43]&&native&&native.captureReady?.()&&native.liveStatus?.()){
   native.overlay();notify('Floating button requested. Return to XTOOL.');return
  }
  if(!keep)liveSetup()
  if(native&&entry===lessonLinks[43])fallback('#fgLaunch','Practice the button or start a live test')
  if(!native)fallback(recording?'#fgLaunch':'dialog button[onclick="liveDemo()"]','Android APK required · try the demo')
 }else if(route==='rule'){
  if(!keep)guidedOpen()
 }else if(route==='graph'){
  if(!keep)visionSetup()
 }else if(route==='walk'){pathStart();if(!$('#walkQuery'))pathShow(0)}
 else if(route==='start'){if(!keep)startDialog()}
 else if(route==='marks'){if(!keep)markPanel()}
 else if(route==='signals'){
  if(!parameters().length){goto(recording?0:5);fallback(recording?'.liveLaunch':'section input[type=file]','Capture numeric readings first')}
  else if(!keep){if(!$('.dark canvas'))goto(0);pickSignals()}
 }else if(route==='plot'){
  if(!$('.plotModes'))goto(0)
  if(!$(selector)||$(selector).hidden)fallback('.plotModes button:nth-child(2)','Select Combined to reveal Opacity')
 }else if(route==='shadow'){
  if(s.comparison)goto(2)
  if(!s.comparison||!$(selector)){tool(1);fallback('#ref','Match a known-good run first')}
 }else if(route.startsWith('visual:')){
  const tab=route.slice(7)
  if(tab==='Gallery'&&!Appearance.active.gallery||!['Appearance','Gallery'].includes(tab)&&!Appearance.active.tools){
   visualOpen();fallback('[data-pref='+(tab==='Gallery'?'gallery':'tools')+']','Enable this feature first')
  }else{
   if(!$('#visual')?.open||!$(selector))visualOpen(tab)
   if(tab==='Signals'&&!$(selector))fallback('#vBody','Load numeric data first')
  }
 }else if(/^l\d/.test(route)){
  const tab=+route[1]
  goto(10)
  if(!$('#panel'))fallback('#bench input[type=file]','Load two or more samples first')
  else{
   if(bench.tab!==tab)labTab(tab)
   if(tab===6&&!$('#errLimit'))fallback('#second','Select matching signals with the same units')
   if(tab===4&&!$(selector))fallback('#panel','No recognized system signals yet')
  }
 }else if(/^w\d/.test(route)){
  tool(+route[1])
  if(selector==='#result .goodStyle'&&!$(selector))fallback('#ref','Match a recording before adjusting opacity')
  if(['#caseFix','#caseProof'].includes(selector)&&!$(selector))fallback($('#repairHeading')?'#repairHeading':'.tools','Open a saved recording to enter repair notes')
  if(selector==='#focus'&&!$('#focus'))fallback('.tools','Mark a symptom first')
  if(selector==='.pngOut'&&$(selector)?.hidden)fallback('.wsModes','Select Example or Recording to export')
  if(selector==='#library'&&studio?.mode!==2)fallback('.wsModes .upload','Open a waveform image first')
  if(selector==='.probeMode'&&studio?.mode!==2)fallback('.wsModes .upload','Open an image before using the ruler')
 }else goto(+route)
 if(entry===lessonLinks[7]&&!$('section .item'))fallback('.actions button','Add a marker first')
 if(route==='2'&&!$(selector)&&$('#autoScan')&&n===37)fallback('#autoScan','No scan findings to select')
 if(route==='2'&&!$(selector))fallback('#pidCoach','Import matching signals to use this feature')
 if(route==='1'&&entry===lessonLinks[7]&&$('section .item[onclick^="detail"]'))selector='section .item[onclick^="detail"]'
 if(!$(selector)&&guideStep==null&&lessonLinks[n]!==entry&&lessonLinks[n]?.[1]===route){
  fallback(lessonLinks[n][2],'Set up '+lessonLinks[n][0]+' first')
 }
 const target=dialog.open?dialog.querySelector(selector):$(selector)
 showControl(target||$('dialog[open] button')||$('section .card')||$('header h1'),n,target?caption:'Check the setup requirements for '+caption)
 if(guideStep!=null&&$('#jumpBack')){
  const back=$('#jumpBack button')
  back.textContent='Guide'
  back.onclick=()=>{clearJump();floatingGuide(guideStep)}
 }
}
document.addEventListener('input',e=>{
 if(e.isTrusted&&e.target.matches('input,textarea,select')&&!e.target.closest('#tutorial'))e.target.dataset.helpEdited='1'
})

// Follow the active control when opening contextual Help on a page with several tools.
let recentLessonControl
document.addEventListener('focusin',e=>{
 const control=e.target
 if(control.closest('#tutorial,#jumpBack,#floatGuide')||control.closest('.guideLink'))return
 recentLessonControl=control
})
function currentLesson(fallback){
 const target=recentLessonControl
 if(!target?.isConnected||!target.getClientRects().length)return fallback
 if(page===10&&bench?.tab!==0&&target.closest('#scope'))return fallback
 const n=lessonLinks.findIndex(([,route,sel])=>target.matches(sel))
 if(n>=0)return n
 const match=extraLinks.find(([,route,sel])=>target.matches(sel))
 if(!match)return fallback
 const related={level:18,edge:18,second:17,signal:17,badRef:14,tol0:14,band:31,actual:31,min:32,max:32,conditions:32,guideDuration:33,guideSource:33,actualPID:16,targetTolerance:16,liveLimit:4,bbPost:42}
 return related[target.id]??(target.getAttribute('onclick')==='labMeasurePulse()'?18:fallback)
}

// Illustrated controls use the same guarded routes as the Help directory.
function pictureEnabled(){return localStorage.getItem('xtool.pictureLinks')!=='off'}
function pictureSwitch(host,onchange){
 const label=document.createElement('label')
 label.className='pictureSwitch'
 label.innerHTML='<input type=checkbox role=switch> Tap to set up'
 const box=label.firstElementChild
 box.checked=pictureEnabled()
 box.onchange=()=>{
  localStorage.setItem('xtool.pictureLinks',box.checked?'on':'off')
  document.querySelectorAll('.pictureSwitch input').forEach(el=>el.checked=box.checked)
  if($('#tutorial')?.open)lessonTargets()
  onchange?.()
 }
 host.append(label)
}
function stepDestination(n,i){
 const ref=name=>extraLinks.find(v=>v[0]===name)
 const route=(name,sel)=>[name,lessonLinks[n][1],sel]
 const list={
  1:[null,null,['Review analysis','2','#pidCoach']],
  2:[null,null,ref('Screen text')],
  4:[null,['Live test settings','live','#vehicle'],null],
  5:[lessonLinks[4],null,ref('Live setup')],
  7:[ref('Graph display'),lessonLinks[5],null],
  9:[null,null,ref('Graph display')],
  10:[ref('Full screen waveform'),null,route('Fit waveform','button[onclick="waveZoom(0)"]')],
  12:[route('Open image','.wsModes .upload'),route('Image library','#waveLibrary'),null],
  13:[route('Recording','.wsModes button[onclick="waveSource(1)"]'),route('Choose channels','.waveKeys'),null],
  14:[route('Actual signal','#measure'),null,ref('Known bad')],
  15:[lessonLinks[14],null,null],
  16:[ref('Actual signal'),null,route('Overlay target','#trackingBox button')],
  17:[ref('Scope signal'),null,route('Cursor B','#screen')],
  18:[null,route('Next edge','#panel button[onclick="labTrigger()"]'),ref('Pulse width')],
  19:[ref('Scope signal'),null,null],
  20:[null,route('Calculate virtual PIDs','#panel button[onclick^="labOpen"]'),route('Display unit','#unit')],
  21:[route('Cursor B','#screen'),null,null],
  23:[ref('Second signal'),null,null],
  24:[null,route('Rotate plot','#cloud'),route('Inspect a point','#cloud')],
  25:[route('Cursor B','#screen'),null,null],
  26:[route('Zoom scope','#scope button[onclick="labZoom(.5)"]'),null,null],
  27:[null,route('Select issue','#issueChoice'),route('Related signals','#pidPlan')],
  28:[lessonLinks[27],null,route('Choose signals','#correlations')],
  29:[lessonLinks[5],route('Replay symptom','.tools button[onclick="symptomReplay()"]'),lessonLinks[27]],
  31:[null,ref('Actual response'),ref('Timing band')],
  32:[null,ref('Minimum'),ref('Operating conditions')],
  33:[route('Measured PID','#guidePid'),ref('Rule duration'),route('Review before enabling','#guideConfirm')],
  35:[ref('Graph display'),null,route('Full screen','#expand')],
  36:[lessonLinks[14],null,null],
  37:[null,route('Scan finding','#autoScan select'),route('Inspect on graph','#scanHit button')],
  38:[lessonLinks[29],null,route('Verify repair','#caseProof')],
  39:[route('Scope','#screen'),route('Pan scope','#rail'),null],
  40:[null,null,lessonLinks[43]],
  41:[lessonLinks[4],null,lessonLinks[4]],
  42:[lessonLinks[5],ref('Live recovery time'),lessonLinks[7]],
  43:[ref('Live setup'),null,null]
 }
 const item=list[n]?.[i]
 if(!item)return lessonLinks[n]
 const [name,r,selector]=item
 // Conditional controls can be absent until an image, flag or comparison is loaded.
 if(r==='w5'&&selector==='.waveKeys'&&studio?.mode!==1)return route('Select Recording first','.wsModes button[onclick="waveSource(1)"]')
 if(n===4&&i===1&&recording)return lessonLinks[4]
 return item
}
function lessonTargets(){
 const root=$('#animation'),n=lessonState.n
 root.querySelector('.tapLayer')?.remove()
 const on=pictureEnabled()
 $('#pictureHint').textContent=on?'Tap the picture or a label to open its controls.':'Practice only · Tap a label to replay that step.'
 const layer=document.createElement('div');layer.className='tapLayer'
 const add=(i,style,label)=>{
  const button=document.createElement('button')
  button.type='button';button.className='pictureTarget';button.style.cssText=style
  button.title=on?'Open '+label:'Replay '+label
  button.setAttribute('aria-label',button.title)
  button.onclick=()=>{
   const step=i??lessonState.step
   lessonSeek(step*5000,false)
   if(!pictureEnabled())return
   const link=stepDestination(n,step)
   if(shortcutBlocked(link[1])){$('#jumpStatus').textContent='Finish the recording before opening '+link[0]+'.';return}
   jumpToControl(link,n)
  }
  layer.append(button)
 }
 if(lessonState.kind==='list'){
  lessonState.labels.forEach((label,i)=>add(i,'left:5%;width:90%;top:'+(14+20.8*i)+'%;height:20.8%',label))
 }else add(null,'left:0;top:0;width:100%;height:79%',lessonLinks[n][0])
 lessonState.labels.forEach((label,i)=>add(i,'left:'+(1+32.5*i)+'%;width:32%;top:79%;height:21%',label))
 root.append(layer)
}
