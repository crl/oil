import * as T from 'three'
import {mesh,material,noise} from './light.js'
import {codeStreams} from './letter-flow.js'

const {sin,cos,tan,atan,PI,min,max}=Math
function ease(t,a,b){const x=min(1,max(0,(t-a)/(b-a)));return x*x*(3-2*x)}
const pos=new T.Vector3(),rot=new T.Quaternion(),attitude=new T.Euler(0,0,0,'YXZ')
// Frame the feet in normalized picture coordinates, then hand the exact pose
// back to the interactive camera. Portrait views use a shorter lateral dolly.
export function openingCamera(camera,t,hero){
  const blend=ease(t,4.91,6), progress=ease(t,.89,4.72)
  const aspect=camera.aspect,wide=min(1,aspect/1.35)
  const fov=(62-9*progress)*PI/180
  const d=12.55-3.22*progress
  const yaw=-.146+.19*progress, pitch=-.062+.134*progress
  const x=-.136*progress*min(1.78,aspect),y=.209+.153*progress
  const ext=2*d*tan(fov*.5)
  rot.setFromEuler(attitude.set(-pitch,yaw,0))
  pos.set(x*ext,y*ext,d).applyQuaternion(rot).add(hero)
  pos.lerp(camera.position,blend)
  rot.slerp(camera.quaternion,blend)
  camera.position.copy(pos);camera.quaternion.copy(rot)
  const lens=2*atan(tan(fov*.5)*(1+.23*(1-wide)))*180/PI
  const value=lens+(37-lens)*blend
  if(camera.fov!==value){camera.fov=value;camera.updateProjectionMatrix()}
}

const screen=`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`
const composite=noise+`
varying vec2 st;
uniform sampler2D world,skyDepth,bed,bedDepth,actor,words;
uniform float time;
uniform vec2 foot,star,px;
uniform vec3 eye;
uniform mat4 toWorld;
vec3 positionOf(float z){
  vec4 p=toWorld*vec4(st*2.-1.,z*2.-1.,1.);
  return p.xyz/p.w;
}
vec3 blurWords(vec2 q,float radius){
  vec2 d=radius/px;
  return .25*(texture2D(words,q+d).rgb+texture2D(words,q-d).rgb+
              texture2D(words,q+d*vec2(-1,1)).rgb+texture2D(words,q+d*vec2(1,-1)).rgb);
}
const vec3 gold=vec3(1.,.864,.43);
const vec3 charcoal=vec3(.115,.114,.116);
float flare(vec2 p){
  float r=length(p);
  return exp(-r*31.)*.66+exp(-r*96.)+
      exp(-2150.*abs(p.x*p.y)-r*21.)*.62;
}
vec3 chamber(vec3 dir){
  vec3 col=charcoal+vec3(.019,.024,.021)*exp(-7.*abs(dir.y));
  vec2 q=eye.xz+dir.xz*eye.y/max(.001,-dir.y);
  float d=length(q);
  float floorMask=(1.-smoothstep(14.7,15.5,d))*step(dir.y,0.);
  if(floorMask>.001){
    // Blurred reflections in the dark stage become a grid only at ignition.
    float a=max(0.,time-.133);
    vec2 refl=vec2(st.x,foot.y*2.-st.y);
    vec2 hall=vec2(st.x,1.-st.y+.04);
    vec3 ink=blurWords(hall,9.)*.38+blurWords(hall,16.)*.23;
    vec2 colStep=vec2(.0045,.0014);
    vec3 figure=(texture2D(actor,refl).rgb+texture2D(actor,refl+colStep).rgb+
                  texture2D(actor,refl-colStep).rgb)*.09;
    col+=floorMask*(ink*.52+figure*exp(-d*.46)+vec3(.012,.016,.008));
    float r=a*11.75;
    float wave=r-d;
    float rise=smoothstep(.0,.14,a)*(1.-smoothstep(.83,1.26,a));
    vec2 g=abs(fract((q+.05)*.69+.5)-.5)/max(fwidth(q*.69),vec2(.0001));
    float grid=1.-smoothstep(.12,1.08,min(g.x,g.y));
    float line=exp(-abs(wave)*10.)+.33*exp(-abs(wave)*1.98);
    float wake=.28*exp(-.41*abs(wave))+.068*exp(-.12*d);
    float rings=.23*exp(-12.*abs(wave-.56));
    col+=floorMask*rise*(vec3(1.,.967,.68)*(line+rings+wake+grid*smoothstep(-1.,1.6,wave)*.74));
  }
  return col;
}
vec3 grow(vec3 col){
  float depth=texture2D(bedDepth,st).x;
  vec3 p=positionOf(depth);
  float distant=depth>=.999999?1.:smoothstep(9.,24.,length(p.xz));
  col=mix(col,texture2D(bed,st).rgb,distant*smoothstep(3.04,3.69,time));
  if(depth>=.999999)return col;
  vec2 sq=p.xz*3.76;
  vec2 cell=floor(sq);
  float d=length((cell+.5)/3.76);
  float id=hash(cell);
  float arrival=.302+d*.092+(id-.5)*.265+(noise2(cell*.138)-.5)*.20;
  float a=time-arrival;
  float edge=max(abs(fract(sq.x)-.5),abs(fract(sq.y)-.5));
  float tile=1.-smoothstep(.437,.5,edge);
  float delay=smoothstep(8.,21.,d);
  float visible=smoothstep(-.022,.084,a)*mix(tile,1.,smoothstep(.16,.36,a));
  float flash=smoothstep(.0,.047,a)*(1.-smoothstep(.061,.34,a));
  vec3 on=texture2D(bed,st).rgb;
  vec3 tileLight=mix(vec3(.81,.66,.27),vec3(1.,1.,.79),id);
  on=mix(on,tileLight,flash*.95)+gold*.18*flash;
  float rim=exp(-7.6*abs(a-.1))*(.07+.13*id);
  return mix(col,on,visible*(1.-delay))+gold*rim*(1.-delay);
}
vec3 finish(vec3 col){
  float depth=texture2D(skyDepth,st).x;
  vec3 p=positionOf(depth);
  float d=length(p.xz);
  float farView=smoothstep(16.,33.,d);
  float paint=3.21+.052*min(16.,d)+.045*p.y;
  paint=mix(paint,3.41+.13*clamp(p.y*.083,0.,1.),farView);
  // All strokes in a patch arrive together, with a soft broken leading edge.
  float h=noise2(p.xz*2.6+p.y*.6);
  paint+=(h-.49)*.17;
  if(depth>=.999999)paint=3.39;
  float k=smoothstep(paint-.13,paint+.23,time);
  k=max(k,smoothstep(4.32,4.58,time));
  vec3 pigment=texture2D(world,st).rgb;
  return mix(col,pigment,k);
}
void main(){
  vec3 col;
  if(time<4.6){
    vec3 dir=normalize(positionOf(.8)-eye);
    col=grow(chamber(dir));
    vec3 wordsHere=texture2D(words,st).rgb;
    float collect=smoothstep(.82,1.8,time);
    vec3 glow=texture2D(words,st,2.8).rgb*.48+texture2D(words,st,4.5).rgb*.33;
    col+=wordsHere*(.97+.06*collect)+glow*(.17+.52*collect);
    if(time>=3.06)col=finish(col);
    vec4 figure=texture2D(actor,st);
    col=col*(1.-figure.a)+figure.rgb;
    vec2 q=(st-star)*vec2(px.x/px.y,1.);
    float flash=.72*exp(-28.*(time-.39)*(time-.39));
    col+=vec3(1.,.99,.47)*flare(q)*(.44+flash);
    float contact=length((st-foot)*vec2(px.x/px.y,.94));
    col+=gold*exp(-contact*9.)*.53*exp(-21.*(time-.54)*(time-.54));
  }else{
    col=texture2D(world,st).rgb;
  }
  vec2 coord=st-.5;
  col*=1.-.25*dot(coord,coord);
  col+=vec3(.07,.043,.006)*smoothstep(.5,1.,st.y)*(1.-st.x)*smoothstep(3.3,4.6,time);
  col+=.003*(hash(gl_FragCoord.xy)-.5);
  gl_FragColor=vec4(col,1.);
}`

