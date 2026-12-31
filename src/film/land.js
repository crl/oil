import * as T from 'three'
import {rng,mesh,texture,noise} from '../light.js'
import {art,field,lab,unbound,geom} from './world.js'
import {TREE,LAND,STONE,LAWN,RADIUS,clamp,ramp,sat,gate,mix,v,PI,TWO,sin,cos,max,min,curve} from './track.js'
import {gold,pale,white} from './pen.js'
const grid=[
 [.63,.23,.10,.79,.67,.60,.40,.93,.32,.18],
 [.48,.22,.65,.97,.02,.63,.66,.95,.36,.45],
 [.53,.16,.35,.36,.97,.99,.20,.41,.43,.07],
 [.39,.28,.03,.08,.24,.29,.05,.32,.91,.25],
 [.79,.76,.65,.35,.65,.35,.25,.19,.97,.48],
 [.75,.59,.23,.17,.20,.15,.82,.03,.61,.29],
 [.34,.78,.75,.52,.90,.70,.73,.83,.83,.72],
 [.86,.43,.22,.43,.74,.00,.01,.61,.53,.97],
 [.48,.72,.32,.84,.57,.27,.47,.67,.11,.51],
 [.38,.47,.09,.34,.13,.65,.37,.46,.43,.61]
]
function gridAtlas(){
  const tex=texture(1280,(c,n)=>{
    const w=n/10
    c.font='500 43px Menlo,monospace';c.textAlign='center';c.textBaseline='middle'
    for(let i=0;i<10;i++)for(let j=0;j<10;j++){
      c.fillStyle='white';c.fillText(grid[j][i].toFixed(2),(i+.5)*w,(j+.5)*w)
    }
  })
  const data=Uint8Array.from(grid.flat().map(x=>x*255))
  const field=new T.DataTexture(data,10,10,T.RedFormat)
  field.needsUpdate=true;field.magFilter=field.minFilter=T.NearestFilter;field.wrapS=field.wrapT=T.RepeatWrapping
  return {numbers:{value:tex},cells:{value:field}}
}
export const scaleAt=t=>[curve(t,[[26.09,.6],[26.54,.90]]),curve(t,[[26.09,.6],[26.54,2.20]])]
export function ground(scene){
  const top=new T.PlaneGeometry(165,165,360,360).rotateX(-Math.PI/2)
  const maps=gridAtlas()
  const m=art(field+`
  varying vec3 p;
  void main(){p=position;p.y=hill(p.xz)*smoothstep(3.07,3.624,uPhase);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
  `,field+`
  uniform sampler2D numbers,cells;
  uniform float uSurface;
  uniform vec2 cellScale;
  varying vec3 p;
  vec3 sand(vec2 q){
    float s=fb(q*.804);
    float n=fb(q*vec2(4.7,12.));
    vec3 c=mix(vec3(.784,.618,.384),vec3(1.,.917,.676),.14+.537*s+.39*n);
    c+=.021*floor(5.*fb(q*2.15))-.027;
    c-=.066*smoothstep(.75,.85,noise2(q*12.3));
    vec2 cell=q*4.2;
    float size=hash(floor(cell)+575.);
    vec2 f=(fract(cell)-.5)*vec2(1.,1.35);
    float d=length(f)-.176*pow(size,11.);
    c=mix(c,mix(vec3(.36,.31,.265),vec3(.79,.68,.50),smoothstep(-.17,.07,-f.x)*.8+.2),1.-smoothstep(-.02,.024,d));
    return c;
  }
  vec3 green(vec2 q){
    float m=fb(q*vec2(.55,.86)+3.);
    float b=fb(q*vec2(1.68,2.29));
    float s=fb(q*19.);
    float l=clamp(.78*m+.39*b+.58*s-.34,0.,1.);
    vec3 c=mix(vec3(.29,.546,.187),vec3(.738,.866,.386),smoothstep(.027,1.03,l));
    c+=(noise2(q*95.)-.5)*.065;
    c-=.095*smoothstep(.58,.69,noise2(q*13.2));
    c+=.06*smoothstep(.67,.78,s);
    return c;
  }
  float table(vec2 uv){
    return texture2D(cells,(mod(uv,10.)+.5)/10.).r;
  }
  float interpolateAt(vec2 q){
    vec2 a=floor(q),b=fract(q);
    b=b*b*(3.-2.*b);
    return mix(mix(table(a),table(a+vec2(1,0)),b.x),mix(table(a+vec2(0,1)),table(a+1.),b.x),b.y);
  }
  vec3 diagram(vec2 q,float d,vec3 lit){
    float t=uPhase;
    vec2 uv=mat2(.507,-.019,.027,.513)*q+vec2(6.224,5.541);
    vec2 cell=floor(uv);
    float value=table(cell);
    float line=1.-smoothstep(.006,.018,min(abs(fract(uv.x)-.5),abs(fract(uv.y)-.5))-.477);
    vec2 ways=abs(fract(uv)-.5);
    float edge=smoothstep(.485,.50,max(ways.x,ways.y));
    vec3 ramp0=vec3(.118,.112,.109),ramp1=vec3(.92,.885,.807);
    vec3 n=mix(ramp0,ramp1,value);
    n-=.293*edge;
    float digit=texture2D(numbers,vec2(uv.x*.1,1.-.1*uv.y)).a;
    n=mix(n,mix(vec3(.965,.92,.823),vec3(.117),step(.48,value)),digit);
    float st=25.137+.046*hash(cell*6.22)+.074*distance(cell,vec2(4.5));
    float k=smoothstep(st-.071,st+.021,t);
    n+=vec3(.57,.29,.06)*exp(-20.*abs(t-st));
    vec3 outline=mix(vec3(.152),lit*.44,1.-smoothstep(24.836,25.004,t))+.488*exp(-33.*abs(d));
    vec3 col=mix(outline,n,k);
    float broad=interpolateAt(uv-.5);
    vec2 coords=uv*cellScale/.60;
    float bars=interpolateAt(coords.xy);
    float second=interpolateAt(uv.yx*cellScale/.60+1.6);
    float grain=mix(broad,mix(bars,second,smoothstep(.34,.581,noise2(q*.31))),smoothstep(26.018,26.49,t));
    vec3 gray=mix(ramp0,ramp1,grain);
    col=mix(col,gray,smoothstep(25.68,25.99,t));
    float dist=q.x-.114*q.y+11.02-26.978*(t-27.333);
    vec3 grass=mix(vec3(.397,.637,.224),vec3(.653,.777,.337),smoothstep(.28,.72,grain));
    grass+=vec3(.04,.02,0.)*(grain-.5);
    if(t>=27.204)col=mix(col,grass,1.-smoothstep(-.04,.04,dist))+vec3(.65,.62,.56)*exp(-9.*abs(dist));
    float earth=1.-smoothstep(-.026,.026,d);
    if(t>28.08){
      // The numerical field first peels back through the road mask. Both
      // color swatches land in world space and run outwards across that field.
      float split=q.y+.114*q.x-7.24+51.04*(t-28.138);
      col=mix(col,gray,earth*smoothstep(-1.,1.,split));
      float rough=.71*(fb(q*1.471)-.486)+.117*(noise2(q*5.23)-.497);
      float d1=distance(q,vec2(-3.08,4.56))-22.7*(t-28.729);
      float d2=distance(q,vec2(2.51,-2.762))-24.9*(t-28.741);
      float sw=min(d1,d2)+rough;
      float sandIn=max(1.-smoothstep(-.079,.082,sw),smoothstep(28.992,29.111,t));
      col=mix(col,mix(vec3(.855,.76,.52),vec3(.949,.851,.667),grain),sandIn*earth);
      col+=vec3(.71,.69,.62)*exp(-6.8*abs(sw))*earth;
      float seam=smoothstep(-.64,1.09,split+4.28)*(1.-smoothstep(28.99,29.39,t));
      col+=vec3(.94,.89,.81)*(exp(-14.*abs(d))+.11*exp(-1.2*abs(d)))*seam;
    }
    col=mix(col,lit,smoothstep(29.25,29.621,t));
    return col;
  }
  void main(){
    vec2 q=p.xz;
    if(disk(q)>.0)discard;
    float d=dirt(q);
    float closeup=smoothstep(5.56,6.516,uPhase)*(1.-smoothstep(16.176,17.461,uPhase));
    d+=closeup*3.44;
    float plan=smoothstep(23.754,24.987,uPhase)*(1.-smoothstep(30.083,30.739,uPhase));
    if(plan>.0){
      float bank=-3.79+3.72*(1.-smoothstep(-5.147,-.887,q.x))-2.241*smoothstep(2.19,6.49,q.x);
      float brink=-4.289-.547*smoothstep(1.81,4.63,q.y)+.26*sin(1.46*q.y);
      float shore=max(brink-q.x,bank-q.y);
      float lower=3.69+.671*smoothstep(-6.65,-5.11,q.x)-q.y;
      shore=min(shore,lower);
      shore=min(shore,max(-1.463-q.x,q.y+10.617-.338*sin(.676*q.x)));
      float rough=1.52*(fb(q*1.27)-.442)+.67*(fb(q*5.76)-.473);
      d=mix(d,shore+rough,plan);
    }
    float grass=smoothstep(-.052,.059,d);
    vec3 col=mix(sand(q),green(q),grass);
    if(uPhase>30.56&&uPhase<40.01){
      float zoom=smoothstep(30.56,31.11,uPhase)*(1.-smoothstep(39.643,40.01,uPhase));
      float rough=fb(q*2.49)+.33*noise2(q*17.);
      vec2 a=q-rockBase;
      float cut=smoothstep(-.046,.04,a.x+.619*a.y+.322*sin(a.y*1.262)+1.018*(rough-.72)-.412);
      vec3 soil=sand(q)*vec3(.89,.829,.884)+.18*(rough-.64);
      vec3 herb=green(q)*vec3(.518,.796,.841)+.17*(rough-.617);
      vec3 field=mix(herb,soil,cut);
      field=mix(field,vec3(dot(field,vec3(.33,.52,.15))),.231);
      col=mix(col,field,zoom);
    }
    if(plan>.0){
      float g=fb(q*.514)*.72+.49*fb(q*2.222)-.12;
      vec3 grassPlan=mix(vec3(.382,.595,.221),vec3(.732,.86,.413),smoothstep(.138,.788,g));
      vec3 earthPlan=mix(vec3(.832,.726,.488),vec3(.961,.889,.675),g);
      col=mix(col,mix(mix(earthPlan,grassPlan,grass),col,.511),plan);
    }
    float dist=distance(q,lawn);
    if(uPhase>16.&&uPhase<23.6){
      float fade=smoothstep(16.856,17.197,uPhase)*(1.-smoothstep(22.507,22.795,uPhase));
      float wet=noise2(q*37.+noise2(q*74.))-.5;
      vec3 macro=green(q*6.17)*vec3(.498,.718,.511)+vec3(.116,.223,.079)*wet;
      float spots=fb(q*9.78+noise2(q*2.1)*1.71);
      macro=mix(macro,vec3(.184,.104,.054)+.131*wet,1.-smoothstep(.184,.348,spots));
      macro+=vec3(.043,.065,.014)*smoothstep(.459,.788,spots);
      macro*=1.-.208*exp(-30.*dist*dist);
      col=mix(col,macro,fade);
    }
    float hole=wideShot()*(1.-smoothstep(-6.327,-5.406,q.x))*smoothstep(.415,2.535,q.y);
    hole*=smoothstep(.17,.589,fb(q*.913)+.36*smoothstep(-9.914,-5.77,q.x));
    col=mix(col,sand(q),hole);
    col=mix(col,col*vec3(.954,.976,.896),wideShot()*grass*.8);
    col=shade(col,p);
    if(uPhase>39.7&&uPhase<46.5){
      float low=smoothstep(39.71,40.21,uPhase)*(1.-smoothstep(45.82,46.49,uPhase));
      float pause=smoothstep(42.17,42.42,uPhase)*(1.-smoothstep(45.14,45.44,uPhase));
      col=mix(col,vec3(dot(col,vec3(.28,.55,.17))),(.24+.47*pause)*low);
      col*=1.-.088*low;
    }
    if(uPhase>46.191&&uPhase<47.884){
      float cover=smoothstep(46.191,46.406,uPhase)*(1.-smoothstep(47.562,47.884,uPhase));
      float spots=fb(q*3.46)-.486;
      float radial=length((q-vec2(-3.641,-5.224))*vec2(.468,.647));
      float speck=smoothstep(.119,.322,spots);
      float area=1.-smoothstep(.872,1.027,radial+.416*spots);
      col*=mix(vec3(1.),vec3(.156,.291,.222),cover*area*(1.-speck));
    }
    col+=vec3(.117,.166,.026)*smoothstep(22.386,22.624,uPhase)*(1.-smoothstep(22.647,22.871,uPhase));
    col*=1.-.24*exp(-15.*dot(q,q))*uShadowMix;
    col=mix(col,col*vec3(.632,.808,1.018),smoothstep(30.61,31.07,uPhase)*(1.-smoothstep(39.33,39.82,uPhase))*.548);
    col*=1.-.32*exp(-1.08*dot(q-treeBase,q-treeBase))*(1.-smoothstep(24.,24.6,uPhase));
    col*=1.-.55*exp(-.77*dot(q-rockBase,q-rockBase))*max(smoothstep(3.31,3.721,uPhase)*(1.-smoothstep(24.1,24.49,uPhase))*(1.-smoothstep(16.3,16.7,uPhase)*(1.-smoothstep(22.93,23.178,uPhase))),smoothstep(31.15,31.65,uPhase)*(1.-smoothstep(39.8,40.13,uPhase)));
    if(uPhase>24.55&&uPhase<29.85)col=mix(col,diagram(q,d,col),uSurface);
    gl_FragColor=vec4(wash(col,p),1.);
  }
  `,{...maps,cellScale:{value:new T.Vector2(1,1)}})
  const bed=unbound(scene,top,m);bed.renderOrder=-.91;bed.layers.enable(2)
  // Rounded cross section and visible pebble strata at the edge of the island.
  const pts=[]
  for(const [r,h] of [[.999,.0],[1,-.024],[1,-.10],[.999,-.14],[.999,-.37],[.999,-.68],[.994,-.90],[.984,-1.13],[.966,-1.29],[.939,-1.37],[0,-1.38]])pts.push(new T.Vector2(r,h))
  const rim=unbound(scene,new T.LatheGeometry(pts,224),art(field+`
    varying vec3 p; varying vec3 n;
    void main(){
      p=vec3(position.x*uDisk.z+uDisk.x,position.y,position.z*uDisk.z*sliceAspect()+uDisk.y);n=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,field+`
    varying vec3 p; varying vec3 n;
    void main(){
      float a=atan(p.z-uDisk.y,p.x-uDisk.x)*uDisk.z;
      vec2 q=vec2(a,p.y);
      float m=fb(q*vec2(1.94,3.7));
      float h=-p.y;
      vec3 col=mix(vec3(.315,.179,.084),vec3(.898,.68,.386),m+.12);
      vec2 cc=q*vec2(1.1,1.26);
      vec2 xy=fract(cc)-.5;
      float pebble=length(xy+hash(floor(cc))*.32-.16)-(.08+.106*hash(floor(cc)*3.4));
      col=mix(col,vec3(.926,.824,.685),.80*(1.-smoothstep(-.024,.03,pebble+.058*noise2(q*11.)))*step(.53,hash(floor(cc))));
      col*=.46+.54*smoothstep(1.25,.50,h);
      col*=.79+.21*max(0.,dot(normalize(p.xz-uDisk.xy),vec2(-.87,.54)));
      col=mix(vec3(.221,.269,.086),col,smoothstep(.098,.126,h+.026*m));
      gl_FragColor=vec4(col*uFade,1.);
    }`,{},{side:T.DoubleSide}))
  const pebbles=[[-.20,-1.89,.204],[1.43,-1.51,.216],[3.93,-.4,.249],[-1.75,3.9,.18],
    [-.29,-3.59,.162],[-3.81,2.38,.14],[-3.95,.41,.151],[.41,3.78,.117]]
  const pebbleMaterial=art(`varying vec3 nor;
    void main(){nor=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    `varying vec3 nor;
    void main(){float x=dot(normalize(nor),vec3(-.514,.764,.38));
      gl_FragColor=vec4(mix(vec3(.529,.456,.337),vec3(.928,.865,.72),smoothstep(-.272,.883,x)),1.);}`)
  const stones=pebbles.map(([x,z,r],i)=>{
    const o=mesh(scene,new T.IcosahedronGeometry(r,0),pebbleMaterial)
    o.rotation.y=.8*sin(i*3.7)
    o.position.set(x,-.006,z)
    return o
  })
  return t=>{
    const s=gate(t,29.29,29.693,30.434,30.881)
    for(const o of stones){o.visible=s>.01;o.scale.set(1.39*s,.612*s,.801*s)}
    rim.visible=t>5.6&&t<49.79
    m.uniforms.cellScale.value.set(...scaleAt(t))
  }
}
export function landNotes(t,b,project){
  const {alpha,code,c,path,label,glow}=b
  if(t<24.7||t>30.1)return
  alpha(gate(t,24.73,24.963,25.566,25.706),()=>{
    code('wave.ts',284,[[28,'float hash1(vec2 p) { vec3 q ='],['','fract(vec3(p.xyx) * 0.1031); q'],['','+= dot(q, q.yzx + 33.33);'],['',t<25.26?'return `fract((q.x + q.y) *`':'return fract((q.x + q.y) *'],['',t<25.26?'`q.z); }`':'q.z); }']],33,55)
    for(let i=0;i<9;i++){
      const u=sat(t,24.942+i*.063,25.219+i*.063)
      if(u<=0||u>=1)continue
      const p=project(-3.6+(i%3-1)*2,0,-3.55+(Math.floor(i/3)-1)*2)
      const x=mix(204, p[0],u),y=mix(544,p[1],u)-230*sin(u*PI)
      alpha(sin(PI*u),()=>label(grid[3+Math.floor(i/3)][3+i%3].toFixed(2),[x,y],gold,33,false,18))
    }
  })
  alpha(gate(t,25.587,25.82,26.38,26.576),()=>{
    const [x,y]=scaleAt(t).map(n=>n.toFixed(1)),h=t>26.08?'`':''
    code('land.ts',272,[[127,'noise2(q0 * vec2('+h+x+', '+y+h+'))']])
  })
  alpha(gate(t,26.486,26.742,27.906,28.15),()=>{
    code('land.ts',294,[[76,'mix(${hex("■6CAD42#6CAD42")},'],['','${hex("■AAD152#AAD152")},'],['','smoothstep(0.28, 0.72, tone));']],33)
    const f=ramp(t,26.821,27.298),y=617
    let grad=c.createLinearGradient(150,0,668,0)
    grad.addColorStop(0,'#282623');grad.addColorStop(1,'#eae1ca')
    c.fillStyle=grad;c.fillRect(150,y+29,518,31);c.lineWidth=1.4;c.strokeStyle=white;c.strokeRect(150,y+29,518,31)
    label('0',[150,y+84],pale,30);label('1',[668,y+84],pale,30)
    grad=c.createLinearGradient(150,0,668,0);grad.addColorStop(0,'#6cad42');grad.addColorStop(1,'#aad152')
    alpha(ramp(t,26.787,26.943),()=>{
      c.fillStyle=grad;c.fillRect(150,y-25,44+f*474,45);c.strokeRect(150,y-25,44+f*474,45)
      c.fillRect(624,y-25-(1-f)*102,44,45)
    })
    alpha(f,()=>path([[680,y-1],[mix(680,815,ramp(t,27.14,27.40)),y-1]],white,2))
  })
  alpha(gate(t,28.043,28.253,29.733,30.065),()=>{
    code('land.ts',294,[[133,'earth = mix(${hex("■DAC388#DAC388")},'],['','${hex("■ECDAA2#ECDAA2")}, ...);'],null,[144,'mix(green, earth, '+(t>28.097&&t<28.396?'`soil`':'soil')+');']],33,57)
    for(let j=0;j<2;j++){
      const dest=j?project(2.51,0,-2.762):project(-3.08,0,4.56)
      const phase=j?sat(t,28.484,28.814):sat(t,28.353,28.75)
      b.swatch(j?'#ecdaa2':'#dac388',j?[301,412]:[539,355],dest,phase,45,j?125:68)
    }
  })
}
