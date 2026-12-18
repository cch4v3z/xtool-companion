// Each scene is isolated from the user's capture. The first field selects a real tool.
const lessons=[
 ['Capture','0','First recording','list:New session|Road test|Start session','Tap New session while parked. Use a passenger for all interaction while moving.','Name the vehicle and the condition you want to reproduce.','Tap Start session, then choose an Android capture method. Stop session saves the timeline.'],
 ['Capture','5','Import an XTOOL CSV','list:Choose file|TCC Slip (rpm)|Analysis','Export live data from XTOOL. In CSV imports, choose the saved file.','Check the detected PID names, units and time base. A sample index alone cannot measure delay.','Review Analysis. Select Parameters on the graph to change which signals you see.'],
 ['Capture','4','Read a screenshot','ocr:Select area|Read image|Review readings','Choose a screenshot. Drag around the names and numbers, leaving the graph axes outside.','Tap Read image. Stacked names, numbers and units can form one PID. Try sample works without a photo.','Review readings against the original, including minus signs. Save & combine plots them. One photo adds one point.'],
 ['Capture','4','Teach OCR a layout','list:New layout|TGC → TCC|Remember names','Create a layout for this XTOOL screen. Select a crop for each orientation you use.','In Review readings, correct recurring label errors. Keep the original unit unless you verified a reading error.','Check Remember corrected PID names and save. Future exact matches use your correction in this layout.'],
 ['Capture','7','Live Android OCR','list:Live test|Start live test|XTOOL live data','Tap Live test. Enable Companion accessibility on a trusted tablet, then return. Only a passenger should use the controls while moving.','Select Auto or OCR only. Tap Start live test and allow floating controls and screen capture.','Switch to XTOOL and display numeric PIDs. Position the dock away from them. Check for new samples.'],
 ['Capture','7','Floating markers','list:Auto|Flags|Finish & review','Drag the header to move the live dock. Tap Auto for related signals or PIDs to customize the graph.','Tap Flag for a quick event or Flags to hold a named symptom for its duration. Slide off to cancel.','Tap Finish & review. Inspect the saved readings in Analysis and select events in Timeline.'],
 ['Capture','8','Configure event markers','list:Settings|Shudder|Save settings','Open Settings and locate Event markers.','Write one symptom per line. Put the most useful labels first.','Set the before and after windows and save settings before your next test.'],
 ['Capture','1','Review a timeline','trace:Pause|Markers|View on graph','Pause playback near the symptom. Move the cursor to the reading you want to mark.','Tap Markers and pick a symptom. Add a note with the driving conditions.','Open the event in Timeline. Use View on graph to inspect it or Correct marker to fix its label.'],
 ['Capture','3','Sessions and backups','list:Sessions|Saved session|Export JSON','Open Sessions after stopping the recording.','Choose the saved vehicle and test. Confirm its name before exporting.','Use Export JSON to keep a separate copy of this session. Protect files that contain vehicle identifiers.'],
 ['Graphs','0','Combine multiple PIDs','combine:Parameters|Show on graph|Combined','Choose Parameters and select the channels you need. Try slip, desired slip, torque and pressure.','Tap Show on graph. Stacked separates the traces and their scales.','Select Combined and tap a signal in the legend to emphasize it. Compare timing across units, not heights.'],
 ['Graphs','w5','Zoom and pan','pinch:Full screen|Pinch|Fit','In Waveforms, choose Recording or Example. Expand the chart.','Spread two fingers over the event to zoom in. Drag the enlarged view to pan.','Pinch inward to zoom out. Fit restores the full recording.'],
 ['Graphs','w5','Measure a scope image','cal:Measure|Grid corners|A and B','Open image and tap Measure. Enter the original milliseconds and volts per division.','Tap opposite corners of one grid square. This establishes the time and voltage scales.','Tap two waveform points to measure the change. Use Undo if either point is misplaced.'],
 ['Graphs','w5','Compare scope images','list:Open image|Save loaded image|Reference','Open a scope screenshot and verify its time and voltage divisions.','Save loaded image with a useful name. Open the second capture.','Select the saved reference. Both panes follow your zoom. Confirm grid scales and alignment before comparing.'],
 ['Graphs','w5','Export a waveform','list:Recording|Channels|4K PNG','Choose Recording to graph imported data. Example uses simulated signals.','Select Channels and zoom to show the relevant event and context.','Choose 4K PNG for a report or Export SVG for scalable lines. Neither recovers missing samples.'],
 ['Graphs','w1','Compare good, actual and bad','three:Actual|Known good|Known bad','Load the actual session first. In Compare runs, choose one measurement.','Add a verified normal recording with matching names and units. Set operating tolerances.','Optionally add a confirmed fault run. Tap Compare matched samples and inspect Peak gap. Similarity is a clue only.'],
 ['Graphs','2','Inspect a thin shadow','ghost:Choose reference|Largest gap|Gap only','In Analysis, choose a reference and complete a matched comparison. Return using View shadow in Analysis.','Tap Largest gap. Check the actual and reference values at the same operating point.','Use Gap only or Magnify to isolate separation. Check match quality before interpreting a spike.'],
 ['Graphs','2','Desired vs actual','diff:Actual|Desired|Overlay target','In Analysis select actual TCC slip. Confirm the value is in rpm.','Choose desired slip in the same units as the target. Verify the sign convention.','Tap Overlay target. A gap of 80 rpm means actual exceeds desired by 80 rpm in this example. Check lockup demand.'],
 ['Diagnostic Lab','l0','Scope and A/B cursors','cursor:Signal|Set A|Drag B','Open a timed CSV or TXT capture in Diagnostic Lab. Select a signal and display unit.','Drag to the start of an event and tap Set A to pin the first reading.','Move B to the end. Read Δt and ΔB−A. Pinch vertically for gain or horizontally for time.'],
 ['Diagnostic Lab','l0','Trigger and pulse width','pulse:2.5 V|Next edge|Pulse width','For a 0–5 V example, enter 2.5 as the trigger in the original units.','Choose Rising and tap Next edge to find a crossing. Keep several cycles visible.','Pulse width calculates high time and duty. Here 10 ms high in a 20 ms period is 50%.'],
 ['Diagnostic Lab','l0','Spectrum FFT','fft:Timed trace|Spectrum FFT|50 Hz peak','Use a continuous, evenly sampled scope capture. For indexed data supply the verified sample rate.','Show at least 32 readings and tap Spectrum FFT. Read the sample rate and bin width.','A repeating 20 ms cycle gives a 50 Hz peak. Slow OCR samples cannot measure this signal.'],
 ['Diagnostic Lab','l0','Virtual PIDs and units','list:Gear ratio|Virtual PIDs|Display unit','Enter the expected gear ratio for a steady gear, using verified vehicle data.','Tap Calculate virtual PIDs. Select a signal marked ƒ. Available calculations depend on source PIDs.','Choose a compatible display unit. Source readings are preserved. Trigger values still use original units.'],
 ['Diagnostic Lab','l1','Time machine','rewind:Cursor B|Investigate|−3 seconds','Place B on an event or select a saved event in Time machine.','Tap Investigate cursor B. Review the first sustained changes near the event.','Jump back 3, 10 or 30 seconds where available. Compare gear, torque and slip before the symptom.'],
 ['Diagnostic Lab','l2','Match a known-good trace','ghost:Load good|Gear and speed|Match conditions','Select the actual signal first. Load a verified normal CSV from the same configuration.','Match independent conditions such as gear, speed and load. Set tolerances in their source units.','Tap Match conditions. Green is a local median. A gap means too few comparable readings.'],
 ['Diagnostic Lab','l6','Find the largest deviation','diff:Choose pair|Scan differences|Inspect peak','Select actual and desired readings with matching units, or use a matched good trace.','Enter the absolute tolerance and minimum span. Scan differences searches the full recording.','Tap the largest excursion to zoom to its peak. Orange indicates values beyond your chosen tolerance.'],
 ['Diagnostic Lab','l3','3D correlation','cloud:Choose XYZ|Rotate|Tap a point','Try torque on X, line pressure on Y and slip on Z. Each axis uses its own scale.','Drag to rotate. Look for high-slip points among similar torque and pressure readings.','Tap a point to move the scope cursor to that sample. Verify gear and lockup command.'],
 ['Diagnostic Lab','l4','System map','list:Cursor B|Hydraulics|Line pressure','Move B to the symptom, then open System map to refresh readings.','Look through the groups for related signals and missing evidence.','Tap a reading to plot it. Compare measured pressure with demand under similar load.'],
 ['Diagnostic Lab','l5','Save and match cases','trace:Zoom|Save visible shape|Find closest','Zoom to at least 16 changing samples without gaps. Open Case library with three fingers or its tab.','Enter the symptom and verified repair, then save the visible shape locally.','On another capture of the same PID use Find closest. Lower difference means closer shape. Check amplitude separately.'],
 ['Diagnostics','2','Find related PIDs','list:Shudder|Find|Graph selected','In Analysis, describe the symptom or enter a code such as P0741.','Tap Find. Review the available and missing signals across engine, transmission and brake modules.','Choose related signals and Graph selected. Compare slip against command, gear and load.'],
 ['Diagnostics','2','Correlation and timing','combine:Select PIDs|Find correlations|Combine selected','Pick a focus signal such as line pressure and add engine torque and vehicle speed.','Find correlations ranks signals that change together. Check how many rows overlap.','Combine selected and examine the same event. Similar trends alone cannot identify a failed part.'],
 ['Diagnostics','w6','Follow a symptom','rewind:Mark event|Replay symptom|Related PIDs','In playback, mark the symptom and a normal section for comparison.','Choose the event in Follow a symptom. Replay symptom to inspect changes before and after it.','Open Related PIDs to decide what to log next. Save relevant findings to your report.'],
 ['Diagnostics','w0','Ranked checks','list:Ranked checks|Evidence|Next test','Open Ranked checks on a populated session.','Read both supporting and conflicting evidence. Counts are observations, not probabilities.','Choose a verification test and capture missing signals before deciding on a repair.'],
 ['Diagnostics','w2','Response time','delay:Command|Actual|Measure response','Choose the command and its corresponding measured signal in matching units.','Set a meaningful minimum step and settling band for the component.','Measure response. Inspect a step to see how long the actual trace takes to reach the band.'],
 ['Diagnostics','w3','Factory limits','list:Select PID|Min and max|Conditions','Select the component and PID. Verify the unit against service information.','Enter the manufacturer limits and record their source.','Apply the correct operating condition before reviewing out-of-range readings.'],
 ['Diagnostics','w4','Build an event rule','rule:Select PIDs|Set duration|Review flag','Name the event and choose a parameter. Use value, rate or gap for the measurement.','For gap choose a second PID with matching units. Set the limit, duration and cooldown.','Save rule. Use Scan this run to apply it to the current timeline. Review marks for false positives.'],
 ['Diagnostics','2','Create a report','list:Analysis|Report|Print / PDF','Check the session name and review the recorded evidence.','Choose Report from Analysis and read the findings before sharing.','Use Print / PDF if supported by your device. Check for personal information first.'],
 ['Graphs','0','Adjust opacity and maximize','fade:Combined|Opacity|Maximize','On the graph choose Combined to overlay signals.','Tap Opacity. Lower the reference signal until the actual line is easy to follow. Tap Done.','Maximize gives the graph more space. Tap Controls to restore the surrounding buttons.'],
 ['Graphs','w1','Tune reference visibility','fade:Compare runs|Good 25%|Peak gap','Compare the same signal against a verified normal run.','Choose a lower Good percentage to make the reference more transparent. Check the shading setting.','Tap Peak gap and read the numbers. Opacity changes visibility only.'],
 ['Diagnostics','2','Check intermittent issues','trace:Intermittent|Select finding|Inspect on graph','In Analysis find Intermittent issues. At least seven readings are needed per signal.','Choose a spike, dip or gap. Check Sampling quality and scan rules to understand how it was flagged.','Inspect on graph. Check for a command change or missing data before treating a spike as a fault.'],
 ['Diagnostics','w6','Remember a repair','list:Follow symptom|Repair notes|Verify','Choose the marked symptom in a real saved session.','Under My repair notes enter the vehicle and conditions, then describe what fixed the issue.','Record how you verified the fix and tap Save repair note. A future match is a lead to check.'],
 ['Diagnostic Lab','l0','Pan and reset the scope','pinch:Pinch|Lower strip|Double tap','Spread two fingers horizontally to zoom around a feature.','Drag the lower strip to pan through the recording. Keep the same gain while comparing peaks.','Double tap the plot or tap Fit to restore the full time span and gain.'],
 ['Capture','graph','Track XTOOL graph colors','plot:Select plot|Detect colors|Freeze','Choose Live test, Graph setup and a full screenshot. Drag inside the plot axes. Optional timer and PID areas are separate.','Tap Detect colors. Verify names and axis scales. Save the graph layout, choose Graph detection and start the test.','Switch to XTOOL. Freeze saves the latest visible plot. Finish & review opens graph replay. Verify against the original CSV.'],
 ['Capture','live','Live known-good overlay','ghost:Live test|Load normal CSV|Auto','In Live test, expand Black box & known-good overlay. Choose Auto or OCR only for live numeric readings.','Load a verified reference with matching names and units. Choose a signal and conditions such as gear and speed, then check the confirmation.','Tap Auto on the dock. The thin green estimate uses nearby operating points. Missing matches leave gaps.'],
 ['Capture','live','Black box review','rewind:Flag|Keep recording|Inspect window','Tap Flag or double tap the dock chart when the symptom occurs. Earlier readings are already in the session.','Continue recording for the recovery interval. The default is 15 seconds. Stopping early gives a partial window.','Finish & review, select a black box flag and choose Inspect window or Replay frames.'],
 ['Capture','live','Floating controls','pinch:Guide|Pinch|Swipe','Tap Guide for the estimated screen, related PID suggestions and calculated channels.','Pinch the dock chart to zoom towards the latest edge. Hold the chart to save a snapshot.','Swipe up to expand or down to reset. In Graph mode swipe sideways to switch to numeric channels when a PID crop is configured.']
]
let lessonFrame,lessonState
function lessonOpen(n){
 clearJump()
 const current=page===9?'w'+toolIndex:page===10?'l'+(bench?.tab||0):String(page)
 if(n==null)n=currentLesson(Math.max(0,lessons.findIndex(q=>q[1]===current)))
 const modal=document.createElement('dialog')
 modal.id='tutorial';modal.setAttribute('aria-label','Animated help')
 document.body.append(modal)
 modal.onclose=()=>{cancelAnimationFrame(lessonFrame);modal.remove()}
 modal.innerHTML='<div class=lessonHead>'+icon('graduation-cap')+' Animated help <button aria-label="Close guide" onclick="this.closest(&quot;dialog&quot;).close()">'+icon('x')+'</button></div><select aria-label="Choose a lesson" id=topic onchange="lessonStart(+this.value)">'+[...new Set(lessons.map(l=>l[0]))].map(g=>'<optgroup label="'+g+'">'+lessons.map(([group,,name],i)=>group===g?'<option value="'+i+'">'+(i+1)+'. '+html(name)+'</option>':'').join('')+'</optgroup>').join('')+'</select><div id=lessonGrid><div><div id=pictureControls></div><small id=pictureHint></small><div id=animation><div id=sceneDrawing></div></div><input aria-label="Animation progress" id=lessonTime type=range min=0 max=15000 oninput="lessonSeek(+this.value,false)"></div><div><div id=steps></div><div id=lessonActions>'+btn('','lessonShift(-1)','chevron-left')+'<button id=playLesson onclick="lessonToggle()"></button>'+btn('','lessonShift(1)','chevron-right')+'</div><div id=lessonEnd>'+btn('Replay','lessonSeek(0,true)','rotate-ccw')+btn('Open tool','lessonGo()','arrow-up-right','primary')+'</div><button id=practice onclick="lessonPractice()">Practice with sample data</button><div id=lessonTry></div><small id=lessonHint></small></div></div>'
 $('#topic').insertAdjacentHTML('beforebegin',btn('Try the floating button','floatingGuide()','pointer','fgLaunch'))
 $('#lessonActions button').setAttribute('aria-label','Previous step')
 $('#lessonActions button:last-child').setAttribute('aria-label','Next step')
 pictureSwitch($('#pictureControls'))
 setupShortcuts();modal.showModal();lessonStart(n)
}
function lessonStart(n){
 const l=lessons[n], [kind,labels]=l[3].split(':')
 lessonState={n,l,kind,labels:labels.split('|'),time:0,step:-1}
 $('#topic').value=n
 $('#steps').innerHTML=l.slice(4).map((t,i)=>'<button onclick="lessonSeek('+(5000*i)+',lessonState.playing)"><b>'+(i+1)+'</b><span>'+html(t)+'</span></button>').join('')
 $('#lessonHint').textContent=recording?'Finish your recording before switching tools.':'Simulated example · Tap any step to jump there.'
 shortcutUpdate(n)
 $('#practice').hidden=recording||l[1][0]!=='l'
 if(!$('#practice').hidden)$('#lessonHint').textContent='Practice opens a temporary Lab capture. Use session returns to your recording.'
 lessonTargets()
 lessonChallenge(n)
 lessonSeek(0,!Appearance.reduced())
}
function lessonGo(){
 jumpToControl(lessonLinks[lessonState.n],lessonState.n)
}
function lessonShift(dir){
 const d=lessonState,next=d.step+dir
 if(next===3)return lessonStart((d.n+1)%lessons.length)
 lessonSeek(Math.max(0,next)*5000,d.playing)
}
function lessonToggle(){
 const d=lessonState
 lessonSeek(d.time>=15000?0:d.time,!d.playing)
}
function lessonSeek(ms,playing){
 cancelAnimationFrame(lessonFrame)
 const d=lessonState
 d.playing=playing&&ms<15000;d.time=ms
 $('#playLesson').innerHTML=d.playing?icon('pause')+'Pause':icon('play')+(ms>=15000?'Replay':'Play')
 let prev=performance.now()
 function paint(now){
  if(!$('#tutorial')?.open)return
  if(d.playing)d.time=Math.min(15000,d.time+Math.min(100,now-prev))
  prev=now
  const step=Math.min(2,Math.floor(d.time/5000))
  if(step!==d.step){
   d.step=step
   Array.from($('#steps').children).forEach((el,i)=>el.setAttribute('aria-current',i===step))
   $('#lessonActions button').disabled=step===0
   $('#lessonActions button:last-child').setAttribute('aria-label',step===2?'Next lesson':'Next step')
   $('#lessonActions button:last-child').innerHTML=step===2?'Next lesson'+icon('chevron-right'):icon('chevron-right')
  }
  $('#lessonTime').value=d.time
  lessonScene(d,(d.time-step*5000)/5000)
  if(d.playing&&d.time===15000)return lessonSeek(15000,false)
  if(d.playing)lessonFrame=requestAnimationFrame(paint)
 }
 paint(prev)
}
function lessonScene({kind:k,step:j,labels},t){
 const f=Math.min(1,t*1.9),progress=f*f*(3-2*f),q=j+progress
 const cyan='#4be2ff',green='#6bf2b4',gold='#ffc26a',red='#ff876e',white='#eff6ff'
 let svg='',px=60+120*j,py=183
 const rect=(x,y,w,h,color,r=6)=>svg+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'"/>'
 const text=(x,y,s,c=white,size=12,align='middle')=>svg+='<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+size+'" text-anchor="'+align+'">'+html(s)+'</text>'
 const line=(x,y,a,b,c,width=1)=>svg+='<path d="M'+x+' '+y+'L'+a+' '+b+'" stroke="'+c+'" stroke-width="'+width+'"/>'
 const dot=(x,y,r,c)=>svg+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const tap=(x,y)=>{dot(x,y,13,'#ffffff38');dot(x,y,7,'#fff');dot(x,y,4,'#1d65ff');if(t<.8)svg+='<circle cx="'+x+'" cy="'+y+'" r="'+(9+t*25)+'" stroke="white" opacity="'+(1-t)+'" fill="none"/>'}
 const path=(fn,color,width=2,until=1)=>{
  let d=''
  for(let i=0;i<=Math.floor(160*until);i++)d+=(i?'L':'M')+(20+2*i)+' '+fn(i/160).toFixed(2)
  svg+='<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linejoin="round"/>'
 }
 rect(0,0,360,207,'#0b192e',12)
 text(15,19,'DEMO   /   0'+(j+1)+' OF 03','#93badb',10,'start')
 text(345,19,labels[j],cyan,12,'end')
 for(let i=0;i<=10;i++)line(20+i*32,32,20+i*32,155,'#1b344f')
 for(let i=0;i<=4;i++)line(20,32+i*30,340,32+i*30,'#1b344f')
 if(k==='rule'){
  const x=24+312*q/3
  line(20,88,340,88,gold)
  const actual=v=>130-65*Math.exp(-(((v-.21)/.026)**2))-(v>.49&&v<.79?76+4*Math.sin(100*v):0)
  path(()=>132,green,1.5)
  path(actual,cyan,2,q/3)
  line(x,34,x,152,white)
  if(q>1.8){line(212,38,212,153,red,2);text(237,43,'Flag',red)}
  text(89,46,'Brief spike',gold)
 }else if(k==='plot'){
  rect(15,32,330,124,'#eef4fa')
  text(43,65,'Slip','#182845');text(43,84,'rpm','#182845')
  for(let i=0;i<2;i++){
   const ink=i?'#11965e':'#8435df'
   dot(43,105+20*i,5,ink)
   for(let x=75;x<332;x++){
    const y=a=>i?124+2*Math.sin(a/17):107-56*Math.exp(-(((a-231)/19)**2))+5*Math.sin(a/9)
    line(x,y(x),x+1,y(x+1),ink,2)
   }
  }
  if(j===0){px=74+258*progress;py=38+111*progress;rect(74,38,px-74,py-38,'#206eff22');line(74,py,px,py,'#155ce7',2)}
  if(j===1){px=74+258*progress;py=112;line(px,38,px,145,'#1c5edd',2)}
  if(j===2)rect(211,40,44,103,'#ff830536')
 }else if(k==='list'){
  labels.forEach((label,i)=>{
   const y=31+i*43
   rect(24,y,312,37,i===j?'#204fa1':'#192e4b')
   dot(45,y+18,10,i<j||i===j&&t>.55?'#15775e':'#345479')
   text(45,y+22,i<j||i===j&&t>.55?'✓':i+1)
   text(66,y+23,label,white,14,'start');text(312,y+24,'›',cyan,19)
  })
  px=265;py=49+j*43
 }else if(k==='ocr'){
  rect(24,29,312,130,'#edf4ff')
  ;['TCC Slip Speed','−3.0 rpm','Line Pressure','145 psi'].forEach((s,i)=>text(47,52+i*28,s,'#143151',13,'start'))
  if(j){rect(188,38,138,110,'#d1f3eb');text(257,66,'TCC slip','#074332');text(257,85,'−3 rpm','#074332',15);text(257,114,'Line pressure','#074332');text(257,134,'145 psi','#074332',15)}
  if(!j){px=36+140*progress;py=35+116*progress;rect(36,35,px-36,py-35,'#006cff26');line(36,py,px,py,'#1364ef',2)}
  else if(j===1)line(37,35+progress*114,322,35+progress*114,'#1263ff',2)
  else{px=290;py=82+progress*50}
 }else if(k==='cloud'){
  const a=.3+Math.max(0,Math.min(q-1,1))*1.4
  for(let i=0;i<90;i++){
   const x=108*Math.sin(i*7),y=60*Math.cos(i*5),z=Math.sin(i*.7)*12+x*.22
   const X=180+x*Math.cos(a)+y*Math.sin(a),Y=95-z+(.28*y*Math.cos(a)-.28*x*Math.sin(a))
   dot(X,Y,2.7,z>15?red:cyan)
   if(j===2&&i===10){px=X;py=Y}
  }
  if(j===1){px=70+210*progress;py=105}
 }else{
  const pulse=k==='pulse'||k==='fft',target=x=>111+8*Math.sin(10*x),peak=x=>Math.exp(-(((x-.62)*15)**2))
  const signal=x=>target(x)-63*peak(x)+2*Math.sin(x*160)
  if(k==='fft'&&j>0){
   for(let i=0;i<38;i++)rect(23+i*8,148-(i===12?93:5+i%4)*progress,5,(i===12?93:5+i%4)*progress,cyan,1)
   text(123,45,'50 Hz',gold)
   if(j===2){px=122;py=60}
  }else if(pulse){
   path(x=>k==='pulse'?(x%0.25<.125?55:135):95+37*Math.sin(8*Math.PI*x),cyan)
   if(k==='pulse'){line(20,95,340,95,gold);text(301,88,'2.5 V',gold)
    if(j){px=100+(j===2?40*progress:0);py=58;rect(100,42,px-100,104,'#ffd78236');if(j===2)text(120,38,'10 ms',gold)}
   }
  }else if(k==='delay'){
   path(x=>x<.3?132:55,gold)
   if(j)path(x=>x<.42?132:55+77*Math.exp(-15*(x-.42)),cyan,2,j===1?progress:1)
   if(j===2){rect(116,38,90*progress,111,'#ffc26a33');text(160,48,'Delay',gold)}
  }else if(k==='cal'){
   path(x=>92+34*Math.sin(13*x),cyan)
   if(j){dot(84,62,4,gold);dot(116,92,4,gold);rect(84,62,32,30,'#ffc26a55');px=84+32*progress;py=62+30*progress}
   if(j===2){px=174+80*progress;py=92+34*Math.sin((px-20)/320*13);dot(174,91,4,white);line(174,91,px,py,white)}
  }else if(k==='pinch'){
   const pan=labels[1]==='Lower strip'
   const z=1+3*(pan?(j===0?progress:j===1?1:1-progress):j===1?progress:j===2?1-progress:0)
   path(x=>signal(.62+(x-.5)/z+(pan&&j===1?.16*(progress-.5):0)),cyan)
   if(pan&&j===1){px=100+160*progress;py=148;rect(20,143,320,10,'#264978');rect(px-37,143,74,10,cyan)}
   else if(pan&&j===2){px=180;py=110}
   else if(j||pan){px=180+27*z;py=107;tap(360-px,py)}
  }else{
   if(k==='combine'){
    const mix=j===2?progress:0
    path(x=>signal(x)-26*(1-mix),cyan)
    path(x=>target(x)+22*(1-mix),gold)
   }else path(signal,cyan,2,k==='trace'&&j===0?.3+.7*progress:1)
   if(k==='fade'){
    path(target,'rgba(111,255,169,'+(j===0?1:j===1?1-progress*.75:.25)+')',1.6)
    text(75,56,'Reference '+(j===0?100:j===1?Math.round(100-75*progress):25)+'%',green)
   }
   if(k==='diff'&&j===2){
    for(let n=0;n<160;n++)if(peak(n/160)>.375)line(20+2*n,signal(n/160),22+2*n,signal((n+1)/160),gold,2.2)
   }
   if(['ghost','diff','three'].includes(k)&&j){
    path(target,k==='diff'?gold:green,1.3,j===1?progress:1)
    if(k==='three'&&j===2)path(x=>target(x)-40*peak(x-.045),red,1.6,progress)
    if(j===2&&k!=='three'){px=218;py=52+55*progress;line(218,48,218,py,gold,2);text(264,76,k==='diff'?'+80 rpm':'Gap',gold)}
   }
   if(['trace','cursor','rewind'].includes(k)){
    const x=k==='rewind'?.62-(j===2?progress*.37:0):j===0?.25*progress:j===1?.25:.25+progress*.37
    px=20+320*x;py=signal(x);line(px,34,px,154,white)
    if(j&&k==='cursor'){line(100,34,100,154,gold);text(92,46,'A',gold);if(j===2)text(px+10,46,'B')}
   }
  }
 }
 labels.forEach((s,i)=>{rect(6+117*i,168,113,32,j===i?'#225fea':'#1b324f');text(62+117*i,188,s,white,s.length>13?10:11)})
 tap(px+(1-progress)*25,py+(1-progress)*12)
 $('#sceneDrawing').innerHTML='<svg viewBox="0 0 360 207" aria-hidden="true">'+svg+'</svg>'
}
function lessonPractice(){
 if(recording)return
 const d=lessonState,tab=+d.l[1][1],pulse=d.kind==='pulse'||d.kind==='fft'
 if(page===10&&bench.source!==s&&!bench.source.practice&&!confirm('Replace the temporary Lab preview with a simulated capture?'))return
 $('#tutorial').close()
 go(10)
 const make=good=>Array.from({length:pulse?2048:601},(_,i)=>{
  const a=Math.sin(i/31),v=2*Math.sin(i*Math.PI/16),slip=15+2*a+(good?0:80*Math.exp(-(((i-390)/12)**2)))
  return {t:pulse?i*.625:i*100,values:pulse?{'Sensor (V)':2.5+v,'Command (V)':v>0?5:0}:{'TCC Slip (rpm)':slip,'Desired TCC Slip (rpm)':15,'Vehicle speed (mph)':50+3*a,'Engine torque (lb-ft)':120+25*a,'Line pressure (psi)':100+20*a-.15*slip,Gear:5,'Engine speed (rpm)':1800+40*a,'Transmission input speed (rpm)':1800+40*a-slip,'Output speed (rpm)':1400+30*a}}
 })
 labOpen({name:'Practice · simulated '+(pulse?'50 Hz':'TCC slip'),points:make(false),events:pulse?[]:[{name:'Slip peak',t:39000}],practice:true,indexed:false})
 if(tab===2)bench.ref=make(true)
 if(!pulse){bench.i=390;bench.a=360}
 labTab(tab)
 if(tab===6)$('#errLimit').value=30
 if(pulse)$('#level').value=2.5

 $('#scope').scrollIntoView({block:'start'})
 notify(tab===2?'Simulated reference ready. Tap Match conditions.':'Simulated capture · Use session returns to your data.')
}

