if(!Array.prototype.at) Object.defineProperty(Array.prototype,'at',{value:function(i){return this[i<0?this.length+i:i]}})
const $=q=>document.querySelector(q), html=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),icon=i=>'<i class="icon-'+i+'"></i>',btn=(s,f,i='',c='')=>'<button class="'+c+'" onclick="'+f+'">'+(i?icon(i):'')+s+'</button>',card=s=>'<div class="card">'+s+'</div>',row=(a,b='')=>'<div class=row>'+a+b+'</div>',title=s=>'<h2>'+s+'</h2>',field=(n,id,v='',type='text')=>'<label>'+n+'<input id="'+id+'" type="'+type+'" value="'+html(v)+'"></label>',dialog=$('dialog'),native=window.Android
const pages=['Dashboard','Timeline','Analysis','Sessions','Android OCR','CSV imports','Rules','System monitor','Settings','Advanced diagnostics','Diagnostic Lab'],icons=['layout-dashboard','history','chart-no-axes-combined','folder-open','scan-text','file-spreadsheet','sliders-horizontal','activity','settings']
const channelOpacity=new Map()
let scanReport,scanPoints
let combined=false,focusTrace=-1
let channel=0,page=0,range=60,cursor=null,timer,worker,busy=false,recording=false,base=0,logs=[],rule={},settings=JSON.parse(localStorage.settings||'null')||{names:['Shudder','Hard shift','Vibration','Hesitation','Misfire','Normal'],limit:80,duration:1000,cooldown:10000,margin:5,hint:'xtool',enabled:true}
const colors=['#44d7fa','#a28aff','#ffb853'],styles=[['audio-lines','#7c42e5','#f6f2ff','#e5dafc'],['arrow-up-down','#2265ed','#eff5ff','#d6e5ff'],['vibrate','#ec791b','#fff6eb','#ffe1bf'],['timer','#0a9ea4','#ecfafb','#cbefef'],['zap','#e24358','#fff1f3','#ffdade'],['circle-check','#0a9d6c','#ecfaf4','#cbefdf']]
const clock=t=>new Date(Math.max(0,t)).toISOString().slice(11,19),fmt=x=>x==null?'—':Number(x.toFixed(2)).toLocaleString('en-US'),mono=()=>native?Number(native.elapsed()):performance.now(),elapsed=()=>recording?mono()-base:s.end
function fresh(name){return {id:Date.now(),name,start:Date.now(),end:0,events:[],points:[],files:[]}}
function demo(){
 let d=fresh('Demo vehicle');d.demo=true;d.end=754000;d.start-=d.end
 for(let j=0;j<=240;j++){
 let x=j/4,y=1800+300*Math.sin(x*.26)+140*Math.cos(x*.67)+110*Math.sin(x*1.3)+45*Math.sin(x*6)+500*Math.exp(-((x-35)**2)/5)
 d.points.push({t:694000+250*j,values:{'Engine speed (rpm)':Math.round(y),'Vehicle speed (mph)':Math.round(52+6*Math.sin(x*.19)+3*Math.cos(x*.43)),'TCC Slip (rpm)':Math.round(19+5*Math.sin(x*.82)+3*Math.sin(x*3)+85*Math.exp(-((x-35)**2)/3)+58*Math.exp(-((x-15)**2)/3))}})
 }
 d.points.at(-1).values={'Engine speed (rpm)':1842,'Vehicle speed (mph)':56,'TCC Slip (rpm)':22}
 d.points.forEach((p,i)=>Object.assign(p.values,{'Gear':6,'Engine load (%)':35+Math.round(3*Math.sin(i/10)),'Desired pressure (kPa)':i>=80&&i<160?160:120,'Actual pressure (kPa)':i<80?120:i<84?120+(i-80)*13:i<87?168:i<160?160:i<164?160-(i-160)*10:120}))
 d.events=[{name:'Normal',t:702000,source:'Manual'},{name:'Shudder',t:710000,source:'Manual'},{name:'TCC slip high',t:729000,source:'Auto'},{name:'Shudder',t:730310,source:'Manual'}];return d
}
let s=JSON.parse(localStorage.current||'null')||demo()
function notify(msg){logs.unshift(new Date().toLocaleTimeString()+' '+msg);logs.length=Math.min(logs.length,100);$('#toast').textContent=msg;$('#toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,3200)}
function pop(h,body){dialog.innerHTML=row(title(h),btn('','dialog.close()','x','link'))+'<div class=space>'+body+'</div>';dialog.showModal()}
let db
const ready=new Promise((resolve,reject)=>{let r=indexedDB.open('xtool',1);r.onupgradeneeded=()=>r.result.createObjectStore('data');r.onsuccess=()=>{db=r.result;resolve()};r.onerror=reject})
async function data(k,v){await ready;return new Promise((resolve,reject)=>{let store=db.transaction('data',v?'readwrite':'readonly').objectStore('data'),r=v?store.put(v,k):store.get(k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function save(){
 if(s.demo)return
 s.end=elapsed()
 try{localStorage.current=JSON.stringify({...s,comparison:undefined,response:undefined,points:s.points.slice(-300)});let list=JSON.parse(localStorage.list||'{}');list[s.id]=s.name;localStorage.list=JSON.stringify(list)}catch{notify('Storage full — export this session')}
 data(s.id,s).catch(()=>notify('Session save failed — export now'))
}
function startDialog(){pause();pop('New session',field('Vehicle or test name','vehicle',s.demo?'':s.name)+'<p>Start before opening XTOOL. Only a passenger should interact with the tablet while moving.</p>'+btn('Start session','start()','play','primary space'))}
function start(resume=false){
 if(recording)return
 if(resume&&s.indexed)return notify('Start a new timed session instead')
 if(!resume)s=fresh($('#vehicle').value.trim()||'Road test '+new Date().toLocaleDateString())
 live=liveNew();resetRules();base=mono()-s.end;recording=true;rule={...settings};cursor=null;dialog.close();save();go(0);if(resume)mark('Session resumed • data gap','System')
 if(native)native.begin();if(native)native.configure(settings.hint,settings.names.join('|'))
}
function stop(){for(const c of s.guided||[])if(!c.completed){c.completed=true;c.end=elapsed()}if(native)native.end();if(live?.keys.length)s.liveKeys=live.keys.filter(k=>!k.startsWith('ƒ ')&&!k.startsWith('Good · '));save();recording=false;go(1);notify('Session saved on this device')}
function mark(name,source='Manual',duration=0,point=null){
 if(!recording)pause()
 let now=mono();let t=!recording&&cursor!=null?(s.indexed?nearest(cursor).t:Math.round(cursor)):point?point.t:Math.max(0,elapsed()-duration),wall=!recording||point?s.start+t:Date.now()-duration
 s.events.push({name,source,t,duration,wall,utc:new Date(wall).toISOString(),offset:-new Date(wall).getTimezoneOffset(),elapsedRealtimeNanos:Math.round((recording?base+t:now-duration)*1e6),values:(point||(!recording&&cursor!=null?nearest(t):s.points.at(-1)))?.values})
 assistFlag(s.events.at(-1));save();render();notify(name+' marked'+(s.demo?' in demo':''))
}
function addPoint(p){s.points.push(p);if(recording){evaluateRules(p);guidedStep(p)}s.end=Math.max(s.end,p.t);if(settings.enabled&&trigger(rule,p))mark('TCC slip high','Auto',0,p)}
let playing=false,frame=0,lastTick=0,speed=1,selection=[],catalog=[],cachePoints,cacheSize,limits=new Map()
function parameters(){
 if(cachePoints!==s.points||cacheSize!==s.points.length){
  cachePoints=s.points;cacheSize=s.points.length;limits=new Map()
  for(let point of s.points)for(let [key,v] of Object.entries(point.values)){
   let pair=limits.get(key)||[Infinity,-Infinity]
   pair[0]=Math.min(v,pair[0]);pair[1]=Math.max(v,pair[1]);limits.set(key,pair)
  }
  catalog=[...limits.keys()]
 }
 return catalog
}
function pickSignals(){
 pause()
 let names=parameters()
 let active=selection.length?selection:names.slice(channel,channel+3)
 pop('Select parameters','<p>Choose any number of signals. Swipe vertically through stacked traces.</p><input placeholder="Search parameters" oninput="filterSignals(this.value)">'+bulkSignals()+'<div id=choices>'+names.map((key,i)=>'<label><input type=checkbox value="'+i+'" '+(active.includes(key)?'checked':'')+' onchange="checkCount(this)"> '+html(key)+'</label>').join('')+'</div><p id=count></p>'+btn('Show on graph','applySignals()','check','primary'))
 checkCount()
}
function filterSignals(q){document.querySelectorAll('#choices label').forEach(l=>l.style.display=l.textContent.toLowerCase().includes(q.toLowerCase())?'block':'none')}
function traceColor(i){
 if(i<colors.length)return colors[i]
 const hue=i*137.508%360/60
 return '#'+[5,3,1].map(n=>Math.round(255*(.68-.29*Math.max(-1,Math.min((n+hue)%6-3,9-(n+hue)%6,1)))).toString(16).padStart(2,'0')).join('')
}
function bulkSignals(){
 return '<div class="flex wrap space">'+btn('Select visible','setSignals(true)','check-check')+btn('Clear all','setSignals(false)','x')+'</div>'
}
function setSignals(on){
 for(const input of document.querySelectorAll('#choices input'))if(!on||input.parentElement.style.display!=='none')input.checked=on
 checkCount()
}
function checkCount(){
 $('#count').textContent=document.querySelectorAll('#choices input:checked').length+' of '+document.querySelectorAll('#choices input').length+' selected'
}
function applySignals(){
 let chosen=Array.from(document.querySelectorAll('#choices input:checked'),el=>catalog[el.value])
 if(!chosen.length){$('#count').textContent='Select at least one signal.';return}
 bindReview(null);selection=chosen;focusTrace=-1;dialog.close();$('.traceScroll').scrollTop=0;draw()
}
function pause(){
 playing=false;replayEnd=null;cancelAnimationFrame(frame)
 if($('#play'))$('#play').innerHTML=icon('play')+'Play'
}
function seek(t){pause();cursor=+t;draw()}
function togglePlay(){
 if(playing)return pause()
 if(!$('#play'))return
 if(cursor==null||cursor>=s.points.at(-1).t)cursor=s.points[0].t
 playing=true;lastTick=performance.now()
 $('#play').innerHTML=icon('pause')+'Pause'
 draw();frame=requestAnimationFrame(tick)
}
function tick(now){
 if(!playing||!$('#play'))return pause()
 if(now-lastTick>=(document.body.classList.contains('wide')?30:60)){
  const last=s.points.at(-1).t
  cursor=Math.min(last,cursor+Math.min(250,now-lastTick)*speed/(s.indexed?500:1))
  lastTick=now
  if(replayEnd!=null&&cursor>=replayEnd){cursor=replayEnd;pause()}else if(cursor>=last){if(s.demo)cursor=s.points[0].t;else pause()}
  draw()
 }
 if(playing)frame=requestAnimationFrame(tick)
}
function transport(){
 if(recording||s.points.length<2||s.points.at(-1).t<=s.points[0].t)return ''
 return '<div class=transport><button class=primary id=play onclick="togglePlay()">'+icon('play')+'Play</button>'+btn('Replay','pause();cursor=null;togglePlay()','rotate-ccw')+'<select aria-label="Playback speed" onchange="speed=+this.value">'+[0.5,1,2,5,10].map(v=>'<option '+(v===speed?'selected':'')+' value="'+v+'">'+v+'×</option>').join('')+'</select></div><input id=scrub type=range min="'+s.points[0].t+'" max="'+s.points.at(-1).t+'" step="any" aria-label="Playback position" oninput="seek(this.value)">'
}
function gauge(key,i,v){
 let [lo,hi]=limits.get(key)||[0,1],fraction=v==null?0:lo===hi?0.5:Math.max(0,Math.min(1,(v-lo)/(hi-lo)))
 let color=colors[i],label=html(key.split(' (')[0]),unit=html(key.match(/\((.*?)\)/)?.[1]||'')
 return '<div title="'+html(key)+'"><small>'+label+'</small><div class=dial><svg viewBox="0 0 140 84" aria-hidden="true"><path id="track'+i+'" d="M12 70 A58 58 0 0 1 128 70" pathLength="100" fill="none" stroke="#30405b" stroke-width="9" stroke-linecap="round"/><path d="M12 70 A58 58 0 0 1 128 70" pathLength="100" fill="none" stroke="'+color+'" stroke-width="9" stroke-linecap="round" stroke-dasharray="'+(fraction*100)+' 100" opacity="'+(v==null?0:1)+'"/></svg><div><strong>'+fmt(v)+'</strong><small>'+unit+'</small></div></div></div>'
}
function companionSetup(){
 pop('XTOOL companion',native?companion():'<p>Live OCR and floating markers run in the Android APK. For browser diagnostics, choose a screenshot from your device.</p>'+btn('Read screenshot','dialog.close();go(4)','scan-text','primary space'))
}
function stamps(){return card(row(title('Event markers'),btn('Customize','go(8)','sliders-horizontal','link'))+'<div class=stamps>'+settings.names.map((n,i)=>{let [ic,c,b,e]=styles[i%6];return '<button class=stamp style="--color:'+c+';--bg:'+b+';--edge:'+e+'" data-i="'+i+'">'+icon(ic)+html(n)+'</button>'}).join('')+'</div><p>Tap to mark · Hold while recording for a duration event</p>')}
function markPanel(){
 pause()
 pop('Event markers',stamps()+field('Custom marker name','customName')+btn('Add marker','addMarker()','plus','primary'))
 wireMarkers()
}
function wireMarkers(){
 document.querySelectorAll('.stamp').forEach(b=>{
 let t;b.onpointerdown=()=>t=mono();b.oncontextmenu=e=>e.preventDefault();b.onclick=()=>{let d=mono()-t;if(dialog.open)dialog.close();mark(settings.names[b.dataset.i],'Manual',recording&&d>500?d:0)}
 })
}
function go(i){clearJump();if(document.body.classList.contains("wide"))wideMode(false);pause();selection=[];channel=0;page=i;cursor=null;render();window.scrollTo(0,0);if(s.demo&&i===0&&!Appearance.reduced())togglePlay()}
function render(){
 labObserver?.disconnect();bench=null
 reviewRun=null;measurePair=null
 focusTrace=-1
 loadedComparison=null
 stopMatch()
 releaseWave()
 if(document.body.classList.contains("wide"))wideMode(false)
 pause()
 let buttons=pages.map((n,j)=>'<button title="'+n+'" aria-label="'+n+'" class="'+(page===j?'active':'')+'" onclick="go('+j+')">'+icon(icons[j])+'<span>'+n+'</span></button>')
 $('nav').innerHTML='<div class=cap>WORKSPACE</div>'+buttons.slice(0,4).join('')+'<div class=cap>TOOLS</div>'+buttons.slice(4,8).join('');$('footer').innerHTML=buttons[8]
 if(!$('#launch'))$('.brand').insertAdjacentHTML('afterend','<button id=launch onclick="launchMenu()">'+icon('layout-grid')+'Menu</button>')
 $('header').innerHTML='<div><div class="flex wrap"><h1>'+pages[page]+'</h1>'+btn('Help','lessonOpen()','circle-help','guideLink')+'</div><p class=flex>'+icon('car-front')+html(s.name)+' &nbsp; · &nbsp; <span id=clock>'+(s.indexed?s.points.length+' samples':clock(elapsed()))+'</span></p></div><div class="flex wrap">'+(s.demo?'<span class=pill><span class=dot></span>Demo mode</span>':recording?'<span class=pill>Recording</span>':s.indexed?'':btn('Resume','start(true)','play'))+btn(recording?'Stop session':'New session',recording?'stop()':'startDialog()',recording?'square':'plus','primary'+(recording?' stop':''))+'</div>'
 $('header .guideLink').insertAdjacentHTML('afterend',btn('Appearance','visualOpen()','palette','guideLink'))
 for(const b of document.querySelectorAll('header .guideLink')){b.title=b.textContent;b.setAttribute('aria-label',b.textContent)}
 if(page===2&&!recording&&s.points.length&&parameters().length)$('header').insertAdjacentHTML('beforeend',btn('Expand waveform','wideMode(true)','maximize','expandTop'))
 if([0,1,2].includes(page))$('header').insertAdjacentHTML('beforeend','<div class=actions>'+btn('Markers','markPanel()','flag')+btn(recording?'Live controls':'Live test','liveSetup()','radio','liveLaunch')+(recording?btn('Add note','note()','notebook-pen'):(page===2?btn('Report','report()','file-text'):btn('Find issues','go(2)','search')))+(recording?'':btn('Diagnostic Lab','go(10)','activity','primary')+btn('Demo','s=demo();go(0)','play','pathExtra'))+'</div>')
 if(recording&&$('.actions'))$('.actions').insertAdjacentHTML('beforeend',btn('Set condition','guidedOpen()','sliders-horizontal','primary'))
 if(recording&&native&&$('.actions'))$('.actions').insertAdjacentHTML('beforeend',btn('Show floating button','restoreFloating()','panels-top-left'))
 let body=$('section')
 if(page===0)body.innerHTML=missionMenu()+'<div class=grid>'+graph()+'<div class="card capture">'+title('Quick capture')+[['Android OCR','Read a screenshot or photo','scan-text','go(4)'],['Import CSV','Load XTOOL live data','file-spreadsheet','go(5)'],['Add note','Log an observation','notebook-pen','note()']].map(([a,b,i,f])=>btn('<span class=box>'+icon(i)+'</span><span>'+a+'<small>'+b+'</small></span><span class=right>'+icon('chevron-right')+'</span>',f)).join('')+'</div></div>'+(recording?'':toolbox())+stamps()+timeline(3)
 if(page===1)body.innerHTML=(recording?'':visionReview())+graph()+(recording?'':toolbox())+timeline()
 if(page===2)body.innerHTML=recording?card('Stop the session to analyze data.'):analysis()
 if(page===3)body.innerHTML=btn('Issue history','openLedger()','history','primary')+card(row(title('Saved on this device'),btn('Export JSON','download()','download'))+(recording?'<p>Stop recording before switching sessions.</p>':Object.entries(JSON.parse(localStorage.list||'{}')).reverse().map(([id,n])=>btn(html(n)+' · '+new Date(+id).toLocaleString(),'loadSession('+id+')','folder','space')).join('')+btn('Open demo','s=demo();go(0)','play','space')))
 if(page===4)body.innerHTML=card(title('Android OCR')+ocrSelect()+'<p>Take an XTOOL screenshot with Power + Volume Down, then choose it below. Recognition runs on this device. Verify every reading before saving.</p><input type=file accept="image/*" onchange="preview(this.files[0])"><div id=photo></div>'+fieldText()+btn('Try sample','ocrExample()','play')+'<div id=ocrPreview></div>'+btn('Review readings','review()','scan-text','primary'))+companion()
 if(page===5)body.innerHTML=card(title('Import XTOOL recording')+(recording?'<p>Stop recording before importing.</p>':'<p>Choose a file to detect parameters and open Analysis automatically. Each file opens in a separate session by default.</p>'+(!s.demo&&!s.indexed?'<label><input type=checkbox id=attach> Align timestamped data with '+html(s.name)+'</label>':'')+'<input type=file onchange="importCSV(this.files[0]);this.value=null">')+s.files.map((f,i)=>'<p>'+html(f.info)+'</p>'+(f.key?btn('Download original','original('+i+')','download','link'):'')).join(''))
 if(page===9)body.innerHTML=toolPage()
 if(page===10)labOpen(s)
 if(page===6)body.innerHTML=card(guidedEntry())+guidedReport()+card(row(title('Custom rules'),btn('Rule builder','openTool(4)','workflow','primary'))+ruleList())+card(title('Automatic TCC slip marker')+'<p>Example threshold for actual slip in rpm. Confirm units and adjust for your vehicle. A match alone cannot diagnose a fault.</p><label><input type=checkbox id=enabled '+(settings.enabled?'checked':'')+'> Enable automatic marks</label>'+Object.entries({limit:'Above (rpm)',duration:'Minimum duration (ms)',margin:'Reset margin (rpm)',cooldown:'Cooldown (ms)'}).map(([k,v])=>field(v,k,settings[k],'number')).join('')+btn('Save rule','saveRule()','check','primary'))
 if(page===7)body.innerHTML=companion()+card(title('Diagnostic log')+'<pre>'+html(logs.join('\n')||'No operations logged yet.')+'</pre>')
 if(page===8)body.innerHTML=card(title('Event markers')+'<label>One marker per line, in display order<textarea id=names>'+html(settings.names.join('\n'))+'</textarea></label>'+field('XTOOL package hint','hint',settings.hint)+field('Before event (seconds)','before',settings.before??30,'number')+field('After event (seconds)','after',settings.after??20,'number')+btn('Save settings','preferences()','check','primary'))+companion()
 if(page===0||page===2&&!recording)$('header').insertAdjacentHTML('beforeend',pathCard())
 pathLayout()
 if(page===4||page===7){ocrQuality=null;ocrMonitor()}
 if(recording&&$('.liveLaunch'))$('.liveLaunch').id='liveState'
 if(page===0&&recording&&s.guided?.length)body.insertAdjacentHTML('afterbegin',guidedReport())
 if(page===0&&recording)$('#channels').insertAdjacentHTML('beforebegin','<div id=trackNow class=space '+(lastOCR?.id===s.id?'':'hidden')+'>'+btn('Combine tracked PIDs','ocrPlot()','activity')+'</div>')
 if(page===9&&toolIndex===5)waveInit()
 if(page===9&&toolIndex===1){$('#measure').onchange=()=>{$('#allowed').value=''}}
 if(page===9&&toolIndex===1&&s.comparison){$('#result').innerHTML=comparisonPanel();plotComparison()}
 draw()
 if(page===2){shadowPeak();refreshRelations()}
 wireMarkers()
}
function saveRule(){for(let k of ['limit','duration','margin','cooldown']){let v=$('#'+k).value;if(!v||+v<0)return notify('Enter non-negative values');settings[k]=+v}settings.enabled=$('#enabled').checked;rule={...settings};localStorage.settings=JSON.stringify(settings);notify('Rule saved')}
function preferences(){let names=$('#names').value.split('\n').map(x=>x.trim()).filter(Boolean),hint=$('#hint').value.trim();if(!names.length||hint.length<3)return notify('Enter a marker and package hint');let before=+$('#before').value,after=+$('#after').value;if(before<0||after<0)return notify('Choose non-negative windows');Object.assign(settings,{names,hint,before,after});localStorage.settings=JSON.stringify(settings);if(native)native.configure(hint,names.join('|'));go(0)}
async function loadSession(id){let d=await data(id);if(d){s=d;save();go(0)}else notify('Session unavailable')}
function download(blob=new Blob([JSON.stringify(s)],{type:'application/json'}),name='session-'+s.id+'.json'){if(native){blob.text().then(t=>native.exportFile(name,t));return}let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
async function original(i){let f=await data(s.files[i].key);download(f,f.name)}
function note(){pause();pop('Add observation','<textarea id=note placeholder="Describe the symptom"></textarea>'+btn('Save note','if(document.querySelector(\'textarea\').value.trim()){mark(document.querySelector(\'textarea\').value,\'Note\');dialog.close()}','check','primary space'))}
function timeline(n){return card(row(title(n?'Recent events':'Event timeline'),n?btn('View timeline','go(1)','arrow-right','link'):btn('Add note','note()','plus','link'))+([...s.events.keys()].sort((a,b)=>s.events[b].t-s.events[a].t||b-a).slice(0,n||Infinity).map(i=>{let e=s.events[i],style=styles[settings.names.indexOf(e.name)%6]||['activity','#2862eb','#ebf1ff'];return '<div class=item role=button tabindex=0 onclick="detail('+i+')"><span class=box style="color:'+style[1]+';background:'+style[2]+'">'+icon(style[0])+'</span><b>'+html(e.name.slice(0,65))+(e.wavePin?'<small> · Saved point</small>':'')+'</b><span class=pill>'+html(e.source)+'</span><span class="time right">'+(s.indexed?'#'+(e.t+1):clock(e.t)+'.'+String(Math.floor(e.t%1000)).padStart(3,'0'))+'</span>'+icon('chevron-right')+'</div>'}).join('')||'<p>No events yet. Tap a marker to add one.</p>'))}
function eventReview(e){
 const pre=settings.before??30,post=settings.after??20
 let start=e.t,end=start+(e.duration||0)
 let stats=new Map()
 for(let p of s.points){
  if(p.t<start-pre*1000||p.t>end+post*1000)continue
  let slot=p.t<start?0:p.t>end?2:1
  for(let [key,v] of Object.entries(p.values)){
   if(!stats.has(key))stats.set(key,[[0,0],[0,0],[0,0]])
   let pair=stats.get(key)[slot];pair[0]+=v;pair[1]++
  }
 }
 const mean=([sum,n])=>n?fmt(sum/n):'—'
 return '<h3 class=space>Average readings around this event</h3><p>'+pre+' s before · '+(e.duration?'during event':'at mark')+' · '+post+' s after. A dash means no sample.</p>'+(stats.size?'<div class=review><table><thead><tr><th>Parameter</th><th>Before</th><th>During</th><th>After</th></tr></thead><tbody>'+[...stats].map(([k,slots])=>'<tr><td>'+html(k)+'</td>'+slots.map(pair=>'<td>'+mean(pair)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p>No samples in this interval.</p>')
}
function correctLabel(i){
 const e=s.events[i],name=$('#newLabel').value
 if(e.source!=='Manual'||!name)return
 if(!e.originalLabel)e.originalLabel=e.name
 e.name=name
 dialog.close();save();render();notify('Marker updated · timing unchanged')
}
function detail(i){
 const e=s.events[i];pause();cursor=e.t;range=60;render()
 let related=s.events.filter(x=>x!==e&&Math.abs(x.t-e.t)<=5000&&['Auto','Manual'].includes(x.source)&&x.source!==e.source)
 let timing=s.indexed?'Sample '+(e.t+1):new Date(e.wall??s.start+e.t).toISOString()+' · '+fmt(e.duration||0)+' ms duration'
 pop(html(e.name),flagPanel()+(e.issue?'<p>Reference · '+html(e.issue.reference||'Range')+' · '+matchNumber(e.issue.target)+' · Δ '+matchNumber(e.issue.delta)+'</p>':'')+(s.points.length?contextClues(e.t,e.wavePin?.key):'')+'<p>'+html(e.source)+' · '+timing+'</p>'+related.map(x=>'<p>'+html(x.name)+' · '+((x.t-e.t)/1000).toFixed(3)+' s relative to mark</p>').join('')+(!recording&&['Auto','Manual'].includes(e.source)&&!/^normal$/i.test(e.name)?btn('Follow a symptom','followSymptom('+i+')','scan-search','primary space'):'')+(e.source==='Manual'?'<details class=correct><summary>Correct marker</summary>'+pick('Symptom','newLabel',[...new Set([e.name,...settings.names])],e.name)+btn('Apply correction','correctLabel('+i+')','check')+'</details>':'')+(s.indexed?'':eventReview(e))+'<pre>'+html(e.raw||'')+'\n'+html(JSON.stringify(e.values||{},null,2))+'</pre>'+btn('View on graph','dialog.close();document.querySelector(&quot;canvas&quot;)?.scrollIntoView()','activity','primary'))
 flagOpen(i)
}
function report(){
 pause()
 if(recording)return notify('Stop recording to create a report')
 go(2)
 document.querySelector('.report').scrollIntoView({block:'start'})
}
function addMarker(){
 const name=$('#customName').value.trim()
 if(!name||settings.names.includes(name))return
 settings.names.push(name);localStorage.settings=JSON.stringify(settings)
 if(native)native.configure(settings.hint,settings.names.join('|'))
 dialog.close();render();markPanel()
}
function nearest(t){
 let left=0,right=s.points.length
 while(left<right){let mid=(left+right)>>1;if(s.points[mid].t<t)left=mid+1;else right=mid}
 let a=s.points[left-1],b=s.points[left]
 return !b||a&&t-a.t<=b.t-t?a:b
}
function graph(){return '<div class="card dark">'+row('<div class=flex>'+icon('activity')+title(s.demo?'Demo playback':recording?'Live signals':'Signal playback')+'</div>',s.indexed?'<small>Sample order</small>':'<select aria-label="Time window" onchange="range=+this.value;draw()">'+[30,60,300,0].map(v=>'<option value='+v+' '+(range===v?'selected':'')+'>'+(v?v+' sec':'All data')+'</option>').join('')+'</select>')+'<div class=screenActions><button id=expand onclick="wideMode(!document.body.classList.contains(&quot;wide&quot;))">'+icon('maximize')+'Full screen</button><div class=onlyWide>'+btn('−','zoom(.5)')+btn('+','zoom(2)')+btn('Compare','compareSelected()','git-compare')+btn('Tools','openTool(0)','workflow','scopeTools')+'</div></div><div class=metrics></div><div id=channels></div><button id=inspectRaw onclick="visualOpen(&quot;Signals&quot;)">Inspect samples</button><div class=plotFrame>'+viewSwitch(false)+reviewStrip()+'<div class=traceScroll onscroll="draw()"><canvas></canvas><div class=traceSpace></div></div></div>'+transport()+'<small id=readout></small></div>'}
function draw(){
 let c=$('.dark canvas');if(!c)return
 const stack=!combined&&(selection.length>3||compactTraces())
 c.closest('.dark').classList.toggle('stacked',stack)
 c.closest('.dark').classList.toggle('combined',combined)
 const wide=document.body.classList.contains('wide')
 let first=Math.min(0,s.points[0]?.t||0),span=range&&!s.indexed?range*1000:Math.max(s.indexed?1:1000,s.end-first),a=range&&!s.indexed?Math.max(first,cursor==null?s.end-span:Math.min(s.end-span,Math.max(s.points[0]?.t||0,cursor-span/2))):first,x=t=>(t-a)/span*(w-10)+5,points=wide?[]:s.points.filter(p=>p.t>=a&&p.t<=a+span),p=cursor==null?s.points.at(-1):nearest(cursor)
 let all=parameters()
 if(channel>=all.length)channel=0
 if($('#channels').dataset.count!==String(all.length)){
  visualVisibility()
  $('#channels').dataset.count=all.length
  $('#channels').innerHTML=all.length?btn('Parameters ('+all.length+')','pickSignals()','sliders-horizontal')+btn('Dotted reference','openDotted()','activity')+(recording?'':btn('Known good vs actual','compareSelected()','git-compare','baselineBtn')):''
 }
 let keys=selection.length?selection:all.length?all.slice(channel,channel+3):['Engine speed (rpm)','Vehicle speed (mph)','TCC Slip (rpm)']
 const legend=$('.plotFrame .traceLegend')
 legend.hidden=!combined
 if(combined){
  if(legend.dataset.keys!==JSON.stringify(keys)){
   legend.dataset.keys=JSON.stringify(keys)
   legend.innerHTML=keys.map((k,i)=>legendChip(k,i,false)).join('')
  }
  keys.forEach((k,i)=>{
   legend.children[i].lastElementChild.textContent=matchNumber(graphValue(p,k))
   legend.children[i].setAttribute('aria-pressed',focusTrace===i)
  })
 }
 $('.metrics').innerHTML=stack||combined?'':keys.map((k,i)=>gauge(k,i,graphValue(p,k))).join('')
 if($('#scrub')){$('#scrub').value=cursor??s.points.at(-1).t;$('#clock').textContent=s.indexed?'Sample '+((p?.t??0)+1):clock(cursor??s.end)}
 let w=c.clientWidth,h=c.clientHeight;let g=plotContext(c,w,h)
 $('.traceSpace').style.height=(stack?Math.max(0,keys.length*84+60-h):0)+'px'
 if(wide||stack||combined){document.querySelectorAll(".metrics>div").forEach((el,i)=>el.firstChild.textContent=keys[i]);return scope(g,c,keys,p,w,h)}
 c.touchView=null;c.onpointerdown=c.onpointermove=null
 g.strokeStyle='#2a3951';g.fillStyle='#94a6c2';g.font='11px Inter, sans-serif'
 for(let i=0;i<=4;i++){let y=5+i*35;g.fillRect(0,y,0,1);g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();let u=i*w/4;g.textAlign=i===0?'left':i===4?'right':'center';if(!s.indexed||Math.round(span*i/4)!==Math.round(span*(i-1)/4)||i===0)g.fillText(s.indexed?"#"+(1+Math.round(span*i/4)):clock(a+span*i/4).slice(a+span>=3600000?0:3),u,167)}
 keys.forEach((k,i)=>{let pts=points.filter(p=>Number.isFinite(graphValue(p,k))),lo=Infinity,hi=-Infinity;for(let p of pts){lo=Math.min(lo,graphValue(p,k));hi=Math.max(hi,graphValue(p,k))}
 const lane=v=>5+(i+(lo===hi?.5:.92-.84*(v-lo)/(hi-lo)))*140/keys.length
 g.beginPath();g.strokeStyle=colors[i];g.lineWidth=2;g.lineJoin='round'
 for(let p of pts)g.lineTo(x(p.t),lane(graphValue(p,k)))
 if(pts.length===1){g.fillStyle=colors[i];g.fillRect(x(pts[0].t)-3,lane(graphValue(pts[0],k))-3,6,6)}g.stroke()
 if(cursor!=null&&p&&Number.isFinite(graphValue(p,k))){g.beginPath();g.fillStyle=colors[i];g.arc(x(p.t),lane(graphValue(p,k)),4,0,7);g.fill()}
 })
 for(let e of s.events)if(e.duration&&e.t<=a+span&&e.t+e.duration>=a){g.fillStyle='#ffa53d30';g.fillRect(x(e.t),5,x(e.t+e.duration)-x(e.t),140)}
 for(let t of [...s.events.map(e=>e.t),cursor])if(t!=null&&t>=a&&t<=a+span){g.fillStyle=t===cursor?'white':'#8396b9';for(let i=6;i<145;i+=6)g.fillRect(x(t),i,1,3);g.beginPath();g.arc(x(t),5,3,0,7);g.fill()}
 $('#readout').textContent=!points.length?'Waiting for data · Capture OCR or import CSV':cursor==null?'Independent scales · Tap graph to inspect':(s.indexed?'Sample '+(p.t+1):clock(p.t))+' · '+keys.map(k=>k+' '+fmt(graphValue(p,k))).join(' · ')
 c.onclick=e=>seek(Math.max(first,Math.min(s.end,a+span*(e.offsetX-5)/(w-10))))
}
window.onresize=draw
function fieldText(){return '<label>Recognized text · edit or paste from Android OCR<textarea id=raw oninput="ocrQuality=null;ocrPreview()" placeholder="Engine speed: 1850 rpm&#10;P0300"></textarea></label>'}
let crop=[0,0,1,1],image
function preview(file){
 if(!file)return
 $('#photo').innerHTML='<p>Drag across the image to select the OCR area.</p><div id=crop><img><div id=region></div></div>'+row(btn('Full image','setCrop([0,0,1,1])','','link'),btn('Read image','scan()','scan-text','primary space'))
 image=$('#crop img');image.onload=()=>setCrop(ocrArea(orientationKey()));image.src=URL.createObjectURL(file)
 let area=$('#crop'),start
 function pos(e){let b=area.getBoundingClientRect();return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height].map(v=>Math.max(0,Math.min(v,1)))}
 area.onpointerdown=e=>{e.preventDefault();area.setPointerCapture(e.pointerId);start=pos(e)}
 area.onpointermove=e=>{if(start){let [x,y]=pos(e),[a,b]=start;if(Math.abs(a-x)>.03&&Math.abs(b-y)>.03)setCrop([Math.min(a,x),Math.min(b,y),Math.abs(a-x),Math.abs(b-y)])}}
 area.onpointerup=area.onpointercancel=()=>start=null
}
function orientationKey(){return image.naturalWidth>image.naturalHeight?'wide':'tall'}
function setCrop(rect){crop=rect;ocrWrite({[orientationKey()]:rect});['left','top','width','height'].forEach((k,i)=>$('#region').style[k]=rect[i]*100+'%')}
async function recognize(img,rect){
 if(busy)throw Error('OCR already running')
 busy=true
 try{
 let c=document.createElement('canvas'),w=img.naturalWidth,h=img.naturalHeight,[x,y,b,d]=rect
 let scale=Math.min(2,1600/Math.max(w*b,h*d));c.width=w*b*scale;c.height=h*d*scale;c.getContext('2d').drawImage(img,x*w,y*h,b*w,d*h,0,0,c.width,c.height)
 let path=location.origin+location.pathname.replace(/[^/]*$/,'')
 worker ||=await Tesseract.createWorker('eng',1,{workerPath:path+'worker.min.js',corePath:path+'tesseract-core-lstm.wasm.js',langPath:path,workerBlobURL:false})
 await worker.setParameters({tessedit_pageseg_mode:'6'})
 const result=(await worker.recognize(c)).data;return {text:result.text.trim(),quality:result.confidence}
 }finally{busy=false}
}
async function scan(){notify('Reading on device…');try{let {text,quality}=await recognize(image,crop);ocrQuality=quality;if($('#raw')){$('#raw').value=text;ocrPreview()}notify(text?'Review recognized text':'No text found — adjust the area')}catch(e){notify('OCR failed. Paste text instead. '+e.message)}}
let ocrDraft,ocrQuality=null,lastOCR=null
function ocrProfile(){return localStorage.ocrProfile||'Default'}
function ocrPrefs(){return JSON.parse(localStorage['ocr:'+ocrProfile()]||'{}')}
function ocrWrite(update){localStorage['ocr:'+ocrProfile()]=JSON.stringify({...ocrPrefs(),...update})}
function ocrArea(key){return ocrPrefs()[key]||(ocrProfile()==='Default'&&JSON.parse(localStorage[key]||'null'))||[0,0,1,1]}
function ocrSwitch(name){
 if(!name?.trim())return
 localStorage.ocrProfile=name.trim().slice(0,45);ocrWrite({})
 $('#layoutSelect').outerHTML=ocrSelect()
 if($('#crop img')?.naturalWidth)setCrop(ocrArea(orientationKey()))
 ocrPreview()
}
function ocrSelect(){
 const names=[...new Set(['Default',ocrProfile(),...Object.keys(localStorage).filter(k=>k.startsWith('ocr:')).map(k=>k.slice(4))])]
 return '<div id=layoutSelect class="flex wrap">'+pick('Saved screen layout','layoutName',names,ocrProfile()).replace('<select','<select onchange="ocrSwitch(this.value)"')+btn('New layout','ocrSwitch(prompt(&quot;Layout name&quot;))','plus')+btn('Reset learning','ocrReset()')+'</div>'
}
function ocrReset(){
 if(confirm('Clear saved names, graph calibration and crop areas for this layout?')){
  ocrWrite({aliases:{},graph:null,wide:[0,0,1,1],tall:[0,0,1,1]});ocrSwitch(ocrProfile())
 }
}
function ocrSummary(d){
 const keys=Object.keys(d.values),id=issueFor(d.codes.join(' ')+' '+keys.join(' ')),groups=id<0?[]:relatedGroups(id,keys)
 return '<div class=ocrSummary><strong>'+keys.length+' numeric PIDs · '+html(d.modules.join(' / ')||'Module unclear')+'</strong><p>Codes · '+(d.codes.join(', ')||'None')+'</p>'+(groups.length?'<b>Suggested check · '+html(issuePlans[id][0])+'</b>'+groups.filter(g=>g.found.length).map(g=>'<p>'+html(g.module)+' · '+html(g.found.join(' + '))+'<br>'+html(g.why)+(g.missing.length?'<br>Also capture '+html(g.missing.slice(0,3).join(', ')):'')+'</p>').join(''):'')+'</div>'
}
function ocrPreview(){
 const raw=$('#raw')?.value
 if($('#ocrPreview'))$('#ocrPreview').innerHTML=raw?ocrSummary(readText(raw,ocrPrefs().aliases)):''
}
function ocrExample(){
 if($('#raw').value.trim()&&!confirm('Replace current text with example readings?'))return
 $('#raw').value='Engine Torque\n121.77\nlb-ft\nTransmission Input Speed\n2845.0 rpm\nVehicle Speed Sensor\n80.16 mph\nCalculated Line Pressure\n145.0 psi\nTCC Slip Speed\n-3.0 rpm\nDesired TCC Slip\n0 rpm'
 ocrQuality=null;ocrPreview()
}
function review(){
 const raw=$('#raw').value.trim()
 if(!raw)return notify('Add an image or paste text')
 ocrDraft=readText(raw,ocrPrefs().aliases)
 const low=ocrQuality!=null&&ocrQuality<70
 pop('Confirm OCR evidence',ocrSummary(ocrDraft)+'<p>'+(ocrQuality==null?'Text input':(low?'Low confidence · ':'')+'Image confidence '+Math.round(ocrQuality)+' / 100 overall')+'. Verify signs, decimals and units. Uncheck unwanted rows.</p>'+ocrDraft.rows.map((r,i)=>'<div class="ocrRow '+(r.warning||low?'caution':'')+'"><label><input type=checkbox id=use'+i+' '+(r.warning&&r.warning!=='No unit'?'':'checked')+'> '+html([r.stack?'Stacked':'Inline',r.learned?'Learned':'',r.warning||'Verify'].filter(Boolean).join(' · '))+'</label>'+field('PID and unit','pid'+i,r.pid)+field('Value','val'+i,r.value,'number')+'</div>').join('')+'<label><input type=checkbox id=learn> Remember corrected PID names for '+html(ocrProfile())+'</label><p>Manual observations use save time. Start a recording for measured timing.</p>'+btn('Edit text','dialog.close();document.querySelector(&quot;#raw&quot;).focus()','pencil','link')+btn(s.demo?'Save to new session':'Save observation','saveOCR()','save','primary space')+btn('Save & combine','saveOCR(true)','activity','space')+'<p id=ocrError role=alert></p>')
}
function saveOCR(combine=false){
 const values=Object.create(null),aliases=Object.assign(Object.create(null),ocrPrefs().aliases),raw=$('#raw').value.trim(),{codes,rows}=ocrDraft
 for(const [i,r] of rows.entries()){
  if(!$('#use'+i).checked)continue
  const name=$('#pid'+i).value.trim(),v=$('#val'+i).valueAsNumber
  if(!name||name in values||!Number.isFinite(v)||['__proto__','constructor','prototype'].includes(name))return $('#ocrError').textContent='Enter a unique PID and numeric value for each selected row.'
  values[name]=v
  if(name!==r.pid&&$('#learn').checked)aliases[r.key]=name
 }
 const keys=Object.keys(values)
 if(!keys.length&&!codes.length)return $('#ocrError').textContent='Select a reading or edit the text. Try one PID, value and unit per row.'
 if($('#learn').checked)ocrWrite({aliases})
 if(s.demo||s.indexed)s=fresh('OCR inspection')
 dialog.close()
 const t=recording?elapsed():s.points.length?Math.max(s.end+1,Date.now()-s.start):s.end
 if(keys.length)addPoint({t,values,source:'OCR',confidence:ocrQuality})
 s.events.push({name:codes.join(', ')||'OCR observation',source:'OCR',t,wall:Date.now(),raw,values})
 save();combined=combine;go(1)
 if(combine&&keys.length){selection=keys;draw();if(s.points.length===1)notify('First sample saved. Capture more readings for a trace.')}
}
function ocrMonitor(){
 const el=$('#ocrLive')
 if(!el||!lastOCR||lastOCR.id!==s.id)return
 const {d,quality,source,held}=lastOCR
 el.innerHTML=title('Latest capture · '+html(source))+(quality==null?'':'Image confidence '+Math.round(quality)+' / 100')+(held?'<p>Low confidence · excluded from graph</p>':'')+ocrSummary(d)+'<p>'+d.rows.map(r=>html(r.pid)+' · '+r.value+(r.warning?' ('+html(r.warning)+')':'')).join('<br>')+'</p>'+btn('Combine tracked PIDs','ocrPlot()','activity','primary')
}
function ocrPlot(){
 const keys=Object.keys([...s.points].reverse().find(p=>['Accessibility','Live OCR'].includes(p.source))?.values||{}).filter(k=>parameters().includes(k))
 if(!keys.length)return notify('Waiting for accepted readings')
 combined=true;go(0);selection=keys;draw()
}
let pending,importing=false
async function importCSV(file){
 if(!file||importing||recording)return
 importing=true
 let session=s,attach=$('#attach')?.checked
 try{
  notify('Detecting parameters…')
  const bytes=await new Promise((resolve,reject)=>{
   const reader=new FileReader()
   reader.onload=()=>resolve(reader.result)
   reader.onerror=()=>reject(Error('Could not read this file. Try saving it to Downloads first.'))
   reader.readAsArrayBuffer(file)
  })
  let parsed=parseCSV(decodeCSV(bytes))
  if(s!==session||recording)return
  pending={file,...parsed,session:s,attach:attach&&!parsed.indexed&&!s.indexed}
  if(!pending.attach){await commitCSV();return}
  let absolute=parsed.start>1e12
  pop('Align recording','<p>'+parsed.parameters.length+' parameters · '+parsed.points.length+' samples · '+parsed.skipped+' skipped</p><p>'+html(parsed.parameters.join(' · '))+'</p>'+field('First sample offset from session start (ms)','offset',absolute?parsed.start-s.start:(s.graphOffset??0),'number')+(!absolute&&Number.isFinite(s.graphOffset)?'<p>Estimated from the XTOOL elapsed timer. Verify the first sample corresponds to zero and correct any offset.</p>':'')+btn('Analyze recording','commitCSV()','check','primary'))
 }catch(e){pop('CSV import failed','<p>'+html(e.message)+'</p><p>Choose the original delimited file. Excel workbooks need to be exported as CSV first.</p>')}
 finally{importing=false}
}
async function commitCSV(){
 if(!pending||pending.session!==s||recording)return
 let {file,points,start,skipped,duplicates,parameters,indexed,errors,header,attach,session}=pending,offset=attach?+$('#offset').value:0,key='file'+Date.now()
 pending=null;dialog.close()
 let stored=true
 try{await data(key,file)}catch{stored=false}
 if(s!==session||recording)return
 if(!attach){s=fresh(file.name);s.indexed=indexed;if(start>1e12)s.start=start}
 let alignment=indexed?'No time column · sample order only · timing rules disabled':attach?offset+' ms offset · verify alignment':start>1e12?'Absolute timestamps':'Relative time'
 s.files.push({key:stored?key:null,name:file.name,size:file.size,info:file.name+' · '+parameters.length+' parameters · header row '+header+' · '+points.length+' samples · '+skipped+' skipped ('+duplicates+' duplicate times) · '+errors+' parser warnings · '+alignment+(stored?'':' · original file could not be saved')})
 rule={...settings};resetRules()
 for(let p of points){
  p.t+=offset;p.source='CSV';s.points.push(p);evaluateRules(p,indexed);s.end=Math.max(p.t,s.end)
  if(!indexed&&settings.enabled&&trigger(rule,p))s.events.push({name:'TCC slip high',source:'Auto',t:p.t,values:p.values,wall:s.start+p.t})
 }
 s.points.sort((a,b)=>a.t-b.t);save();range=0;go(2)
 notify(parameters.length+' parameters detected')
}
let evidence=[]
function findingsPanel(){
 evidence=inspectSignals(s.points,s.events,s.indexed)
 return card(row(title('Diagnostic findings'),s.demo?'<span class=pill>Demo data</span>':'')+
 (evidence.length?evidence.map((f,i)=>'<article><h3>'+html(f.title)+'</h3><p>'+html(f.text)+'</p><p><b>Next check</b> · '+html(f.next)+'</p>'+btn('Inspect '+(s.indexed?'sample '+(f.t+1):clock(f.t)),'inspectFinding('+i+')','chart-no-axes-combined','link')+'</article>').join(''):'<p>No matched patterns in these readings. This does not establish that the vehicle is fault-free. Capture a symptom mark with RPM, speed, load and the relevant commanded and actual signals.</p>'))
}
function inspectFinding(i){
 const f=evidence[i];pause();cursor=f.t;selection=f.keys;range=s.indexed?0:30
 draw()
 const windowSelect=$('select[aria-label="Time window"]')
 if(windowSelect)windowSelect.value=range
 $('.dark').scrollIntoView({block:'start'})
}
let firstCheck
function startHere(){
 const ranked=rankChecks(s,s.specs||[])[0]
 firstCheck=ranked?{title:ranked.name,text:ranked.forList.join(' '),next:ranked.next,keys:ranked.pids,t:ranked.t}:evidence.find(f=>!f.title.startsWith('Largest step'))
 if(!firstCheck&&scanReport?.groups.length&&scanPoints===s.points)return ''
 if(!firstCheck||!parameters().length)return card(title('Start here')+'<p>No clear lead yet. Record the symptom and a normal interval with speed, load and the affected system’s commanded and actual values.</p>'+btn('Follow a symptom','openTool(6)','scan-search'))
 const f=firstCheck
 return card('<div class=priority><strong>'+(s.demo?'Demo · ':'')+'Start here · '+html(f.title)+'</strong><p>'+html(f.text)+'</p><p><b>Next check</b> · '+html(f.next)+'</p>'+btn('Inspect '+matchPosition(f.t,s.indexed),'inspectFirst()','crosshair')+'</div>')
}
function inspectFirst(){
 pause();cursor=firstCheck.t;selection=firstCheck.keys;range=s.indexed?0:30;wideMode(true)
}
function analysis(){
 let series=Object.create(null),states=new Map(),codes=new Set()
 for(let p of s.points)for(let [key,value] of Object.entries(p.labels||{})){
  if(!states.has(key))states.set(key,new Map())
  let counts=states.get(key)
  counts.set(value,(counts.get(value)||0)+1)
 }
 for(let p of s.points)for(let [k,v] of Object.entries(p.values)){let a=series[k]??=[Infinity,-Infinity,0,0];a[0]=Math.min(a[0],v);a[1]=Math.max(a[1],v);a[2]+=v;a[3]++}
 for(let e of s.events)if(e.raw)readText(e.raw).codes.forEach(c=>codes.add(c))
 let matches=s.events.filter(e=>e.source==='Auto'&&s.events.some(m=>m.source==='Manual'&&Math.abs(e.t-m.t)<=5000))
 const findings=findingsPanel(),scan=scanPanel()
 return guidedReport()+visionReview()+boxReview()+liveSummary()+relatedPanel(states,codes)+startHere()+trackingPanel()+analysisShadow()+injectorGuide()+scan+guidePanel()+toolbox()+findings+advancedReport()+(Object.keys(series).length?graph():'')+card(row('<h2 class=report>Parameter analysis</h2>',btn('Print / PDF','native?native.pdf():print()','printer','link'))+'<p>'+s.points.length+' samples · '+s.events.length+' events · '+matches.length+' automatic marks within 5 seconds of a manual mark</p>'+s.files.map(f=>'<p>'+html(f.info)+'</p>').join('')+Object.entries(series).map(([k,[lo,hi,sum,n]],i)=>'<div class="item wrap" onclick="selection=[];channel='+Math.floor(i/3)*3+';draw();document.querySelector(&quot;canvas&quot;).scrollIntoView({block:&quot;center&quot;})"><b>'+html(k)+'<small>'+n+' readings</small></b><span class=right>Min '+fmt(lo)+' · Avg '+fmt(sum/n)+' · Max '+fmt(hi)+'</span></div>').join('')+[...states].map(([k,m])=>'<div class="item wrap"><b>'+html(k)+'</b><span class=right>'+html([...m].slice(0,8).map(([v,n])=>v+' × '+n).join(' · '))+(m.size>8?' …':'')+'</span></div>').join(''))+card(title('Evidence and next checks')+'<p>OCR codes · '+([...codes].join(', ')||'None captured')+'</p><p>'+(matches.length?'Compare the marked interval with a normal run at matching speed, gear and load. Check desired versus actual slip.':'Collect a normal reference and a symptom mark under comparable conditions.')+' Confirm codes and freeze-frame data in XTOOL before drawing conclusions. Timing alone cannot identify a failed component.</p>')+(s.events.length?timeline():'')
}
function companion(){return card(title('Live Android companion')+btn(recording?'Live controls':'Live test','liveSetup()','radio','liveLaunch space')+'<div id=ocrLive></div><p>Layout · '+html(ocrProfile())+'. Live OCR skips images below 70 overall confidence. Check readings against XTOOL.</p>'+(native?'<pre id=status>'+html(native.status())+'</pre><p>Enable read-only accessibility for XTOOL. Start a session and grant overlay access for floating marks. For unreadable screens, allow screen capture. Only use on a trusted tablet.</p><p>Drag the handle to move. Tap it to hide or show markers. Tap a symptom or hold for its duration. Slide off to cancel. Correct a wrong label in Timeline.</p><div class="flex wrap space">'+btn('Accessibility','native.accessibility()')+btn('Floating marks','overlay()')+btn('Live OCR','projection()')+btn('Stop tools','native.stop()')+'</div>':'<p>Live screen reading and floating marks require the Android APK. In a browser, import screenshots or paste text above on the Android OCR page.</p>'))}
function overlay(){if(!recording)return notify('Start a session first');native.overlay()}
function projection(){if(!recording)return notify('Start a session first');native.project()}
function receive(raw,source,t,quality=null){
 if(!recording||t<base||live?.paused||t<(live?.since||0))return
 live ||=liveNew()
 if(live.mode!=='Auto'&&source==='Accessibility')return
 const d=readText(raw,ocrPrefs().aliases),{values,codes}=d,held=quality!=null&&quality<70
 if(!held)scannerCue(live,raw,t)
 if(!held&&live.mode!=='Graph')assistScreen(live,screenGuess(raw,Object.keys(values).length>0),t-base)
 lastOCR={id:s.id,d,quality,source,held};ocrMonitor()
 const numeric=Object.keys(values).length
 if(held||!numeric){
  live.over=null
  live.notice=held?'Low confidence · skipped':'No numeric PIDs · check layout'
  liveSend()
  if(held||!codes.length)return
 }
 if(numeric){
  if(t-base<(s.points.at(-1)?.t??0))return
  if(source==='Accessibility')native?.usable?.()
  const point={t:t-base,values,source,confidence:quality,raw:raw.slice(0,2000),breakBefore:live.breakBefore}
  if(!livePush(live,assistPoint(live,point)))return
  live.breakBefore=false
  addPoint(point)
  if(liveGapCheck(live,point))mark('TCC gap over '+live.limit+' rpm','Auto',0,point)
  if($('#trackNow'))$('#trackNow').hidden=false
 }
 if(codes.length&&s.events.at(-1)?.name!==codes.join(', '))mark(codes.join(', '),source)
 if(s.events.length>live.flags){
  live.flags=s.events.length
  live.notice='Flag · '+s.events.at(-1).name
  if(live.mode==='Graph'){live.graphNote=live.notice;live.alert=true;visionStore(live,true)}
 }
 if(s.points.length%5===0||live.until>=t-base)save()
 liveApply()
}
async function liveFrame(url,t){
 let img=new Image(),start=mono()
 try{img.src=url;await img.decode();if(live?.mode==='Graph'){
  const message=await visionFrame(img,t,live);native.done(message,mono()-start);return
 }let {text,quality}=await recognize(img,ocrArea(img.width>img.height?'wide':'tall'));receive(text,'Live OCR',t,quality);native.done(text,mono()-start)}catch{native.done('ERROR',mono()-start)}
}
setInterval(()=>{if(recording&&$('#clock'))$('#clock').textContent=(s.indexed?s.points.length+' samples':clock(elapsed()));if($('#status'))$('#status').textContent=native.status()},1000)
document.addEventListener('visibilitychange',()=>{if(recording){save();if(!document.hidden)liveApply()}})
if(!native&&'serviceWorker'in navigator)navigator.serviceWorker.register('sw.js')
render()
if(s.demo&&!Appearance.reduced())togglePlay()
if(!s.demo)data(s.id).then(d=>{if(d&&!recording&&s.id===d.id&&d.points.length>=s.points.length){s=d;render()}})

function viewSwitch(wave){
 const active=wave?false:combined
 return '<div class=plotModes><button aria-pressed="'+!active+'" onclick="switchPlot(this,false,'+wave+')">Stacked</button><button aria-pressed="'+active+'" onclick="switchPlot(this,true,'+wave+')">Combined</button><small>'+(active?'Tap a signal':'Separate scales')+'</small><button class=opacityEdit '+(active?'':'hidden')+' onclick="editOpacity('+wave+')">Opacity</button><button class=focusMode aria-pressed="false" onclick="focusPlot(this,'+wave+')">Maximize</button></div><div class=traceLegend hidden></div>'
}
function switchPlot(button,on,wave){
 const bar=button.parentElement
 bar.querySelector(".opacityEdit").hidden=!on
 bar.children[0].setAttribute('aria-pressed',!on)
 bar.children[1].setAttribute('aria-pressed',on)
 bar.querySelector('small').textContent=on?'Tap a signal':'Separate scales'
 if(wave){
  studio.combined=on
  waveLayout()
  queueWave()
 }else{
  combined=on
  $('.traceScroll').scrollTop=0
  draw()
 }
}

function legendChip(name,i,wave){
 return '<button aria-pressed="false" onclick="highlightTrace('+i+','+wave+')" style="color:'+traceColor(i)+'"><span>'+html(name)+'</span> <b></b></button>'
}
function highlightTrace(i,wave){
 if(wave){
  studio.focus=studio.focus===i?-1:i
  Array.from($('.ws .traceLegend').children).forEach((b,j)=>b.setAttribute('aria-pressed',studio.focus===j))
  queueWave()
 }else{
  focusTrace=focusTrace===i?-1:i
  draw()
 }
}

function compactTraces(){
 return document.body.classList.contains('wide')&&(!!$('.dark.maxPlot')||matchMedia('(max-height:480px) and (orientation:landscape)').matches)
}
function focusPlot(button,wave,force){
 const box=button.closest(wave?'.ws':'.dark')
 const on=force??!box.classList.contains('maxPlot')
 box.classList.toggle('maxPlot',on)
 button.textContent=on?'Controls':'Maximize'
 button.setAttribute('aria-pressed',String(on))
 if(wave)queueWave()
 else requestAnimationFrame(draw)
}

function editOpacity(wave){
 pause()
 const keys=wave?studio.traces.map(t=>t.name):JSON.parse($('.plotFrame .traceLegend').dataset.keys)
 if(wave){studio.focus=-1;waveLayout();queueWave()}else{focusTrace=-1;draw()}
 const rows=keys.map((name,i)=>{
  const n=channelOpacity.get(name)??100
  return '<label class=alphaRow><span>'+html(name)+'</span><output>'+n+'%</output><input type=range min=10 max=100 step=5 value="'+n+'" style="accent-color:'+traceColor(i)+'"></label>'
 }).join('')
 pop('Trace opacity','<p>Lower a reference to see the signal above it. These settings also apply to combined waveform exports.</p>'+rows+btn('Reset all','','rotate-ccw','resetAlpha')+btn('Done','dialog.close()','check','primary'))
 const controls=dialog.querySelectorAll('.alphaRow input')
 function update(){if(wave)queueWave();else draw()}
 controls.forEach((el,i)=>el.oninput=()=>{
  channelOpacity.set(keys[i],+el.value)
  el.previousElementSibling.textContent=el.value+'%'
  update()
 })
 dialog.querySelector('.resetAlpha').onclick=()=>{
  controls.forEach((el,i)=>{channelOpacity.delete(keys[i]);el.value=100;el.previousElementSibling.textContent='100%'})
  update()
 }
}

// Scan state is initialized before the first render.
function scanPanel(){
 scanReport=null;scanPoints=null
 if(!s.points.length||!parameters().length)return ''
 scanPoints=s.points
 scanReport=intermittentScan(s.points,s.events,s.indexed)
 const {groups,stats,eligible}=scanReport
 const summary=eligible+' of '+stats.size+' signals checked · '+(s.indexed?'Sample order only':s.demo?'Demo recording':'Timed recording')
 const choices=groups.map((g,i)=>'<option value="'+i+'">'+html(g.type+' · '+g.key+' × '+g.count)+'</option>').join('')
 const body=groups.length?'<select aria-label="Scan finding" onchange="scanSelect(+this.value,0)">'+choices+'</select><div id=scanHit>'+scanHit(0,0)+'</div>':'<p>'+(eligible?'No brief excursions or long gaps met the scan rules. Slow faults and events between readings can still be missed.':'Record at least seven readings of the same signal with increasing time or sample numbers.')+'</p>'
 return card('<div id=autoScan>'+title('Intermittent issues')+'<p>'+summary+'</p>'+body+
 '<details><summary>Sampling quality and scan rules</summary><p>Check the timing of each signal before interpreting a waveform. A gap is at least three times the usual interval. A spike or dip must jump at least 15% of the recorded range and six times the median step, then return within 25% of the jump in one to three readings. A return from zero can also be a normal operating change.</p><p>Nearby manual symptoms get priority within two seconds. Check the command and operating conditions before attributing a cause. For faster sampling, repeat with fewer parameters selected in XTOOL.</p>'+
 [...stats].map(([key,r])=>'<p>'+html(key)+' · '+r.n+' readings · '+(r.n<7||!r.cadence?'Insufficient data':'Median interval '+scanInterval(r.cadence))+'</p>').join('')+'</details></div>')
}
function scanInterval(v){return matchNumber(v)+(s.indexed?' sample steps':' ms')}
function scanSelect(i,j){$('#scanHit').innerHTML=scanHit(i,j)}
function scanHit(i,j){
 const g=scanReport.groups[i],hit=g.hits[j],{a,b,c,mark}=hit,k=g.key
 const other=simultaneousChanges(scanReport,k,hit)
 const path=[a,b,c].filter(Boolean).map(p=>matchNumber(p.values[k])).join(' → ')
 const count=g.hits.length
 return '<p><strong>'+html(k)+' · '+path+'</strong></p><p>'+matchPosition(b.t,s.indexed)+' · '+(c?'Before to recovery ':'Between readings ')+scanInterval((c||b).t-a.t)+(mark?' · Near '+html(mark.name):'')+'</p>'+
 (g.near||g.normal?'<p>Of '+g.count+' occurrences, '+g.near+' near a symptom and '+g.normal+' near a Normal mark.'+(g.normal?' Check whether this is also expected during normal operation.':'')+'</p>':'')+
 (other.length?'<b>Changed on the same rows</b>'+other.map(o=>'<p>'+html(o.name)+' · '+matchNumber(o.prior)+' → '+matchNumber(o.value)+'</p>').join(''):'')+
 '<p><b>Next check</b> · '+(!c?'Check the source log for missing data or slow polling. The graph leaves this interval blank.':other.length?'Compare demand and load at this point. If several signals jump together, check for an operating change or capture error.':'Check the original reading and repeat under similar conditions. A brief change could be a normal command or a capture error.')+'</p>'+
 '<div class="flex wrap">'+btn('Inspect on graph','inspectScan('+i+','+j+')','activity','primary')+(count>1?btn('Next · '+(j+1)+' of '+count,'scanSelect('+i+','+((j+1)%count)+')','skip-forward'):'')+'</div>'+(g.count>count?'<small>Showing the top 20 occurrences.</small>':'')
}
function inspectScan(i,j){
 const g=scanReport.groups[i],hit=g.hits[j]
 pause();focusTrace=-1;cursor=hit.b.t;selection=[g.key,...simultaneousChanges(scanReport,g.key,hit).map(o=>o.name)]
 range=0
 const windowMenu=$('select[aria-label="Time window"]')
 if(windowMenu)windowMenu.value=0
 const extent=s.points.at(-1).t-s.points[0].t
 zoomLevel=Math.max(1,Math.min(64,extent/Math.max(scanReport.stats.get(g.key).cadence*16,(hit.b.t-hit.a.t)*3)))
 $('.traceScroll').scrollTop=0
 const tool=$('.scopeTools')
 if(g.hits.length>1){
  tool.textContent='Next '+(j+1)+'/'+g.hits.length
  tool.onclick=()=>{const next=(j+1)%g.hits.length;scanSelect(i,next);inspectScan(i,next)}
 }else{tool.textContent='Review';tool.onclick=()=>wideMode(false)}
 if(document.body.classList.contains('wide'))draw()
 else wideMode(true)
}

function launchMenu(){
 const group=(name,items)=>'<div class=menuGroup><h3>'+name+'</h3>'+items.map(([label,glyph,action])=>btn(label,'dialog.close();'+action,glyph)).join('')+'</div>'
 const link=j=>[pages[j],icons[j],'go('+j+')'],tool=j=>[toolNames[j],toolIcons[j],'openTool('+j+')']
 pop('Workspace', '<div class=quickMenu>'+(recording?'':btn('Guide me','pathStart()','scan-search','primary'))+btn('Find a tool','pathSearch()','search')+btn(pathMode()?'Show all controls':'Simplify controls','pathToggle()','','pathToggle')+'</div><div class=quickMenu>'+btn('Live test','dialog.close();liveSetup()','radio','liveLaunch')+btn('Animated help','dialog.close();lessonOpen()','graduation-cap','primary')+'</div>'+'<div id=launchGrid>'+group('Capture & review',[link(0),link(4),link(5),link(1),link(3),link(7),...(!recording?[['Demo','play','s=demo();go(0)']]:[])])+(recording?'':group('Waveform analysis',[['Diagnostic Lab','activity','go(10)'],tool(5),tool(1),tool(2),['Difference scan','chart-no-axes-combined','go(10);if(bench.points.length>1&&bench.k)labTab(6)'],['Case library','folder-open','go(10);if(bench.points.length>1&&bench.k)labTab(5)']]))+group('Guided diagnostics',[link(2),tool(6),tool(0),tool(3),link(6),link(8)])+'</div>')
}