export function makeReveal(renderer,scene,camera,girl,atlas){
  const time={value:10},streams=codeStreams(scene,atlas,time)
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
  const quad=new T.Scene()
  const size=new T.Vector2(),foot=new T.Vector2(),star=new T.Vector2()
  const point=new T.Vector3(),toWorld=new T.Matrix4(),clearColor=new T.Color()
  const depth=samples=>new T.WebGLRenderTarget(1,1,{samples,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
  const world=depth(innerWidth<700?2:4),bed=depth(0)
  const actor=new T.WebGLRenderTarget(1,1,{samples:2})
  const words=new T.WebGLRenderTarget(1,1,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const pass=material(screen,composite,{depthTest:false,depthWrite:false,extra:{
    world:{value:world.texture},skyDepth:{value:world.depthTexture},words:{value:words.texture},
    bed:{value:bed.texture},bedDepth:{value:bed.depthTexture},actor:{value:actor.texture},
    time,foot:{value:foot},star:{value:star},px:{value:size},toWorld:{value:toWorld},eye:{value:camera.position}
  }})
  mesh(quad,new T.PlaneGeometry(2,2),pass)
  girl.root.traverse(o=>o.layers.enable(3))
  const projected=(obj,out)=>{
    obj.getWorldPosition(point);point.project(camera)
    out.set(point.x*.5+.5,point.y*.5+.5)
  }
  const draw=(rt,what,layer)=>{
    rt.setSize(size.x,size.y)
    camera.layers.set(layer)
    renderer.setRenderTarget(rt)
    renderer.render(what,camera)
  }
  return age=>{
    time.value=age
    const layers=camera.layers.mask,alpha=renderer.getClearAlpha()
    renderer.getDrawingBufferSize(size)
    if(age<4.6){
      camera.updateMatrixWorld()
      toWorld.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
      projected(girl.root,foot);projected(girl.star,star)
      renderer.getClearColor(clearColor)
      renderer.setClearColor(0,0)
      draw(actor,scene,3)
      draw(words,streams,0)
      draw(bed,scene,2)
      renderer.setClearColor(clearColor,alpha)
    }
    if(age>=3.06)draw(world,scene,0)
    camera.layers.mask=layers
    renderer.setRenderTarget(null)
    renderer.render(quad,ortho)
  }
}
