import {FRAMES,END,RATE,CHAPTERS,SHOTS,clamp} from './track.js'
const $=id=>document.getElementById(id)
const pad=n=>String(n).padStart(2,'0')
const format=(s,precise=false)=>{
  const ticks=precise?Math.round(s*100):Math.floor(s)*100
  return pad(Math.floor(ticks/6000))+':'+pad(Math.floor(ticks/100)%60)+(precise?'.'+pad(ticks%100):'')
}
const chapterIndex=(list,t)=>Math.max(0,list.findLastIndex(([a])=>Math.round(a*RATE)<=Math.floor(t*RATE+1e-6)))
const icons={
  pause:'<path d="M8 5V19 M16 5V19" stroke-width="4"/>',
  play:'<path fill="currentColor" d="M5 4v16l14-8z"/>',
  again:'<path d="M4 10a8 8 0 1 1 1.8 7.1M4 4v6h6"/>'
}
export function player({canvas,film,restore,free,save,params,fullscreen}){
  const ui=$('cinema'),audio=$('score'),slider=$('seek'),list=$('chapList')
  let on=false,playing=false,sound=false,rate=1,sec=0,lastFrame=-1,chapter=-1,frame=0
  let anchor=0,base=0,focused=false,mouseOnBar=false,fade,viewId,notice,dragging=false,resume=false
  const speeds=[1,1.5,2,.25,.5,.75]
  const buttons=CHAPTERS.map(([start,title,subtitle],i)=>{
    const button=document.createElement('button')
    button.dataset.chapter=String(i)
    button.innerHTML='<span class="chapterTime">'+pad(i+1)+'</span><span><b>'+title+'</b><small>'+subtitle+'</small></span><span class="chapterTime">'+format(start)+'</span>'
    button.onclick=()=>{menu(false);seek(start);play()}
    $('chapterItems').append(button)
    if(i){
      const tick=document.createElement('b');tick.style.left=start/END*100+'%'
      $('divisions').append(tick)
    }
    return button
  })
  function menu(isOpen){
    list.hidden=!isOpen;$('chapters').setAttribute('aria-expanded',String(isOpen));wake()
  }
  function toast(s){
    $('filmMessage').textContent=s;clearTimeout(notice)
    notice=setTimeout(()=>$('filmMessage').textContent='',1750);wake()
  }
  function button(){
    const btn=$('toggle'),done=frame===FRAMES-1
    const text=playing?'暂停':done?'重播':'播放'
    btn.setAttribute('aria-label',text);btn.title=text+'（空格）'
    btn.firstElementChild.innerHTML=icons[playing?'pause':done?'again':'play']
    ui.classList.toggle('playing',playing)
  }
  function tick(forced=false){
    frame=clamp(Math.floor(sec*RATE+1e-6),0,FRAMES-1)
    if(!forced&&frame===lastFrame)return
    film(frame/RATE);lastFrame=frame
    const t=frame/RATE,index=chapterIndex(CHAPTERS,t)
    if(index!==chapter){
      chapter=index
      $('sectionNo').textContent=pad(chapter+1);$('part').textContent=CHAPTERS[chapter][1]
      buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i===index)))
    }
    const what=SHOTS[chapterIndex(SHOTS,t)][1]
    $('elapsed').textContent=format(frame===FRAMES-1?END:t,true)
    $('counter').textContent=String(frame+1).padStart(4,'0')+' / '+FRAMES
    $('progress').style.width=100*frame/(FRAMES-1)+'%'
    slider.value=frame
    slider.setAttribute('aria-valuetext',format(t,true)+' '+what)
  }
  function recenter(){
    base=sec;anchor=performance.now()
    if(Number.isFinite(audio.duration)&&Math.abs(audio.currentTime-sec)>.006)audio.currentTime=sec
  }
  function enableSound(){
    if(!sound||!on||!playing)return
    audio.currentTime=sec;audio.playbackRate=rate
    audio.play().catch(()=>{
      if(!playing||!on||!sound)return
      mute(true);toast('原声尚未开启，请再次点击扬声器')
    })
  }
  function mute(state){
    sound=!state;audio.muted=state;$('sound').toggleAttribute('data-on',sound)
    const label=(sound?'关闭':'开启')+'原声'
    $('sound').setAttribute('aria-label',label);$('sound').title=label+'（M）'
    if(state){audio.pause();recenter()}else enableSound()
    wake()
  }
  function advance(now){
    if(!on||!playing)return
    if(sound&&audio.readyState>=2&&!audio.paused)sec=audio.currentTime
    else if(sound&&audio.ended)sec=END
    else sec=base+Math.max(0,now-anchor)*.001*rate
    sec=clamp(sec,0,END)
    tick()
    if(sec>=END-1e-7){pause();return}
    viewId=requestAnimationFrame(advance)
  }
  function play(){
    if(!on||playing)return
    if(frame===FRAMES-1){sec=0;tick()}
    playing=true;recenter();enableSound();button();wake()
    viewId=requestAnimationFrame(advance)
  }
  function pause(){
    playing=false;cancelAnimationFrame(viewId);audio.pause();button();wake()
  }
  function toggle(){
    if(!list.hidden){menu(false);return}
    playing?pause():play()
  }
  function seek(t){
    sec=clamp(t,0,(FRAMES-1)/RATE);tick();recenter();button();wake()
  }
  function step(n){
    pause();seek((frame+n)/RATE)
  }
  function faster(){
    rate=speeds[(speeds.indexOf(rate)+1)%speeds.length]
    audio.playbackRate=rate;recenter();$('speed').textContent=rate+'×';wake()
  }
  function wake(){
    document.body.classList.remove('hiddenControls')
    clearTimeout(fade)
    if(!on||!playing||dragging||!list.hidden||focused||mouseOnBar)return
    fade=setTimeout(()=>{
      if(!playing||!on||!list.hidden||dragging)return
      document.body.classList.add('hiddenControls')
    },1960)
  }
  function start(t=0,autoplay=true){
    on=true;lastFrame=-1;chapter=-1
    $('hud').hidden=true;ui.hidden=false
    document.body.classList.add('film')
    canvas.setAttribute('aria-label','米果与风之原野，按空格播放或暂停')
    menu(false);seek(t)
    if(autoplay)play();else pause()
  }
  function leave(){
    if(!on)return
    on=false;pause();menu(false);ui.hidden=true
    $('hud').hidden=false;document.body.classList.remove('film','hiddenControls')
    canvas.setAttribute('aria-label','风之原野，可拖动视角的三维草地')
    restore();free()
  }
  function shortcut(e){
    if(!on||e.altKey||e.ctrlKey||e.metaKey)return false
    if(e.code==='Space'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return true
    switch(e.code){
      case 'Space':case 'KeyK':if(!e.repeat)toggle();break
      case 'KeyM':mute(sound);break
      case 'KeyF':fullscreen();break
      case 'ArrowLeft':if(playing)seek(sec-2);else step(-1);break
      case 'ArrowRight':if(playing)seek(sec+2);else step(1);break
      case 'Comma':step(-1);break
      case 'Period':step(1);break
      case 'BracketLeft':case 'BracketRight':{
        const i=clamp(chapterIndex(SHOTS,frame/RATE)+(e.code==='BracketLeft'?-1:1),0,SHOTS.length-1)
        seek(Math.round(SHOTS[i][0]*RATE)/RATE);toast(pad(i+1)+'  '+SHOTS[i][1]);break
      }
      case 'Home':seek(0);break
      case 'End':pause();seek(END);break
      case 'KeyH':document.body.classList.toggle('hiddenControls');break
      case 'KeyR':seek(0);play();break
      case 'KeyC':menu(list.hidden);break
      case 'Escape':menu(false);break
      default:{
        if(/^Digit[1-8]$/.test(e.code)){seek(CHAPTERS[Number(e.code.at(-1))-1][0]);menu(false)}
        else return true
      }
    }
    e.preventDefault();return true
  }
  $('toggle').onclick=toggle
  $('sound').onclick=()=>mute(sound)
  $('chapters').onclick=()=>menu(list.hidden)
  $('free').onclick=leave
  $('speed').onclick=faster
  $('saveFrame').onclick=()=>{tick(true);save('米果与风之原野-'+String(frame+1).padStart(4,'0')+'.png',toast)}
  $('expand').hidden=!document.fullscreenEnabled
  $('expand').onclick=fullscreen
  $('previous').onclick=()=>step(-1)
  $('next').onclick=()=>step(1)
  slider.onpointerdown=e=>{
    dragging=true;resume=playing;pause();slider.setPointerCapture(e.pointerId);wake()
  }
  slider.onlostpointercapture=()=>{
    dragging=false
    if(on&&resume)play()
    wake()
  }
  slider.oninput=()=>{seek(Number(slider.value)/RATE)}
  const hint=$('tip')
  slider.onpointermove=e=>{
    const box=slider.getBoundingClientRect(),x=clamp(e.clientX-box.left,0,box.width),t=x/box.width*END
    hint.hidden=false
    hint.textContent=format(t,true)+'  '+SHOTS[chapterIndex(SHOTS,t)][1]
    hint.style.left=clamp(x-hint.offsetWidth*.5,0,box.width-hint.offsetWidth)+'px'
  }
  slider.onpointerleave=()=>{hint.hidden=true}
  ui.addEventListener('pointerover',e=>{if(e.pointerType==='mouse'){mouseOnBar=true;wake()}})
  ui.addEventListener('pointerout',e=>{if(e.pointerType==='mouse'){mouseOnBar=false;wake()}})
  ui.addEventListener('focusin',e=>{focused=e.target.matches(':focus-visible');wake()})
  ui.addEventListener('focusout',()=>{focused=false;wake()})
  document.addEventListener('pointermove',e=>{if(on&&e.pointerType==='mouse')wake()},{passive:true})
  canvas.addEventListener('click',e=>{
    if(!on)return
    if(e.pointerType==='touch'&&document.body.classList.contains('hiddenControls')){wake();return}
    toggle()
  })
  document.addEventListener('visibilitychange',()=>{if(on&&playing&&document.hidden)pause()})
  window.addEventListener('resize',()=>{if(on)tick(true)})
  return {start,leave,shortcut,get active(){return on},get time(){return sec},get paused(){return !playing},
    init(){
      const stamp=Number(params.get('t')||0)
      start(Number.isFinite(stamp)?stamp:0,!params.has('pause')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
    }}
}
