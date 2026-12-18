// Render the interactive comparison and its exports from the same sample window.
let matchView
let goodOpacity=Number(localStorage.goodOpacity)||80
function goodStyle(c){
 const label=c.tracking?'Target':c.low!=null?'Midpoint':'Good'
 return '<select class=goodStyle aria-label="Reference opacity" onchange="goodOpacity=+this.value;localStorage.goodOpacity=this.value;plotComparison()">'+[15,25,40,50,65,80,100].map(n=>'<option value="'+n+'" '+(n===goodOpacity?'selected':'')+'>'+label+' '+n+'%</option>').join('')+'</select><select class="goodStyle" aria-label="Reference line" onchange="dottedGood=this.value===&quot;dotted&quot;;localStorage.referenceStyle=this.value;plotComparison()"><option value="dotted">Dotted '+label.toLowerCase()+'</option><option value="solid" '+(!dottedGood?'selected':'')+'>Solid '+label.toLowerCase()+'</option></select>'
}
const ink={bad:'#ffb654',actual:'#68c9ff',reference:'#48e4b2',flag:'#ff7886',text:'#e8f2ff',muted:'#adbed4'}
function outside(c,r){
 return c.low!=null?r.current<c.low||r.current>c.high:c.tolerance!=null&&Math.abs(r.delta)>(r.limit??c.tolerance)
}
function matchPosition(t,indexed){
 if(indexed)return 'Sample '+(t+1)
 const n=Math.round(Math.abs(t))
 return (t<0?'−':'')+clock(n)+'.'+String(n%1000).padStart(3,'0')
}
function matchNumber(v){return Number.isFinite(v)?Number(v.toPrecision(6)).toString():'—'}
function comparisonPanel(){
 stopMatch()
 const c=activeMatch()
 if(!c?.result?.rows?.length)return ''
 const rows=c.result.rows
 let peak=0
 for(let i=1;i<rows.length;i++)if(Math.abs(rows[i].delta)>Math.abs(rows[peak].delta))peak=i
 let focus=-1,hits=0
 if(c.badName)rows.forEach((r,i)=>{
  if(r.nearer==='bad'&&outside(c,r)){
   hits++
   if(focus<0||Math.abs(r.delta)>Math.abs(rows[focus].delta))focus=i
  }
 })
 comparisonIndex=peak
 matchView={scan:scanGaps(c,s.points),shadow:c.low==null?'actual':'off',start:0,count:rows.length,peak,difference:false,hidden:new Set()}
 return '<section id=overlayPlot class="'+(c.badName?'threeWay':'')+'">'+row(title(html(c.signal)),btn('Full screen','comparisonWide()','maximize','cmpExpand'))+
 (hits?'<div class=priority>'+hits+' readings outside tolerance and closer to bad. Check demand and load at the largest gap. '+btn('Inspect gap','stopMatch();matchSeek('+focus+');matchZoom(0);matchZoom(25/'+rows.length+')','crosshair','link')+'</div>':'')+
 '<div class="matchBar flex wrap">'+goodStyle(c)+(c.low==null?'<select class="goodStyle shadowMode" aria-label="Shadow shading" onchange="matchView.shadow=this.value;plotComparison()"><option value="actual">Shade actual</option>'+(c.badName?'<option value="bad">Shade bad</option>':'')+'<option value="off">No shadow</option></select>':'')+btn('4K PNG','saveMatch(true)','image-down','matchPNG')+btn('SVG','saveMatch(false)','download')+btn('Difference','toggleDifference()','chart-line','difference')+btn('−','matchZoom(2)','','matchMinus')+btn('+','matchZoom(.5)','','matchPlus')+btn('Fit','matchZoom(0)')+(c.result.related?.some(r=>r.pid!==c.signal)?btn('Signals','matchSignals()','sliders-horizontal'):'')+'</div>'+
 '<div class=cmpValues></div><div id=compareChart role=img aria-label="Matched parameter graph"></div>'+(c.badName?similarityBar(c):'')+'<input type=range aria-label="Matched pair" min=0 max="'+(rows.length-1)+'" value="'+peak+'" oninput="stopMatch();matchSeek(+this.value)">'+
 '<div class="flex wrap matchNav"><button id=matchPlay onclick="toggleMatch()">▶ Play</button>'+(c.badName?btn('Next bad stretch','nextBadStretch()','skip-forward'):'')+btn('Peak gap','matchPeak()','crosshair')+btn('Next flag','nextFlag()','flag')+btn('Explain point','explainPair()','search')+btn('Inspect actual','inspectActual()','activity')+'</div><div class=matchInfo></div>'+issueStrip(c)+''+(!c.tracking&&c.low==null?btn('View shadow in Analysis','viewAnalysisShadow()','activity','toShadow'):'')+(c.tolerance!=null?'<small style="color:#c2d8ed">Actual gap · green within limit · amber over · red over 2×</small>':'')+'<p>'+html(c.summary)+'</p></section>'+shortlist(c)
}
function matchPeak(){
 stopMatch()
 const rows=activeMatch().result.rows
 if(matchView.shadow!=='bad')return matchSeek(matchView.peak)
 let peak=0
 rows.forEach((r,i)=>{if(Math.abs(r.bad-r.reference)>Math.abs(rows[peak].bad-rows[peak].reference))peak=i})
 matchSeek(peak)
}
function matchSeek(i){
 const rows=activeMatch().result.rows
 comparisonIndex=Math.min(rows.length-1,Math.max(0,i))
 if(comparisonIndex<matchView.start||comparisonIndex>=matchView.start+matchView.count)matchZoom(1)
 else plotComparison()
}
function matchZoom(factor){
 const n=activeMatch().result.rows.length
 matchView.count=factor?Math.min(n,Math.max(2,Math.round(matchView.count*factor))):n
 matchView.start=Math.max(0,Math.min(n-matchView.count,comparisonIndex-Math.floor(matchView.count/2)))
 plotComparison()
}
function toggleDifference(){
 matchView.difference=!matchView.difference
 $('.difference').innerHTML=icon('chart-line')+(matchView.difference?'Overlay':'Difference')
 plotComparison()
}
function nextFlag(){
 stopMatch()
 const c=activeMatch(),rows=c.result.rows
 if(c.tolerance==null)return reviewIssues()
 for(let i=1;i<=rows.length;i++){
  let j=(comparisonIndex+i)%rows.length
  if(outside(c,rows[j]))return matchSeek(j)
 }
 notify('No readings outside tolerance.')
}
function matchDetails(c,r){
 const band=c.low!=null
 const title=c.tracking?'Target':band?'Reference midpoint':'Known good'
 const tolerance=c.percent?'±'+matchNumber(r.limit)+' at cursor':band?matchNumber(c.low)+' to '+matchNumber(c.high):c.tolerance==null?'No tolerance set':'±'+matchNumber(c.tolerance)
 const badGap=c.badName&&matchView.shadow==='bad'
 const delta=badGap?r.bad-r.reference:r.delta
 const status=(c.badName?'Actual · ':'')+(c.tolerance==null?'No tolerance set':outside(c,r)?'Outside tolerance':'Within tolerance')
 const coverage=band?c.result.n+' readings':c.result.n+' of '+c.result.eligible+' eligible readings matched'
 const facts=[['Actual',matchNumber(r.current),ink.actual],[title,matchNumber(r.reference),ink.reference],[badGap?'Bad − good':c.badName?'Actual − good':'Difference',(delta>0?'+':'')+matchNumber(delta),badGap?ink.bad:outside(c,r)?ink.flag:ink.text]]
 if(c.badName)facts.splice(2,0,['Known bad',matchNumber(r.bad),ink.bad])
 const details=c.tracking?[c.referenceName]:(r.context||[]).map((values,i)=>c.conditions[i].pid+' '+values.map(matchNumber).join(' / ')+' (±'+c.conditions[i].tol+')')
 return {title,tolerance,status,coverage,facts,details}
}
function matchGraphic(w,h,report=false){
 const c=activeMatch(),rows=c.result.rows,r=rows[comparisonIndex]
 const {start,count,difference}=matchView
 const {title,tolerance,status,coverage,facts,details}=matchDetails(c,r)
 const section=rows.slice(start,start+count)
 const actual=p=>difference?p.delta:p.current,ref=p=>difference?0:p.reference,bad=p=>difference?p.bad-p.reference:p.bad
 const traces=[[ref,ink.reference,'good'],...(c.badName?[[bad,ink.bad,'bad']]:[]),[actual,ink.actual,'actual']].filter(t=>report||!matchView.hidden.has(t[2]))
 const L=report?140:w<500?50:76,R=w-(report?84:16),T=report?344:42,B=h-(report?185:35)
 const X=i=>count===1?(L+R)/2:L+(R-L)*i/(count-1)
 const svg=['<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" font-family="Arial, sans-serif" shape-rendering="geometricPrecision"><rect width="100%" height="100%" fill="#09172d"/>']
 const fixed=x=>Number(x.toFixed(3))
 function line(x,y,x2,y2,color,weight=1,dash=''){
  svg.push('<path d="M'+fixed(x)+' '+fixed(y)+'L'+fixed(x2)+' '+fixed(y2)+'" stroke="'+color+'" stroke-width="'+weight+'" stroke-dasharray="'+(dash||'none')+'"/>')
 }
 function text(x,y,value,color=ink.text,size=14,align='start',weight=500,max=120){
  const str=String(value).replace(/[\u0000-\u001f]/g,' ')
  svg.push('<text x="'+fixed(x)+'" y="'+fixed(y)+'" fill="'+color+'" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+align+'">'+html(str.length>max?str.slice(0,max-1)+'…':str)+'</text>')
 }
 function dot(x,y,color,radius){svg.push('<circle cx="'+fixed(x)+'" cy="'+fixed(y)+'" r="'+radius+'" fill="'+color+'"/>')}
 const mode=c.tracking?(difference?'Actual − target':'Actual / Target'):c.badName?(difference?'Difference from known good':'Actual / Known good / Known bad'):difference?'Actual − reference':'Actual vs reference'
 if(report){
  text(80,58,'XTOOL COMPANION   /   '+(s.demo?'SIMULATED COMPARISON':'PARAMETER COMPARISON'),ink.actual,21,'start',700)
  text(w-80,58,mode+(matchView.shadow==='off'?'':' · Shaded '+matchView.shadow+(c.tracking?' vs target':' vs good')),ink.muted,23,'end')
  text(80,126,c.signal,ink.text,48,'start',700,48)
  text(w-80,123,matchPosition(r.t,s.indexed)+'   ·   Pair '+(comparisonIndex+1),ink.text,27,'end')
  ;[...facts,['Tolerance',tolerance,ink.muted]].forEach(([label,value,color],i)=>{
   const step=1788/(facts.length+1),x=80+i*step
   svg.push('<rect x="'+x+'" y="158" width="'+(step-22)+'" height="112" rx="14" fill="#132845"/>')
   text(x+24,195,label,ink.muted,21)
   text(x+24,245,value,color,Math.min(37,(step-78)/(Math.max(1,value.length)*.65)),'start',700,27)
  })
 }
 const legendY=report?315:19
 let lx=report?82:6
 const legend=difference?[[w<480?'Delta':'Actual − reference',ink.actual],['Zero',ink.reference]]:[['Actual',ink.actual],[c.low!=null?'Midpoint':title,ink.reference]]
 if(c.badName){
  if(w<560){legend[0][0]=difference?'Δ':'Actual';legend[1][0]=difference?'Zero':'Good'}
  legend.push([w<560?'Bad':difference?'Bad − good':'Known bad',ink.bad])
 }
 if(c.tolerance!=null)legend.push([w<620?'Flag':'Outside tolerance',ink.flag])
 for(const [label,color] of legend){
  const size=report?23:w<345?10:w<560?11:14
  dot(lx+4,legendY-size*.32,color,size*.27)
  text(lx+size,legendY,label,color,size,'start',600)
  lx+=size*(label.length*.59+2.5)
 }
 if(report)text(w-80,legendY,(c.badName?proximity(r)+'   ·   ':'')+status,outside(c,r)?ink.flag:ink.text,23,'end',600)
 let min=Infinity,max=-Infinity
 for(let p of section){min=Math.min(min,actual(p),ref(p)-(p.limit??c.tolerance??0),c.badName?bad(p):Infinity);max=Math.max(max,actual(p),ref(p)+(p.limit??c.tolerance??0),c.badName?bad(p):-Infinity)}
 const pad=(max-min)*.07||Math.max(1,Math.abs(max)*.05)
 min-=pad;max+=pad
 const Y=v=>B-(v-min)/(max-min)*(B-T)
 const n=report?6:h<220?2:4
 for(let i=0;i<=n;i++){
  const v=min+(max-min)*i/n,y=Y(v)
  line(L,y,R,y,'#2b405c',report?1.5:1)
  text(L-(report?16:7),y+(report?7:4),Number(v.toPrecision(4)),ink.muted,report?21:w<500?10:12,'end')
 }
 const ticks=Math.min(count-1,report?10:w<500?3:6)
 for(let i=0;i<=ticks;i++){
  const j=ticks?Math.round((count-1)*i/ticks):0,x=X(j)
  line(x,T,x,B,'#203650')
  text(x,B+(report?35:22),'#'+(j+1+start),ink.muted,report?20:11,!ticks?'middle':!i?'start':i===ticks?'end':'middle')
 }
 if(c.tolerance!=null){
  const bins=Math.min(count,Math.floor(R-L)),size=(R-L)/bins
  for(let k=0;k<bins;k++){
   let heat=0
   for(let j=Math.floor(k*count/bins);j<Math.floor((k+1)*count/bins);j++){
    const p=section[j]
    if(outside(c,p))heat=Math.max(heat,Math.abs(p.delta)>2*(p.limit??c.tolerance)?2:1)
   }
   svg.push('<rect class="gapHeat" x="'+(L+k*size)+'" y="'+(T+1)+'" width="'+(size+.1)+'" height="'+(report?12:5)+'" fill="'+['#277c69','#ffb654','#ff647a'][heat]+'"/>')
  }
 }
 const xy=(i,v)=>fixed(X(i))+' '+fixed(Y(v))
 const showGood=report||!matchView.hidden.has('good')
 const alpha=goodOpacity/100
 if(showGood&&c.tolerance!=null){
  let band=section.map((p,i)=>xy(i,ref(p)+(p.limit??c.tolerance)))
  for(let i=count-1;i>=0;i--)band.push(xy(i,ref(section[i])-(section[i].limit??c.tolerance)))
  if(count===1)svg.push('<rect x="'+L+'" width="'+(R-L)+'" y="'+Y(ref(r)+(r.limit??c.tolerance))+'" height="'+(Y(ref(r)-(r.limit??c.tolerance))-Y(ref(r)+(r.limit??c.tolerance)))+'" fill="#48e4b2" opacity="'+(.075*alpha)+'"/>')
  else svg.push('<path d="M'+band.join('L')+'Z" fill="#48e4b2" opacity="'+(.075*alpha)+'"/>')
 }
 const shadow=matchView.shadow
 if(showGood&&shadow!=='off'&&(report||!matchView.hidden.has(shadow))){
  svg.push(shadowPaths(section,xy,ref,shadow==='bad'?bad:actual,alpha,shadow==='bad'?ink.bad:ink.actual,report))
 }
 for(const [fn,col,key] of traces){
  if(count>1)svg.push('<path fill="none" opacity="'+(key==='good'?alpha:1)+'" stroke="'+col+'" stroke-width="'+(key==='good'?(report?1.45:1):(report?1.9:1.3))+'" stroke-linecap="round" stroke-linejoin="round" '+(key==='good'?referenceStroke(report):key==='bad'?'stroke-dasharray="8 5"':'')+' d="M'+section.map((p,i)=>xy(i,fn(p))).join('L')+'"/>')
 }
 const selected=X(comparisonIndex-start)
 line(selected,T,selected,B,'#7892af',report?1.25:.75,'3 5')
 if(showGood&&shadow!=='off'&&(report||!matchView.hidden.has(shadow))){
  const v=shadow==='bad'?bad(r):actual(r)
  svg.push(gapRuler(selected,Y(ref(r)),Y(v),shadow==='bad'?r.bad-r.reference:r.delta,L,R,T,B,report))
 }
 if(report||!matchView.hidden.has('actual'))section.forEach((p,i)=>{if(outside(c,p))dot(X(i),Y(actual(p)),ink.flag,report?2.4:1.6)})
 for(const [fn,col,key] of traces){
  if(key==='good')svg.push('<g opacity="'+alpha+'">')
  dot(selected,Y(fn(r)),col,report?5:3);dot(selected,Y(fn(r)),'#09172d',report?2.5:1.4)
  if(key==='good')svg.push('</g>')
 }
 if(report){
  const countText=c.flags==null?'': '   ·   '+c.flags+' flagged overall'
  text(80,h-102,coverage+countText+'   ·   Showing #'+(start+1)+'–'+(start+count)+' in actual recording order',ink.text,23)
  text(80,h-64,(c.tracking?'Target   ·   ':c.badName?'Actual / good / bad   ·   ':'Actual / reference   ·   ')+(details.join('   ·   ')||'Check operating conditions before interpreting.'),ink.muted,21,'start',500,145)
  text(80,h-28,'Source   ·   '+[s.name,c.referenceName||'Saved comparison',c.badName].filter(Boolean).map(n=>n.length>36?n.slice(0,35)+'…':n).join('   /   '),ink.muted,20,'start',500,145)
  if(c.badName){
   for(let i=0;i<rows.length;){
    let j=i+1
    while(j<rows.length&&rows[j].nearer===rows[i].nearer)j++
    svg.push('<rect x="'+(80+1760*i/rows.length)+'" y="1069" width="'+(1760*(j-i)/rows.length+.1)+'" height="9" fill="'+similarityColor(rows[i])+'"/>')
    i=j
   }
  }
 }
 return svg.join('')+'</svg>'
}
function plotComparison(){
 const chart=$('#compareChart')
 if(!chart||!matchView||!activeMatch())return
 const c=activeMatch(),rows=c.result.rows,r=rows[comparisonIndex]
 const {facts,status,details,coverage}=matchDetails(c,r)
 const cards=$('.cmpValues')
 if(!cards.children.length){
  cards.innerHTML=facts.map(([label,value,color],i)=>{
   const key=['actual','good',c.badName?'bad':null][i]
   const content=html(label)+'<strong></strong>'
   return key?'<button title="Toggle '+label+'" aria-pressed="true" onclick="toggleTrace(this, &quot;'+key+'&quot;)">'+content+'</button>':'<div>'+content+'</div>'
  }).join('')
 }
 facts.forEach(([label,value,color],i)=>{cards.children[i].firstChild.textContent=label;const el=cards.children[i].querySelector('strong');el.textContent=value;el.style.color=color})
 if(c.badName){
  $('#matchNeedle').style.left=100*comparisonIndex/Math.max(1,rows.length-1)+'%'
  $('#proximity').textContent=proximity(r)+' · Actual − bad '+matchNumber(r.badDelta)
  $('#proximity').style.color=similarityColor(r)
 }
 $('#overlayPlot input').value=comparisonIndex
 const info=$('.matchInfo')
 info.innerHTML='<b>Pair '+(comparisonIndex+1)+' · '+matchPosition(r.t,s.indexed)+' · '+status+'</b><small>'+coverage+' · Viewing '+matchView.count+' readings · Pinch to zoom · Drag to pan · Double-tap to fit</small>'+(details.length?'<small>'+(c.tracking?'Target · ':c.badName?'Actual / good / bad · ':'Actual / reference · ')+html(details.join(' · '))+'</small>':'')
 const tag=$('#issueTag')
 if(tag)tag.textContent='Tag issue · '+matchPosition(r.t,s.indexed)
 const w=chart.clientWidth,h=chart.clientHeight
 if(!w||!h)return
 chart.innerHTML=matchGraphic(w,h)
 const seek=e=>{
  const left=w<500?50:76
  const fraction=(e.clientX-chart.getBoundingClientRect().left-left)/(w-left-16)
  matchSeek(matchView.start+Math.round(Math.min(1,Math.max(0,fraction))*(matchView.count-1)))
 }
 const edge=w<500?50:76,start=matchView.start,count=matchView.count,n=c.result.rows.length
 chartTouch(chart,{edge,width:w-edge-16,full:!!$('#overlayPlot.expanded'),stop:stopMatch,tap:seek,reset:()=>matchZoom(0),
  move(dx,f,u){
   const size=Math.min(n,Math.max(2,Math.round(count/f)))
   matchView.count=size
   matchView.start=Math.max(0,Math.min(n-size,Math.round(start+u*(count-size)-dx*(size-1))))
   matchSeek(matchView.start+Math.round((size===n?Math.max(0,Math.min(1,u+dx)):.5)*(size-1)))
  }})
 chart.onpointerdown=e=>{if(e.pointerType==='touch')return;stopMatch();chart.setPointerCapture(e.pointerId);seek(e)}
 chart.onpointermove=e=>{if(e.pointerType!=='touch'&&chart.hasPointerCapture(e.pointerId))seek(e)}
 chart.onwheel=e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();matchZoom(e.deltaY<0?.5:2)}}
}
async function saveMatch(png){
 stopMatch()
 const button=$('.matchPNG')
 const name='XTOOL-match-'+s.id
 button.disabled=true
 try{
  const image=new Blob([matchGraphic(1920,1080,true)],{type:'image/svg+xml'})
  if(!png){download(image,name+'.svg');return}
  const img=await decodeScope(image)
  const canvas=document.createElement('canvas')
  canvas.width=3840;canvas.height=2160
  canvas.getContext('2d').drawImage(img,0,0,3840,2160)
  const file=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  canvas.width=canvas.height=0
  if(!file)throw Error('Could not create PNG')
  if(native){
   const reader=new FileReader()
   reader.onload=()=>native.exportPng(reader.result.split(',')[1],true)
   reader.onerror=()=>notify('Unable to read export')
   reader.readAsDataURL(file)
  }else download(file,name+'-4K.png')
 }catch{notify('Could not export this view. Try SVG.')}
 finally{button.disabled=false}
}
window.addEventListener('resize',plotComparison)
let matchTimer=null
function stopMatch(){
 clearInterval(matchTimer);matchTimer=null
 if($('#matchPlay'))$('#matchPlay').textContent='▶ Play'
}
function toggleMatch(){
 if(matchTimer)return stopMatch()
 const rows=activeMatch().result.rows
 if(rows.length<2)return notify('Playback needs two or more matches')
 if(comparisonIndex===rows.length-1)matchSeek(0)
 $('#matchPlay').textContent='Ⅱ Pause'
 const chart=$('#compareChart')
 matchTimer=setInterval(()=>{
  if(document.hidden||chart!==$('#compareChart')||comparisonIndex>=rows.length-1)return stopMatch()
  matchSeek(comparisonIndex+1)
  if(comparisonIndex===rows.length-1)stopMatch()
 },125)
}
function toggleTrace(button,key){
 const hidden=matchView.hidden
 const n=activeMatch().badName?3:2
 if(hidden.has(key))hidden.delete(key)
 else if(hidden.size===n-1)return notify('Keep one trace visible')
 else hidden.add(key)
 button.setAttribute('aria-pressed',String(!hidden.has(key)))
 plotComparison()
}
function proximity(row){return row.nearer==='tie'?'Equal distance':'Closer to '+row.nearer}
function similarityColor(row){return row.nearer==='bad'?ink.bad:row.nearer==='good'?ink.reference:ink.muted}
function similarityBar(c){
 const {rows,counts}=c.result
 const segments=[]
 for(let i=0;i<rows.length;){
  let j=i+1
  while(j<rows.length&&rows[j].nearer===rows[i].nearer)j++
  segments.push('<rect x="'+i+'" width="'+(j-i)+'" height="1" fill="'+similarityColor(rows[i])+'"/>')
  i=j
 }
 return '<div class=similarity><div><strong id=proximity></strong><span>'+counts.good+' closer to good · '+counts.bad+' closer to bad · '+counts.tie+' tied</span></div><div class=matchStrip title="Tap to inspect this match" onclick="seekStrip(event)"><svg viewBox="0 0 '+rows.length+' 1" preserveAspectRatio="none">'+segments.join('')+'</svg><i id=matchNeedle></i></div></div>'
}
function seekStrip(e){
 stopMatch()
 const area=e.currentTarget.getBoundingClientRect()
 matchSeek(Math.floor((e.clientX-area.left)/area.width*activeMatch().result.rows.length))
}
function nextBadStretch(){
 stopMatch()
 const rows=activeMatch().result.rows
 for(let j=1;j<=rows.length;j++){
  let i=(comparisonIndex+j)%rows.length
  if(rows[i].nearer==='bad'&&rows[i-1]?.nearer!=='bad'){matchSeek(i);return}
 }
 notify('No matched readings closer to the bad reference')
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMatch()})
function signalRows(c,limit=Infinity){
 return c.result.related.map((r,i)=>r.pid===c.signal?'':'<button class=signalPick onclick="switchMatch('+i+')"><span>'+html(r.pid)+'</span><small>'+(c.badName?r.bad+' / '+r.n+' closer to bad · '+r.tie+' ties':r.n+' matches')+' · Peak gap '+matchNumber(r.peak)+'</small>'+icon('chevron-right')+'</button>').filter(Boolean).slice(0,limit).join('')
}
function shortlist(c){
 if(!c.result.related?.some(r=>r.pid!==c.signal))return ''
 return '<div class=signalList>'+row(title('Other signals in these matches'),btn('All signals','matchSignals()','list','link'))+'<p>Tap a signal to compare it using the loaded runs. Counts describe shared readings, not the probability of a fault. Rechecking a different signal can change the matched rows.</p>'+signalRows(c,5)+'</div>'
}
function matchSignals(){
 stopMatch()
 pop('Switch signal','<input placeholder="Filter parameters" oninput="filterMatch(this.value)"><div class=signalList>'+signalRows(s.comparison)+'</div>')
}
function filterMatch(query){document.querySelectorAll('dialog .signalPick').forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(query.toLowerCase()))}
function switchMatch(i){
 const signal=s.comparison.result.related[i].pid
 if(dialog.open)dialog.close()
 if(s.comparison!==loadedComparison){
  if($('#overlayPlot.expanded'))comparisonWide()
  $('#measure').value=signal;$('#allowed').value=''
  $('#ref').scrollIntoView({block:'center'})
  notify('Re-select the original references to rematch this saved run.')
  return
 }
 $('#measure').value=signal
 $('#allowed').value=matchTolerances.get(signal)??''
 compareNow(true)
}
let loadedComparison=null,matchTolerances=new Map()
document.addEventListener('keydown',e=>{
 if(!$('#overlayPlot.expanded')||dialog.open||e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();stopMatch();matchSeek(comparisonIndex+(e.key==='ArrowLeft'?-1:1))
 }
})