// Every example has a choice, feedback and a matching animation step.
const lessonExercises=[
 ['You want a separate test for a second vehicle.','New session','Resume','A fresh session keeps vehicle histories separate.',0],
 ['The file has sample numbers only. Can you measure delay?','No','Yes','You need timestamps or a verified sampling rate.',1],
 ['The screenshot reads −3 rpm. OCR says 3 rpm.','Correct the sign','Save as read','The wrong sign changes the slip error.',2],
 ['A label repeatedly reads TGC instead of TCC.','Remember corrected name','Remember value','Learning fixes the label only. The reading can change.',2],
 ['Accessibility captures only two of six PIDs.','Try OCR only','Increase zoom in Lab','Use a saved crop around the six visible numeric rows.',1],
 ['Shudder lasts three seconds.','Hold Shudder','Tap once','Hold the marker throughout the symptom to record duration.',1],
 ['You want two shortcuts for flare and vibration.','One per line','One combined label','Separate names let you mark each symptom independently.',1],
 ['The flag is named incorrectly.','Correct marker','Change timestamp','Correcting its label preserves the time.',2],
 ['Before updating the APK, what should you keep?','Session export','Only the app icon','Keep session JSON and original recordings separately.',2],
 ['Pressure and torque peak together. Compare their…','Timing','Numeric heights','Different units need independent scales.',2],
 ['The event is too small to see.','Spread fingers','Pinch inward','Zoom in and pan to the event.',1],
 ['Which two points establish the scale?','Opposite grid corners','Two peaks','Use a single grid square with verified axis divisions.',1],
 ['The reference grid is 5 ms/div, actual is 2 ms/div.','Check scales first','Compare pixel widths','Identical pixel widths can mean different durations.',2],
 ['Which export stays sharp when enlarged?','SVG','Small screenshot','Vector paths keep their edges when scaled.',2],
 ['One run was in gear 3 and another in gear 6.','Match gear first','Compare every point','Start with similar operating conditions.',1],
 ['The green reference hides a small difference.','Lower opacity','Change actual data','Transparency keeps the measurements intact.',1],
 ['Actual 95 rpm, desired 15 rpm. Signed error?','80 rpm','110 rpm','Subtract the target from the actual reading.',2],
 ['A is 5 ms and B is 17 ms. What is Δt?','12 ms','22 ms','B minus A is 12 ms.',2],
 ['A pulse is high for 10 ms every 20 ms. Duty?','50%','20%','Divide high time by period and multiply by 100.',2],
 ['A signal repeats every 20 ms. Frequency?','50 Hz','20 Hz','1 divided by 0.020 seconds gives 50 Hz.',2],
 ['Input is 1800 rpm and output is 1200 rpm. Ratio?','1.5','0.67','Use input divided by output.',1],
 ['Which reading helps establish the baseline?','Before the symptom','Only the peak','Compare the conditions before, during and after the event.',2],
 ['Match actual slip using which independent input?','Gear','Actual slip','Matching on the signal under test can conceal an error.',1],
 ['The difference is 42 rpm and the limit is 50 rpm.','Within tolerance','Flag it','42 is below the chosen 50 rpm threshold.',1],
 ['An isolated red point appears.','Check that sample','Replace a component','Inspect its load, command and gear before drawing conclusions.',2],
 ['Line pressure is unavailable.','Record pressure','Treat it as zero','A missing PID cannot establish low pressure.',1],
 ['The shape matches, but amplitude is doubled.','Review amplitude','Assume identical fault','Normalized shape matching removes amplitude information.',2],
 ['Testing TCC slip. What else should you log?','Apply command','Cabin temperature','Check whether lockup was requested at the event.',1],
 ['A correlation is strong. What does it establish?','Association','Root cause','Check timing, commands and independent evidence.',1],
 ['You marked the vibration. What helps comparison?','Mark a normal section','Erase the marker','Compare similar loads without the symptom.',0],
 ['A check has four supporting clues. Is it proven?','No','Yes','Use the verification test before replacing parts.',2],
 ['Command changes at 2.0 s and settles at 2.4 s.','400 ms','40 ms','The difference is 0.4 seconds.',2],
 ['A manual gives a range only for warm idle.','Gate by conditions','Apply at all speeds','Translate the required conditions into measured PID filters.',2],
 ['A gap lasts 400 ms. Required duration is 1000 ms.','No flag','Flag it','The timer resets before reaching one second.',2],
 ['Before sharing your report, check…','Vehicle identifiers','Only chart color','Remove personal details and verify the evidence.',2],
 ['Want more chart area without changing samples?','Maximize','Remove samples','Controls restores the normal layout.',2],
 ['Changing Good to 25% affects…','Visibility','Actual readings','The reference numbers remain unchanged.',1],
 ['A gap appears in the signal. Check first…','Sampling interval','Replacement parts','Missing samples can be caused by capture timing.',1],
 ['Which detail makes a repair note useful?','Verification test','Part price only','Document the test that confirmed the repair.',2],
 ['The trace is off screen after zooming.','Fit','Change the unit','Fit restores the time span and gain.',2],
 ['The colored graph has no visible axis values.','Keep % height','Assume rpm','Only calibrated axes support numeric estimates.',1],
 ['No comparable good samples are available.','Leave a gap','Invent a value','A missing estimate preserves uncertainty.',2],
 ['Your recovery window is 15 seconds.','Keep recording','Stop at the flag','Stopping immediately cuts off the recovery samples.',1],
 ['You want a quick flag on the floating chart.','Double tap','Swipe down','Double tap the chart. Swiping down resets the view.',0]
]
function lessonChallenge(n){
 const slot=$('#lessonTry'),quiz=lessonExercises[n]
 if(!slot)return
 slot.innerHTML=(lessons[n][1]==='w4'?btn('Interactive rule waveform','ruleMovie()','play','primary'):'')+
 (quiz?'<div class=lessonQuiz><b>'+html(quiz[0])+'</b><div class="flex wrap">'+(n%3===1?[2,1]:[1,2]).map(i=>btn(html(quiz[i]),'lessonAnswer('+i+')')).join('')+'</div><p role=status></p></div>':'')
}
function lessonAnswer(i){
 const q=lessonExercises[lessonState.n]
 if(!q)return
 const el=$('#lessonTry p')
 el.textContent=(i===1?'Correct. ':'Check again. ')+q[3]
 el.style.color=i===1?'#06705b':'#954616'
 lessonSeek(q[4]*5000+3000,false)
}
