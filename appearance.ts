// Standalone browser script. No scanner or session data in this schema.
namespace Appearance {
 export const colors = {
  light:['#f2f5fa','#ffffff','#17253d','#53657d','#d5deeb','#1856ce'],
  dark:['#0b1220','#142136','#f2f6ff','#b4c4dc','#334761','#83b4ff'],
  futuristic:['#041923','#0a2938','#ecfeff','#a2d6df','#235064','#49e3e7'],
  industrial:['#181c20','#252c31','#fffaf2','#c3cbd2','#465057','#ffc35b'],
  minimal:['#fafaf9','#ffffff','#202623','#54625d','#d4dbd6','#17614d'],
  cyberpunk:['#160e27','#281c40','#fff4fc','#d1bde8','#543968','#fa93db']
 }
 export const ranges={fontSize:[13,19,1],spacing:[8,28,1],cornerRadiusPx:[0,24,1],panelOpacity:[.82,1,.01],shadow:[0,1,.05],glow:[0,1,.05],motionSpeed:[.5,2,.1],intensity:[0,1,.05]}
 export const options={font:['Inter','system-ui','monospace'],density:['compact','comfortable','roomy'],performanceMode:['lightweight','balanced','advanced'],reducedMotion:['system','reduce','full']}
 export function preset(name:keyof typeof colors='light'){
  const dark=!['light','minimal'].includes(name)
  return {schemaVersion:1,domain:'xtool',preset:name,accent:colors[name][5],warning:dark?'#ffd17d':'#874300',error:dark?'#ff96a8':'#ab1539',success:dark?'#6de6b3':'#006344',
   fontSize:14,font:'Inter',density:'comfortable',spacing:18,cornerRadiusPx:name==='industrial'?5:name==='minimal'?8:15,panelOpacity:1,shadow:name==='minimal'?0:.25,glow:name==='cyberpunk'?.4:0,
   motionSpeed:1,reducedMotion:'system',performanceMode:'balanced',intensity:.35,feedback:true,entrance:true,gallery:true,tools:true,original:false,inspect:[0,1,2]}
 }
 export type Profile=ReturnType<typeof preset>
 export type Adapter={title:string,mount:(root:HTMLElement)=>void}
 export const modules:Record<string,Adapter>={}
 const key='xtool.visual.v1'
 export function validate(input:unknown):Profile{
  const p=input as Profile, defaults=preset()
  const fail=(name:string):never=>{throw Error('Invalid appearance field · '+name)}
  if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==Object.keys(defaults).length)fail('schema')
  for(const k of Object.keys(defaults) as (keyof Profile)[]){
   const v=p[k]
   if(!Object.prototype.hasOwnProperty.call(p,k)||typeof v!==typeof defaults[k])fail(k)
   if(typeof v==='number'){
    const range=ranges[k as keyof typeof ranges]
    if(!Number.isFinite(v)||(range?(v<range[0]||v>range[1]):v!==1))fail(k)
   }else if(typeof v==='string'){
    const list=options[k as keyof typeof options]
    if(list?!list.includes(v):k==='preset'?!Object.keys(colors).includes(v):k==='domain'?v!=='xtool':!/^#[a-f0-9]{6}$/i.test(v))fail(k)
   }
  }
  if(!Array.isArray(p.inspect)||p.inspect.length>3||p.inspect.some(i=>![0,1,2].includes(i))||new Set(p.inspect).size!==p.inspect.length)fail('inspect')
  if(new Set([p.error,p.warning,p.success].map(a=>a.toLowerCase())).size<3)fail('use distinct status colors')
  return p
 }
 export function read(raw:string|null){
  try{return validate(JSON.parse(raw||''))}catch{return preset()}
 }
 export let active=read(localStorage.getItem(key))
 const system=matchMedia('(prefers-reduced-motion: reduce)')
 export function reduced(){return active.reducedMotion==='reduce'||active.reducedMotion==='system'&&system.matches}
 function ink(hex:string){
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<.04045?v/12.92:Math.pow((v+.055)/1.055,2.4))
  return .2126*r+.7152*g+.0722*b>.179?'#000000':'#ffffff'
 }
 export function apply(p:Profile,persist=true){
  active=validate(p)
  const root=document.documentElement
  const [bg,panel,text,muted,edge]=colors[p.preset]
  const lite=p.performanceMode==='lightweight'
  const rgb=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).join(',')
  const tokens={bg,panel,surface:'rgba('+rgb(panel)+','+p.panelOpacity+')',ink:text,sub:muted,edge,accent:p.accent,onAccent:ink(p.accent),tint:'rgba('+rgb(p.accent)+',.13)',
   size:p.fontSize+'px',font:p.font,space:p.spacing+'px',radius:p.cornerRadiusPx+'px',hit:p.density==='roomy'?'54px':p.density==='compact'?'44px':'47px',
   depth:'0 5px 20px rgba(1,15,42,'+p.shadow*.24+'),0 0 22px rgba('+rgb(p.accent)+','+(lite?0:p.glow*.55)+')',
   warning:p.warning,error:p.error,success:p.success,speed:Math.round(240/p.motionSpeed)+'ms'}
  for(const [n,v] of Object.entries(tokens))root.style.setProperty('--v-'+n,v)
  Object.assign(root.dataset,{theme:p.original?'original':p.preset,tone:['minimal','light'].includes(p.preset)?'light':'dark',motion:reduced()?'off':'on',quality:p.performanceMode,feedback:String(p.feedback),entrance:String(p.entrance)})
  if(persist)localStorage.setItem(key,JSON.stringify(p))
 }
 system.addEventListener('change',()=>apply(active,false))
 apply(active,false)
}