// The shaded region follows the two measured curves on one shared physical scale.
function shadowPaths(section,xy,ref,target,alpha,colour,large=false){
 if(section.length<2)return ''
 const baseline=section.map((p,i)=>xy(i,ref(p)))
 const other=section.map((p,i)=>xy(i,target(p))).reverse()
 return '<g class="goodShadow" pointer-events="none"><path fill="'+colour+'" fill-opacity="'+(.09*alpha)+'" fill-rule="evenodd" d="M'+baseline.join('L')+'L'+other.join('L')+'Z"/></g>'
}
let shadowState
function analysisShadow(){
 shadowState=null
 if(!s.points.length)return ''
 let c=s.comparison
 if(s.demo&&!c){
  const signal='TCC Slip (rpm)',conditions=[{pid:'Vehicle speed (mph)',tol:2},{pid:'Gear',tol:0},{pid:'Engine load (%)',tol:5}]
  const result=matchedRuns(s.points,demoReference().points,signal,conditions,demoBad().points,false,true)
  if(result.n)c={signal,result,conditions,referenceName:'Simulated normal',badName:'Simulated shudder',summary:'Demo · matched by speed, gear and load.'}
 }
 const add=btn('Choose reference','openTool(1)','git-compare','link')
 if(!c?.result?.rows?.length||c.low!=null)return card(title('Known-good shadow')+'<p>Select a known-good recording and compare matched samples. Return to Analysis to see the green shadow behind your recording. A fixed range cannot provide a waveform.</p>'+add)
 shadowState={c,bad:!!c.badName,index:0,zoom:0,delta:false}
 return card('<div id=shadowBox>'+row(title(c.tracking?'Target shadow':'Known-good shadow'),add)+'<p>'+html(c.signal)+' · '+html(c.referenceName)+(c.badName?' / '+html(c.badName):'')+' · '+c.result.n+' matches</p><div class="flex wrap">'+
 '<select aria-label="Shadow comparison" onchange="shadowState.bad=this.value===&quot;bad&quot;;shadowPeak()">'+(c.badName?'<option value="bad">Known bad vs good</option>':'')+'<option value="actual">Actual vs reference</option></select>'+
 goodStyle(c).split('plotComparison()').join('drawShadow()')+'</div><div id=shadowChart role=img aria-label="Reference and selected waveform"></div><div id=shadowValues></div><div class="fineTools">'+btn('−1','stepShadow(-1)')+btn('+1','stepShadow(1)')+btn('Magnify','shadowZoom()','','shadowZoom')+btn('Gap only','shadowDelta()','','shadowDelta')+'</div><div id=gapSummary></div><div class="flex wrap">'+btn('Largest gap','shadowPeak()','crosshair')+btn('Full comparison','expandShadow()','maximize')+'</div><small>Drag to read a pair. Gap only subtracts good from the selected reading. All matches use the same units in current recording order. Check that conditions agree.</small></div>')
}
function shadowPeak(){
 if(!$('#shadowChart')||!shadowState)return
 const {c,bad}=shadowState
 let peak=-1
 c.result.rows.forEach((r,i)=>{
  const gap=Math.abs((bad?r.bad:r.current)-r.reference)
  if(gap>peak){peak=gap;shadowState.index=i}
 })
 drawShadow()
}
function gapRuler(x,ya,yb,delta,left,right,top,bottom,report=false){
 const size=report?23:11
 const value='Δ '+(delta>0?'+':'')+matchNumber(delta)
 const width=Math.min(right-left,(value.length*.64+1.3)*size)
 const box=Math.max(left,Math.min(right-width,x+(x+width+12<right?9:-width-9)))
 const center=Math.min(bottom-size,Math.max(top+size,(ya+yb)/2))
 return '<g class="gapRuler" pointer-events="none"><path d="M'+x+' '+ya+'V'+yb+'M'+(x-4)+' '+ya+'h8M'+(x-4)+' '+yb+'h8" stroke="#f4f9ff" stroke-width="'+(report?2:1.2)+'"/><rect x="'+box+'" y="'+(center-size)+'" width="'+width+'" height="'+(size*2)+'" rx="5" fill="#203653" stroke="#627b99"/><text x="'+(box+width/2)+'" y="'+(center+size*.33)+'" font-size="'+size+'" text-anchor="middle" fill="#ffffff">'+value+'</text></g>'
}
function stepShadow(step){
 shadowState.index=Math.max(0,Math.min(shadowState.c.result.n-1,shadowState.index+step))
 drawShadow()
}
function shadowZoom(){
 shadowState.zoom=!shadowState.zoom
 $('.shadowZoom').textContent=shadowState.zoom?'Fit':'Magnify'
 drawShadow()
}
function shadowDelta(){
 shadowState.delta=!shadowState.delta
 $('.shadowDelta').textContent=shadowState.delta?'Overlay':'Gap only'
 drawShadow()
}
function drawShadow(){
 const el=$('#shadowChart')
 if(!el||!shadowState)return
 const {c,bad,index,zoom,delta}=shadowState,all=c.result.rows,r=all[index]
 const w=el.clientWidth,h=el.clientHeight
 if(!w||!h)return
 const start=zoom?Math.max(0,Math.min(all.length-25,index-12)):0
 const rows=zoom?all.slice(start,start+25):all,n=rows.length
 const read=p=>bad?p.bad:p.current,diff=p=>read(p)-p.reference
 const target=delta?diff:read,ref=p=>delta?0:p.reference,col=bad?ink.bad:ink.actual
 let lo=Infinity,hi=-Infinity,sum=0,abs=0,squares=0
 for(const p of rows){
  lo=Math.min(lo,ref(p),target(p));hi=Math.max(hi,ref(p),target(p))
  const d=diff(p)
  sum+=d;abs+=Math.abs(d);squares+=d*d
 }
 const pad=(hi-lo)*.09||Math.max(1,Math.abs(hi)*.01)
 lo-=pad;hi+=pad
 const x=i=>n===1?w/2:55+(w-71)*i/(n-1),y=v=>14+(h-44)*(hi-v)/(hi-lo)
 const xy=(i,v)=>x(i).toFixed(3)+' '+y(v).toFixed(3)
 const alpha=goodOpacity/100
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" font-family="Arial" font-size="11" fill="#afc2da">'
 for(let j=0;j<=4;j++){
  const v=lo+(hi-lo)*j/4
  svg+='<path d="M55 '+y(v)+'H'+(w-16)+'" stroke="#263b55"/><text x="48" y="'+(y(v)+4)+'" text-anchor="end">'+Number(v.toPrecision(5))+'</text>'
 }
 svg+=shadowPaths(rows,xy,ref,target,alpha,col)
 const px=x(index-start)
 for(const [fn,color,opacity] of [[target,col,1],[ref,ink.reference,alpha]]){
  svg+='<path fill="none" stroke="'+color+'" opacity="'+opacity+'" stroke-width="'+(fn===ref?1:1.35)+'" stroke-linejoin="round" stroke-linecap="round" '+(fn===ref?referenceStroke():'')+' d="M'+rows.map((p,i)=>xy(i,fn(p))).join('L')+'"/><circle cx="'+px+'" cy="'+y(fn(r))+'" r="2.5" fill="'+color+'"/>'
 }
 svg+='<path stroke="#97aac4" stroke-dasharray="3 5" d="M'+px+' 10V'+(h-26)+'"/>'
 el.innerHTML=svg+gapRuler(px,y(ref(r)),y(target(r)),diff(r),55,w-16,14,h-30)+'<text x="55" y="'+(h-9)+'">'+(delta?'Gap · ':'')+'Match '+(index+1)+' of '+all.length+' · '+n+' visible</text></svg>'
 $('#shadowValues').innerHTML='<b style="color:'+ink.reference+'">' +(c.tracking?'Target ':'Good ')+matchNumber(r.reference)+'</b><b style="color:'+col+'">'+(bad?'Bad ':'Actual ')+matchNumber(read(r))+'</b><b>Δ '+(diff(r)>0?'+':'')+matchNumber(diff(r))+'</b>'
 const context=(r.context||[]).map((v,i)=>html(c.conditions[i].pid)+' '+matchNumber(v[1])+' / '+matchNumber(v[bad?2:0])).join(' · ')
 $('#gapSummary').innerHTML='<strong>Visible samples</strong> · Mean absolute gap '+matchNumber(abs/n)+' · Bias '+matchNumber(sum/n)+' · RMS gap '+matchNumber(Math.sqrt(squares/n))+'<small>Reference / '+(bad?'bad':'actual')+' · '+context+'</small>'
 if(el.dragStart==null){
  el.onpointerdown=e=>{el.dragStart=start;el.setPointerCapture(e.pointerId);move(e)}
  el.onpointermove=e=>{if(el.dragStart!=null)move(e)}
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=()=>{el.dragStart=null}
 }
 function move(e){
  const u=Math.min(1,Math.max(0,(e.clientX-el.getBoundingClientRect().left-55)/(w-71)))
  shadowState.index=el.dragStart+Math.round(u*(n-1))
  drawShadow()
 }
}
function expandShadow(){
 const {c,index,bad}=shadowState
 if(!s.comparison&&s.demo)s.comparison=c
 comparisonPID=c.signal
 openTool(1)
 matchView.shadow=bad?'bad':'actual'
 $('.shadowMode').value=matchView.shadow
 matchSeek(index)
 if(shadowState.zoom)matchZoom(25/c.result.n)
 if(shadowState.delta)toggleDifference()
 comparisonWide()
}
window.addEventListener('resize',drawShadow)

