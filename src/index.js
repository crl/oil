import * as T from 'three'
import {shadowPass,uniforms,PI,tau,cos,sin,max,min} from './light.js'
import {player} from './film/player.js'
import {director} from './film/director.js'
import {meadow,height} from './meadow.js'
import {miguo} from './miguo.js'
import {atmosphere,compositor} from './spell.js'
import {openingCamera} from './reveal.js'

const $=id=>document.getElementById(id)
const canvas=$('view')
function unsupported(error){
  document.body.textContent='场景载入失败，请使用支持 WebGL 2 的浏览器。'
  console.error(error)
}
canvas.addEventListener('webglcontextcreationerror',unsupported)
const params=new URLSearchParams(location.search),test=params.has('test')
const renderer=new T.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:test,powerPreference:'high-performance'})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,1,.08,146)
async function boot(){
const garden=meadow(scene),girl=await miguo(scene),shadow=shadowPass(renderer,scene)
const movie=director(renderer,girl)
const fx=atmosphere(scene),render=compositor(renderer,scene,camera,girl)
function resize(){
  camera.aspect=innerWidth/innerHeight
  renderer.setPixelRatio(test?1:min(devicePixelRatio,2,Math.sqrt(2750000/innerWidth/innerHeight)))
  renderer.setSize(innerWidth,innerHeight,false);camera.updateProjectionMatrix()
}
resize();addEventListener('resize',resize)
const clamp=(x,a=0,b=1)=>max(a,min(x,b))
function ease(t,a,b){let k=clamp((t-a)/(b-a));return k*k*(3-2*k)}
const windowed=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d))
const origin=girl.root.position
const prefs=[1,.5,1]
let angle=0,dist=5.85,elevation=.035,step=0,travel=0,heading=0,clock=0,age=matchMedia('(prefers-reduced-motion: reduce)').matches?9:0,hello=-20,active=0,editing=false,editBlend=0,cinema=false
const keys=new Set()
function pose(t,elapsed,az,r,tilt,aim=1.35,shift=0,up=0,waving=0){
  movie.restore()
  const cast=windowed(elapsed,.12,.85,1.04,1.74)
  const wave=max(waving,windowed(elapsed,4.36,4.88,6.06,6.57),windowed(t-hello,0,.42,1.65,2.11))
  const waveAmount=wave*prefs[0]
  uniforms.uTime.value=t;uniforms.uWind.value=2*prefs[1]
  uniforms.uHero.value.copy(origin)
  garden.update(t,1,elapsed)
  girl.root.rotation.y=heading
  girl.update(t,cast,step,travel,waveAmount)
  fx(t,elapsed,girl,prefs[2])
  const offset=new T.Vector3(shift*cos(az),up,-shift*sin(az))
  const focus=new T.Vector3(0,aim,0).add(origin).add(offset)
  camera.position.set(r*sin(az)*cos(tilt),r*sin(tilt),r*cos(az)*cos(tilt)).add(focus)
  camera.position.y=max(camera.position.y,height(camera.position.x,camera.position.z)+.53)
  camera.lookAt(focus)
  openingCamera(camera,elapsed,origin)
  shadow();render(elapsed)
}
function reset(){
  dist=5.85;elevation=.035;angle=0;heading=0;travel=0;step=0;origin.set(0,0,0)
  keys.clear()
}
function move(dt){
  let dx=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))
  let dz=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))
  const len=Math.hypot(dx,dz)
  let moved=0
  if(len>0){
    const s=1.43*dt/len
    const x=clamp(origin.x+s*(dx*cos(angle)+dz*sin(angle)),-1.58,1.94)
    const z=clamp(origin.z+s*(dz*cos(angle)-dx*sin(angle)),-3.25,2.43)
    moved=Math.hypot(x-origin.x,z-origin.z);origin.set(x,height(x,z),z)
    const diff=angle+Math.atan2(dx,dz)-heading
    heading+=Math.atan2(sin(diff),cos(diff))*(1-Math.exp(-15*dt))
  }
  step+=moved*5.62;travel+=((moved>.0001?1:0)-travel)*(1-Math.exp(-16*dt))
}
function intro(t,zoom=1){
  const pull=ease(t,.47,2.15),come=ease(t,2.27,5.82)
  return [(-.3+.59*ease(t,0,3.2)-.29*ease(t,3.2,6)),(5.28+2.5*pull-1.93*come)*zoom,.014+.18*pull-.159*come]
}
function live(t,elapsed,dt){
  const narrow=innerWidth<741
  const blending=1-Math.exp(-dt*8)
  editBlend+=((editing?1:0)-editBlend)*blending
  if(elapsed>5.9)move(dt)
  const zoom=max(1,.545/camera.aspect)
  let [az,r,tilt]=elapsed<6?intro(elapsed,zoom):[angle,dist*zoom,elevation]
  if(elapsed>=6)az+=.009*sin(.53*(elapsed-6))
  const vertical=narrow&&camera.aspect<1.08
  const aim=1.35+clamp((5.1-r)/2.7)*.46
  const shift=-editBlend*(vertical?0:min(.24,202/innerWidth))*camera.aspect*.67*r
  if(vertical)r*=1+editBlend*.41
  pose(t,elapsed,az,r,tilt,aim,shift,vertical?-editBlend*.79:0,editing&&active===0?1:0)
  $('hud').classList.toggle('cinema',cinema||elapsed<4.24)
}
function film(t){movie.film(t)}
function reel(t){
  const sweep=ease(t,5.9,14.2),push=ease(t,14,17.2),out=ease(t,18.3,21)
  let [az,r,tilt]=intro(t)
  az+=tau*sweep+.16*(push-out)
  r-=.55*Math.sin(PI*sweep)+2.95*(push-out)
  tilt+=.171*Math.sin(PI*sweep)-.017*(push-out)
  pose(t,t,az,r,tilt,1.35+.451*(push-out),0,0,windowed(t,15.03,15.78,17.98,18.5))
}
let then
function frame(now){
  const dt=then?min(.065,(now-then)/1000):0
  then=now
  if(!screening.active){clock+=dt;age+=dt;live(clock,age,dt)}
  requestAnimationFrame(frame)
}
function endIntro(){if(age<6)age=9}
function greet(){endIntro();hello=clock}
function replay(){reset();panel(false);age=0;hello=-20;cinema=false}
function notify(message){
  $('toast').textContent=message
  clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('toast').textContent='',1800)
}
function panel(on){
  editing=on;$('hud').classList.toggle('editing',on)
  $('lab').hidden=!on;$('code').setAttribute('aria-expanded',on)
  if(on){endIntro();tab(active)}
}
function tab(i){
  active=i;document.querySelectorAll('[data-tab]').forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
  $('param').textContent=['挥手幅度','风力','星光粒子'][i]
  $('tweak').value=Math.round(100*prefs[i])
  $('caption').textContent=[
    '肩膀带动手肘，手掌跟着前臂移动。调整角度，看看米果怎样挥手。',
    '草叶越靠近尖端，随风摆动的幅度越大。根部始终贴着地面。',
    '星光从掌心升起。调整粒子数量，重新施法时光点也会随之变化。'
  ][i]
  const locations=[[1,'left.rotation.z='],[0,'p.x+=wind*h*t*t'],[3,'g.instanceCount=580']]
  const [file,q]=locations[i],text=SKETCH[file].split('\n'),n=text.findIndex(l=>l.includes(q))
  $('excerpt').textContent='// '+['miguo.js','meadow.js','spell.js'][i]+'  ·  L'+(n+1)+'\n'+text.slice(n,n+(i===0?2:1)).map(s=>s.trim()).join('\n')
  values()
}
function values(){
  prefs[active]=+$('tweak').value/100
  document.querySelector('output').value=[Math.round(100*prefs[0])+'%',(2*prefs[1]).toFixed(2)+' ×',Math.round(prefs[2]*470)+' 颗'][active]
}
$('tweak').oninput=values
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(+b.dataset.tab))
$('cast').onclick=replay
$('reset').onclick=()=>{panel(false);endIntro();reset();notify('已回到起点')}
$('close').onclick=()=>panel(false)
$('code').onclick=()=>panel(!editing)
function saveImage(filename,reply){
  canvas.toBlob(blob=>{
    if(!blob){reply('截图失败');return}
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),3000);reply('已拍下当前画面')
  })
}
$('photo').onclick=()=>{live(clock,age,0);saveImage('米果与风之原野.png',notify)}
if(!document.fullscreenEnabled)$('full').hidden=true
$('full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('浏览器未开启全屏')}
}
document.onfullscreenchange=()=>{const label=document.fullscreenElement?'退出全屏':'全屏';$('full').title=label;$('full').setAttribute('aria-label',label)}
const screening=player({canvas,film,restore:movie.restore,params,save:saveImage,fullscreen:()=>$('full').onclick(),
  free(){
    reset();age=9;cinema=false;editBlend=0;panel(false);hello=-30
    live(clock,age,0)
  }
})
$('movie').onclick=()=>{panel(false);keys.clear();screening.start(0)}
const pointers=new Map()
let dragged=false,pinch=0,down
function distance(){const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{
  if(screening.active)return
  canvas.setPointerCapture(e.pointerId)
  const p={x:e.clientX,y:e.clientY}
  pointers.set(e.pointerId,p)
  if(pointers.size===1){down=p;dragged=false}
  if(pointers.size===2){pinch=distance();dragged=true}
}
canvas.onpointermove=e=>{
  if(screening.active)return
  const old=pointers.get(e.pointerId)
  if(!old)return
  const x=e.clientX,y=e.clientY
  pointers.set(e.pointerId,{x,y})
  if(Math.hypot(x-down.x,y-down.y)>4)dragged=true
  if(!dragged)return
  endIntro()
  if(pointers.size===2){
    const next=distance()
    if(next&&pinch)dist=clamp(dist*pinch/next,2.28,9.2)
    pinch=next
  }else{
    angle-=(x-old.x)*.007;elevation=clamp(elevation+(y-old.y)*.004,-.105,.64)
  }
}
canvas.onpointerup=e=>{
  if(screening.active)return
  pointers.delete(e.pointerId)
  if(!dragged){if(cinema)cinema=false;else greet()}
}
canvas.onpointercancel=e=>pointers.delete(e.pointerId)
canvas.onwheel=e=>{if(screening.active)return;e.preventDefault();endIntro();dist=clamp(dist*Math.exp(e.deltaY*.0011),2.28,9.2)}
addEventListener('keydown',e=>{
  if(screening.shortcut(e)||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.code==='Escape'){cinema=false;panel(false)}
  if(e.code==='KeyH'&&e.target.tagName==='INPUT'){e.target.blur();cinema=!cinema;return}
  if(e.target.tagName==='INPUT')return
  if(e.code==='Space'&&e.target.tagName==='BUTTON')return
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)replay()}
  if(e.code==='KeyH'&&!e.repeat)cinema=!cinema
  if(e.code==='KeyR'){endIntro();reset()}
  if(e.code==='KeyP')$('movie').click()
  if(e.code==='KeyC'&&!e.repeat)panel(!editing)
  if(/^(Key[WASD]|Arrow)/.test(e.code)){e.preventDefault();endIntro();keys.add(e.code)}
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>keys.clear())
$('loading').hidden=true
if(test){
  window.studio={film,screening,reel,pose,live,reset,read:()=>({x:origin.x,z:origin.z,angle,dist,age,editing,wind:uniforms.uWind.value,draws:renderer.info.render.calls})}
  live(8,8,0)
}else{
  if(params.has('free')){age=9;live(7,age,0)}else screening.init()
  requestAnimationFrame(frame)
}
}
boot().catch(unsupported)
