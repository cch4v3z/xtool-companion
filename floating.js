// Local rehearsal. Simulated gestures never call the acquisition or marking bridge.
function floatingGuide(start=0){
 if($('#floatGuide'))return
 pause()
 const fromLive=dialog.open&&!!dialog.querySelector('#fgLaunch')
 if($('#tutorial')&&lessonState.playing)lessonToggle()
 const modal=document.createElement('dialog')
 modal.id='floatGuide'
 modal.setAttribute('aria-label','XTOOL floating button guide')
 document.body.append(modal)
 modal.onclose=()=>modal.remove()
 const steps=[
  ['Choose visible readings','In XTOOL, open Data View. Show signal names, numbers and units beside the graph. Use a screenshot in the same orientation to set the OCR area.'],
  ['Allow Companion on Android','Install the APK on the scanner. In Settings, check the package hint for XTOOL. Enable Companion accessibility on a trusted tablet. Start a live test and approve the overlay and screen sharing. Hide private notifications first.'],
  ['Check the floating button','Switch back to XTOOL. The button starts near the lower right. Green means Companion received fresh readings in the last five seconds. Start XTOOL recording separately and verify its timer.'],
  ['Try the button yourself','Drag it clear of the readings. Tap to open the panel. Tap the panel title to shrink it. Hold for 0.6 seconds and release to flag, or tap Flag in the panel.'],
  ['Review the shudder','After recording through recovery, finish the Companion test. Save the XTOOL log separately. Open the flag from Timeline or Diagnostic black box. Compare the change with the moment you felt it.']
 ]
 let step=start,method=fromLive?($("#liveMethod")?.selectedIndex??0):0
 const scene=()=>'<div class="fgScreen"><div class="fgTitle"><b>XTOOL · Data View</b><span>SIMULATION</span></div><div class="fgRows"><div>TCC slip<b>96 rpm</b></div><div>Desired slip<b>15 rpm</b></div><div>Gear<b>6</b></div></div><svg viewBox="0 0 310 126" role="img" aria-label="Illustrative slip spike with a steady target"><path class=fgGrid d="M0 30H310M0 60H310M0 90H310M40 0V126M90 0V126M140 0V126M190 0V126M240 0V126M290 0V126"/><path class=fgTarget d="M0 100H310"/><path class=fgSignal pathLength="1" d="M0 94L9 90L18 97L26 90L33 94L50 90L59 96L70 91L84 96L93 87L100 91L112 73L122 80L131 41L139 50L145 16L152 24L161 64L172 72L182 91L192 86L202 98L212 94L221 98L230 89L243 97L260 91L270 99L281 91L290 95L300 92L310 95"/><g class=fgMark><path d="M177 9V119" stroke="#ffc35d" stroke-width="2" stroke-dasharray="5 3"/><circle cx="145" cy="16" r="5" stroke="#fff" fill="#037ac5" stroke-width="2"/><text x="185" y="24" fill="#ffc35d">Flag</text><text x="78" y="20" fill="#7ae5ff">Peak</text></g></svg><div class=fgKey><span>━ Actual</span><span>┄ Desired</span></div></div>'
 function render(){
  modal.innerHTML='<div class=fgHead><b>Floating button</b><button aria-label="Close example" data-close>'+icon('x')+'</button></div><div class=fgSteps>'+steps.map(([name],i)=>'<button data-step="'+i+'" aria-label="'+(i+1)+' · '+name+'" aria-pressed="'+(i===step)+'">'+(i+1)+'</button>').join('')+'</div><h2>'+steps[step][0]+'</h2><div class=fgStage data-view="'+step+'">'+scene()+'</div><p id=fgFeedback role=status></p><p>'+steps[step][1]+'</p><div class=fgChoices></div><div class=fgBottom><button id=fgBack>'+(step?'Back':'Close')+'</button><button class=primary id=fgNext>'+(step===4?'Open live setup':step===2?'Practice gestures':'Next')+icon('arrow-right')+'</button></div><small>Practice only · No real flags or permissions. Set up while parked. Only a passenger should operate it while moving.</small>'
  const stage=modal.querySelector('.fgStage'),feedback=$('#fgFeedback'),choices=modal.querySelector('.fgChoices')
  const controls=document.createElement('div')
  controls.className='fgMode'
  stage.before(controls)
  pictureSwitch(controls,render)
  const jump=i=>{step=i;render();modal.scrollTop=0;modal.querySelector('h2').tabIndex=-1;modal.querySelector('h2').focus({preventScroll:true})}
  for(const b of modal.querySelectorAll('[data-step]'))b.onclick=()=>jump(+b.dataset.step)
  modal.querySelector('[data-close]').onclick=()=>modal.close()
  $('#fgBack').onclick=()=>step?jump(step-1):modal.close()
  $('#fgNext').onclick=()=>{
   if(step<4)return jump(step+1)
   modal.close()
   $('#tutorial')?.close()
   if(!fromLive){
    if(dialog.open)dialog.close()
    liveSetup()
   }else if(!dialog.open)liveSetup()
  }
  function option(n,f){
   const b=document.createElement('button')
   b.textContent=n;b.onclick=f;choices.append(b);return b
  }
  if(step===0){
   feedback.textContent='Read the highlighted numbers first.'
   const modes=[['Auto','Reads accessible text first, then uses OCR if needed. Start here.'],['OCR only','Use Set OCR area to crop around the highlighted numeric rows. Verify the recognized values.'],['Graph','Use Graph setup to outline the plot and name its colors. Also select the numeric PID region for numeric rules.']]
   modes.forEach(([n,msg],i)=>option(n,()=>{
    method=i
    stage.classList.toggle('fgGraph',i===2)
    feedback.textContent=msg
    Array.from(choices.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
   }))
   choices.children[method].click()
   if(native&&pictureEnabled()){
    const use=document.createElement('button')
    use.className='primary fgUse';use.textContent='Use selected mode in live setup'
    choices.after(use)
    use.onclick=()=>{
     jumpToControl(lessonLinks[4],4,step)
     if(modal.open||!$('#liveMethod'))return
     $('#liveMethod').selectedIndex=method
     $('#liveMethod').dataset.helpEdited='1'
     const caption=$('#jumpBack span')
     if(caption)caption.textContent=modes[method][0]+' selected · Review before starting'
    }
   }
  }
  if(step===1){
   stage.innerHTML='<div class=fgTitle><b>Android permissions</b><span>SIMULATION</span></div>'+[['accessibility','Accessibility','Identify XTOOL in front'],['panels-top-left','Display over other apps','Show the floating button'],['monitor','Screen sharing','Read visible data']].map(([ic,n,desc])=>'<div class=fgPermission>'+icon(ic)+'<span><b>'+n+'</b>'+desc+'</span>'+icon('check')+'</div>').join('')
   feedback.textContent=native?'Current device · Accessibility '+(native.liveStatus?.()?'enabled':'needs setup')+(native.overlayReady?' · Overlay '+(native.overlayReady()?'allowed':'needs setup'):''):'Android APK required for a real overlay. Web practice works here.'
  }
  if(step===2||step===3){
   stage.insertAdjacentHTML('beforeend','<button class=fgBubble aria-label="Practice floating button">OCR · 3 PIDs<br>● Logging</button><div class=fgPanel hidden><button id=fgFold>↕ 3 PIDs · Shrink</button><button id=fgFlag>⚑ Flag</button><p>Practice panel · No live data</p></div>')
   const bubble=stage.querySelector('.fgBubble'),panel=stage.querySelector('.fgPanel')
   function fold(open){
    bubble.hidden=open;panel.hidden=!open
    feedback.textContent=open?'Panel open. Tap Flag or the title.':'Button restored. Hold and release to mark the spike.'
   }
   function stamp(){
    fold(false);stage.classList.add('fgFlagged')
    bubble.innerHTML='⚑ Practice<br>Flagged'
    feedback.textContent='Practice flag added. The slip peak came before the flag. Tap Next to review.'
   }
   $('#fgFold').onclick=()=>fold(false)
   $('#fgFlag').onclick=stamp
   let down
   bubble.onpointerdown=e=>{
    if(!e.isPrimary)return
    down={x:e.clientX,y:e.clientY,t:e.timeStamp,left:bubble.offsetLeft,top:bubble.offsetTop}
    bubble.setPointerCapture(e.pointerId);bubble.classList.add('fgHolding')
   }
   bubble.onpointermove=e=>{
    if(!down||!e.isPrimary)return
    const dx=e.clientX-down.x,dy=e.clientY-down.y
    if(Math.hypot(dx,dy)<6&&!down.moved)return
    down.moved=true;bubble.classList.remove('fgHolding')
    const x=Math.max(0,Math.min(stage.clientWidth-bubble.offsetWidth,down.left+dx))
    const y=Math.max(0,Math.min(stage.clientHeight-bubble.offsetHeight,down.top+dy))
    bubble.style.left=100*x/stage.clientWidth+'%';bubble.style.top=100*y/stage.clientHeight+'%'
    feedback.textContent='Moved. Keep the PID rows and waveform visible.'
   }
   bubble.onpointercancel=()=>{down=null;bubble.classList.remove('fgHolding')}
   bubble.onpointerup=e=>{
    if(!down||!e.isPrimary)return
    const press=down;bubble.onpointercancel()
    if(!press.moved){if(e.timeStamp-press.t>=600)stamp();else fold(true)}
   }
   bubble.oncontextmenu=e=>e.preventDefault()
   bubble.onclick=e=>{if(!e.detail)fold(true)}
   if(step===2){
    const states=[['Waiting','Waiting','No fresh readings. Check the XTOOL package, permissions and OCR area.'],['Reading','OCR · 3 PIDs<br>● Logging','Fresh numeric data. Check these values against XTOOL.'],['REC seen','OCR · 3 PIDs<br>REC seen','Recording text detected. Verify the scanner timer yourself.'],['Playback','OCR · 3 PIDs<br>Playback','Recorded data may be playing. Pause Companion before replay.']]
    states.forEach(([n,label,msg],i)=>option(n,()=>{
     fold(false);stage.classList.remove('fgFlagged');bubble.innerHTML=label;bubble.classList.toggle('fgWait',i===0||i===3);feedback.textContent=msg
     Array.from(choices.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
    }))
    choices.children[1].click()
   }else{
    feedback.textContent='Try dragging the green button, then tap it.'
    option('Practice a flag',stamp);option('Reset example',render)
   }
  }
  if(step===4){
   stage.classList.add('fgFlagged')
   feedback.textContent='Example · Slip rose before the flag. Check lockup demand and gear before drawing conclusions.'
   option('Practice again',()=>jump(3))
  }
  const note=modal.querySelector('small')
  note.textContent='Simulated data · Set up while parked. A passenger should operate controls while moving.'
  if(pictureEnabled()){
   controls.insertAdjacentHTML('beforeend','<small>'+icon('arrow-up-right')+' opens controls</small>')
   function link(el,entry){
    if(!el)return
    const open=()=>jumpToControl(entry,43,step)
    el.classList.add('fgLink');el.tabIndex=0;el.setAttribute('role','button')
    el.setAttribute('aria-label','Open '+entry[0]);el.title='Open '+entry[0]
    el.onclick=open
    el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}}
   }
   const setup=['Live setup','live','#liveMethod']
   if(step===1){
    const rows=stage.querySelectorAll('.fgPermission')
    link(rows[0],native&&!native.liveStatus?.()?['Accessibility settings','live','button[onclick="native.accessibility()"]']:setup)
    link(rows[1],['Floating button setup','live','#fgLaunch'])
    link(rows[2],setup)
   }else{
    link(stage.querySelector('.fgRows'),lessonLinks[3])
    const chart=stage.querySelector('svg')
    const area=document.createElement('div')
    chart.before(area);area.append(chart)
    link(area,step===4?lessonLinks[7]:lessonLinks[40])
    link(stage.querySelector('.fgKey'),lessonLinks[16])
    const hint=document.createElement('div')
    hint.className='fgLinkHint';hint.textContent='Tap numbers for OCR, the wave for '+(step===4?'Timeline':'Graph setup')+', or the legend to compare.'
    stage.after(hint)
   }
  }else controls.insertAdjacentHTML('beforeend','<small>Practice only</small>')

 }
 render();modal.showModal()
}
function restoreFloating(){
 if(!recording||!native?.captureReady?.()||!native.liveStatus?.())return liveSetup()
 native.overlay()
}