function viewAnalysisShadow(){
 if($('#overlayPlot.expanded'))comparisonWide()
 go(2)
 $('#shadowBox')?.scrollIntoView({block:'center'})
}

let trackingComparison=null
function activeMatch(){return page===2?trackingComparison:s.comparison}
function trackingPanel(){
 trackingComparison=null
 const keys=parameters()
 if(keys.length<2)return ''
 const pair=trackingPair(keys)
 return card('<div id=trackingBox>'+title('Actual vs desired')+'<p>Use a moving reference from this recording. Green follows the target. Blue shows the measurement. Check that both have the same units and meaning.</p><div class=pair>'+
 pick('Reference or desired','targetPID',keys,pair?.reference||keys[0])+pick('Actual','actualPID',keys,pair?.actual||keys[1])+'</div>'+
 '<label>Allowed difference ± (optional)<input type=number min=0 step=any id=targetTolerance placeholder="Use a verified limit"></label>'+
 btn('Overlay target','runTracking()','activity','primary space')+'<p id=trackingNote role=status></p><div id=trackingPlot></div></div>')
}
function runTracking(){
 const tol=$('#targetTolerance'),out=$('#trackingPlot'),note=$('#trackingNote')
 stopMatch()
 try{
  trackingComparison=trackingData(s.points,$('#actualPID').value,$('#targetPID').value,tol.value===''&&!tol.validity.badInput?null:tol.valueAsNumber)
  note.textContent=trackingComparison.summary
  out.innerHTML=comparisonPanel()
  plotComparison()
  out.scrollIntoView({block:'start'})
 }catch(e){trackingComparison=null;out.innerHTML='';note.textContent=e.message}
}

