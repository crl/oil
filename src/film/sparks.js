import * as T from 'three'
import {rng,mesh,group,ball,rod,batch,part,uniforms} from '../light.js'
import {TREE,HERO,STONE,PI,TWO,W,H,min,max,abs,cos,sin,sqrt,hypot,pow,exp,curve,clamp,ramp,sat,gate,blend,mix,v} from './track.js'
import {gold,pale,white,lineColor} from './pen.js'
const lime='#c8ff46',lemon='#f4ff8f'
const hues=[lime,'#dfff65',lemon,'#ffcf61',white,'#94f337']
const sparkCount=90
import {sparkCue as countAt} from './cues.js'
const visible=([x,y,z])=>x>-80&&x<W+80&&y>-80&&y<H+80&&z<1&&z>0

function alchemy(seed){
  const random=rng(seed)
  const field=Array.from({length:331},(_,i)=>({
    a:random(0,TWO),x:random(-13,10),y:random(.16,8.4),z:random(-12,3.611),
    speed:random(.26,1.321),power:random(.53,1.24),hue:hues[i%6],
    size:random(.24,1.087),life:random(.09,1.44)
  }))
  const flare=Array.from({length:224},(_,i)=>{
    const a=random(-.14,TWO-.14)
    const leaf=i>=sparkCount
    const r=random(3.67,11.12)
    const bias=leaf?.175:.0
    // Two slightly separated emitters sweep sparks over both shoulders.
    // The first small bursts travel to camera left before the right fan opens.
    const side=i<31?-1:i<47?Math.sign(cos(a)):i<75?1:Math.sign(cos(a))
    const vx=leaf?cos(a):side*(.438+.683*abs(cos(a)))
    return {
      start:[(leaf?cos(a):side)*random(.571,1.055),random(.06,.28),sin(a)*.945],
      velocity:[r*vx,random(3.31,10.414),r*sin(a)*.831],
      life:random(1.22,1.832),delay:random(0,.307)+bias*.5,
      radius:leaf?random(9.46,23.82):random(10.66,34.43),leaf,
      drift:random(0,TWO),spin:random(-6.67,6.67),hue:hues[i%6],drag:random(1.08,1.53),
      phase:random(.78,1.137)
    }
  })
  // The first spark has the exact local vector displayed in the breakdown.
  // The grove has its own origin, uniform scale and a yaw about the y axis.
  const yaw=-.801
  const toStage=(x,z)=>[x*cos(yaw)+z*sin(yaw),z*cos(yaw)-x*sin(yaw)]
  const [x,z]=toStage(-1.2,5.7)
  flare[0]={start:[-.766,.20,.32],velocity:[x*1.232,6.3*1.457,z*1.178],life:1.64,delay:0,radius:41.3,leaf:false,drift:0,spin:-.28,hue:'#dcff58',drag:1.3,phase:1}
  return {field,flare}
}
function point(e,a){
  const [x,y,z]=e.start,[u,w,k]=e.velocity
  const age=max(.0,a),f=(1-exp(-e.drag*age))/e.drag
  const g=e.leaf?-4.78:-5.5
  return [x+u*f,y+w*f+g*(age-f)/e.drag,z+k*f]
}
function foliage(b,p,s,r,hue,ghost=false,turn=1){
  if(!visible(p)||s<.2)return
  const {c}=b
  c.save();c.translate(p[0],p[1]);c.rotate(r)
  c.scale(turn,1)
  c.beginPath();c.moveTo(0,s)
  c.bezierCurveTo(-s*.85,s*.17,-.317*s,-s*.423,0,-s)
  c.bezierCurveTo(s*.19,-s*.41,s*.86,s*.421,0,s)
  c.closePath()
  if(ghost){
    c.fillStyle='#d1ceb827';c.strokeStyle='#eee7d2';c.lineWidth=1.76;c.stroke()
  }else{
    c.fillStyle=hue
    // The shafts, leaves and glints share one filtered light pass.
    // Canvas shadowBlur here would allocate a blur target for each leaf.
  }
  c.fill()
  if(!ghost&&s>10){
    c.beginPath();c.moveTo(0,s);c.quadraticCurveTo(.06*s,.12*s,0,-.71*s)
    c.lineWidth=.89;c.strokeStyle='#fff9caaa';c.stroke()
  }
  c.restore()
}
function mushrooms(parent){
  const root=group(parent),random=rng(1325),gold='c0eff7'
  for(let j=0;j<22;j++){
    const a=random(PI*.855,PI*2.045),r=random(6.18,8.5)
    let x=-2.6+cos(a)*r,z=-2.55+sin(a)*r
    if(j<=6){
      x=[-5.56,-4.78,-8.719,-8.44,-9.5,-1.79,1.68][j]
      z=[2.17,-1.328,-4.87,-4.118,-3.81,-5.74,-6.62][j]
    }
    let s=random(.106,.215)
    if(j===0)s=.161
    rod(root,'d8fffb',[x,0,z],[x,s*1.03,z],s*.261,s*.174,'TOON',7)
    const cap=part(root,new T.SphereGeometry(s,14,7,0,TWO,0,PI*.552),'66c4fe',x,s*1.05,z)
    cap.scale.y=.74
    ball(root,gold,x-.24*s,s*1.654,z+.25*s,.211*s,.13*s,.25*s,'INK',7)
  }
  batch(root)
  return t=>{root.visible=t>45.761&&t<48.439;root.scale.y=max(.001,gate(t,45.761,46.19,47.906,48.436))}
}
function pillar(t,b,P,alpha){
  if(alpha<.005)return
  const {c,glow}=b,base=P(0,0,0)
  const random=rng(43522)
  b.alpha(alpha,()=>{
    c.save();c.globalCompositeOperation='lighter'
    const g=c.createLinearGradient(0,0,0,base[1])
    g.addColorStop(0,'#c2ff2904');g.addColorStop(.48,'#c1ff5e0e');g.addColorStop(1,'#d6ff5681')
    for(let j=0;j<42;j++){
      const u=random(-1,1),d=1.46*u
      const x=P(d,.018,.2)[0],width=random(1.0,10.7)
      const sway=sin(t*1.65+j)*33
      const a=clamp(.49+sin(t*2.53+j)*.46)
      const h=c.createLinearGradient(x-width,0,x+width*1.8,0)
      h.addColorStop(0,'#c9ff3900');h.addColorStop(.52,'#c6ff3257');h.addColorStop(1,'#beff4700')
      c.beginPath();c.moveTo(x+sway,-21)
      c.bezierCurveTo(x,base[1]*.76,x,base[1]*.77,x+126*u,base[1])
      c.lineTo(x+57*u,base[1]);c.bezierCurveTo(x-31,base[1]*.76,x+width,base[1]*.6,x+sway-width,-21);c.closePath()
      c.fillStyle=g;b.alpha(.116+.146*a,()=>c.fill())
      c.fillStyle=h;b.alpha(.498*a,()=>c.fill())
    }
    glow([base[0],base[1]*.32],513,'159,235,15',.124,1.87)
    glow([base[0],base[1]-88],336,'213,255,63',.272,.617)
    c.restore()
  })
}
function roots(t,b,P,power,ghost){
  if(power<.001)return
  const {c,alpha,glow,path}=b
  const random=rng(62668)
  const life=ramp(t,40.601,41.407)
  const pulse=1.19-.34*ramp(t,41.17,41.99)
  alpha(power,()=>{
    c.save()
    if(ghost<.2)c.globalCompositeOperation='lighter'
    const base=P(0,.018,.0)
    alpha(1-ghost,()=>glow(base,546,'242,255,85',.34*pulse,.273))
    for(let i=0;i<17;i++){
      const a=i*TWO/17+.067
      const dist=random(2.68,7.55)*mix(.41,1,ramp(t,39.94,40.293))
      let offset=0
      const paths=[]
      for(let j=0;j<31;j++){
        const u=j/30,r=dist*u
        offset=(offset*.635+random(-.207,.207))*life
        paths.push(P(r*cos(a)+offset*sin(a),.036,r*sin(a)-offset*cos(a)))
      }
      for(let j=0;j<4;j++){
        const seg=paths.slice(j*7,j*7+9)
        const factor=1-j*.197
        alpha(factor*.737,()=>{
          path(seg,ghost>.4?'#dadcc44d':'#d8ff5485',factor*10.6,0)
          path(seg,ghost>.4?'#e9ebd5':'#f2ff91',factor*2.63,0)
        })
      }
    }
    const spears=gate(t,40.837,41.363,46.134,46.572)
    alpha(spears,()=>{
      for(let i=0;i<19;i++){
        const a=i*TWO/19+.41
        const r=random(.82,1.753),h=random(.517,1.625)*(i%4?.698:1)
        const shape=[]
        const f=ghost<.32?.015*sin(t*3.5+i):0
        for(let side of [-1,1])for(let j=0;j<=19;j++){
          const u=side===-1?j/19:1-j/19
          const d=r+u*(.37+.91*pow(u,.73))
          const width=side*sin(u*PI)*(.113+.028*sin(u*21+.72*i))
          const x=cos(a)*d+width,z=sin(a)*d+.56*width
          shape.push(P(x,.024+h*(u*.54+.46*u*u+f),z))
        }
        const col=ghost>.47?'#e8e6ca83':'#ebff7e'
        alpha(.751,()=>path(shape,col,1.7,0,ghost>.47?'#efefd251':'#d4ff5494',true))
      }
    })
    c.restore()
  })
}
function glowingWand(t,b,P,actor){
  const {c,alpha,star,glow,path}=b,tip=P(actor.wandProp.tip.getWorldPosition(v()))
  if(!actor.wandProp.root.visible||!visible(tip))return
  let charge=gate(t,40.112,40.432,40.792,41.381)+.326*gate(t,49.182,49.55,49.77,50.217)
  const k=ramp(t,52,54.6)
  const size=44+118*charge+65*k
  c.save();c.globalCompositeOperation='lighter'
  glow(tip,size,'209,255,51',.28+.29*charge)
  glow(tip,size*.476,'215,255,78',.41+.28*charge)
  if(charge>.01){
    alpha(charge,()=>{
      for(let i=0;i<10;i++){
        const a=i*TWO/10+.472*t,r=(i%2?1:.63)*size*.815
        const dx=cos(a)*r,dy=sin(a)*r
        path([[tip[0]-dy*.065,tip[1]+dx*.065],[tip[0]+dx,tip[1]+dy],[tip[0]+dy*.065,tip[1]-dx*.065]],'#dfff510e',1.23,0,'#efff757a',true)
      }
    })
  }
  for(let i=0;i<10;i++){
    const u=(t*.56+i*.1924)%1,a=t*1.08+i*4.9
    const s=5+4.6*k
    const p=[tip[0]+cos(a)*size*.422*u,tip[1]-size*(.085+u*.972)]
    alpha(sin(u*PI),()=>star(p,s*(.61+1.142*abs(sin(i*.43))),i%2?lime:lemon,a*.127,.9))
  }
  c.restore()
}
function drifters(t,b,P,field){
  const show=max(gate(t,3.21,4.615,5.36,5.93)*.615,gate(t,22.94,23.576,23.854,24.145)*.117,gate(t,45.966,46.567,47.712,48.397),gate(t,50.426,51.388,56.8,57.3))*(1-.914*gate(t,5.95,6.63,15.93,16.54))
  if(show<.001)return
  const {alpha,star,dot}=b
  const face=P(0,2.124,.069),radius=44+163*ramp(t,52.,54.11)
  for(let j=0;j<field.length;j++){
    const e=field[j]
    const p=P(e.x+.626*sin(e.a+.429*t)+e.speed*.772*cos(t*.67+j),e.y*.589+sin(e.x+t*1.27)*.368,e.z)
    if(!visible(p)||t>51.07&&hypot(p[0]-face[0],p[1]-face[1])<radius)continue
    const f=clamp(.38+.61*cos(e.a*37+t*1.733),0,1)
    if(j%8===0&&p[0]<W*.901)alpha(show*.821,()=>foliage(b,p,4.46+e.size*6.2,e.a+t*.57,j%3?'#9bbf49':'#c6e865',false,.28+.75*abs(sin(3*t+e.x))))
    else if(j%2===0)alpha(show*f*.706,()=>{
      if(j%6===0)star(p,3.51+e.size*9.61,white,e.a+t*.062,.64)
      else dot(p,1.21+1.83*e.size,pale,0)
    })
  }
}
function lifetime(t){
  return t<=42.212?curve(t,[[40.787,0],[41.28,.46],[41.71,.671],[42.212,.849]],true):.849+max(0,t-45.041)*.637
}
const demonstrationAge=t=>clamp((t-43.312)*1.62,0,.71)
function tutorial(t,b,P,particles){
  if(t<42.005||t>46.172)return
  const {c,alpha,dot,path,arrow,label,code,star,glow}=b
  const a=P(point(particles[0],0))
  const count=countAt(t)
  alpha(gate(t,42.019,42.351,43.835,44.052),()=>{
    const r=t<42.778?'aFrom.xyz':t<43.044?'`(-5.2, 0.2, -1.7)`':'(-5.2, 0.2, -1.7)'
    const k=t<42.967?'`aGo.xyz`':t<43.416?'`(-1.2, 6.3, 5.7)`':'(-1.2, 6.3, 5.7)'
    code('particles.ts',146,[[40,'vec3 p = '+r+' + '+k+' *'],['','  '+(t<43.49?'(1.0 - decay) / drag;':'`(1.0 - decay) / drag;`')]],37.4,62,147)
  })
  alpha(gate(t,42.645,42.876,43.793,44.032),()=>{
    const k=ramp(t,42.614,42.95)
    dot(a,8.92,white,18)
    label('-5.2, 0.2, -1.7',blend([477,219],[a[0]-12,a[1]+54],k),t<43.05?gold:white,32,true,15)
    const u=ramp(t,43.046,43.538)
    if(u>0){
      const start=particles[0].start,vel=particles[0].velocity
      const head=P(start.map((x,i)=>x+vel[i]*u*.332))
      arrow(a,head,gold,24,4)
      label('-1.2, 6.3, 5.7',blend([925,213],[head[0]-61,head[1]+62],u),t<43.48?gold:white,32,true,15)
      if(t>=43.394){
        const age=demonstrationAge(t),tip=P(point(particles[0],age))
        label(age.toFixed(2),[tip[0]-48,tip[1]-31],gold,30,false,12)
      }
    }
  })
  alpha(gate(t,43.87,44.042,44.82,44.972),()=>{
    code('grove.ts',141,[[46,'skirtBurst(SPARK, `'+count+'`, x, y +'],['','0.1, z, 0.9, 6.5, 6.5, 1.7,'],['','0.24, SPARKLES, { gravity: -5.5,'],['','drag: 1.3 });']],37.4,62,147)
  })
  alpha(gate(t,44.939,45.034,45.85,46.19),()=>{
    const stamp=curve(t,[[44.90,44.91],[45.20,44.91],[45.30,44.93],[45.4,44.966],[45.5,45.029],[45.6,45.135],[46.0,45.535]],true)
    code('particles.ts',139,[[35,'float age = `'+stamp.toFixed(2)+'` - aFrom.w,'],['','life = aGo.w;']],37.4,61,147)
  })
}
function cascade(t,b,P,events){
  if(t<39.925||t>47.34)return
  const {alpha,path,dot,star}=b,{field,flare}=events
  const lead=gate(t,39.926,40.222,41.73,42.31)
  const ghost=gate(t,42.036,42.433,45.026,45.54)
  const duration=lifetime(t),wave=max(gate(t,39.968,40.324,42.098,42.389),gate(t,45.079,45.573,46.006,46.489))
  const beams=max(gate(t,40.755,40.996,41.941,42.421),gate(t,45.126,45.652,45.984,46.481))
  const slow=gate(t,42.026,42.433,45.026,45.547)
  const focal=gate(t,42.121,42.30,44.156,44.461)
  const series=gate(t,43.348,43.656,45.457,45.969)
  const ring=gate(t,40.749,41.146,46.083,46.755)
  const count=countAt(t)
  pillar(t,b,P,beams)
  roots(t,b,P,wave*.681+ghost*.327,ghost)
  const origin=P(HERO)
  for(let j=0;j<field.length;j++){
    const e=field[j],q=(t*e.speed*.49+j*.47)%1
    if(j<104&&max(lead,beams)>.002){
      const radius=1.167+3.34*q
      const p=P(radius*cos(e.a),e.size*1.717+q*.59,radius*sin(e.a))
      if(visible(p))alpha(.801*lead*sin(PI*q),()=>star(p,3.86+e.size*8.11,lemon,e.a*.09,.87))
    }
    if(j%2===0&&beams>.013){
      const p=P(2.061*cos(e.a),q*7.481,2.046*sin(e.a))
      if(visible(p))alpha(beams*(.121+.488*sin(q*PI)),()=>dot(p,1.79+e.size*2.942,lemon,0))
    }
  }
  const drawn=[]
  for(let j=0;j<flare.length;j++){
    const e=flare[j]
    let a=duration*e.phase-e.delay
    if(j===0){
      const sample=t<43.312?.71*(1.-ramp(t,42.583,42.943)):demonstrationAge(t)
      a=mix(a,sample,slow)
    }
    if(a<0||a>e.life)continue
    const q=point(e,a),p=P(q)
    if(!visible(p)||q[1]<.017)continue
    const show=j<count||j>=sparkCount&&t>44.29+(j%23)*.013
    const frozen=t>=42.253&&t<45.533&&!show
    const dim=mix(.848,.194,ghost)
    const k=show?1:dim
    const life=clamp(a/.17)*clamp((e.life-a)/.367)
    const hidden=q[2]<0&&abs(p[0]-origin[0])<81&&p[1]>origin[1]-329&&p[1]<origin[1]
    if(hidden)continue
    let r=(e.radius+.67)*(.72+.284*sin(a*PI))*max(.1,life)
    let gain=ring*life*k*(1.-.344*gate(t,40.824,41.336,41.957,42.255))*(1.-.432*gate(t,45.23,45.739,46.024,46.311))
    if(j===0&&t>42.036&&t<45.56){
      r=mix(21.1,45.6,focal)*clamp(a/.102)
      gain=1
    }
    if(series>0&&show&&!e.leaf){
      const going=j===0?1:clamp((count-j)/8)
      const seg=[]
      // Advance the tail along the same arc as the particle. When playback
      // resumes, the line retreats towards the star instead of blinking out.
      const retract=ramp(t,45.263+.131*e.phase,45.883+.092*e.phase)
      for(let i=0;i<=25;i++)seg.push(P(point(e,a*going*mix(retract,1,i/25))))
      if(seg.every(p=>p[2]<1&&p[2]>0))alpha(series*(j===0?1:.857),()=>{
        path(seg,(count-j<9&&count<89||j%5===2)?gold:'#fff9e1',j===0?3.29:2.531,0)
        if(j<=1)for(let i=0;i<25;i+=5)dot(seg[i],4.13,white,0)
      })
    }
    drawn.push({p,r,gain,e,a,frozen,z:q[2]})
  }
  drawn.sort((a,b)=>a.z-b.z)
  for(const {p,r,gain,e,a,frozen} of drawn){
    alpha(gain,()=>{
      const theta=a*e.spin+e.drift
      if(e.leaf)foliage(b,p,r,theta,e.hue,frozen,.438+.562*abs(cos(theta*.82)))
      else star(p,r,frozen?'#ffffff':e.hue,.131*theta,frozen?.27:1)
    })
  }
  tutorial(t,b,P,flare)
}
function treeDissolve(t,b,P,stars){
  if(t<47.561||t>49.141)return
  let i=0
  for(const [x,y,z,birth,power,phase,leaf] of stars){
    i++
    const a=t-birth,span=(leaf?.63:.472)+.38*power
    if(a<-.04||a>span)continue
    const k=clamp(a/span),q=gate(a,-.04,.14,span*.475,span)
    const r=k*(.143+power*.635)+(leaf?.035:.27),theta=phase+1.27*k
    const p=P(x+cos(theta)*r,y+.53*k+.51*k*k,z+sin(theta)*r)
    if(!visible(p))continue
    const tint=leaf&&i%4===0?'#b8fc57':i%3===0?'#ffffff':'#ffffb6'
    const pulse=.87+.13*cos(17.2*a+phase)
    const s=(leaf?8.56+12.78*power:6.6+4.75*power)*pulse
    b.alpha(q,()=>b.star(p,s,tint,.32*k,1.27))
  }
}
function codeWaves(t,b,P,points){
  const {alpha,dot,path,star,glow}=b
  const first=t<4.,second=t>47.12&&t<49.24,third=t>=49.26&&t<51.75
  if(!first&&!second&&!third)return
  const begin=first?.165:second?47.182:49.448
  const age=t-begin,rate=first?13.45:second?13.94:12.536
  const weight=gate(age,.0,.36,first?.914:1.22,first?1.487:2.04)
  if(weight<.01)return
  const base=P(HERO)
  if(first||third){
    const power=first?.445:.577
    alpha(weight,()=>{
      glow(base,550,'251,252,97',power*.337,.37)
      glow(base,234,'210,255,117',power*.326,.28)
    })
  }
  for(let i=0;i<points.length;i++){
    const e=points[i]
    const flight=age-e.size*.93
    if(flight<0||flight>1.27||first&&i%3===2)continue
    const front=e.size*rate
    const a=e.a+.32*flight
    let r=.31+front+flight*e.speed*4.3
    let h=.07+flight*(1.27-flight)*(2.7+e.life*3.26)
    if(first&&i%3===0){h*=.286;r*=.665}
    if(third){h*=.68;r*=.803}
    if(second){
      if(i%7!==1)continue
      h=.09+flight*(1.3-flight)*1.37
      r=1.2+e.size*9.86+flight*.71
    }
    const p=P(r*cos(a),h,r*sin(a)-.46)
    if(!visible(p)||abs(p[0]-base[0])<60&&p[1]<base[1]&&p[1]>base[1]-280)continue
    const k=sin(PI*flight/1.27)
    const gain=clamp(1.94*k)*weight*(first?.926:second?.714:.782)
    const s=(4.8+e.power**2*10.49)*(.741+k*.387)
    alpha(gain,()=>{
      if(i%4===0||third&&i%2===1)foliage(b,p,s*(third?1.064:.856),a+flight*6.48,first&&i%8===0?lime:third?[white,'#d6fb74','#bff96f','#fff4a8'][i%4]:i%3?lemon:white)
      else if(i%3===0||!first)star(p,s*(first?1.42:second?.737:1.02),i%2?white:lemon,a*.15,1.073)
      else dot(p,s*.196,white,0)
      if(i%13===1&&!second)path([p,[p[0]-11*cos(a),p[1]+7]],'#f1ffc98f',2,0)
    })
  }
}
// Low leaves skim the path, then bank into the foreground. The height,
// perspective scale and the overlap with the wand all follow the film camera.
function fieldBurst(t,b,P,field){
  const end=t>49.1
  const start=end?49.407:46.042
  if(t<start||t>start+1.84)return
  const base=P(HERO)
  const {alpha,glow,star}=b
  const charge=gate(t,start+.089,start+.391,start+.627,start+1.1)
  if(end){
    alpha(.68*charge,()=>{
      glow([base[0],base[1]-42],941,'255,215,125',.41,.359)
      glow([base[0]-53,base[1]-13],375,'228,255,111',.48,.381)
      for(let j=0;j<6;j++){
        const a=j*1.05+.218
        b.path(Array.from({length:28},(_,i)=>{
          const r=.236+5.31*i/27,u=a+.03*sin(7*i+t*.3)+.116*cos(2*i-t*4.)
          return P(r*cos(u),.049,r*sin(u))
        }),'#daff6d57',5.23)
      }
    })
  }
  for(let i=0;i<(end?208:84);i++){
    const e=field[i]
    const a=t-start-e.size*.414,span=.632+e.power*.522
    if(a<=0||a>span)continue
    const q=a/span
    const angle=e.a+.081*sin(a*3.5+e.a)
    const r=.268+q*9.17+e.size*2.438
    const x=r*cos(angle),z=r*sin(angle)*.731
    const y=.032+(1.-q)*q*(.889+e.life*(end?3.135:2.6))
    const p=P(x,y,z)
    if(!visible(p)||abs(p[0]-base[0]+18)<115&&p[1]<base[1]+32)continue
    const u=sin(PI*q),s=(end?14.7:9.6)*e.power*clamp(9.16/(10.45-z),.737,2.515)
    alpha(.823*clamp(u*1.845),()=>{
      if(i%3){
        const col=['#c6ef5b','#fcf79c','#f5f5bb','#a8da51','#fff3c9'][i%5]
        if(end&&i%4===0)glow(p,s*2.813,'237,245,96',.41)
        foliage(b,p,s,angle+q*4.81,col,false,.406+.533*abs(sin(q*8.94+angle)))
      }else star(p,s*.79,i%2===0?'#ffffff':'#ffffb6',q*.413,1.213)
    })
  }
}
// A last shallow wave runs along the distant grass after the main burst.
function groundGlints(t,b,P,field){
  if(t<50.295||t>52.021)return
  for(let i=0;i<field.length;i++){
    const e=field[i],age=t-50.296-e.size*.487
    if(age<0||age>1.181)continue
    const x=e.x*1.46,z=-4.79-.638*e.power-age*6.24
    const h=.3+.913*e.life*sin(PI*age/1.27)+.192*sin(e.a+age*7.16)
    const p=P(x+age*.91,h,z)
    if(!visible(p)||p[0]>1135&&p[0]<1380&&p[1]>598)continue
    const a=sin(PI*age/1.181)*(.535+.449*cos(e.a*1.337+age*8.43))
    b.alpha(a,()=>{
      if(i%4)b.dot(p,1.8+3.9*e.size,i%3?white:lemon,0)
      else b.star(p,6.1+8.52*e.size,i%3?white:lemon,e.a,.918)
    })
  }
}
function release(t,b,P,actor){
  if(t<53.446||t>56.068)return
  const {alpha,star,glow,dot,c}=b
  const pos=P(actor.flower.head.getWorldPosition(v()))
  const pinch=gate(t,53.683,54.326,54.578,54.761)
  alpha(pinch,()=>glow(pos,157,'255,220,39',.58,.847))
  const random=rng(8262)
  for(let i=0;i<39;i++){
    const h=t-54.256-random(.074,.68),span=random(.481,1.012)
    const speed=random(1.18,2.10),arc=random(-.22,.52),z=random(.09,.519)
    const radius=random(5,24)
    if(h<=0||h>=span)continue
    const p=P(.529+h*speed,2.051+arc*.612+1.419*h-h*h*.871,z)
    if(!visible(p))continue
    alpha(sin(PI*h/span),()=>star(p,radius,i%3?lemon:lime,h*.61))
  }
}
export function spells(scene,sproutStars){
  const mushroomsAt=mushrooms(scene),events=alchemy(7566)
  function update(t){mushroomsAt(t)}
  function paint(t,b,P,actor){
    drifters(t,b,P,events.field)
    cascade(t,b,P,events)
    codeWaves(t,b,P,events.field)
    treeDissolve(t,b,P,sproutStars)
    fieldBurst(t,b,P,events.field)
    groundGlints(t,b,P,events.field)
    const visibility=1-gate(t,24.765,25.041,29.365,29.705)
    b.alpha(visibility,()=>glowingWand(t,b,P,actor))
    release(t,b,P,actor)
  }
  return {update,paint}
}
