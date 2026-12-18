// Graph pixels are estimates. Keep them out of the raw PID stream and rule engine.
function visionHue(r,g,b){
 const high=Math.max(r,g,b),span=high-Math.min(r,g,b)
 if(span<38||high<65||span/high<.23)return -1
 return ((high===r?(g-b)/span:high===g?2+(b-r)/span:4+(r-g)/span)*60+360)%360
}
function visionDistance(a,b){const d=Math.abs(a-b);return Math.min(d,360-d)}
function visionRead(image,known){
 const {data,width:w,height:h}=image,hues=new Int16Array(w*h),hist=new Uint32Array(72)
 for(let i=0;i<hues.length;i++){
  const hue=visionHue(data[i*4],data[i*4+1],data[i*4+2])
  hues[i]=Math.round(hue)
  if(hue>=0)hist[Math.round(hue/5)%72]++
 }
 const tracks=[]
 if(known)tracks.push(...known)
 else for(const bin of [...hist.keys()].sort((a,b)=>hist[b]-hist[a])){
  if(hist[bin]<w*.04||tracks.length>=12)break
  const hue=bin*5
  if(tracks.some(t=>visionDistance(t.hue,hue)<24))continue
  const color=['Red','Orange','Gold','Lime','Green','Mint','Cyan','Blue','Indigo','Purple','Pink','Rose'][Math.round(hue/30)%12]
  tracks.push({hue,name:color+' '+(tracks.length+1),lo:0,hi:100,unit:'% height'})
 }
 const lut=Array.from({length:361},(_,hue)=>{
  let best=-1,dist=17
  tracks.forEach((t,i)=>{const v=visionDistance(t.hue,hue);if(v<dist){best=i;dist=v}})
  return best
 })
 const series=tracks.map(t=>({...t,ys:[],n:0}))
 for(let x=0;x<w;x++){
  const first=series.map(()=>-1),last=first.slice()
  for(let y=0;y<h;y++){
   const k=lut[hues[y*w+x]]
   if(k==null||k<0)continue
   if(first[k]<0)first[k]=y
   last[k]=y
  }
  series.forEach((t,i)=>{
   if(first[i]<0||last[i]-first[i]>Math.max(8,h*.12)){t.ys.push(null);return}
   t.n++;t.ys.push(Math.round(1000*(1-(last[i]+first[i])/(2*(h-1)))))
  })
 }
 return series.filter(t=>t.n>=Math.max(8,w*(known?.05:.16)))
}
function visionClock(raw){
 const match=String(raw).match(/(?:^|\s|:)(?:(\d{1,2}):)?(\d{1,2}):([0-5]\d)(?:[.,](\d{1,3}))?(?=\s|\/|$)/)
 if(!match||match[1]&&+match[2]>59)return null
 return ((+match[1]||0)*3600+ +match[2]*60+ +match[3])*1000+Number((match[4]||'').padEnd(3,'0'))
}
function visionTick(state,t,ms){
 if(!Number.isFinite(ms))return
 const old=state.last
 if(old){
  const dt=t-old.t,delta=ms-old.ms
  if(delta>0&&Math.abs(delta-dt)<=1200){
   state.still=0;state.ticks=(state.ticks||0)+1
   state.offsets.push(Math.round(t-ms));if(state.offsets.length>11)state.offsets.shift()
   if(state.ticks>=2)state.status='Clock moving'
  }else if(delta===0){
   state.still=(state.still||0)+dt
   if(state.still>=3000){state.status='Clock stopped';state.ticks=0}
  }else{state.offsets=[];state.ticks=0;state.status='Clock changed'}
 }
 state.last={t,ms}
}
function visionValue(t,y){return y==null?undefined:t.lo+(t.hi-t.lo)*y/1000}
function visionLabel(t){return '≈ '+t.name+' ('+t.unit+')'}
function visionSource(frame){
 const keys=frame.tracks.map(visionLabel)
 return {name:'Graph estimate · horizontal pixels only',indexed:true,events:[],points:frame.tracks[0].ys.map((_,i)=>{
  const values=Object.create(null)
  frame.tracks.forEach((tr,j)=>{if(tr.ys[i]!=null)values[keys[j]]=visionValue(tr,tr.ys[i])})
  return {t:i,values}
 })}
}
function visionCrop(img,box){
 const [x,y,w,h]=box,W=img.naturalWidth||img.width,H=img.naturalHeight||img.height
 const c=document.createElement('canvas'),scale=Math.min(1,1200/(W*w),720/(H*h))
 c.width=Math.max(2,Math.round(W*w*scale));c.height=Math.max(2,Math.round(H*h*scale))
 c.getContext('2d').drawImage(img,x*W,y*H,w*W,h*H,0,0,c.width,c.height)
 return c
}
function visionSample(){
 const c=document.createElement('canvas');c.width=900;c.height=440
 const g=c.getContext('2d')
 g.fillStyle='#f2f6fa';g.fillRect(0,0,900,440);g.fillStyle='#173459';g.font='bold 17px Arial'
 g.fillText('Data View   /   Simulation',16,27)
 ;['TCC Slip','118 rpm','Desired TCC Slip','15 rpm','Line Pressure','124 psi'].forEach((v,i)=>g.fillText(v,16,90+i*42))
 g.fillText('Time 00:00:24 / 00:01:00',220,422)
 g.fillStyle='white';g.fillRect(216,44,657,330)
 g.fillStyle='#e0e4e9'
 for(let i=0;i<20;i++)g.fillRect(216+i*33,44,1,330)
 for(let i=0;i<10;i++)g.fillRect(216,44+i*33,657,1)
 ;['#8230d6','#00a45b','#e73648'].forEach((color,i)=>{
  g.beginPath();g.strokeStyle=color;g.lineWidth=3
  for(let x=0;x<657;x++){
   const surge=Math.exp(-(((x-430)/34)**2))
   g.lineTo(216+x,[276-148*surge+9*Math.sin(x/7),298+6*Math.cos(x/44),124+39*surge+13*Math.cos(x/32)][i])
  }
  g.stroke()
 })
 return c
}
let visionEditor
function visionProfile(){return ocrPrefs().graph}
function visionSetup(){
 if(dialog.open)dialog.close()
 visionEditor={regions:{plot:[.24,.1,.73,.75]},input:null}
 pop('XTOOL graph setup','<p>Use a full screenshot of XTOOL Data View. Drag around the plot inside the axes. Optional regions read the elapsed timer and PID list. Keep the layout and axis scales fixed.</p><input type=file accept="image/*" onchange="visionFile(this.files[0])">'+
 '<div class="flex wrap space">'+btn('Try example','visionLoad(visionSample(),true)','play')+btn('Watch guide','lessonOpen(40)','circle-help')+btn('Live test','dialog.close();liveSetup()','radio')+'</div><div id=visionEdit hidden><label>Drag to select<select id=visionPart onchange="visionPaint()"><option value=plot>Graph only</option><option value=timer>Elapsed time only</option><option value=pids>Numeric PID list</option></select></label><canvas id=visionImage></canvas><div class="flex wrap">'+btn('Detect colors','visionDetect()','scan-search','primary')+btn('Reset area','visionReset()')+'</div><div id=visionTracks></div><p id=visionNote></p></div>')
 const c=$('#visionImage'),v=visionEditor
 let start
 const pos=e=>{const r=c.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height].map(x=>Math.max(0,Math.min(1,x)))}
 c.onpointerdown=e=>{start=pos(e);c.setPointerCapture(e.pointerId)}
 c.onpointermove=e=>{
  if(!start)return
  const [a,b]=start,[x,y]=pos(e),id=$('#visionPart').value
  if(Math.abs(a-x)<.03||Math.abs(b-y)<.03)return
  v.regions[id]=[Math.min(a,x),Math.min(b,y),Math.abs(a-x),Math.abs(b-y)]
  if(id==='plot')$('#visionTracks').innerHTML=''
  visionPaint()
 }
 c.onpointerup=c.onpointercancel=()=>start=null
}
async function visionFile(f){
 if(!f)return
 const image=new Image();image.src=URL.createObjectURL(f)
 try{await image.decode();visionLoad(image,false)}catch{notify('Choose a valid screenshot.')}finally{URL.revokeObjectURL(image.src)}
}
function visionLoad(img,example){
 const v=visionEditor
 v.input=img;v.example=example
 v.regions=example?{plot:[.24,.1,.73,.75]}:JSON.parse(JSON.stringify(visionProfile()?.regions||{plot:[.25,.12,.7,.69]}))
 $('#visionEdit').hidden=false;$('#visionPart').value='plot'
 visionPaint();visionDetect()
}
function visionReset(){
 const id=$('#visionPart').value
 if(id==='plot'){visionEditor.regions.plot=[0,0,1,1];$('#visionTracks').innerHTML=''}
 else delete visionEditor.regions[id]
 visionPaint()
}
function visionPaint(){
 const c=$('#visionImage'),v=visionEditor
 c.width=1000;c.height=Math.round(1000*v.input.height/v.input.width)
 const g=c.getContext('2d');g.drawImage(v.input,0,0,c.width,c.height)
 for(const [id,[x,y,w,h]] of Object.entries(v.regions)){
  g.lineWidth=id===$('#visionPart').value?6:3;g.strokeStyle={plot:'#1755ff',timer:'#ff7800',pids:'#00865b'}[id]
  g.strokeRect(x*c.width,y*c.height,w*c.width,h*c.height)
 }
}
function visionDetect(){
 const v=visionEditor,c=visionCrop(v.input,v.regions.plot)
 v.tracks=visionRead(c.getContext('2d').getImageData(0,0,c.width,c.height))
 $('#visionNote').textContent=v.tracks.length?'Verify the color names. Default values are percent of plot height. For a linear axis, enter the true bottom and top and change the unit.':'No continuous colored lines found. Adjust the graph area.'
 $('#visionTracks').innerHTML=v.tracks.map((tr,i)=>{
  const prev=visionProfile()?.tracks.find(t=>visionDistance(t.hue,tr.hue)<12)
  const info=v.example?(tr.hue>220&&tr.hue<300?['TCC Slip',200,'rpm']:tr.hue<180?['Desired TCC Slip',200,'rpm']:['Line Pressure',200,'psi']):null
  return '<div class=visionRow style="--ink:hsl('+tr.hue+',80%,45%)"><label><input type=checkbox id=vt'+i+' checked> '+Math.round(100*tr.n/c.width)+'% · '+tr.name+'</label>'+field('PID name','vn'+i,info?.[0]||prev?.name||tr.name)+field('Bottom','vl'+i,info?0:prev?.lo??0,'number')+field('Top','vh'+i,info?.[1]||prev?.hi||100,'number')+field('Unit','vu'+i,info?.[2]||prev?.unit||'% height')+'</div>'
 }).join('')+(v.tracks.length?'<p>Label and calibrate each selected line using the axis bottom and top. Keep % height for uncalibrated traces.</p>'+(v.tracks.length>1&&!v.example?'<details><summary>Compare two traces and flag gaps</summary><p>Pick two calibrated colors for the same quantity. An alert means the visible plot contains a gap above the limit for four adjacent columns. Leave blank to disable.</p>'+pick('Actual color','va',v.tracks.map(t=>t.name),v.tracks[0].name)+pick('Reference color','vb',v.tracks.map(t=>t.name),v.tracks[1].name)+field('Absolute gap limit','vg','','number')+'</details>':'')+'<div class="flex wrap space">'+btn('Inspect traces','visionSave(true)','activity')+(v.example?'':btn('Save graph layout','visionSave(false)','save','primary'))+'</div>':'')
}
function visionSave(preview){
 const v=visionEditor,tracks=[]
 for(const [i,tr] of v.tracks.entries()){
  if(!$('#vt'+i).checked)continue
  const name=$('#vn'+i).value.trim(),unit=$('#vu'+i).value.trim(),lo=$('#vl'+i).valueAsNumber,hi=$('#vh'+i).valueAsNumber
  if(!name||!unit||!Number.isFinite(lo+hi)||hi===lo||tracks.some(t=>t.name===name))return notify('Use unique names, units and different axis endpoints.')
  tracks.push({...tr,name,unit,lo,hi})
 }
 if(!tracks.length)return notify('Select at least one trace.')
 if(preview){dialog.close();go(10);labOpen(visionSource({tracks}));return}
 const graph={regions:v.regions,ratio:v.input.width/v.input.height,tracks:tracks.map(({name,unit,hue,lo,hi})=>({name,unit,hue,lo,hi}))}
 if($('#vg')?.value){
  const limit=$('#vg').valueAsNumber
  const pair=['#va','#vb'].map(id=>graph.tracks.find(t=>t.hue===v.tracks[$(id).selectedIndex].hue))
  if(!(limit>0)||!pair[0]||!pair[1]||pair[0]===pair[1]||pair[0].unit!==pair[1].unit||pair[0].unit==='% height')return notify('Choose two enabled, calibrated colors with matching units and a positive limit.')
  graph.pair={names:pair.map(t=>t.name),limit}
 }
 ocrWrite({graph});dialog.close();liveSetup();if($('#liveMethod'))$('#liveMethod').selectedIndex=2
}
function visionModel(d){
 const frame=d.graphFrame,tracks=frame?.tracks||[],wanted=d.graphNames||tracks.map(t=>t.name)
 const selected=tracks.filter(t=>wanted.includes(t.name))
 const traces=selected.map(tr=>{
  const pts=[]
  for(let i=0;i<tr.ys.length;i+=Math.max(1,Math.ceil(tr.ys.length/300))){
   const y=tr.ys[i];pts.push(y==null?null:[i/(tr.ys.length-1),y/1000])
  }
  return pts
 })
 const rows=tracks.map(tr=>({name:tr.name,index:selected.indexOf(tr),value:Math.round(100*tr.n/tr.ys.length)+'% seen'}))
 const clockInfo=d.clock?.status||'No timer lock'
 return {title:d.paused?'Paused':tracks.length?'Graph · '+selected.length:'Seeking graph',summary:(d.graphNote||clockInfo)+'\n'+(tracks.length?'Estimates · screen scales':'Check crop and colors')+' · '+d.flags+' flags',traces,rows,paused:d.paused,colors:selected.map(tr=>tr.hue),tone:d.paused?'idle':d.alert?'alert':tracks.length?'tracking':'waiting'}
}
function visionToggle(action,key){
 if(action==='auto')live.graphNames=live.graph?.pair?.names||null
 if(action==='toggle'){
  const names=live.graphNames||live.graphFrame?.tracks.map(t=>t.name)||[]
  if(names.includes(key)&&names.length===1)return
  live.graphNames=names.includes(key)?names.filter(n=>n!==key):[...names,key]
 }
 if(action==='freeze')liveStamp('Graph freeze')
}
function visionStore(d,flag=false){
 const frame=d.graphFrame
 if(!frame?.tracks.length||s.demo||!recording)return
 if(flag&&elapsed()-frame.t>5000){d.graphNote='Flag saved · no fresh image';return}
 const frames=s.graphFrames||=[]
 const previous=frames.at(-1)
 if(previous&&previous.t===frame.t&&(!flag||previous.flag))return
 if(!flag&&previous&&frame.t-previous.t<3000)return
 const key='graph-'+s.id+'-'+frame.t+(flag?'-f':'')
 const item={key,t:frame.t,flag,clock:frame.clock}
 frames.push(item)
 const record={...frame,photo:flag?d.graphPhoto:null}
 const session=s
 data(key,record).then(()=>{if(s===session)save()}).catch(()=>{
  session.graphFrames=session.graphFrames.filter(f=>f!==item)
  d.graphNote='Storage failed · export session'
  liveSend()
 })
}
async function visionFrame(img,t,d){
 const conf=d.graph
 if(!conf||d.paused||!recording||t<d.since||d!==live)return 'Paused'
 const stale=()=>!recording||live!==d||d.paused||t<d.since||d.mode!=='Graph'
 const at=t-base
 d.graphNote='';d.graphFrame=null;d.alert=false
 if(Math.abs(img.width/img.height/conf.ratio-1)>.05){
  d.graphNote='Orientation changed · check layout';liveSend();return 'Orientation changed'
 }
 const c=visionCrop(img,conf.regions.plot)
 const tracks=visionRead(c.getContext('2d').getImageData(0,0,c.width,c.height),conf.tracks)
 if(!tracks.length){d.graphNote='No matching graph';liveSend();return 'No matching graph'}
 d.graphPhoto=c.toDataURL('image/jpeg',.86)
 const frame=d.graphFrame={tracks,t:at,clock:null}
 d.clock||={offsets:[]}
 liveSend()
 if(conf.regions.timer){
  try{
   const res=await recognize(img,conf.regions.timer)
   if(stale())return 'Paused'
   const time=res.quality>=65?visionClock(res.text):null
   if(time!=null){
    const prev=d.clock.status
    visionTick(d.clock,at,time);frame.clock=time
    if(d.clock.status==='Clock moving'&&d.clock.offsets.length>=2){
     const a=d.clock.offsets.slice().sort((x,y)=>x-y)
     if(a.at(-1)-a[0]<1800)s.graphOffset=a[a.length>>1]
    }
    if(d.clock.status==='Clock changed')delete s.graphOffset
    if(prev!==d.clock.status&&d.clock.status){
     s.events.push({name:d.clock.status,source:'Graph timer',t:at,wall:s.start+at})
     d.flags=s.events.length
    }
   }else d.graphNote='Timer unclear'
  }catch{d.graphNote='Timer unavailable'}
 }
 if(stale())return 'Paused'
 const old=d.previousPlot
 const ys=tracks[0].ys
 const movement=old&&old.length===ys.length&&ys.some((y,i)=>y!=null&&old[i]!=null&&Math.abs(y-old[i])>12)
 d.previousPlot=ys
 assistScreen(d,'Graph · '+(d.clock.status||(movement?'changing':'visible')),at)
 visionGapUpdate(d,frame)
 visionStore(d)
 if(conf.regions.pids){
  try{
   const res=await recognize(img,conf.regions.pids)
   if(!stale())receive(res.text,'Live OCR',t,res.quality)
  }catch{d.graphNote='PID OCR unavailable'}
 }
 if(!stale())liveSend()
 return 'Data View '+at
}
function visionReview(){
 const frames=s.graphFrames
 if(!frames?.length)return ''
 return card(row(title('XTOOL graph replay'),btn('Replay','visionReplay()','play','primary'))+'<p>'+frames.length+' graph frames · '+frames.filter(f=>f.flag).length+' freezes · '+(Number.isFinite(s.graphOffset)?'Estimated CSV offset '+s.graphOffset+' ms':'No verified timer alignment')+'</p><p>Pixel estimates stay separate from numeric readings. Inspect a frame or align a timed recording.</p><div class="flex wrap space">'+btn('Align CSV','go(5);document.getElementById(&quot;attach&quot;).checked=true','file-spreadsheet')+btn('Timeline','go(1)','flag')+'</div>')
}
let replayGraph
function visionReplay(index=s.graphFrames.length-1,stopAt=null){
 const first=stopAt==null?0:index
 pop('Graph replay','<div id=graphReplay><div id=frameInfo></div><canvas></canvas><img hidden alt="Frozen plot"><input type=range aria-label="Graph frame" min="'+first+'" max="'+(stopAt??s.graphFrames.length-1)+'" value="'+index+'" oninput="visionSeek(+this.value)"><div class="flex wrap">'+btn('Previous','visionStep(-1)')+btn('Play','visionPlay(this)','play')+btn('Next','visionStep(1)')+btn('Open in Lab','visionInspect()','activity','primary')+'</div><p>Replay advances one stored frame per second. Traces are pixel estimates. A freeze also shows its original cropped graph below the trace.</p><div id=frameFlags class="flex wrap"></div></div>')
 replayGraph={session:s,playing:false}
 $('#frameFlags').innerHTML=s.graphFrames.map((f,i)=>f.flag&&i>=first&&(stopAt==null||i<=stopAt)?btn('Freeze '+clock(f.t),'visionSeek('+i+')','flag'):'').join('')
 visionSeek(index)
}
function visionStep(dir){
 const input=$('#graphReplay input')
 visionSeek(Math.max(+input.min,Math.min(+input.max,+input.value+dir)))
}
function visionPlay(b){
 const state=replayGraph,el=$('#graphReplay input')
 if(state.playing){state.playing=false;clearInterval(state.timer);b.textContent='Play';return}
 if(el.value===el.max)visionSeek(+el.min)
 state.playing=true;b.textContent='Pause'
 state.timer=setInterval(()=>{
  if(!dialog.open||state!==replayGraph||!el.isConnected||el.value===el.max){
   clearInterval(state.timer);state.playing=false;b.textContent='Play'
  }else visionStep(1)
 },1000)
}
async function visionSeek(i){
 const state=replayGraph
 state.i=i;state.frame=null
 $('#graphReplay input').value=i
 const item=state.session.graphFrames[i]
 const frame=await data(item.key)
 if(state!==replayGraph||state.i!==i||!$('#graphReplay'))return
 const c=$('#graphReplay canvas'),g=plotContext(c,c.clientWidth,c.clientHeight),pic=$('#graphReplay img')
 pic.hidden=true
 if(!frame){$('#frameInfo').textContent='Frame unavailable on this device';return}
 state.frame=frame
 $('#frameInfo').textContent=clock(item.t)+' · '+(item.flag?'Freeze · ':'')+(frame.clock!=null?'XTOOL '+clock(frame.clock)+' · ':'')+frame.tracks.map(t=>t.name).join(' / ')
 for(const tr of frame.tracks){
  g.strokeStyle='hsl('+tr.hue+',95%,65%)';g.lineWidth=1.8;g.beginPath()
  let pen=false
  tr.ys.forEach((y,x)=>{
   if(y==null){pen=false;return}
   g[pen?'lineTo':'moveTo'](c.clientWidth*x/(tr.ys.length-1),c.clientHeight*(1-y/1000));pen=true
  });g.stroke()
 }
 if(frame.photo){pic.src=frame.photo;pic.hidden=false}
}
function visionInspect(){
 if(!replayGraph?.frame)return
 dialog.close();go(10);labOpen(visionSource(replayGraph.frame))
}