let dottedGood=localStorage.referenceStyle!=='solid'
function referenceStroke(report=false){
 return dottedGood?'data-reference="dotted" stroke-dasharray="'+(report?'1 9':'0.65 4')+'"':'data-reference="solid"'
}
function injectorGuide(){
 const normal='M12 94 H58 L106 58 L124 48 L139 46 L158 33 L222 12 V94 H348'
 const examples=[
 ['Typical current ramp',normal,'Look for a repeatable rise and a consistent opening feature.'],
 ['Reduced current','M12 94 H58 L222 51 V94 H348','Compare supply voltage and circuit resistance under the same load.'],
 ['Rapid rise','M12 94 H58 L78 36 L92 12 H222 V94 H348','Check driver strategy and clamp range before suspecting a winding fault.'],
 ['No current','M12 94 H348','Verify clamp placement, supply and injector command before checking continuity.']
 ]
 return btn('Dotted reference guide · any PID','openDotted()','activity','primary')+`<details class="injectorDemo"><summary>Injector current · example</summary>
 <p>Simulated pulse · same time and current scales. Use a matching injector and driver for real tests.</p>
 <label><input type="checkbox" checked onchange="this.closest('details').classList.toggle('hideExpected',!this.checked)"> Show dotted normal</label>
 ${examples.map(([name,d,hint],i)=>`<section><strong>${name}</strong>
 <svg role="img" aria-label="${name}, current over time" viewBox="0 0 360 110" fill="none" stroke-linejoin="round" stroke-linecap="round">
 <path stroke="#223750" d="M0 22H360 M0 46H360 M0 70H360 M0 94H360 M58 0V110 M140 0V110 M222 0V110 M304 0V110"/>
 <path stroke="${i?'#ff7886':'#48e4b2'}" stroke-width="2.5" d="${d}"/>
 ${i?`<path class="expected" stroke="#a9f6db" stroke-width="1.5" stroke-dasharray=".6 5" d="${normal}"/>`:''}</svg>
 ${hint}</section>`).join('')}</details>`
}

