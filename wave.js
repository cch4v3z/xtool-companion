// Source coordinates stay independent of the physical display, fit scale and orientation.
let studio, waveFile, probes=[],waveReading='',waveRAF=0
function waveForm(){
 const options=JSON.parse(localStorage.waveLibrary||'[]')
 const optionsHTML=options.map(item=>'<option value="'+html(item.id)+'">'+html(item.name)+'</option>').join('')
 return '<div class=ws id=studio>'+
 '<div class=wsTop><div class=wsModes>'+btn('Diagnostic Lab','go(10)','activity')+btn('Dotted reference','openDotted(true)','activity')+btn('Example','waveSource(0)','activity')+btn('Recording','waveSource(1)','chart-no-axes-combined')+'<label class=upload>'+icon('image')+'Open image<input type=file accept="image/*" onchange="loadWave(this.files[0]);this.value=null"></label></div><button id=waveFull onclick="waveExpand()">'+icon('maximize')+'Full screen</button></div>'+
 '<div class=wsHead><strong id=sourceTitle></strong><small id=resolution></small></div>'+
 viewSwitch(true)+'<div class=wsViews><div class=wavePane id=wave><div id=vectorPlot></div><canvas aria-label="Waveform viewer"></canvas></div><div class=wavePane id=referenceView hidden><canvas aria-label="Reference waveform"></canvas><b>Reference</b></div></div>'+
 '<div class=wsControls>'+btn('−','waveZoom(.6666667)','','zoomOut')+'<output id=scale>100%</output>'+btn('+','waveZoom(1.5)','','zoomIn')+btn('Fit','waveZoom(0)','scan')+btn('1:1','waveZoom(-1)','','originalSize')+btn('Measure','toggleProbe()','ruler','probeMode')+'<select id=lineWeight aria-label="Trace thickness" onchange="localStorage.traceWeight=this.value;queueWave()"><option value="1.15">Fine</option><option value="1.9" selected>Standard</option><option value="3">Bold</option></select>'+btn('Export SVG','exportTrace()','download','svgOut')+btn('4K PNG','exportPNG()','image-down','pngOut')+btn('Channels','chooseWaveKeys()','sliders-horizontal','waveKeys')+'</div>'+
 '<div id=waveText role=status></div>'+
 '<div id=calibrate hidden><div class=pair>'+field('Time / division (ms)','timeDiv',1,'number')+field('Volts / division','voltDiv',1,'number')+'</div><div class="flex wrap">'+btn('Undo','probes.pop();updateProbe()','undo-2')+btn('Reset points','resetWave()','rotate-ccw')+'</div></div></div>'+
 '<div id=waveLibrary><h3>Compare scope images</h3><p>Open a capture above, then save it or choose a reference. Both panes follow the same zoom and relative position. Confirm the grid scales match.</p><div class=pair><select id=library aria-label="Reference image" onchange="showReference()"><option value="">No reference</option>'+optionsHTML+'</select>'+btn('Save loaded image','storeWave()','save')+'</div></div><div id=measurements></div>'
}
function waveInit(){
 studio={mode:0,keys:parameters().slice(0,3),images:[],token:0}
 const main=$('#wave canvas')
 $('#lineWeight').value=localStorage.traceWeight||'1.9'
 main.parentElement.parentElement.closest('.tools').classList.add('waveTools')
 $('.zoomOut').setAttribute('aria-label','Zoom out')
 $('.zoomIn').setAttribute('aria-label','Zoom in')
 for(let c of document.querySelectorAll('.wavePane canvas'))bindScope(c)
 for(let id of ['timeDiv','voltDiv'])$('#'+id).oninput=updateProbe
 $('#measurements').innerHTML=(s.measurements||[]).map(x=>'<p>'+html(x)+'</p>').join('')
 waveSource(!s.demo&&studio.keys.length?1:0)
}
function exampleData(){
 const points=[]
 for(let i=0;i<=12000;i++){
  const t=i/1200,u=t%2,edge=u-.18,off=u-.94
  const pulse=5*(1/(1+Math.exp(-edge*290))-1/(1+Math.exp(-off*280)))
  const ring=v=>v<0?0:Math.sin(v*158)*Math.exp(-v*16)
  const response=edge<0?0:off<0?3.8*(1-Math.exp(-edge*3.5)):3.53*Math.exp(-off*13)+.35*ring(off)
  points.push({t,values:{'Pulse (V)':pulse+1.3*(ring(edge)-ring(off)),'Response (A)':response}})
 }
 return points
}
function waveSource(mode){
 if(mode===1&&!studio.keys.length){$('#waveText').textContent='Load a numeric CSV in CSV imports to view a recording.';return}
 studio.cursor=null;studio.token++;studio.mode=mode;studio.measuring=false;probes=[]
 if(mode===0)studio.example ||=exampleData()
 if(mode!==2){
  studio.images=[];waveFile=null;$('#referenceView').hidden=true;$('#library').value=''
  let keys=mode===0?['Pulse (V)','Response (A)']:studio.keys
  let points=mode===0?studio.example:s.points
  studio.traces=keys.map((name,i)=>{
   let min=Infinity,max=-Infinity,values=[]
   for(let p of points){
    let v=p.values[name]
    if(!Number.isFinite(v))continue
    min=Math.min(min,v);max=Math.max(max,v);values.push([p.t,v])
   }
   return {name,min,max,values,color:traceColor(i)}
  })
  studio.first=points[0].t;studio.span=points.at(-1).t-studio.first||1
  $('#sourceTitle').textContent=mode===0?'Simulated pulse & response':s.name
  $('#resolution').textContent=points.length.toLocaleString()+' samples · vector'
 }else{
  $('#sourceTitle').textContent=waveFile.name
  $('#resolution').textContent=studio.images[0].naturalWidth+' × '+studio.images[0].naturalHeight+' px'
 }
 document.querySelectorAll('.wsModes button,.wsModes label').forEach((el,i)=>el.classList.toggle('selected',mode===i))
 $('#lineWeight').hidden=$('.pngOut').hidden=$('.svgOut').hidden=mode===2;$('.waveKeys').hidden=mode!==1
 $('.originalSize').hidden=mode!==2;$('.probeMode').hidden=mode!==2
 $('.ws').classList.toggle('imageMode',mode===2)
 if(mode===2)studio.measuring=true
 waveLayout()
 waveZoom(0);updateProbe()
}
function waveLayout(){
 const mode=studio.mode
 const multi=!studio.combined&&mode===1&&studio.traces.length>3
 $('.ws .plotModes').hidden=mode===2
 const legend=$('.ws .traceLegend')
 legend.hidden=mode===2||!studio.combined
 studio.focus=-1
 if(!legend.hidden)legend.innerHTML=studio.traces.map((t,i)=>legendChip(t.name,i,true)).join('')
 $('#wave').classList.toggle('many',multi)
 $('#wave').style.setProperty('--traceHeight',multi?studio.traces.length*110+36+'px':'0px')
 $('#wave').scrollTop=0

}
function chooseWaveKeys(){
 const names=parameters()
 pop('Waveform channels','<input placeholder="Search measurements" oninput="filterSignals(this.value)">'+bulkSignals()+'<div id=choices>'+names.map((k,i)=>'<label><input type=checkbox value="'+i+'" '+(studio.keys.includes(k)?'checked':'')+' onchange="checkCount(this)"> '+html(k)+'</label>').join('')+'</div><p id=count></p>'+btn('Apply channels','applyWaveKeys()','check','primary'))
 checkCount()
}
function applyWaveKeys(){
 let keys=Array.from(document.querySelectorAll('#choices input:checked'),el=>parameters()[el.value])
 if(!keys.length){$('#count').textContent='Choose at least one channel.';return}
 studio.keys=keys;dialog.close();waveSource(1)
}
function releaseWave(){
 if(!studio)return
 if($('#studio.expanded'))waveExpand()
 studio=null;waveFile=null;probes=[];cancelAnimationFrame(waveRAF);waveRAF=0
}
function waveExpand(){
 if($('#studio.maxPlot'))focusPlot($('.ws .focusMode'),true,false)
 let expanded=$('#studio').classList.toggle('expanded')
 document.body.classList.toggle('waveOpen',expanded)
 if(native)native.immersive(expanded)
 else if(expanded)document.documentElement.requestFullscreen?.()?.catch(()=>{})
 else if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 $('#waveFull').innerHTML=icon(expanded?'minimize':'maximize')+(expanded?'Close':'Full screen')
 queueWave()
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&$('#studio.expanded'))waveExpand()})
document.addEventListener('keydown',e=>{
 if(!studio||dialog.open||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return
 if(e.key==='Escape'&&$('#studio.expanded'))waveExpand()
 if(e.ctrlKey||e.metaKey)return
 if(['+','=','-','0'].includes(e.key))waveZoom(e.key==='0'?0:e.key==='-'?1/1.5:1.5)
})
window.addEventListener('resize',()=>{if(studio)queueWave()})
function queueWave(){
 if(!waveRAF)waveRAF=requestAnimationFrame(()=>{waveRAF=0;if(studio&&$('#studio'))drawWave()})
}
function waveDPR(c){return Math.min(Math.max(devicePixelRatio,1),Math.sqrt(12000000/Math.max(1,c.clientWidth*c.clientHeight)))}
function plotContext(c,w,h){
 const ratio=Math.max(1,Math.min(Math.max(devicePixelRatio,2),Math.sqrt(8500000/Math.max(1,w*h))))
 let width=Math.round(w*ratio),height=Math.round(h*ratio)
 if(c.width!==width)c.width=width
 if(c.height!==height)c.height=height
 const ctx=c.getContext('2d')
 ctx.setTransform(width/(w||1),0,0,height/(h||1),0,0)
 ctx.clearRect(0,0,w,h)
 return ctx
}
function geometry(c){
 const w=c.clientWidth,h=c.clientHeight,img=studio.images[c.closest('#referenceView')?1:0],z=studio.zoom
 let fit=img?Math.min(w/img.naturalWidth,h/img.naturalHeight):1
 let width=img?fit*z*img.naturalWidth:(w-68)*z,height=img?fit*z*img.naturalHeight:h
 const axis=(center,sz,viewport)=>sz<=viewport?.5:Math.max(viewport/(sz*2),Math.min(1-viewport/(sz*2),center))
 let cx=axis(studio.cx,width,img?w:w-68),cy=axis(studio.cy,height,h)
 return {w,h,img,fit,width,height,cx,cy,x:(img?w/2:54+(w-68)/2)-cx*width,y:h/2-cy*height}
}
function waveZoom(factor,c=$('#wave canvas'),px,py,dx=0,dy=0){
 const g=geometry(c)
 if(!factor){studio.zoom=1;studio.cx=studio.cy=.5;studio.nativePixels=false}
 else{
  const min=g.img ? .25 : 1,one=1/(devicePixelRatio*g.fit)
  studio.nativePixels=factor===-1||(studio.nativePixels&&factor===1)
  const z=factor===-1?one:Math.max(min,Math.min(g.img?Math.max(32,one*4):1024,studio.zoom*factor))
  const scale=z/studio.zoom
  studio.cx=g.cx+((px??(g.img?g.w/2:54+(g.w-68)/2))-(g.img?g.w/2:54+(g.w-68)/2))*(1-1/scale)/g.width-dx/(scale*g.width)
  studio.cy=g.cy+((py??g.h/2)-g.h/2)*(1-1/scale)/g.height-dy/(scale*g.height)
  studio.zoom=z
 }
 queueWave()
}
function bindScope(c){
 let touches=new Map(),origin,moved=false,lastTap,lastClientY,scrolling=false
 const loc=e=>{let b=c.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
 function center(){
  let [a,b]=touches.values()
  return b?[(a[0]+b[0])/2,(a[1]+b[1])/2,Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))]:[...a,1]
 }
 c.onwheel=e=>{if(c.closest('.many')&&!e.ctrlKey&&!e.metaKey)return;e.preventDefault();waveZoom(Math.exp(-Math.max(-200,Math.min(200,e.deltaY))*.0025),c,...loc(e))}
 c.onpointerdown=e=>{
  c.setPointerCapture(e.pointerId)
  scrolling=false;lastClientY=e.clientY;touches.set(e.pointerId,loc(e));origin=loc(e);moved=touches.size>1
 }
 c.onpointermove=e=>{
  if(!touches.has(e.pointerId))return
  let before=center(),p=loc(e)
  if(!moved&&Math.hypot(p[0]-origin[0],p[1]-origin[1])<4)return
  if(!moved&&c.closest('.many'))scrolling=Math.abs(p[1]-origin[1])>Math.abs(p[0]-origin[0])
  if(scrolling){
   c.parentElement.scrollTop+=lastClientY-e.clientY;lastClientY=e.clientY
   moved=true;return
  }
  moved=true;touches.set(e.pointerId,p)
  let after=center()
  waveZoom(after[2]/before[2],c,before[0],before[1],after[0]-before[0],after[1]-before[1])
 }
 c.onpointercancel=c.onlostpointercapture=e=>touches.delete(e.pointerId)
 c.onpointerup=e=>{
  if(!touches.delete(e.pointerId)||moved||!studio)return
  let [px,py]=loc(e),g=geometry(c),x=(px-g.x)/g.width,y=(py-g.y)/g.height
  if(x<0||x>1||y<0||y>1)return
  if(e.pointerType==='touch'&&!studio.measuring){
   if(lastTap&&e.timeStamp-lastTap.t<330&&Math.hypot(px-lastTap.x,py-lastTap.y)<32){lastTap=null;waveZoom(0);return}
   lastTap={x:px,y:py,t:e.timeStamp}
  }
  if(g.img&&studio.measuring&&c.closest('#wave')){
   if(probes.length===4)probes=probes.slice(0,2)
   probes.push({x,y});updateProbe()
  }else if(!g.img){studio.cursor=x;queueWave()}
 }
}
function drawWave(){
 let c=$('#wave canvas')
 if(studio.nativePixels)studio.zoom=1/(waveDPR(c)*geometry(c).fit)
 for(let canvas of document.querySelectorAll('.wavePane:not([hidden]) canvas')){
  let g=geometry(canvas)
  if(!g.w||!g.h)continue
  let ratio=waveDPR(canvas)
  canvas.width=Math.round(g.w*ratio);canvas.height=Math.round(g.h*ratio)
  let ctx=canvas.getContext('2d');ctx.scale(canvas.width/g.w,canvas.height/g.h)
  if(g.img){
   $('#vectorPlot').innerHTML=''
   ctx.imageSmoothingQuality='high'
   const pixelScale=g.width/g.img.naturalWidth*canvas.width/g.w
   ctx.imageSmoothingEnabled=pixelScale<1.001
   if(studio.nativePixels&&canvas===c){
    ctx.setTransform(1,0,0,1,0,0)
    ctx.drawImage(g.img,Math.round(g.x*canvas.width/g.w),Math.round(g.y*canvas.height/g.h))
    ctx.setTransform(canvas.width/g.w,0,0,canvas.height/g.h,0,0)
   }else ctx.drawImage(g.img,g.x,g.y,g.width,g.height)
   if(canvas===c)drawProbes(ctx,g)
  }else $('#vectorPlot').innerHTML=renderTraces(null,g,false)
  if(studio.zoom>1.01){
   let width=Math.min(116,g.w*.28),height=g.img?38:6,top=g.img?10:g.h-8
   ctx.fillStyle='#041426bd';ctx.fillRect(g.w-width-10,top,width,height)
   ctx.strokeStyle='#7ad8ff';ctx.lineWidth=1
   let vw=Math.min(1,(g.img?g.w:g.w-68)/g.width),vh=Math.min(1,g.h/g.height)
   ctx.strokeRect(g.w-width-10+(g.cx-vw/2)*width,top+(g.cy-vh/2)*height,Math.max(2,vw*width),vh*height)
  }
 }
 $('#scale').textContent=studio.nativePixels?'1:1':(Math.round(studio.zoom*100)/100)+'×'
}
function drawProbes(ctx,g){
 const pts=probes.map(p=>[g.x+p.x*g.width,g.y+p.y*g.height])
 for(let [i,[x,y]] of pts.entries()){
  const color=i<2?'#fbc256':'#50f3ff'
  ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x-12,y);ctx.lineTo(x+12,y);ctx.moveTo(x,y-12);ctx.lineTo(x,y+12);ctx.stroke()
  ctx.fillStyle='#07162f';ctx.fillRect(x+6,y-22,18,17);ctx.fillStyle=color;ctx.font='bold 12px sans-serif';ctx.fillText(['1','2','A','B'][i],x+10,y-9)
  if(i%2){ctx.setLineDash([4,4]);ctx.strokeRect(pts[i-1][0],pts[i-1][1],x-pts[i-1][0],y-pts[i-1][1]);ctx.setLineDash([])}
 }
}
function toggleProbe(){studio.measuring=!studio.measuring;updateProbe()}
function resetWave(){probes=[];updateProbe()}
function updateProbe(){
 queueWave()
 $('#calibrate').hidden=!studio.measuring
 $('.probeMode').classList.toggle('selected',studio.measuring)
 let box=$('#waveText')
 if(studio.mode!==2){box.textContent='Pinch or scroll to zoom · Drag to pan · Tap a sample to inspect';return}
 box.textContent=studio.measuring?['Tap one corner of a grid square','Tap the opposite corner of the same square','Tap waveform point A','Tap waveform point B'][probes.length]||'':'Pinch or scroll to zoom · Drag to pan'
 if(probes.length!==4||!studio.measuring)return
 let [a,b,c,d]=probes,ms=+val('timeDiv'),v=+val('voltDiv')
 if(Math.abs(b.x-a.x)<.0001||Math.abs(b.y-a.y)<.0001||ms<=0||v<=0){box.textContent='Check grid points and enter positive scales.';return}
 const dt=Math.abs((d.x-c.x)/(b.x-a.x))*ms,dv=(c.y-d.y)/Math.abs(b.y-a.y)*v
 const measurement=Number(dt.toPrecision(6))+' ms · '+Number(dv.toPrecision(6))+' V change'+(dt?' · '+Number((1000/dt).toPrecision(6))+' Hz if one cycle':'')
 waveReading=waveFile.name+' · '+measurement
 box.innerHTML='<span>'+html(measurement)+'</span>'+btn('Save measurement','saveWave()','save')
}
function saveWave(){
 ;(s.measurements||=[]).push(waveReading);save()
 $('#measurements').innerHTML=s.measurements.map(x=>'<p>'+html(x)+'</p>').join('')
 $('#waveText button').disabled=true;$('#waveText button').textContent='Saved'
}
async function decodeScope(file){
 const img=new Image(),url=URL.createObjectURL(file)
 try{img.src=url;await img.decode();return img}finally{URL.revokeObjectURL(url)}
}
async function loadWave(file){
 if(!file)return
 const current=studio,token=++studio.token
 try{
  let image=await decodeScope(file)
  if(studio!==current||token!==studio.token)return
  waveFile=file;studio.images[0]=image;waveSource(2)
 }catch{notify('Image could not be decoded. Try PNG or JPEG.')}
}
async function showReference(){
 let key=val('library'),current=studio
 $('#referenceView').hidden=true;studio.images.length=1;queueWave()
 if(!key)return
 if(!waveFile){$('#library').value='';return notify('Open a scope image first')}
 try{
  const image=await decodeScope(await data(key))
  if(studio!==current||!waveFile||val('library')!==key)return
  studio.images[1]=image;$('#referenceView').hidden=false;queueWave()
 }catch{notify('Reference unavailable')}
}
function renderTraces(ctx,g,exporting=false){
 const weight=Number($('#lineWeight').value)||1.9
 const {w,h,x,width}=g,svg=[],left=54,right=w-14,bottom=h-32
 const overlay=studio.combined
 const columns=Math.max(1,Math.floor(w/320))
 const head=overlay&&exporting?26+Math.ceil(studio.traces.length/columns)*21:0
 const height=overlay?bottom-4-head:(bottom-4)/studio.traces.length
 const timeAt=px=>studio.first+(px-x)/width*studio.span
 const at=t=>x+(t-studio.first)*width/studio.span
 const axis=t=>studio.mode===0?Number(t.toFixed(4))+' ms':s.indexed?'#'+Math.round(t+1):Number((t/1000).toFixed(4))+' s'
 const precision=n=>Number(n.toPrecision(5))
 function textAt(value,x,y,color,align='left',size=12){
  if(ctx){ctx.fillStyle=color;ctx.font='600 '+size+'px Inter, sans-serif';ctx.textAlign=align;ctx.fillText(value,x,y)}
  else svg.push('<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'" text-anchor="'+({left:'start',center:'middle',right:'end'})[align]+'">'+html(value)+'</text>')
 }
 function line(x,y,x2,y2,col,thickness=1){
  if(ctx){ctx.beginPath();ctx.strokeStyle=col;ctx.lineWidth=thickness;ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()}
  else svg.push('<path stroke="'+col+'" stroke-width="'+thickness+'" d="M'+x+' '+y+'L'+x2+' '+y2+'"/>')
 }
 const maxTicks=Math.max(2,Math.floor((right-left)/88))
 let ticks=[20,16,10,8,5,4,2].find(v=>v<=maxTicks)
 for(let j=0;j<=ticks*5;j++){
  let u=left+(right-left)*j/(ticks*5)
  line(u,3,u,bottom,j%5?'#13253a':'#233a54',j%5?.6:1)
  if(j%5===0&&(!s.indexed||studio.mode===0||j===0||Math.round(timeAt(u))!==Math.round(timeAt(u-(right-left)/ticks))))textAt(axis(timeAt(u)),u,bottom+19,'#c2d5e9',j===0?'left':j===ticks*5?'right':'center',w>800?14:12)
 }
 const inspect=exporting||studio.cursor==null?NaN:x+studio.cursor*width
 let hits=[]
 if(inspect>=left&&inspect<=right)line(inspect,4,inspect,bottom,'#c6d8ec')
 for(let [i,trace] of studio.traces.entries()){
  const {name,values,color}=trace,top=overlay?head+4:4+i*height
  const dim=overlay&&!exporting&&studio.focus>=0&&studio.focus!==i
  const opacity=overlay?(channelOpacity.get(name)??100)/100*(dim?.18:1):1
  const diff=trace.max-trace.min
  const base=Math.pow(10,Math.floor(Math.log10(diff||Math.max(1,Math.abs(trace.max)) ))-1)
  const min=diff?Math.floor(trace.min/base)*base:trace.min-base
  const max=diff?Math.ceil(trace.max/base)*base:trace.max+base
  const y=v=>overlay?top+26+(height-38)*(diff?(trace.max-v)/diff:.5):top+26+(height-38)*(max===min?.5:(max-v)/(max-min))
  const labelSize=w>800?16:13
  const maxLetters=Math.floor((right-left-10)/(labelSize*.6))
  if(overlay){
   if(!i)textAt('Relative scale · % of each recorded range',left+3,top+16,'#c2d5e9','left',w<500?10:13)
   if(exporting)textAt(name.slice(0,32),left+Math.floor((right-left)/columns)*(i%columns),18+21*Math.floor(i/columns),color)
  }else textAt(name.length>maxLetters?name.slice(0,maxLetters-1)+'…':name,left+7,top+17,color,'left',labelSize)
  if(!overlay||!i)for(let j=0;j<=8;j++){
   const u=top+26+(height-38)*j/8
   line(left,u,right,u,j%4?'#16283f':'#2c435b',j%4?.6:1)
   if(j===0||j===8||(height>120&&j===4)||(height>220&&j%2===0)){
    const tick=Number((max-(max-min)*j/8).toPrecision(4))
    textAt(overlay?(100-j*12.5)+"%":tick,left-7,u+4,'#c2d5e9','right',String(tick).length>6?10:13)
   }
  }
  let lo=0,hi=values.length
  while(lo<hi){let m=(lo+hi)>>1;if(at(values[m][0])<left)lo=m+1;else hi=m}
  let path=[],closest=Infinity,hit=null,count=0
  if(ctx){ctx.save();ctx.globalAlpha=opacity;ctx.beginPath();ctx.rect(left-1,top,right-left+2,height);ctx.clip();ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.lineJoin='round'}
  for(let j=Math.max(0,lo-1);j<values.length;j++){
   const [t,v]=values[j],u=at(t),py=y(v)
   if(ctx)ctx.lineTo(u,py)
   else path.push((path.length?'L':'M')+u.toFixed(4)+' '+py.toFixed(4))
   if(u>=left&&u<=right){
    count++
    if(Math.abs(u-inspect)<closest){closest=Math.abs(u-inspect);hit={u,py,t,v}}
    if(values.length===1||width/values.length>12){
     if(ctx){ctx.fillStyle=color;ctx.fillRect(u-1.7,py-1.7,3.4,3.4)}
     else svg.push('<circle opacity="'+opacity+'" cx="'+u+'" cy="'+py+'" r="2" fill="'+color+'"/>')
    }
   }
   if(u>right)break
  }
  if(ctx){
   ctx.stroke();ctx.restore()
   if(hit&&inspect>=left&&inspect<=right){
    ctx.beginPath();ctx.fillStyle='#fff';ctx.arc(hit.u,hit.py,3.6,0,7);ctx.fill()
    hits.push(name+' '+precision(hit.v)+' at '+axis(hit.t))
   }
  }else svg.push('<path clip-path="url(#plot)" opacity="'+opacity+'" stroke="'+color+'" stroke-width="'+weight+'" stroke-linecap="round" stroke-linejoin="round" fill="none" d="'+path.join('')+'"/>')
  if(!ctx&&hit&&inspect>=left&&inspect<=right){
   svg.push('<circle cx="'+hit.u+'" cy="'+hit.py+'" r="5" stroke="'+color+'" stroke-width="2" fill="#081422"/>')
   hits.push(name+' '+precision(hit.v)+' at '+axis(hit.t))
  }
  if(!count)textAt('No samples in view',(left+right)/2,top+height/2,'#8498af','center')
 }
 if(!exporting)$('#waveText').textContent=hits.join('   ·   ')||'Pinch or scroll to zoom · Drag to pan · Tap a sample to inspect'
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" font-family="Inter,Arial,sans-serif" font-weight="550" shape-rendering="geometricPrecision"><title>'+html($('#sourceTitle').textContent)+'</title><rect width="100%" height="100%" fill="#081422"/><clipPath id="plot"><rect x="'+left+'" width="'+(right-left)+'" height="'+bottom+'"/></clipPath>'+svg.join('')+'</svg>'
}
function makeTraceSVG(){
 const w=1920,h=Math.max(1080,studio.traces.length*110+36),width=(w-68)*studio.zoom,cx=geometry($('#wave canvas')).cx
 return renderTraces(null,{w,h,width,x:54+(w-68)/2-cx*width},true)
}
function exportTrace(){
 const svg=makeTraceSVG()
 download(new Blob([svg],{type:'image/svg+xml'}),'waveform-'+(studio.mode===0?'simulated':s.id)+'.svg')
}
async function exportPNG(){
 const button=$('.pngOut'),canvas=document.createElement('canvas')
 const name='waveform-'+(studio.mode===0?'simulated':s.id)+'-4K.png'
 button.disabled=true
 try{
  canvas.width=3840;canvas.height=2160
  let ctx=canvas.getContext('2d')
  ctx.fillStyle='#081422';ctx.fillRect(0,0,3840,2160);ctx.scale(2,2)
  const w=1920,h=1080,width=(w-68)*studio.zoom,cx=geometry($('#wave canvas')).cx
  const virtualH=Math.max(h,studio.traces.length*84+36)
  ctx.scale(1,h/virtualH)
  renderTraces(ctx,{w,h:virtualH,width,x:54+(w-68)/2-cx*width},true)
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!blob)throw Error('Image encoding failed')
  if(native){
   const reader=new FileReader()
   reader.onload=()=>native.exportPng(reader.result.split(',')[1],false)
   reader.onerror=()=>notify('Image export failed')
   reader.readAsDataURL(blob)
  }else download(blob,name)
 }catch{notify('4K export unavailable. Try SVG.')}
 finally{button.disabled=false;canvas.width=canvas.height=0}
}