// A gap is evidence somewhere in this displayed window, not necessarily at its right edge.
function visionGap(tracks,pair){
 const [a,b]=pair.names.map(name=>tracks.find(t=>t.name===name))
 if(!a||!b||a.unit!==b.unit||a.unit==='% height')return null
 let count=0,run=0,peak=0,longest=0
 for(let i=0;i<a.ys.length;i++){
  const diff=visionValue(a,a.ys[i])-visionValue(b,b.ys[i])
  if(!Number.isFinite(diff)){run=0;continue}
  count++
  if(Math.abs(diff)>Math.abs(peak))peak=diff
  run=Math.abs(diff)>pair.limit?run+1:0
  longest=Math.max(run,longest)
 }
 return count?{peak,unit:a.unit,hit:longest>=4}:null
}
function visionGapUpdate(d,frame){
 if(!d.graph.pair)return
 const gap=visionGap(frame.tracks,d.graph.pair)
 if(!gap){d.graphNote='Pair not visible';return}
 d.graphNote='Peak Δ ≈ '+matchNumber(gap.peak)+' '+gap.unit+' · visible plot'
 d.alert=gap.hit
 if(!gap.hit){d.graphHigh=false;return}
 if(d.graphHigh||frame.t-(d.lastGraphFlag??-Infinity)<10000)return
 d.graphHigh=true;d.lastGraphFlag=frame.t
 s.events.push({name:'Graph gap visible · ≈ '+matchNumber(gap.peak)+' '+gap.unit,source:'Graph estimate',t:frame.t,wall:s.start+frame.t})
 assistFlag(s.events.at(-1));d.flags=s.events.length
 visionStore(d,true)
}