function explainPair(){
 stopMatch()
 const c=activeMatch(),r=c.result.rows[comparisonIndex],at=s.points.findIndex(p=>p.t===r.t)
 const recent=s.points.slice(Math.max(0,at-30),at+1),events=[]
 for(const key of parameters()){
  const values=recent.map(p=>p.values[key]),finite=values.filter(Number.isFinite)
  if(finite.length<3)continue
  const span=Math.max(...finite)-Math.min(...finite)
  if(!span)continue
  for(let i=1;i<values.length;i++){
   const jump=values[i]-values[i-1]
   if(Math.abs(jump)>=span*.25){
    events.push({key,t:recent[i].t,jump});break
   }
  }
 }
 const check=/tcc|slip/i.test(c.signal)?'Compare lockup command, gear, torque and line pressure. Rule out a commanded release or shift.':/pressure/i.test(c.signal)?'Check demand, load, supply and sensor response under steady conditions.':/current|injector|voltage/i.test(c.signal)?'Verify supply, ground and sensor scaling. Compare the driver command.':'Check calibration, operating state, sampling gaps and command timing.'
 const detected=matchView.scan.groups.find(g=>comparisonIndex>=g.start&&comparisonIndex<=g.end)
 pop('Explain point',`${detected?issueEvidence(c,detected):''}<b>${html(c.signal)} · ${matchPosition(r.t,s.indexed)}</b>
 <p>Actual ${matchNumber(r.current)} · reference ${matchNumber(r.reference)} · Δ ${matchNumber(r.delta)}<br>${html(c.referenceName||'Range')} · ${matchDetails(c,r).status}</p>
 <p>${check}</p><h3>Which PID changed first?</h3>
 <p>Last ${recent.length} recorded rows. First step ≥25% of each PID’s local span. Small noise can qualify. Timing alone cannot establish cause.</p>
 ${events.sort((a,b)=>a.t-b.t).slice(0,20).map(e=>'<p>'+matchPosition(e.t,s.indexed)+' · '+html(e.key)+' · Δ '+matchNumber(e.jump)+'</p>').join('')||'No qualifying changes.'}`)
}

function scanLabel(c){
 const {learned,limit,median}=matchView.scan
 if(c.percent)return 'Your limit ±('+c.tolerance+' + '+c.percent+'% of absolute reference)'
 if(!learned)return 'Your limit ±'+matchNumber(limit)
 if(c.result.rows.length<8)return 'Too few pairs for automatic screening. Enter a verified tolerance.'
 return 'Estimated from this run · above '+matchNumber(limit)+' · median gap '+matchNumber(median)+'. A constant error can be missed. Verify with a service limit.'
}
function issueStrip(c){
 const groups=matchView.scan.groups,r=c.result.rows[groups[0]?.peak]
 return `<div class="issueStrip ${r?'attention':''}">
 <b>${r?groups.length+' gap event'+(groups.length===1?'':'s')+' · largest Δ '+matchNumber(r.delta):'No gap events flagged'}</b>
 <small>${scanLabel(c)}</small><div class="flex wrap">
 <button onclick="reviewIssues()">${r?'Review issues':'Review screening'}</button>
 <button id=issueTag onclick="tagIssue()">Tag issue</button><button onclick="openStats()">Statistics &amp; save</button><button onclick="openLedger()">Issue history</button></div></div>`
}
function issueEvidence(c,g){
 const rows=c.result.rows,a=rows[g.start],b=rows[g.end],p=rows[g.peak]
 return `<div class=issueEvidence><b>${html(c.signal)} · ${p.delta>0?'above':'below'} reference</b>
 <p>${matchPosition(a.t,s.indexed)} – ${matchPosition(b.t,s.indexed)} · ${g.end-g.start+1} readings</p>
 <b>Peak Δ ${matchNumber(p.delta)} · actual ${matchNumber(p.current)} vs ${matchNumber(p.reference)}</b>
 <p>${gapPattern(rows,g)}</p></div>`
}
function contextClues(t,key){
 const at=s.points.findIndex(p=>p.t===t)
 if(at<0)return ''
 const list=[]
 const windowRows=s.points.slice(Math.max(0,at-15),at+1)
 for(const k of parameters()){
  if(k===key)continue
  const v=windowRows.map(p=>p.values[k])
  const steps=v.slice(1).map((n,i)=>Number.isFinite(n)&&Number.isFinite(v[i])?n-v[i]:NaN)
  const valid=steps.filter(Number.isFinite).map(Math.abs)
  if(valid.length<4)continue
  const threshold=3*medianValue(valid)
  const i=steps.findIndex((d,j)=>j>=steps.length-5&&Math.abs(d)>threshold)
  if(i>=0)list.push({k,t:windowRows[i+1].t,a:v[i],b:v[i+1]})
 }
 return '<h3>Changes near onset</h3>'+ (list.sort((a,b)=>a.t-b.t).slice(0,6).map(e=>'<p>'+matchPosition(e.t,s.indexed)+' · '+html(e.k)+' · '+matchNumber(e.a)+' → '+matchNumber(e.b)+'</p>').join('')||'<p>No clear companion step. Capture command, enable state, load and feedback together.</p>')+'<small>Last five steps through onset, above 3× the local median step. Noise and scan order can mislead. Repeat under the same conditions to verify.</small>'
}
function reviewIssues(n=0){
 stopMatch()
 const c=activeMatch(),groups=matchView.scan.groups,g=groups[n]
 if(!g)return pop('Review screening','<p>'+scanLabel(c)+'</p><p>No qualifying gap. If you noticed a symptom, select its point and tap Tag issue.</p>')
 matchSeek(g.peak)
 pop('Issue '+(n+1)+' of '+groups.length,issueEvidence(c,g)+'<small>'+scanLabel(c)+'</small><div class="flex wrap">'+btn('Show peak','dialog.close()','activity','primary')+btn('Similar cases','openStats()','history')+btn('Tag issue','tagIssue()','flag')+(groups.length>1?btn('Next issue','reviewIssues('+((n+1)%groups.length)+')','arrow-right'):'')+'</div>'+contextClues(c.result.rows[g.start].t,c.signal))
}
function tagIssue(){
 stopMatch()
 const c=activeMatch(),r=c.result.rows[comparisonIndex]
 pop('Tag issue','<b>'+html(c.signal)+' · '+matchPosition(r.t,s.indexed)+'</b><p>Actual '+matchNumber(r.current)+' · reference '+matchNumber(r.reference)+' · Δ '+matchNumber(r.delta)+'</p><label>What did you notice?<textarea id=issueNote maxlength=220 placeholder="Optional · shudder, hesitation, intermittent dropout"></textarea></label>'+btn(s.demo?'Mark in demo':'Save to timeline','saveIssue()','flag','primary')+contextClues(r.t,c.signal))
}
function saveIssue(){
 const c=activeMatch(),r=c.result.rows[comparisonIndex],p=nearest(r.t)
 if(!p||p.t!==r.t)return notify('Original sample unavailable')
 const name=($('#issueNote').value.trim()||'Reported issue')+' · '+c.signal+' · Δ '+matchNumber(r.delta)
 const wall=s.start+r.t
 s.events.push({name,source:'Manual',t:r.t,duration:0,wall,utc:new Date(wall).toISOString(),offset:-new Date(wall).getTimezoneOffset(),values:p.values,wavePin:{key:c.signal,t:r.t,value:r.current,zoom:1,center:r.t,frame:false},issue:{reference:c.referenceName,target:r.reference,delta:r.delta}})
 save();dialog.close();notify(s.demo?'Tagged in demo':'Issue tagged · open Timeline to review')
}

