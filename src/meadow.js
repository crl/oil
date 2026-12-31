import * as T from 'three'
import {sin,cos,PI,tau,pow,max,min,abs,sqrt,rgb,rng,mesh,part,group,rod,ball,batch,texture,material,common,noise} from './light.js'

const rand=rng(441)
// During the opening the terrain is visible through the migrating letters.
// Layer 2 contains the meadow floor without the finished trees and boulders.
const germination={value:10}
const {hypot}=Math
export function height(x,z){
  const d=hypot(x,z)
  return min(1,d*.18)*(.11*sin(x*1.37+z*.55)+.07*cos(z*1.45-x*.44))+
    min(1,d*d*.0014)*(.65+.78*sin(x*.33+z*.14)+.46*cos(z*.29))+
    max(0,d-12)*(.026+.032*cos(x*.31+z*.2))
}
function path(z){return z>0?-.17*z:1.85*sin(-z*.45)+.5*sin(z*.97)}
function half(z){return .87+.1*cos(z*1.8)+min(1.83,.26*max(0,z+1.4))}
function sky(scene){
  const clouds=texture(2048,(ctx,n)=>{
    const rng1=rng(888)
    // Each cloud has one shaded mass and a broken, sunlit upper edge.
    for(let i=0;i<24;i++){
      let x=rng1(0,n),y=rng1(.48,.91)*n, w=rng1(32,110)
      if(i<4){x=[960,1130,850,1300][i];y=[.82,.72,.59,.6][i]*n;w=[43,67,48,76][i]}
      const lobes=[]
      for(let k=0;k<40;k++){
        let dx=rng1(-1,1),h=1-dx*dx
        lobes.push([dx*w,-h*rng1(.03,.25)*w,rng1(.04,.17)*w*(h+.22)])
      }
      for(let off of [-n,0,n]) {
        if(x+off<-1.4*w||x+off>n+w*1.4)continue
        ctx.save();ctx.translate(x+off,y);ctx.scale(1,6.2)
        for(let h=0;h<3;h++){
          ctx.fillStyle=['#fffcde','#fffefa','#d3e7f6'][h]
          for(let [xx,yy,r] of lobes){
            ctx.beginPath();ctx.ellipse(xx+h*w*.017,yy+w*.026*h,r*1.17,r*(1-.06*h),0,0,tau);ctx.fill()
          }
        }
        ctx.restore()
      }
    }
  })
  clouds.premultiplyAlpha=true;clouds.wrapS=T.RepeatWrapping
  const s=mesh(scene,new T.SphereGeometry(128,48,30),material(`
  varying vec3 dir;
  void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
  noise+`
  varying vec3 dir;uniform sampler2D clouds;uniform float uTime;
  void main(){
    vec3 v=normalize(dir);
    vec2 uv=vec2(atan(v.x,-v.z)/6.283185+.5+uTime*.00016,v.y*1.36);
    float nl=fb(uv*vec2(900.,100.));
    vec4 cloud=texture2D(clouds,uv+.007*(nl-.5)*vec2(.14,1.));
    vec3 c=mix(vec3(.98,.98,.81),vec3(.32,.73,.99),smoothstep(-.05,.18,v.y));
    c=mix(c,vec3(.09,.4,.83),smoothstep(.1,.44,v.y));
    float sun=max(dot(v,normalize(vec3(-.43,.39,-1.))),0.);
    c+=vec3(.40,.25,.10)*pow(sun,9.);
    c=mix(c,min(vec3(1.),cloud.rgb/max(.01,cloud.a)),cloud.a*.93*smoothstep(.03,.19,v.y));
    c+=vec3(.42,.32,.2)*pow(sun,100.);
    gl_FragColor=vec4(c,1.);
  }`,{side:T.BackSide,extra:{clouds:{value:clouds}},depthWrite:false}))
  s.renderOrder=-2;s.frustumCulled=false;s.layers.enable(2)
}
function ranges(scene){
  for(let layer=0;layer<3;layer++){
    const positions=[],indices=[],count=850
    for(let i=0;i<=count;i++){
      const a=i/count*tau,r=73-layer*15
      const h=6+layer+sin(a*9+layer)*2+sin(a*17)*1.5+sin(a*44)*.52+rand(0,.65)
       + (layer?0:4*pow(abs(cos(a*7)),9))
      for(let j=0;j<3;j++)positions.push(r*sin(a),[-2,h*.65,h][j]*(1-layer*.27),-r*cos(a))
      let n=i*3
      if(i) for(let j=0;j<2;j++)indices.push(n-3+j,n+j,n-2+j,n-2+j,n+j,n+1+j)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices)
    mesh(scene,g,material(`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,noise+`
    varying vec3 v;
    void main(){
      float n=fb(vec2(v.x*.8+v.z*.3,v.y*.54));
      vec3 color=vec3(`+['.55,.76,.87','.50,.72,.77','.46,.70,.63'][layer]+`);
      color+=n*.08;
      color=mix(color,vec3(.99,.99,.97),smoothstep(10.5,11.3,v.y+n*2.));
      gl_FragColor=vec4(mix(vec3(.86,.93,.82),color,smoothstep(0.,7.,v.y)),1.);
    }`,{side:T.DoubleSide})).layers.enable(2)
  }
}
function floor(scene){
  const g=new T.PlaneGeometry(98,98,212,212).rotateX(-PI/2),p=g.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i)))
  const m=material(`
    varying vec3 vP;
    void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
  `,common+`
  varying vec3 vP;
  void main(){
    vec2 p=vP.xz;
    float x=p.x,z=p.y;
    float s=fb(p*1.6),brush=fb(p*vec2(8.,19.));
    float center=z>0.?-.17*z:1.85*sin(-z*.45)+.5*sin(z*.97);
    float path=abs(x-center)-.87-.10*cos(z*1.8)-min(1.83,.26*max(0.,z+1.4));
    float grass=smoothstep(-.21,.22,path+(s-.5)*.91+.16*brush);
    vec3 sand=mix(vec3(.79,.59,.36),vec3(1.,.91,.66),s*.72+brush*.48);
    vec3 field=mix(vec3(.17,.46,.22),vec3(.77,.87,.31),s*.7+brush*.23+.2*noise2(.39*p));
    field+=step(.65,brush)*.04;
    vec3 col=mix(sand,field,grass);
    float shadow=sunlight(vP);
    col*=mix(vec3(.45,.60,.70),vec3(1.,1.,.99),shadow);
    col*=1.-.36*exp(-9.*dot(p-uHero.xz,p-uHero.xz)*vec2(.9,2.).y);
    col*=1.-.2*exp(-5.*dot(p,p));
    gl_FragColor=vec4(aerial(col,vP),1.);
  }`)
  mesh(scene,g,m).layers.enable(2)
}
// Positions on a reusable strip. Roots stay fixed as the tip bends.
function grass(scene){
  const vertices=[],indices=[],roots=[]
  for(let j=0;j<5;j++){
    let a=j*2.39996
    const k=vertices.length/3
    for(let [s,t] of [[-1,0],[1,0],[-.65,.55],[.65,.55],[0,1]])
      vertices.push(s,t,a)
    indices.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4)
  }
  for(let i=0;i<40000;i++){
    const a=rand(0,tau),r=1+24*pow(rand(),.78),x=r*cos(a),z=r*sin(a)
    if(z>7&&i%3)continue
    const edge=abs(x-path(z))-half(z)
    if(edge<rand(-.18,.12))continue
    const h=rand(.13,.41)*min(1,.55+edge)*(.9+.26*sin(x*2+z))
    roots.push(x,height(x,z)-.045,z,h)
  }
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices)
  g.setAttribute('root',new T.InstancedBufferAttribute(new Float32Array(roots),4))
  g.instanceCount=roots.length/4
  const m=material(common+`
  attribute vec4 root;
  uniform float germination;
  varying vec3 v;
  void main(){
    vec3 p=root.xyz;
    float a=position.z+hash(root.xz)*6.28;
    float t=position.y,seed=hash(root.xz+a),h=root.w*(.7+seed*.56);
    if(germination<4.7){
      float since=germination-.76-length(root.xz)*.078-hash(root.xz)*.33;
      h*=smoothstep(0.,.47,since)*(1.+.22*exp(-49.*(since-.39)*(since-.39)));
    }
    float wind=sin(p.x*2.+p.z*.91-uTime*2.4)+.48*sin(-p.z*3.+p.x+uTime*3.);
    vec2 radial=vec2(cos(a),sin(a));
    p.xz+=radial*(.077+t*t*h*.42)+vec2(-radial.y,radial.x)*position.x*.021;
    p.x+=wind*h*t*t*.31*uWind;p.y+=t*h;
    vec2 delta=p.xz-uHero.xz;p.xz+=delta*max(0.,1.-length(delta)*2.)*t;
    float hue=sin(root.x*2.+root.z)*.16+.48+seed*.23;
    vec3 low=mix(vec3(.09,.36,.18),vec3(.48,.65,.16),hue);
    vec3 high=mix(vec3(.39,.75,.22),vec3(.99,.97,.42),hue);
    vec3 col=mix(low,high,t*t*.8+t*.15);
    col*=mix(vec3(.36,.61,.78),vec3(1.),sunlight(p+vec3(0,.025,0)));
    v=aerial(col,p);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,`varying vec3 v;void main(){gl_FragColor=vec4(v,1.);}`,{side:T.DoubleSide,extra:{germination}})
  const o=mesh(scene,g,m);o.frustumCulled=false;o.layers.enable(2)
  return g
}
function leafMap(){
  return texture(256,(c,n)=>{
    let rnd=rng(20)
    for(let j=0;j<136;j++){
      let a=rnd(0,tau),r=rnd(0,101),l=rnd(9,26)
      c.save();c.translate(n/2+r*cos(a),n/2+r*sin(a));c.rotate(a+rnd(-1.4,1.4))
      c.fillStyle='hsl(0 0% '+rnd(59,100)+'%)'
      c.beginPath();c.moveTo(-l,0);c.quadraticCurveTo(-.04*l,-l,1.23*l,0);c.quadraticCurveTo(l*.1,l*.84,-l,0);c.fill()
      c.restore()
    }
  })
}
function cards(scene,values,colors,kind,stamp){
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  g.setAttribute('place',new T.InstancedBufferAttribute(new Float32Array(values),4))
  g.setAttribute('tint',new T.InstancedBufferAttribute(new Float32Array(colors),3))
  g.instanceCount=values.length/4
  const m=material(common+`
    attribute vec4 place;attribute vec3 tint;
    varying vec2 vUV; varying vec3 vColor;
    void main(){
      vec3 p=place.xyz;
      float r=hash(p.xz)*6.283;
      vec2 local=position.xy*place.w;
      #ifdef LEAF
        if(length(p-cameraPosition)<1.4){gl_Position=vec4(2.,2.,2.,1.);return;}
        local=mat2(cos(r),sin(r),-sin(r),cos(r))*local;
        p.x+=.036*sin(uTime*1.65+p.y+p.x)*uWind;
        vColor=aerial(tint,p);
      #else
        p.x+=.04*sin(2.4*uTime-p.x*2.-p.z*.91)*uWind;
        vColor=aerial(tint*(.63+.42*sunlight(p)),p);
      #endif
      vec4 eye=viewMatrix*vec4(p,1.);
      eye.xy+=local;
      gl_Position=projectionMatrix*eye;
      vUV=uv;
    }`,`varying vec2 vUV;varying vec3 vColor;uniform sampler2D stamp;
    void main(){
      vec4 p=texture2D(stamp,vUV);if(p.a<.43)discard;
      #ifdef LEAF
        gl_FragColor=vec4(vColor*(.72+.33*p.r),1.);
      #else
        gl_FragColor=vec4(mix(vColor,vec3(1.,.68,.06),1.-p.b)*(.75+p.g*.25),1.);
      #endif
    }`,{defines:{[kind]:1},extra:{stamp:{value:stamp}}})
  const o=mesh(scene,g,m);o.frustumCulled=false
  return o
}
function grove(scene){
  const wood=group(scene),values=[],colors=[],axes=[]
  function crown(x,y,z,r,fall,detail){
    let hi=rgb(fall?'ffe35c':'b6dd3c'),lo=rgb(fall?'ab4f16':'084444'),mid=rgb(fall?'f5a125':'379338')
    const count=detail?Math.floor(128*r):28
    for(let i=0;i<count;i++){
      let ny=1-2*(i+.5)/count,side=sqrt(1-ny*ny),a=i*2.399963+rand(-.22,.22)
      const nx=side*cos(a),nz=side*sin(a),d=r*rand(.83,1)
      values.push(x+nx*d,y+ny*d*.82,z+nz*d,r*rand(.43,.68)*(detail?1:1.65))
      let l=min(1,max(0,.32+.56*ny-.27*nx+.17*nz+rand(-.11,.09)))
      const col=l<.48?lo.clone().lerp(mid,l/.48):mid.clone().lerp(hi,(l-.48)/.52)
      colors.push(...col.multiplyScalar(rand(.91,1.08)).toArray())
    }
    ball(wood,fall?'c07922':'195e39',x,y,z,r*.84,r*.68,r*.84,'LANDMARK',9)
  }
  function tree(x,z,s,fall,detail){
    let y=height(x,z),root=[x,y-.24,z],fork=[x-.1*s,y+1.37*s,z]
    if(z<1.5&&detail)axes.push([root,fork,.24*s])
    rod(wood,'604035',root,fork,.25*s,.151*s,'LANDMARK',9)
    if(detail)for(let j=0;j<6;j++){
      let a=j*1.047
      rod(wood,'563831',[x+.62*s*cos(a),y-.09,z+.62*s*sin(a)],[x-.06*s,y+.78*s,z],.125*s,.102*s,'LANDMARK',6)
    }
    for(let i=0;i<(detail?9:4);i++){
      let a=i*2.4,l=i===0?0:rand(.66,1.53),v=3.75-l*.41+rand(-.24,.31)
      const tip=[x+l*s*cos(a),y+v*s,z+l*s*sin(a)]
      let elbow=[x+(.81*l*cos(a)-.17)*s,y+(v-.89)*s,z+.61*l*sin(a)*s]
      if(z<1.5&&detail)axes.push([fork,elbow,.08*s],[elbow,tip,.04*s])
      rod(wood,'614137',fork,elbow,s*.075,s*.049,'LANDMARK',7)
      rod(wood,'533631',elbow,tip,s*.059,s*.025,'LANDMARK',6)
      crown(...tip,s*rand(.86,1.34),fall,detail)
    }
  }
  tree(-3.73,-3.96,1.48,false,true);tree(6.1,-6.6,1.176,true,true)
  tree(-10.5,-12,.882,false,true);tree(10.4,.2,1.38,false,true)
  tree(-11.1,4.6,1.1,true,true);tree(4.3,10,1.4,false,true)
  for(let i=0;i<66;i++){
    let a=rand(0,tau),r=rand(14,38),x=r*cos(a),z=r*sin(a)
    if(z<0&&x>.25*z&&x<.58*-z)continue
    tree(x,z,rand(.48,1.37),i%7===0,false)
  }
  for(let i=0;i<93;i++){
    let a=rand(0,tau),r=rand(3.8,19),x=r*cos(a),z=r*sin(a)
    if(abs(x-path(z))>max(1.55,half(z)+.8)&&!(z<0&&z>-6&&abs(x)<1.65)&&!(z>0&&abs(x)<2.2))crown(x,height(x,z)+.04,z,rand(.28,.97),false,r<11)
  }
  batch(wood)
  const canopies=cards(scene,values,colors,'LEAF',leafMap())
  canopies.userData.axes=axes
  return canopies
}
function flowers(scene){
  let values=[],colors=[]
  const stamp=texture(128,c=>{
    for(let i=0;i<9;i++){
      c.save();c.translate(64,70);c.rotate(i*tau/9)
      c.fillStyle=i%3?'white':'#f0f5ff';c.beginPath();c.ellipse(0,29,11,28,0,0,tau);c.fill();c.restore()
    }
    c.fillStyle='#ffbf00';c.beginPath();c.arc(64,70,16,0,tau);c.fill()
  })
  for(let k=0;k<320;k++){
    let x=rand(-15,15),z=rand(-17,7)
    if(k<10){z=rand(-3,3.2);x=path(z)+(k%2?1:-1)*rand(1.22,2.14)}
    const color=rgb(['fffcf1','ffe267','fffcf3','ffa98a','a4a7ff','fffcfb'][k%6])
    for(let i=0;i<23;i++){
      const a=rand(0,tau),r=rand(0,.78),u=x+cos(a)*r,v=z+sin(a)*r
      if(abs(u-path(v))<half(v)+.15||v>0&&abs(u)<.81)continue
      values.push(u,height(u,v)+rand(.14,.31),v,rand(.061,.146));colors.push(...color.toArray())
    }
  }
  return cards(scene,values,colors,'FLOWER',stamp)
}
function rocks(scene){
  const stones=group(scene)
  function stone(x,z,s){
    const g=new T.DodecahedronGeometry(1,1),p=g.attributes.position
    for(let i=0;i<p.count;i++){
      let a=p.getX(i),b=p.getY(i),c=p.getZ(i)
      let t=1+.11*sin(5*a+3*b+4*c)
      p.setXYZ(i,a*t,min(.71+.14*a,b*t),c*t)
    }
    g.scale(s,s*rand(.56,1.1),s*rand(.61,1.03))
    g.computeVertexNormals()
    part(stones,g,rand()<.5?'a8a89c':'bdb39d',x,height(x,z)-s*.08,z,'ROCK').rotation.y=rand(0,6.28)
  }
  stone(-2.86,-1.1,.88);stone(-2.24,-.78,.54);stone(3.21,-2.5,.81)
  for(let i=0;i<120;i++){
    let x=rand(-15,15),z=rand(-16,8)
    if(abs(x-path(z))>half(z)+.9&&hypot(x,z)>5&&!(z>0&&abs(x)<3))stone(x,z,rand(.25,1.26))
  }
  for(let i=0;i<460;i++){
    let z=rand(-12,5),x=path(z)+rand(-1.28,1.28)
    if(hypot(x,z)>.68)stone(x,z,rand(.01,.061))
  }
  batch(stones)
}
function mill(scene){
  const x=4.74,z=-14.67
  const house=group(scene,x,height(x,z)+.044,z)
  rod(house,'fff0cb',[0,0,0],[0,2.51,0],.79,.49,'LANDMARK',16)
  rod(house,'bd5836',[0,2.5,0],[0,3.48,0],.72,.018,'LANDMARK',12)
  for(const h of [.91,1.77,2.43])rod(house,'986338',[0,h,0],[0,h+.059,0],.82-h*.12,.82-h*.12,'LANDMARK',16)
  for(let i=0;i<9;i++){
    const a=i*tau/9
    ball(house,'633d32',.64*cos(a),1.4,.64*sin(a),.095,.21,.095,'LANDMARK',7)
  }
  const arms=group(house,0,2.38,.77)
  for(let k=0;k<4;k++){
    let blade=group(arms);blade.rotation.z=k*PI/2
    rod(blade,'744135',[0,0,0],[0,1.94,0],.047,.034,'LANDMARK')
    part(blade,new T.BoxGeometry(.32,1.28,.043),'ffebb3',.164,1.24,0,'LANDMARK')
    for(let j=0;j<6;j++)rod(blade,'a55d39',[0,.6+j*.254,.026],[.33,.6+j*.254,.026],.018,.018,'LANDMARK',4)
    batch(blade)
  }
  ball(house,'8a4934',0,2.38,.79,.145)
  batch(house);return arms
}
export function meadow(scene){
  sky(scene);ranges(scene);floor(scene);rocks(scene)
  const blades=grass(scene),leaves=grove(scene),blooms=flowers(scene),rotor=mill(scene)
  const total=blades.instanceCount
  blooms.layers.enable(2)
  return {total,update(t,density,age=10){
    germination.value=age
    rotor.rotation.z=t*.25
    blades.instanceCount=Math.floor(total*density)
    blooms.visible=density>.05;leaves.visible=density>.05
  }}
}
