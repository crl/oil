import * as T from 'three'
import {rng,texture,mesh,rgb} from '../light.js'
import {v,LAWN,TREE,TWO,PI,cos,sin,sqrt,hypot,ramp,sat,gate,min,max,mix,blend,clamp,abs,pow,curve} from './track.js'
import {art,geom,unbound,field,heightAt,road,tuftTotal,lab} from './world.js'
import {white,pale,gold,lineColor} from './pen.js'

function meadowBlades(scene){
  const random=rng(421021)
  const pos=[],idx=[],anchor=[],attrs=[]
  // A 3-segment strip per blade, spread at the golden angle.
  for(let j=0;j<5;j++){
    const k=pos.length/3
    for(let [s,t] of [[-1,0],[1,0],[-.86,.33],[.86,.33],[-.54,.67],[.54,.67],[0,1]])pos.push(s,t,j)
    idx.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4,k+3,k+5,k+4,k+4,k+5,k+6)
  }
  const roots=[]
  function add(x,z,size,zone){
    const d=road(x,z),dist=hypot(x-LAWN[0],z-LAWN[2])
    if(d<random(-.31,.04)||(dist<.17)||(x<-7.55&&z>.27&&z<1.92&&x>-8.97))return
    const verge=clamp(1-abs(z+3.524+.061*x)*.943)*ramp(x,-4.2,-2.94)
    const high=(size+.174*verge)*random(.69,1.42)*min(1.,.68+d*1.37)*(.84+.157*sin(x*2.02-z*2.3))
    const base=heightAt(x,z)
    roots.push({dist,zone,root:[x,base-.012,z,high],info:[random(0,TWO),random(),random(),dist]})
  }
  for(let i=-49;i<50;i++)for(let j=-49;j<50;j++){
    const x=LAWN[0]+(i+random(-.48,.48))*.213,z=LAWN[2]+(j+random(-.48,.48))*.213
    if(hypot(i,j)<55)add(x,z,.282,0)
  }
  for(let i=0;i<38450;i++){
    let r=11.2+random(0,36.5),a=random(-1.46,1.61)
    const x=LAWN[0]+r*sin(a),z=LAWN[2]-r*cos(a)
    add(x,z,.325*(1+r*.010),1)
  }
  // Use uniform area sampling, otherwise the centre of the zoom becomes
  // a solid bright tuft and the placement grid disappears under it.
  let local=roots.filter(e=>e.dist<=11.29).length
  for(let j=0;j<44000&&local<11000;j++){
    const a=random(0,TWO),r=sqrt(random(.0008,1))*11.22,n=roots.length
    add(LAWN[0]+r*cos(a),LAWN[2]+r*sin(a),.251,0)
    if(roots.length>n)local++
  }
  // Stagger the expanding front once, keeping every root planted even as the camera pulls away.
  for(const e of roots)e.order=e.dist<=11.29?e.dist*(.322+.678*e.info[1]):e.dist
  roots.sort((a,b)=>a.order-b.order)
  let nearby=0
  for(const e of roots){
    anchor.push(...e.root);attrs.push(...e.info)
    if(e.dist<=11.29)nearby++
  }
  const g=geom({position:[pos,3],base:[anchor,4,true],spec:[attrs,4,true]},idx,true)
  const total=g.instanceCount
  if(nearby<11000)throw new Error("近景草丛未生成完毕")
  const mesh=unbound(scene,g,art(field+`
    attribute vec4 base,spec;uniform float uNear;
    varying vec3 col;
    void main(){
      vec3 p=base.xyz;
      float a=position.z*2.39996+spec.x,t=position.y,s=position.x,time=uPhase;
      p.y*=smoothstep(3.07,3.624,uPhase)*relief();
      float state=smoothstep(1.486,2.359,time)*max(1.-smoothstep(24.22,24.443,time),smoothstep(48.37,49.30,time));
      float seed=fract(spec.y+.389*position.z);
      float macro=smoothstep(16.51,17.03,time)*(1.-smoothstep(22.51,23.05,time));
      float live=smoothstep(17.172,17.37,time)*(1.-smoothstep(22.32,22.44,time));
      float push=smoothstep(22.559,22.748,time)*(1.-smoothstep(22.782,23.081,time));
      float reach=1.+.702*push;
      float y=base.w*(.70+.58*seed)*state*(1.+.875*push);
      float newField=smoothstep(1.247,1.962,time)*(1.-smoothstep(4.229,5.924,time));
      float view=wideShot(),wave=noise2(base.xz*.806);
      float patchy=smoothstep(.344,.594,wave+.139*spec.y);
      float outer=smoothstep(15.,24.,length(base.xz));
      float skirt=smoothstep(-10.3,-6.34,p.x)*smoothstep(1.034,2.631,p.z);
      float broad=max(view,(1.-smoothstep(16.339,17.081,time))*smoothstep(5.17,5.732,time));
      float kept=smoothstep(.573,.683,spec.z+.095*(wave-.38));
      float slim=1.-smoothstep(-.242,.871,base.z)*(1.-smoothstep(-7.55,-5.97,base.x));
      float nearVerge=smoothstep(-5.73,-3.627,base.z)*(1.-smoothstep(-2.24,-1.02,base.z))*smoothstep(-4.116,-2.089,p.x);
      float lawnWidth=mix(1.,1.973+.646*spec.y,broad)*(1.-broad*(1.-kept)*.645);
      // Broad clumps separated by visibly shorter grass rather than a
      // flat, close-mown silhouette. Leave the flowers in the light.
      y*=1.+newField*(.043+.216*patchy);
      y*=1.-view*(.352*(1.-patchy)+.331*outer+.188*skirt);
      y*=mix(1.,.086+.938*kept,broad);
      y*=1.+.317*view*smoothstep(.13,.82,seed)+.223*view*nearVerge;
      y*=mix(1.,.709+.291*slim,view);
      y*=1.-.786*view*smoothstep(.606,2.284,p.z)*(1.-smoothstep(-6.15,-5.327,p.x));
      y*=1.-broad*.126;
      y*=1.-.876*view*smoothstep(.815,2.543,p.z)*smoothstep(-7.32,-6.78,p.x);
      float rise=1.-smoothstep(16.36,17.034,time)*smoothstep(17.102,17.32,time)*(1.-smoothstep(22.35,22.48,time));
      y*=.86+.14*rise;
      vec2 radial=vec2(cos(a),sin(a));
      float gust=(sin(1.09*p.x-2.17*time+.66*p.z)+.53*sin(3.48*p.x+2.2*p.z-3.47*time))*.18;
      p.xz+=radial*((.031+.028*position.z*.49)*reach)+y*t*mix(t,1.,view*.783)*(radial*(.26+.31*spec.z)+vec2(gust+.156,.021));
      p.xz+=s*mix(vec2(-radial.y,radial.x),vec2(.94,.0),.44)*(.019+.012*seed)*reach*lawnWidth*(1.-.53*t*t)*(1.-.514*macro);
      p.y+=t*y;
      p.xz+=.018*t*vec2(sin(a*4.31+p.y),0.);
      float d=disk(base.xz);
      if(d>0.){gl_Position=vec4(2.,2.,2.,1.);return;}
      float cloud=noise2(base.xz*.49);
      float l=clamp(.18+.54*cloud+.32*spec.y+.147*seed,0.,1.);
      vec3 low=mix(vec3(.093,.274,.058),vec3(.285,.528,.117),l);
      vec3 high=mix(vec3(.466,.648,.139),vec3(.82,.956,.408),l);
      vec3 c=mix(low,high,smoothstep(-.095,1.08,t));
      c*=1.-.229*macro*(1.-t);
      float shadeLine=smoothstep(-4.1,-2.8,base.x)*(1.-smoothstep(.04,1.09,abs(base.z+3.524+.061*base.x)));
      c*=mix(vec3(1.),vec3(.643,.792,.728),shadeLine);
      float progress=smoothstep(22.4,22.53,time)*(1.-smoothstep(22.646,22.899,time));
      float front=1.-smoothstep(.0,.11,abs(spec.w*.088-uNear/11000.));
      c+=progress*(.622*front*vec3(.398,.328,.046)+vec3(.12,.089,.009))*t;
      c+=push*(.143*vec3(1.,1.,.365)+.395*front*vec3(.426,.264,.03))*t;
      c*=.915+.13*seed+.033*s+.028*sin(1.78*base.z-base.x);
      c+=vec3(.029,.031,.027)*newField*(.46+.54*cloud);
      c=mix(c,c*vec3(.929,.952,.918)+vec3(.101,.17,.007)*(t-.33)+vec3(.021,.035,.019),broad);
      c=mix(c,vec3(.246,.483,.202)+.217*cloud,view*outer*.806);
      c*=1.-view*.23*(1.-smoothstep(-8.,-3.926,p.z))*(1.-outer);
      c+=vec3(.021,.002,.017)*view*t*t;
      c+=vec3(.171,.163,.075)*smoothstep(24.018,24.183,time)*(1.-smoothstep(24.29,24.41,time));
      col=mix(wash(shade(c,p),p),vec3(.11765),live);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`varying vec3 col;void main(){gl_FragColor=vec4(col,1.);}`,{},{side:T.DoubleSide}))
  mesh.layers.enable(2)
  return t=>{
    mesh.visible=(t<24.45||t>48.35)&&!(t>17.356&&t<22.42)
    if(t>22.39&&t<23.3)g.instanceCount=max(0,min(nearby,tuftTotal(t)-(t<23.15?spots.length:1)))
    else if(t>5.92&&t<48.41)g.instanceCount=11000
    else g.instanceCount=total
  }
}

function blooms(scene){
  const random=rng(1627),pos=[],cols=[]
  const list=[
    [-6.98,-3.02,.9,0,49],[-4.51,-2.29,.91,1,45],[-2.09,-3.80,1.14,0,109],
    [-4.00,-3.66,.59,2,14],[-5.77,-3.29,.56,3,31],[-8.0,-2.37,.71,4,25],[-.72,-4.16,.74,3,24],
    [-2.29,-6.12,.69,4,36],[-6.49,-7.46,.94,3,46],[-8.22,-5.73,.71,1,47],[-10.6,-4.63,.71,0,52],
    [-9.17,.82,.46,0,12],[-6.67,.612,.37,4,18],[-6.80,1.5,.23,0,5]
  ]
  list.push([-1.46,-3.32,.479,0,24],[2.521,-3.611,.761,4,36],[-2.38,-3.14,.612,1,18])
  for(let i=0;i<140;i++)list.push([random(-30,22),random(-30,-8),random(.5,2.3),i%5,random(18,47)])
  // Clusters along the foreground lip of the trunk close-up.
  list.push([-8.592,-2.288,.663,0,37],[-7.264,-.819,.792,1,35],[-7.761,-1.23,.475,3,19],[-9.51,-3.814,.419,1,12],[-2.40,-2.866,.644,0,28])
  for(let [x,z,r,kind,n] of list){
    for(let i=0;i<n;i++){
      const a=random(0,TWO),d=sqrt(random())*r,u=x+d*cos(a),w=z+d*sin(a)
      if(road(u,w)<.14||hypot(u-LAWN[0],w-LAWN[2])<.58)continue
      const tint=rgb(['fffdf1','9fabe8','ed7245','f4d565','ffe4b4'][kind])
      const h=heightAt(u,w)+random(.213,.388)
      if(kind===2){
        for(let j=0;j<5;j++){
          pos.push(u+j*.010,h+.05*j,w,.115-.01*j)
          cols.push(...tint.toArray(),random(0,TWO))
        }
      }else{
        pos.push(u,h,w,random(.087,.153));cols.push(...tint.toArray(),random(.0,TWO))
      }
    }
  }
  const stamp=texture(128,(c,n)=>{
    c.translate(64,64);c.fillStyle='white'
    for(let j=0;j<10;j++){
      c.rotate(TWO/10);c.beginPath();c.ellipse(0,31,8.6,26,0,0,TWO);c.fill()
    }
    c.fillStyle='#ffb722';c.beginPath();c.arc(0,0,18,0,TWO);c.fill()
  })
  const o=unbound(scene,geom({position:[[-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3],site:[pos,4,true],palette:[cols,4,true]},[0,1,2,0,2,3],true),art(field+`
  attribute vec4 site,palette;
  varying vec2 st;varying vec3 tint;
  void main(){
    vec3 p=site.xyz;
    float a=palette.w+.18*sin(2.*uTime+site.x);
    float k=max(1.-smoothstep(24.027,24.262,uPhase),smoothstep(48.61,49.02,uPhase));
    k*=1.-smoothstep(16.344,16.87,uPhase)*(1.-smoothstep(22.835,23.147,uPhase));
    if(site.z< -8.)k*=.532+.392*noise2(site.xz*.86);
    p.y*=k*relief()*(1.+.019*wideShot());p.x+=.043*sin(p.x*2.+p.z*1.85-uTime*2.32);
    vec4 e=viewMatrix*vec4(p,1.);
    e.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*site.w*vec2(1.,.525+.37*abs(cos(a)))*k;
    if(disk(p.xz)>.0)e.z=3.;
    tint=wash(shade(mix(palette.rgb,vec3(.986,.968,.944),.174)*1.06,p),p)*(1.+.27*smoothstep(6.1,6.6,uPhase)*(1.-smoothstep(12.126,12.669,uPhase)));
    st=position.xy+.5;
    gl_Position=projectionMatrix*e;
  }`,`
    varying vec2 st;varying vec3 tint;uniform sampler2D bloom;
    void main(){
      vec4 c=texture2D(bloom,st);if(c.a<.36)discard;
      gl_FragColor=vec4(mix(tint,vec3(.959,.62,.09),1.-c.b),1.);
    }`,{bloom:{value:stamp}}))
  return t=>o.visible=t<16.89||t>22.827&&t<24.35||t>48.61
}

// Seven individual blades and their pale, unbent construction guides. Each
// root advances by the golden angle before settling into its final position.
const tips=[
 [.0338,-.0247,-.1323,.0362,.344,.0156],
 [.0709,-.1522,.1149,-.1426,.177,.014],
 [.128,-.0015,.1749,-.0259,.175,.0055],
 [-.0563,-.0557,-.1304,-.0679,.186,.0095],
 [.1989,-.1881,.3495,-.1747,.098,.0047],
 [.0302,.081,.1503,.0586,.283,.0213],
 [-.0252,-.211,-.0854,-.2062,.189,.0045]
]
const turns=[[18.206,18.79],[18.866,19.502],[19.605,19.938],[19.958,20.166],[20.167,20.345],[20.345,20.507],[20.51,20.681]]
const selection=t=>max(0,turns.findLastIndex(([start])=>start<=t))
const pivot=[.063,-.0594]
const turn=(j,t)=>ramp(t,...turns[j])
function rootAt(j,t){
  const u=turn(j,t),p=tips[j]
  if(!j)return p
  const prev=tips[j-1],a0=Math.atan2(prev[1]-pivot[1],prev[0]-pivot[0])
  const a1=Math.atan2(p[1]-pivot[1],p[0]-pivot[0])
  const a=mix(a0,a1+(a1<a0?TWO:0),u)
  const radius=point=>hypot(point[0]-pivot[0],point[1]-pivot[1])
  const r=mix(radius(prev),radius(p),u)
  return [pivot[0]+cos(a)*r,pivot[1]+sin(a)*r]
}
function shapeBlade(j,t,guide=false){
  const [originX,originZ,u,w,h,o]=tips[j]
  const [x,z]=guide?tips[j]:rootAt(j,t)
  const k=guide?1:turn(j,t)
  const bent=j===0&&!guide?ramp(t,18.419,18.736):1
  const launch=j===0||guide?0:sin(PI*k)
  const height=(h-.0425*(1-bent))*(1.+(j===5?.012:j===1?.811:j===2?.694:.371)*launch)*(!j||guide?1:.142+.858*ramp(k,0,.211))
  return (s,b)=>{
    const a=(u-originX)*b*b*bent+sin(t*3.16+j*.82)*.004*b*b-.004*b*(1-bent)
    const w0=o*(1.-.35*b-.65*b*b)*(j===0?.75:1)
    const fan=j===5?-.249*launch:-.072*launch*cos(TWO*k+.644)
    return [LAWN[0]+x+a+s*w0*(j===0?.319:.731)+fan*b*b,height*b,LAWN[2]+z+(w-originZ)*b*b*bent+s*w0*(j===0?-1.75:.764)+.021*launch*b]
  }
}
const macroSections=[0,1/3,2/3,1]
function solo(scene){
  const data=[],ids=[],positions=[],tints=[]
  // A translucent drawing of the complete tuft remains behind the working
  // blade. Keep the two surfaces separate during the bend and rotation.
  for(const ghost of [true,false])for(let j=0;j<tips.length;j++){
    const k=positions.length/3
    for(let i=0;i<10;i++)for(const side of [-1,0,1]){
      data.push(side,i/9,j)
      positions.push(0,0,0);tints.push(0,0,0)
      const h=k+i*3+side+1
      if(i>0&&side<1)ids.push(h-3,h-2,h,h-2,h+1,h)
    }
  }
  const g=geom({position:[positions,3],meta:[data,3],state:[tints,3]},ids)
  const paint=art(`
    attribute vec3 meta,state;varying vec3 info,paint;
    void main(){info=meta;paint=state;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
  `,`
    varying vec3 info,paint;
    void main(){
      if(paint.x<.002)discard;
      float t=info.y,s=info.x,j=info.z;
      float edge=smoothstep(.86,1.,abs(s));
      float panel=step(0.,s);
      vec3 low=vec3(.137,.311,.044),high=vec3(.879,.998,.446);
      float l=smoothstep(-.12,1.,t);
      vec3 col=mix(low,high,l);
      col+=.076*panel+.088*edge+.06*pow(max(.0,1.-abs(s)),6.);
      col*=.933+.088*cos(j*1.97);
      col=mix(col,vec3(.999,.761,.291)*(.834+.22*t)+.052*panel,paint.y);
      vec3 ghost=vec3(.178,.168,.174)+.143*edge+.032*panel;
      gl_FragColor=vec4(mix(col,ghost,paint.z),paint.x);
    }`,{},{side:T.DoubleSide,transparent:true,depthWrite:true})
  const guide=paint.clone();guide.depthWrite=false
  g.addGroup(0,ids.length/2,0);g.addGroup(ids.length/2,ids.length/2,1)
  const o=unbound(scene,g,[guide,paint])
  return t=>{
    o.visible=t>16.42&&t<23.59
    if(!o.visible)return
    let n=0
    const isolate=gate(t,17.651,17.824,20.661,20.832),which=selection(t)
    for(const ghost of [true,false])for(let j=0;j<tips.length;j++){
      const moving=turn(j,t),early=t<17.815
      const pos=shapeBlade(j,t,ghost||early)
      const highlight=j===0?gate(t,18.206,18.296,18.463,18.597):j===which?gate(t,turns[j][0],turns[j][0]+.046,turns[j][1],turns[j][1]+.054):0
      const grown=j===0?ramp(t,18.188,18.384):ramp(t,turns[j][0],turns[j][0]+.043)
      const fade=ghost?.72*isolate*(1-ramp(moving,.819,.999)):max(1-isolate,grown)
      for(let i=0;i<10;i++)for(const s of [-1,0,1]){
        g.attributes.position.setXYZ(n,...pos(s,i/9))
        const draw=!ghost&&!j&&isolate>.01&&t>17.895?1-ramp(i/9,grown*1.25-.254,grown*1.25):1
        g.attributes.state.setXYZ(n++,fade*draw,highlight,ghost?1:0)
      }
    }
    g.attributes.position.needsUpdate=true;g.attributes.state.needsUpdate=true
  }
}
const cell=.289
const spots=[[0,0,.50,.50,0],[1,0,.53,.33,.79],[-1,1,.10,.59,.02],[0,-4,.11,.09,.44],[1,1,.26,.48,.91],[-1,0,.29,.83,.16]]
function gridOrigin(x,y,u=.5,w=.5){
  // World positions fitted to the four intersections visible in the pan.
  // The local frame stays fixed while the next tuft flies into the cell.
  const i=x+u,j=y+w,k=Math.max(0,-j-2.3)
  return [-5.688+.243*i-.073*j-.013*k,.0011,-2.111+.05*i+.27*j-.064*k*k]
}
function adjacents(scene){
  const random=rng(33710)
  const order=Array.from({length:49},(_,j)=>[j%7-3,Math.floor(j/7)-3]).sort(([x,z],[a,b])=>hypot(x,z)-hypot(a,b))
  for(const [i,k] of order){
    if(!spots.some(([a,b])=>a===i&&b===k))spots.push([i,k,random(.13,.86),random(.12,.85),random(.01,.98)])
  }
  const pos=[],idx=[],attr=[],anchors=[]
  for(let j=1;j<spots.length;j++)for(let i=0;i<5;i++){
    const [x,z,u,w,a]=spots[j],base=gridOrigin(x,z,u,w)
    const h=random(.167,.299),ang=TWO*a+2.399*i+.4,r=.118*sqrt((i+.35)/5)
    const k=pos.length/3
    for(const b of macroSections)for(const s of [-1,1]){
      const d=r+b*b*h*.415,t=s*.017*(1.-b*b)
      pos.push(base[0]+d*cos(ang)-sin(ang)*t,b*h,base[2]+d*sin(ang)+cos(ang)*t)
      attr.push(j,b,s);anchors.push(...base)
    }
    for(let l=k;l<k+6;l+=2)idx.push(l,l+1,l+2,l+1,l+3,l+2)
  }
  const g=geom({position:[pos,3],meta:[attr,3],anchor:[anchors,3]},idx)
  const m=art(`
    attribute vec3 meta,anchor;
    varying vec3 param;
    uniform float uPhase;
    void main(){
      vec3 p=position;param=meta;
      float ang=6.283185;
      if(meta.x<=3.1){
        vec3 centre=anchor;
        float start=meta.x<1.5?21.256:meta.x<2.5?21.808:22.012;
        float q=clamp((uPhase-start)/(meta.x<1.5?.215:.174),0.,1.);
        float a=ang*(meta.x<1.5?.79:meta.x<2.5?.02:.44)*(1.-smoothstep(.06,meta.x<1.5?.411:.156,uPhase-start));
        p.xz=centre.xz+mat2(cos(a),sin(a),-sin(a),cos(a))*(p.xz-centre.xz);
        p.xz=mix(vec2(-5.74,-1.96),centre.xz,smoothstep(0.,1.,q))+(p.xz-centre.xz);
        p.y*=min(1.,.23+q*2.2);
      }
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }
  `,`
    uniform float pick,uPhase,uNear;
    varying vec3 param;
    void main(){
      vec3 c=mix(vec3(.15,.339,.033),vec3(.811,.949,.35),param.y)+param.z*.046;
      if(abs(param.x-pick)<.1||param.x==2.&&uPhase<22.247)c=vec3(.986,.735,.299)*(.72+.38*param.y);
      c+=smoothstep(22.31,22.56,uPhase)*(1.-smoothstep(22.68,22.96,uPhase))*vec3(.28,.242,.087)*smoothstep(.38,.93,param.x/max(1.,uNear))+.046*param.y;
      gl_FragColor=vec4(c,1.);
    }`,{pick:{value:1}},{side:T.DoubleSide})
  const o=unbound(scene,g,m)
  return t=>{
    o.visible=t>=21.255&&t<23.15
    const n=t<21.256?0:t<21.808?1:t<22.012?2:t<22.30?3:max(3,tuftTotal(t)-1)
    g.setDrawRange(0,min(n,spots.length-1)*5*18)
    m.uniforms.pick.value=t<22.43?n:-1
  }
}
// Low, irregular grass and clover remain visible below the demonstration
// tuft. Their roots are shaded independently of the seven moving blades.
function undergrowth(scene){
  const random=rng(75217),pos=[],indices=[],seeds=[],attrs=[]
  for(let i=0;i<7;i++){
    const id=pos.length/3
    pos.push(-1,0,i,1,0,i,-.63,.62,i,.63,.62,i,0,1,i)
    indices.push(id,id+1,id+2,id+2,id+1,id+3,id+2,id+3,id+4)
  }
  for(let i=0;i<2162;i++){
    const r=1.39*random(.021,1),a=random(0,TWO)
    const x=LAWN[0]+cos(a)*r,z=LAWN[2]+sin(a)*r
    const k=.57+.43*cos(x*21.+z*6.)*sin(18.*z)
    if(k<.258)continue
    seeds.push(x,z,random(.009,.032)*k,random(0,TWO))
    attrs.push(random(),random())
  }
  const g=geom({position:[pos,3],seed:[seeds,4,true],tint:[attrs,2,true]},indices,true)
  const m=art(field+`
    attribute vec4 seed;
    attribute vec2 tint;
    varying vec3 color;
    void main(){
      float a=seed.w+position.z*2.39996;
      float f=fract(.764*position.z+tint.y);
      float height=seed.z*(.42+.59*f)*smoothstep(16.938,17.226,uPhase)*(1.-smoothstep(22.52,22.72,uPhase));
      float t=position.y,s=position.x;
      vec2 r=vec2(cos(a),sin(a));
      vec2 width=vec2(-r.y,r.x)*height*s*(.087+.159*tint.x);
      vec2 q=seed.xy+width+r*(.132+.527*t+.267*t*t)*height;
      vec3 p=vec3(q.x,t*height,q.y);
      vec3 dark=vec3(.067,.132,.023),light=mix(vec3(.172,.346,.074),vec3(.408,.424,.102),tint.y);
      color=wash(mix(dark,light,t)*(.579+.647*tint.x),p);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }
  `,`varying vec3 color; void main(){gl_FragColor=vec4(color,1.);}`,{},{side:T.DoubleSide})
  const o=unbound(scene,g,m)
  return t=>o.visible=t>16.938&&t<22.72
}
export function vegetation(scene){
  const updates=[meadowBlades(scene),blooms(scene),undergrowth(scene),solo(scene),adjacents(scene)]
  return t=>{for(let f of updates)f(t)}
}
export function grassNotes(t,b,P){
  if(t<17.64||t>23.52)return
  const {alpha,path,code,label,ring,dot,arrow,glow}=b
  alpha(gate(t,17.649,17.892,18.71,18.844),()=>{
    const hi=t<18.355
    code('grass.ts',360,[[31,'for (const s of i === rows ? '+(hi?'`[0]`':'[0]')+' :'],['','[-1, 1]) { position.push(s, t, 0);'],null,[101,'vec3(push.x, 0.0, push.y) * '+(hi?'t * t * high':'`t * t * high`')]],34)
    const shape=shapeBlade(0,t)
    const k=sat(t,17.863,18.242)
    const rails=[[],[]]
    for(let j=0;j<4;j++){
      const s=macroSections[j]
      const p=P(shape(-1,s)),q=P(shape(1,s)),r=P(shape(0,s))
      const dy=clamp(k*4-j)
      if(dy<=0)continue
      rails[0].push(p);rails[1].push(q)
      alpha(dy,()=>{
        for(let a of j===3?[r]:[p,q]){
          dot(a,8,hi?gold:white,15)
          if(hi&&t<18.101)label(j===3?'0':a===p?'1':'−1',[a[0]+(a===p?-30:22),a[1]],pale,27)
        }
        path([p,q],'#ffe197b6',2)
        if(t>18.062&&j>0){
          const normal=P(LAWN[0]+.034,.302*s,LAWN[2]-.025)
          path([r,normal],gold,3,7)
          label((t<18.38?['0','0.33','0.67','1']:['0','0.11','0.44','1'])[j],[normal[0]+48,normal[1]+1],hi?white:gold,29,false,14)
        }
      })
    }
    for(const rail of rails)path(rail,'#fff8cdab',1.6)
    alpha(ramp(t,18.21,18.49),()=>path([P(LAWN[0]+.034,0,LAWN[2]-.025),P(LAWN[0]+.034,.302,LAWN[2]-.025)],'#fffbea9a',1.7))
  })
  alpha(gate(t,18.837,18.96,20.63,20.83),()=>{
    code('grass.ts',361,[[27,'const a = b * `2.399` + 0.4,'],['','r = wide * Math.sqrt((b + 0.35) / blades)']],33.2,57)
    const j=max(1,selection(t)),u=turn(j,t)
    const ground=([x,z])=>P(LAWN[0]+x,.002,LAWN[2]+z)
    const ctr=ground(pivot)
    const phi=2.399,theta=2.26+phi*(j-1)
    const point=(angle,r)=>ground([pivot[0]+r*cos(angle),pivot[1]+r*sin(angle)])
    const outer=.206-.008*(j-1),a=theta+phi*u
    const tip=point(a,outer),prev=point(theta,outer)
    alpha(ramp(t,18.846,18.953),()=>{
      const diagrams=1-ramp(t,19.955,20.183)
      alpha(diagrams,()=>{
        path([tip,ctr,prev],lineColor,3.6,8)
        ring(point,outer,theta,a,gold,4,17)
        const dir=[tip[0]-ctr[0],tip[1]-ctr[1]]
        label((u*phi).toFixed(3),[tip[0]+dir[0]*.221,tip[1]+dir[1]*.221],u<.994?gold:white,31,true)
      })
      for(let m=1;m<=j;m++){
        const line=[]
        for(let h=0;h<=32;h++){
          const b=m===j?min(h/32,u):h/32
          line.push(ground(rootAt(m,mix(turns[m][0],turns[m][1],b))))
        }
        path(line,m===j?lineColor:'#fffdd994',m===j?3.4:2.14,m===j?11:4)
      }
      for(let m=0;m<=j;m++)dot(ground(rootAt(m,t)),6.8,pale,12)
      dot(ctr,5,white)
      if(j>2)path([ctr,ground(rootAt(j,t))],gold,2,6)
    })
  })
  alpha(gate(t,20.77,21.02,22.35,22.699),()=>{
    const j=t<21.772?1:t<22.012?2:3
    const [x,z,u,w,a]=spots[j]
    const f0=j===1?21.187:j===2?21.772:22.012
    const k=ramp(t,f0,f0+(j===1?.566:.181))
    const h=(n)=>'`'+n.toFixed(2)+'`'
    alpha(1-ramp(t,22.09,22.26),()=>code('grass.ts',127,[
      [153,'((k % side) + '+h(u)+') * cell'],
      [154,'(Math.floor(k / side) + '+h(w)+') * cell'],
      [155,(t<21.39?'Math.random()':h(a))+' * Math.PI * 2']
    ],32.2,54))
    const q=(x,z)=>P(gridOrigin(x,z,0,0))
    const ext=4.5*ramp(t,20.673,21.051)
    for(let i=-4;i<=5;i++){
      const f=clamp(ext-abs(i)+.79)
      if(f<.02)continue
      alpha(.54*f*(i<0?ramp(i,-4.4,-.29):1),()=>{
        path([q(i,-ext),q(i,ext*.79)],white,1.5)
        path([q(-ext*.528,i),q(ext,i)],white,1.5)
      })
    }
    alpha(ramp(t,20.963,21.184)*(1-ramp(t,22.3,22.59)),()=>{
      path([q(x,z),q(x+1,z),q(x+1,z+1),q(x,z+1)],gold,3.7,14,'#f9bf4417',true)
      const p=gridOrigin(x,z,u,w),a0=P(p),q1=P(gridOrigin(x,z,u,0)),q2=P(gridOrigin(x,z,0,w))
      path([q1,a0,q2],lineColor,2.6,10);dot(a0,8.6,gold,14)
      if(k<.51){
        label(u.toFixed(2),[q1[0]+38,q1[1]-32],pale,31,true)
        label(w.toFixed(2),[q2[0]-46,q2[1]],pale,31,true)
      }else{
        const angle=k*a*TWO
        ring((phi,r)=>P(p[0]+r*cos(phi),.014,p[2]+r*sin(phi)),cell*.478,0,angle,lineColor,3,12)
        label((k*a).toFixed(2),[a0[0]-8,a0[1]-135],gold,33,true,8)
      }
    })
  })
  alpha(gate(t,22.213,22.408,23.216,23.54),()=>code('grass.ts',64,[[167,'const NEAR = `'+tuftTotal(t)+'`;']],48,57,145))
}