let reportDraft,ledgerRows=[]
function readingStats(rows,key){
 let low=Infinity,high=-Infinity,total=0
 for(const r of rows){low=Math.min(low,r[key]);high=Math.max(high,r[key]);total+=r[key]}
 return [low,total/rows.length,high]
}
function openStats(){
 stopMatch()
 const c=activeMatch(),all=c.result.rows,i=comparisonIndex,first=Math.max(0,i-30)
 const rows=all.slice(first,i+31).map(({t,current,reference,delta})=>({t,current,reference,delta}))
 const pts=rows.map(r=>nearest(r.t))
 const keys=parameters().filter(k=>k!==c.signal&&k!==c.referenceName?.split(' · delay ')[0])
 const related=keys.map(key=>{
  const v=pts.map((p,j)=>p?.t===rows[j].t&&Number.isFinite(p.values[key])?p.values[key]:null)
  const stats=pidCorrelation(rows.map((r,j)=>({t:r.t,values:{x:Math.abs(r.delta),y:v[j]}})),'x','y')
  return {key,v,...stats}
 }).filter(a=>a.n).sort((a,b)=>(b.r==null?-1:Math.abs(b.r))-(a.r==null?-1:Math.abs(a.r)))
 const peak=all.reduce((a,b)=>Math.abs(a.delta)>=Math.abs(b.delta)?a:b)
 const note=s.events.find(e=>e.t===all[i].t&&e.wavePin?.key===c.signal)
 reportDraft={session:s.id,vehicle:s.name,signal:c.signal,reference:c.referenceName||'Range midpoint',demo:s.demo,date:Date.now(),indexed:s.indexed,rows,at:i-first,related,selected:0,actual:readingStats(all,'current'),desired:readingStats(all,'reference'),peak:peak.delta,mae:all.reduce((a,b)=>a+Math.abs(b.delta),0)/all.length,n:all.length,events:matchView.scan.groups.length,screen:scanLabel(c),symptom:note?.name||'',summary:c.summary}
 showStats()
}
function evidenceGraph(d){
 const rows=d.rows,a=d.related[d.selected],m=matchNumber
 const x=i=>rows.length===1?160:10+300*i/(rows.length-1)
 function trace(values,range,y,color,dots=false){
  const lo=Math.min(...range),span=Math.max(...range)-lo
  let path='',move=true
  values.forEach((v,i)=>{
   if(v==null){move=true;return}
   path+=(move?'M':'L')+x(i)+' '+(y+68-(span?(v-lo)/span:.5)*62)
   move=false
  })
  return '<path d="'+path+'" stroke="'+color+'" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" '+(dots?'stroke-dasharray="1 4"':'')+'/>'
 }
 const actual=rows.map(r=>r.current),ref=rows.map(r=>r.reference),range=actual.concat(ref),v=a?.v.filter(Number.isFinite)
 return `<div class=casePlot><span>━ Actual ${m(actual[d.at])}</span> <b>┈ Reference ${m(ref[d.at])}</b>
 <svg viewBox="0 0 320 ${a?162:82}" fill="none" role="img" aria-label="Measured and reference readings with selected point">
 <path stroke="#30445d" d="M10 6H310M10 37H310M10 68H310M10 86H310M10 117H310M10 148H310"/>
 ${trace(actual,range,0,'#62ceff')+trace(ref,range,0,'#71efbf',true)}
 ${a?trace(a.v,v,80,'#ffc46e'):''}
 <path stroke="#fff" stroke-dasharray="3 3" d="M${x(d.at)} 0V160"/></svg>
 ${a?'<strong>'+html(a.key)+' · '+m(a.v[d.at])+'</strong><br>Range '+m(Math.min(...v))+' to '+m(Math.max(...v))+' · r '+(a.r==null?'unavailable':a.r.toFixed(2))+' · '+a.n+' pairs':''}
 </div>`
}
function showStats(){
 const d=reportDraft
 pop(d.id?'Saved issue':'Statistics & history',`<div class=caseView><b>${d.demo?'Demo · ':''}${html(d.signal)}</b><p>${html(d.reference)} · ${d.n} pairs · ${d.events} events</p>
 <div class=caseTable><b>Full run</b><b>Min</b><b>Mean</b><b>Max</b>
 ${['Actual','Reference'].map((t,i)=>'<strong>'+t+'</strong>'+(i?d.desired:d.actual).map(v=>'<span>'+matchNumber(v)+'</span>').join('')).join('')}</div>
 <p>Mean absolute gap <b>${matchNumber(d.mae)}</b> · Peak Δ <b>${matchNumber(d.peak)}</b></p>
 <b>At ${matchPosition(d.rows[d.at].t,d.indexed)} · ${d.rows.length} nearby pairs</b>
 <div id=caseChart>${evidenceGraph(d)}</div>
 ${d.related.length?`<label>Compare PID with absolute gap<select id=caseRelated onchange="reportDraft.selected=+this.value;document.getElementById('caseChart').innerHTML=evidenceGraph(reportDraft)">${d.related.map((a,i)=>'<option value="'+i+'" '+(i===d.selected?'selected':'')+'>'+html(a.key)+' · r '+(a.r==null?'—':a.r.toFixed(2))+'</option>').join('')}</select></label>
 <small>Separate scales, same pair order. Pearson r ranks association with gap size, not cause. Requires six varying pairs.</small>`:'<p>No other PIDs in this window.</p>'}
 <details><summary>Conditions and screening</summary>${html(d.screen)}<p>${html(d.summary||'')}</p></details>
 <div id=pastCases></div><h3>Repair record</h3>
 ${field('Engine / transmission','powertrain',d.powertrain)+field('Suspected cause','suspect',d.suspect)}
 <label>Service information, connector ID and pinout source<textarea id=serviceNotes>${html(d.service||'')}</textarea></label>
 <label>Photo or wiring diagram · up to 3 MB<input type=file accept="image/*" onchange="attachEvidence(this)"></label>
 <img id=servicePhoto alt="" style="max-width:100%" ${d.photo?'src="'+html(d.photo)+'"':''}>
 <label><input type=checkbox style="width:auto" id=goodRecord ${d.good?'checked':''}> Save as a known-good trace</label>
 ${field('Vehicle or VIN','ledgerVehicle',d.vehicle)+field('DTC or module','ledgerCode',d.code)+field('Symptom','ledgerSymptom',d.symptom)+field('Repair performed','ledgerFix',d.fix)+field('Verification test and result','ledgerProof',d.proof)}
 <label><input style="width:auto" id=ledgerVerified type=checkbox ${d.verified?'checked':''}> I confirmed this fix</label>
 <p id=ledgerStatus role=status>Local device only. Export includes attached images.</p>
 <button class=primary id=saveRecord onclick="storeRecord()">${d.id?'Update record':'Save issue'}</button>
 </div>`)
 dialog.scrollTop=0;findPast(d)
}
async function ledgerTransaction(action){
 await ready
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('data','readwrite'),request=action(tx.objectStore('data'))
  tx.oncomplete=()=>resolve(request.result)
  tx.onabort=()=>reject(tx.error)
 })
}
async function storeRecord(){
 const d=reportDraft,status=$('#ledgerStatus'),button=$('#saveRecord')
 Object.assign(d,{good:$('#goodRecord').checked,powertrain:val('powertrain'),suspect:val('suspect'),service:val('serviceNotes'),vehicle:val('ledgerVehicle'),code:val('ledgerCode'),symptom:val('ledgerSymptom'),fix:val('ledgerFix'),proof:val('ledgerProof'),verified:$('#ledgerVerified').checked})
 if(!d.vehicle||d.verified&&(!d.fix||!d.proof)){status.textContent='Enter a vehicle. Confirmed fixes require a repair and verification result.';return}
 button.disabled=true
 try{
  d.id=d.id||'issue:'+Date.now()+'-'+Math.random()
  await ledgerTransaction(store=>store.put(d,d.id))
  await openLedger()
 }catch{button.disabled=false;status.textContent='Could not save. Check device storage.'}
}
async function openLedger(){
 stopMatch()
 try{ledgerRows=(await ledgerTransaction(store=>store.getAll(IDBKeyRange.bound('issue:','issue;')))).sort((a,b)=>b.date-a.date)}
 catch{return notify('Issue history unavailable. Check local storage.')}
 pop('Issue history',`<input id=ledgerQuery placeholder="VIN, vehicle, DTC, PID or symptom" oninput="filterLedger()">
 <label><input type=checkbox style="width:auto" id=ledgerOnly onchange="filterLedger()"> My confirmed fixes</label>
 <label><input type=checkbox style="width:auto" id=ledgerGood onchange="filterLedger()"> Known-good traces</label><div id=ledgerList></div><button onclick="download(new Blob([JSON.stringify(ledgerRows)],{type:'application/json'}),'issue-history.json')">Export all JSON</button>`)
 filterLedger();dialog.scrollTop=0
}
function filterLedger(){
 const q=val('ledgerQuery').toLowerCase(),only=$('#ledgerOnly').checked
 $('#ledgerList').innerHTML=ledgerRows.map((d,i)=>{
  if(only&&!d.verified||$('#ledgerGood').checked&&!d.good||![d.powertrain,d.service,d.suspect,d.vehicle,d.code,d.signal,d.reference,d.symptom,d.fix,d.proof,...d.related.map(a=>a.key)].join(' ').toLowerCase().includes(q))return ''
  return `<article class=ledgerItem><b>${html(d.vehicle)} · ${html(d.code)}</b><p>${new Date(d.date).toLocaleDateString()} · ${d.demo?'Demo · ':''}${d.verified?'Confirmed by you':'Unconfirmed'}</p>
 ${html(d.signal)} · Δ ${matchNumber(d.rows[d.at].delta)}<p>${html(d.symptom||d.fix)}</p>
 <button onclick="reportDraft=structuredLedgerCopy(${i});showStats()">Open record</button> <button onclick="removeRecord(${i})">Delete</button></article>`
 }).join('')||'<p>No matching records. Open a comparison and choose Statistics &amp; save.</p>'
}
function structuredLedgerCopy(i){return {...ledgerRows[i]}}
async function removeRecord(i){
 if(!confirm('Delete this issue record from this device?'))return
 try{await ledgerTransaction(store=>store.delete(ledgerRows[i].id));await openLedger()}catch{notify('Delete failed')}
}

function missionMenu(){
 const entries=[['Find the problem','search','investigate()'],['Live XTOOL','radio','liveSetup()'],['Import recording','file-spreadsheet','go(5)'],['Waveform studio','activity','studioMenu()'],['Guided tests','workflow','testsMenu()'],['Repair history','history','openLedger()']]
 return '<div class=mission>'+entries.filter((_,i)=>!recording||i!==2).map(([label,ic,f])=>btn(label,f,ic)).join('')+'</div>'
}
function studioMenu(){
 pop('Waveform studio','<div class=mission>'+btn('Dotted reference guide','openDotted()','activity')+btn('Select signals','dialog.close();pickSignals()','activity')+btn('Find anomalies','investigate()','search')+btn('Saved traces','openLedger()','history')+(recording?'':btn('Compare runs','dialog.close();openTool(1)','git-compare')+btn('Response time','dialog.close();openTool(2)','timer')+btn('Scope tools','dialog.close();openTool(5)','sliders-horizontal')+btn('Diagnostic Lab','dialog.close();go(10)','activity'))+'</div>')
}
function testsMenu(){
 pop('Guided tests','<div class=mission>'+btn('Describe a rule','guidedOpen()','workflow')+btn('Circuit & probes','dialog.close();visualOpen(&quot;Circuit&quot;)','activity')+btn('Channel plan','probePlan()','sliders-horizontal')+btn('PID map','investigate()','search')+'</div>'+injectorGuide())
}
function probePlan(n=0){
 const channels=[['CH1','Supply','Verify the specified supply at the component under load. Compare with source voltage.','M5 60H45V18H210V60H280'],['CH2','Current clamp','Clamp one conductor only. Compare the ramp with a known-good capture of the same driver type.','M5 60H45L100 35L130 32L210 10V60H280'],['CH3','Pressure','Use a compatible pressure transducer and specified test port. Compare against requested pressure.','M5 60H45Q75 15 150 15H220L280 32'],['TRIG','Enable','Use an approved isolated or conditioned signal. Check enable timing against current onset.','M5 60H45V12H210V60H280']]
 const c=channels[n]
 pop('Pump test · example','<p>Conceptual channel plan. Confirm the vehicle schematic, scope input ratings, isolation and common ground before connecting. No universal pin numbers.</p><div class=mission>'+channels.map(([a,b],i)=>btn(a+' · '+b,'probePlan('+i+')')).join('')+'</div><div class=casePlot><b>'+c[0]+' → '+c[1]+'</b><svg viewBox="0 0 290 75"><path fill="none" stroke="#71efbf" stroke-width="2" d="'+c[3]+'"/></svg>Illustrative response</div><p>'+c[2]+'</p>'+btn('View probe positions','dialog.close();visualOpen(&quot;Circuit&quot;)','activity'))
}
function followFound(i){
 const pair=hunt?.pairs[i]?.c
 guidedOpen()
 if(pair&&$('#guidePid')){
  guideFill({key:pair.signal,other:pair.referenceName,kind:'gap',duration:0,guards:[],limit:''})
  $('#interpretNote').textContent='Pair selected. Enter a verified tolerance and duration, then review before activating.'
 }
}
let hunt
function signalHunt(points,k){
 const values=points.map(p=>p.values[k]),steps=[]
 let missing=0,first=-1,peak=0,at=0,turns=0
 for(let i=1;i<values.length;i++){
  if(!Number.isFinite(values[i])){if(Number.isFinite(values[i-1])){missing++;if(first<0)first=i}continue}
  if(!Number.isFinite(values[i-1]))continue
  const d=Math.abs(values[i]-values[i-1])
  steps.push(d)
  if(d>peak){peak=d;at=i}
 }
 const typical=steps.length?medianValue(steps):0
 for(let i=2;i<values.length;i++){
  const a=values[i]-values[i-1],b=values[i-1]-values[i-2]
  if(a*b<0&&Math.min(Math.abs(a),Math.abs(b))>2*typical)turns++
 }
 const jump=steps.length>=6&&peak>5*typical
 return {k,at:jump?at:first<0?at:first,info:[jump?'Step '+matchNumber(peak):'',missing?missing+' missing runs':'',turns>=3?turns+' reversals':''].filter(Boolean).join(' · ')}
}
function investigate(){
 hunt=null
 pause()
 const keys=parameters(),pts=recording?s.points.slice(-300):s.points
 if(!pts.length||!keys.length)return pop('Find the problem','<p>Capture numeric PIDs or import a CSV to begin.</p>'+btn('Live setup','dialog.close();liveSetup()'))
 const pairs=[]
 for(const ref of keys.filter(k=>/desired|target|command|request|specified|set.?point/i.test(k))){
  const pair=trackingPair([ref,...keys.filter(k=>!/desired|target|command|request|specified|set.?point/i.test(k))])
  if(!pair||pair.reference!==ref)continue
  try{
   const c=trackingData(pts,pair.actual,ref,null),scan=scanGaps(c,pts)
   pairs.push({c,scan})
  }catch{continue}
 }
 pairs.sort((a,b)=>b.scan.groups.length-a.scan.groups.length)
 const signals=keys.map(k=>signalHunt(pts,k)).sort((a,b)=>Number(!!b.info)-Number(!!a.info))
 hunt={keys,pairs,signals,pts}
 const completeness=keys.length?Math.round(100*pts.slice(-20).reduce((n,p)=>n+keys.filter(k=>Number.isFinite(p.values[k])).length,0)/(Math.min(20,pts.length)*keys.length)):0
 const last=pts.at(-1),age=recording?elapsed()-last.t:0
 const rate=last.t>pts[0].t&&!s.indexed?((pts.length-1)*1000/(last.t-pts[0].t)).toFixed(1)+' Hz':'Sample order'
 pop('Find the problem',`<p>${s.demo?'Demo · ':''}${pts.length} rows · ${keys.length} PIDs · ${rate}</p>
 ${recording?'<p>Latest 300 rows at most · '+(age>3000?'Stale readings. Check OCR area.':'Check visible numbers against XTOOL.')+' '+completeness+'% recent PID coverage. OCR accuracy unverified.</p>'+btn('Refresh','investigate()')+btn('Voice note','speechStart("note")'):''}
 <h3>Actual vs desired</h3>${pairs.map(({c,scan},i)=>btn(html(c.signal)+' · '+scan.groups.length+' candidate events','huntPair('+i+')','activity','huntRow')).join('')||'<p>No automatic pair. Select your actual and reference manually.</p>'}
 ${recording?btn('Follow target','followFound(0)'):btn('Select reference','dialog.close();openTool(1)','git-compare')}
 <h3>PID map &amp; intermittent changes</h3><p>Tap a PID to inspect it. Steps over 5× median movement, repeated reversals and missing samples are leads. Switches and slow polling can trigger them.</p>
 ${signals.map((a,i)=>btn(html(a.k)+'<small>'+html(a.info||'View readings')+'</small>','huntSignal('+i+')','activity','huntRow')).join('')}`)
 dialog.scrollTop=0
}
function huntPair(i){
 const {c,scan}=hunt.pairs[i]
 if(recording){
  const peak=c.result.peak
  pop('Live snapshot','<b>'+html(c.signal)+'</b><p>'+html(c.summary)+'</p><p>Largest gap '+matchNumber(peak.delta)+' · '+matchPosition(peak.t,s.indexed)+'</p>'+btn('Follow with a rule','followFound('+i+')')+btn('Back','investigate()'));return
 }
 dialog.close();go(2)
 trackingComparison=c
 const el=$('#trackingPlot')
 if(el){$('#actualPID').value=c.signal;$('#targetPID').value=c.referenceName;el.innerHTML=comparisonPanel();plotComparison();el.scrollIntoView()}
 if(scan.groups.length)reviewIssues()
}
function huntSignal(i){
 const {signals,pts,keys}=hunt,a=signals[i],t=pts[a.at].t
 const rows=pts.slice(Math.max(0,a.at-30),a.at+31)
 const vals=rows.map(p=>p.values[a.k]).filter(Number.isFinite)
 const others=signals.map((v,j)=>({j,...pidCorrelation(rows,a.k,v.k)})).filter(b=>b.j!==i&&b.r!=null).sort((a,b)=>Math.abs(b.r)-Math.abs(a.r)).slice(0,5)
 const id=issueFor(a.k),groups=id<0?[]:relatedGroups(id,keys)
 pop('PID relationship map','<div class=casePlot><b>'+html(a.k)+'</b><p>'+html(a.info)+' · '+matchPosition(t,s.indexed)+'</p>'+ (vals.length?'Min '+matchNumber(Math.min(...vals))+' · mean '+matchNumber(vals.reduce((x,y)=>x+y,0)/vals.length)+' · max '+matchNumber(Math.max(...vals)):'Missing')+'</div>'+
 btn('Open waveform','huntWave('+i+')','activity','primary')+btn('Back','investigate()')+'<p>Nearest readings · Pearson association only. Tap a signal to refocus on its own largest change.</p>'+
 others.map(b=>btn('↔ '+html(signals[b.j].k)+' · r '+b.r.toFixed(2),'huntSignal('+b.j+')','','huntRow')).join('')+
 groups.map(g=>'<h3>'+html(g.module)+'</h3><p>'+html(g.why)+'</p>'+g.found.map(k=>btn(html(k),'huntSignal('+signals.findIndex(x=>x.k===k)+')')).join('')+(g.missing.length?'<p>Also capture '+html(g.missing.join(', '))+'</p>':'')).join('')+contextClues(t,a.k))
 dialog.scrollTop=0
}
function huntWave(i){
 const a=hunt.signals[i]
 dialog.close();go(0);selection=[a.k];cursor=hunt.pts[a.at].t;draw();$('.dark canvas')?.scrollIntoView()
}

let traceMatches=[]
function compareShape(a,b){
 const pairs=[]
 for(let offset=-30;offset<=30;offset++){
  const x=a.rows[a.at+offset],y=b.rows[b.at+offset]
  if(x&&y)pairs.push({values:{x:x.delta,y:y.delta}})
 }
 return pidCorrelation(pairs,'x','y')
}
async function findPast(d){
 const host=$('#pastCases')
 if(!host)return
 try{
  const saved=await ledgerTransaction(store=>store.getAll(IDBKeyRange.bound('issue:','issue;')))
  if(reportDraft!==d||!host.isConnected)return
  traceMatches=saved.filter(b=>b.id!==d.id&&b.signal===d.signal&&!!b.demo===!!d.demo).map(b=>({b,...compareShape(d,b)}))
   .sort((x,y)=>Number(!!y.b.verified)-Number(!!x.b.verified)||(y.r??-2)-(x.r??-2))
  host.innerHTML='<h3>Previous cases · '+traceMatches.length+'</h3><small>Same PID and units by label. Confirmed first, then signed gap shape. Check vehicle, reference, sample rate and load before comparing.</small>'+
   traceMatches.map(({b,r,n},i)=>btn(html(b.vehicle)+' · '+(b.verified?'Confirmed by you':b.good?'Known good':'Unconfirmed')+'<small>'+(r==null?'Shape unavailable':'r '+r.toFixed(2))+' · '+n+' pairs · '+html(b.fix||b.symptom||'View trace')+'</small>','pastOverlay('+i+')','','huntRow')).join('')+'<div id=pastOverlay></div>'
 }catch{host.textContent='Previous cases unavailable.'}
}
function pastOverlay(i){
 const {b}=traceMatches[i],d=reportDraft
 const pairs=[]
 for(let j=-30;j<=30;j++){
  const x=d.rows[d.at+j],y=b.rows[b.at+j]
  if(x&&y)pairs.push([x,y,j])
 }
 const range=pairs.flatMap(([x,y])=>[x.current,y.current]),low=Math.min(...range),span=Math.max(...range)-low||1
 const path=k=>pairs.map((p,j)=>(j?'L':'M')+(10+300*j/Math.max(1,pairs.length-1))+' '+(94-84*(p[k].current-low)/span)).join('')
 const mae=k=>matchNumber(pairs.reduce((a,p)=>a+Math.abs(p[k].delta),0)/pairs.length)
 const box=$('#pastOverlay')
 box.innerHTML=`<div class=casePlot><span>━ Open trace</span> <b>┈ Saved trace</b>
 <svg viewBox="0 0 320 105" fill="none"><path d="${path(0)}" stroke="#62ceff" stroke-width="2"/><path d="${path(1)}" stroke="#71efbf" stroke-width="2" stroke-dasharray="1 4" stroke-linecap="round"/></svg>
 Aligned at selected points · ${pairs.length} pairs<br>Mean absolute gap · open ${mae(0)} / saved ${mae(1)}</div>
 <p>Saved reference · ${html(b.reference)}<br>${html(b.summary||'')}</p><b>${html(b.fix||'No repair recorded')}</b><p>${html(b.proof||'No verification recorded')}</p>`
 box.scrollIntoView({block:'nearest'})
}
async function attachEvidence(input){
 const file=input.files[0],d=reportDraft
 if(!file)return
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>3000000){input.value='';$('#ledgerStatus').textContent='Choose a JPEG, PNG or WebP up to 3 MB.';return}
 const reader=new FileReader()
 $('#saveRecord').disabled=true
 reader.onloadend=()=>{
  if(d!==reportDraft||!input.isConnected)return
  $('#saveRecord').disabled=false
  if(reader.result){d.photo=reader.result;$('#servicePhoto').src=d.photo}
  else $('#ledgerStatus').textContent='Image could not be read.'
 }
 reader.readAsDataURL(file)
}
let voiceDestination=''
function speechStart(kind){
 voiceDestination=kind
 if(native?.dictate)return native.dictate()
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!Speech)return notify('Use microphone dictation on your keyboard.')
 const rec=new Speech()
 rec.onresult=e=>voiceText(e.results[0][0].transcript)
 rec.onerror=()=>notify('Speech unavailable. Use keyboard dictation.')
 rec.start()
}
function voiceText(text){
 if(!text)return
 if(voiceDestination==='rule'&&$('#expectText')){
  $('#expectText').value=text;$('#expectText').dispatchEvent(new Event('input',{bubbles:true}))
 }else if(voiceDestination==='note'&&recording){
  pop('Review voice note','<textarea id=voiceNote>'+html(text)+'</textarea>'+btn('Save flag','saveVoice()','flag'))
 }
}
function saveVoice(){
 const name=val('voiceNote')
 if(name&&recording){dialog.close();if(live)liveStamp(name);else mark(name)}
}

// The guide never writes simulated points into a recording.
let dottedSession
function openDotted(scope=false){
 pause()
 const example=scope&&studio.mode===0
 if(scope&&studio.mode===2)return notify('An image has no numeric samples. Open Recording or Example for dotted references.')
 const points=example?studio.example:s.points,keys=example?Object.keys(points[0].values):parameters()
 if(!keys.length)return pop('Dotted reference guide','<p>Import numeric readings to compare a waveform.</p>'+btn('Import CSV','dialog.close();go(5)'))
 const pair=trackingPair(keys)
 const key=(scope&&!example?studio.keys[0]:selection[0])||pair?.actual||keys[0]
 dottedSession={points,keys,example}
 pop('Dotted reference guide',`<div class=dotGuide>
 ${pick('Measured waveform','dotKey',keys,key)}
 <label>Reference source<select id=dotMode></select></label>
 <div id=dotInputs></div>
 <label><input type=checkbox checked id=dotOn> Show dotted reference</label>
 <div id=dotResult></div>
 ${!example&&!recording?btn('Match a known-good recording','dotSetup(&quot;run&quot;)','git-compare')+btn('Set conditions & tolerance','dotSetup(&quot;spec&quot;)','sliders-horizontal'):''}
 <small>Use the same units and operating state. Practice traces are simulated and cannot establish normal operation.</small></div>`)
 $('#dotKey').onchange=dotChoices
 $('#dotMode').onchange=dotInputs
 $('#dotOn').onchange=()=>$('#dotResult').classList.toggle('noDots',!$('#dotOn').checked)
 dotChoices();dialog.scrollTop=0
}
function dotChoices(){
 const d=dottedSession,k=val('dotKey')
 const others=d.keys.filter(v=>v!==k)
 const pair=trackingPair([k,...others.filter(v=>/desired|target|command|request|specified|set.?point/i.test(v))])
 d.pair=pair?.actual===k?pair.reference:null
 d.matched=!d.example&&s.comparison?.signal===k&&s.comparison.result?.rows?.length?s.comparison:null
 $('#dotMode').innerHTML=(d.matched?'<option value=matched>Last comparison · '+html(d.matched.referenceName||'Range midpoint')+'</option>':'')+
 (others.length?'<option value=pid>Desired or reference PID</option>':'')+
 '<option value=spec>Fixed expected value</option><option value=practice>Practice deviations on this trace</option>'
 $('#dotMode').value=d.matched?'matched':d.pair?'pid':'practice'
 dotInputs()
}
function dotInputs(){
 const d=dottedSession,k=val('dotKey'),mode=val('dotMode')
 $('#dotInputs').innerHTML=mode==='pid'?pick('Reference PID','dotOther',['',...d.keys.filter(v=>v!==k)],d.pair):mode==='spec'?field('Expected value · same units','dotValue','','number'):''
 const input=$('#dotOther')||$('#dotValue')
 if(input)input.oninput=dotDraw
 dotDraw()
}
function dotDraw(){
 const d=dottedSession,k=val('dotKey'),mode=val('dotMode'),out=$('#dotResult')
 try{
  let rows
  if(mode==='matched')rows=d.matched.result.rows
  else if(mode==='pid'){
   if(!val('dotOther'))throw Error('Select a reference PID to overlay.')
   rows=trackingData(d.points,k,val('dotOther'),null).result.rows
  }else{
   if(mode==='spec'&&!val('dotValue'))throw Error('Enter a verified expected value above.')
   const fixed=mode==='spec'?number('dotValue'):0
   rows=d.points.filter(p=>Number.isFinite(p.values[k])).map(p=>({current:p.values[k],reference:mode==='spec'?fixed:p.values[k]}))
  }
  if(!rows.length)throw Error('No numeric samples for this signal.')
  d.rows=rows
  const practice=mode==='practice'
  let min=Infinity,max=-Infinity,peak=0
  rows.forEach(({current:a,reference:b},i)=>{
   min=Math.min(min,a,b);max=Math.max(max,a,b)
   if(Math.abs(a-b)>Math.abs(rows[peak].current-rows[peak].reference))peak=i
  })
  const offset=(max-min||Math.abs(max)||1)*.2
  min-=offset*1.2;max+=offset*1.2
  const lag=Math.max(1,Math.round(rows.length*.08))
  const variants=practice?[[0,'Original · practice baseline'],[-1,'Simulated lower reading'],[1,'Simulated higher reading'],...(rows.length>1?[[2,'Simulated delay · '+lag+' rows']]:[])]:[[0,'Actual vs reference']]
  // Retain both extrema per bucket for long recordings.
  const indices=[]
  for(let start=0,size=Math.ceil(rows.length/900);start<rows.length;start+=size){
   const end=Math.min(rows.length,start+size)
   const picks=new Set([start,end-1])
   for(const key of ['current','reference']){
    let lo=start,hi=start
    for(let i=start+1;i<end;i++){
     if(rows[i][key]<rows[lo][key])lo=i
     if(rows[i][key]>rows[hi][key])hi=i
    }
    picks.add(lo);picks.add(hi)
   }
   indices.push(...Array.from(picks).sort((a,b)=>a-b))
  }
  const x=i=>rows.length===1?180:8+344*i/(rows.length-1)
  const path=fn=>rows.length===1?'M8 '+y(fn(0))+'H352':'M'+indices.map(i=>x(i).toFixed(2)+' '+y(fn(i))).join('L')
  function y(v){return (126-116*(v-min)/(max-min)).toFixed(2)}
  const ref=path(i=>rows[i].reference)
  out.innerHTML='<p>'+(practice?'Practice only · selected trace used as the example baseline.':'Solid actual · dotted reference · '+rows.length+' paired readings')+'</p>'+
   variants.map(([type,label])=>`<b>${label}</b><svg role="img" aria-label="${label}" viewBox="0 0 360 136" fill="none" stroke-linejoin="round" stroke-linecap="round">
   <path stroke="#233955" d="M8 24H352M8 68H352M8 112H352M90 6V130M180 6V130M270 6V130"/>
   <path stroke="${type?'#ff8089':'#64caff'}" stroke-width="1.9" d="${path(i=>type===2?rows[Math.max(0,i-lag)].current:rows[i].current+offset*type)}"/>
   <path class=dotExpected stroke="#9dffce" stroke-width="1.6" stroke-dasharray=".65 4" d="${ref}"/>
   ${practice?'':'<path class=dotCursor stroke="#fff" stroke-dasharray="3 4" d="M0 5V131"/>'}</svg>`).join('')+
   (practice?'':`<input aria-label="Inspect paired reading" type=range min=0 max="${rows.length-1}" value="${peak}" id=dotSeek><output id=dotRead></output>`)
  if(!practice){
   const seek=$('#dotSeek')
   seek.oninput=()=>{
    const i=+seek.value,p=rows[i]
    $('.dotCursor').setAttribute('transform','translate('+x(i)+' 0)')
    $('#dotRead').textContent='Pair '+(i+1)+' · Actual '+matchNumber(p.current)+' · Reference '+matchNumber(p.reference)+' · Δ '+matchNumber(p.current-p.reference)
   }
   seek.oninput()
  }
 }catch(e){out.textContent=e.message}
}
function dotSetup(source){
 comparisonPID=val('dotKey')
 const mode=val('dotMode'),other=$('#dotOther')?.value,value=$('#dotValue')?.value
 dialog.close();openTool(1)
 $('#normalSource').value=source==='run'?'run':mode==='pid'?'pid':'spec'
 changeNormal()
 if(other)$('#normalPID').value=other
 if(value)$('#normalValue').value=value
 $('#normalSource').scrollIntoView({block:'center'})
}
