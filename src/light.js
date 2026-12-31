import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export const {PI,sin,cos,sqrt,pow,abs,max,min}=Math, tau=2*PI
export function rng(seed=4526){return (a=0,b=1)=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return a+(b-a)*seed/4294967296
}}
export function group(parent,x=0,y=0,z=0){
  const o=new T.Group()
  parent.add(o);o.position.set(x,y,z);return o
}
export const rgb=hex=>new T.Color().setHex(parseInt(hex,16),T.LinearSRGBColorSpace)
export const uniforms={
  uTime:{value:0},uWind:{value:1},uSun:{value:new T.Vector3(-.52,.84,.36).normalize()},
  uShadow:{value:null},uLightSpace:{value:new T.Matrix4()},uFocus:{value:0},uHero:{value:new T.Vector3()}
}
export const noise=`
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise2(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fb(vec2 p){return noise2(p)*.55+noise2(p*2.47)*.27+noise2(p*5.3)*.13+noise2(p*13.1)*.05;}`
export const common=noise+`
uniform float uTime, uWind, uFocus;
uniform vec3 uSun,uHero;
uniform sampler2D uShadow;
uniform mat4 uLightSpace;
float sunlight(vec3 p) {
  vec3 q=(uLightSpace*vec4(p,1.)).xyz*.5+.5;
  if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 1.;
  float a=0.;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
    float z=texture2D(uShadow,q.xy+vec2(float(i),float(j))*.00052).x;
    a+=smoothstep(-.0001,.0001,z-q.z+.00065);
  }
  return mix(a/9.,1.,smoothstep(.41,.50,max(abs(q.x-.5),abs(q.y-.5))));
}
vec3 aerial(vec3 c,vec3 p){
  float d=distance(cameraPosition,p);
  float haze=1.-exp(-max(d-5.,0.)*.023);
  vec3 sky=mix(vec3(.52,.77,.86),vec3(.95,.96,.81),smoothstep(20.,75.,d));
  c=mix(c,sky,haze);
  return mix(c,vec3(.029,.065,.12),uFocus*smoothstep(1.,4.,length(p.xz-uHero.xz)));
}`
export function material(vert,frag,options={}){
  const {extra={},...rest}=options
  return new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:{...uniforms,...extra},...rest})
}
export function mesh(parent,g,m,shadow=false){
  const o=new T.Mesh(g,m); if(shadow)o.layers.enable(1);parent.add(o);return o
}
export function shadowPass(renderer,scene){
  const n=2048
  const map=new T.WebGLRenderTarget(n,n,{depthTexture:new T.DepthTexture(n,n,T.UnsignedIntType)})
  const cam=new T.OrthographicCamera(-10,10,10,-10,.1,55)
  cam.position.copy(uniforms.uSun.value).multiplyScalar(26);cam.position.z-=2
  cam.lookAt(0,0,-2);cam.updateMatrixWorld();cam.layers.set(1)
  uniforms.uShadow.value=map.depthTexture
  uniforms.uLightSpace.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  const depth=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
  return ()=>{
    scene.overrideMaterial=depth;renderer.setRenderTarget(map);renderer.render(scene,cam)
    scene.overrideMaterial=null;renderer.setRenderTarget(null)
  }
}
// Pigment, fill and the narrow band of sun on a turning edge.
function paint(kind){
  return material(`
  attribute vec3 pigment;
  varying vec3 vP,vN,vCol;
  void main(){
    vP=(modelMatrix*vec4(position,1.)).xyz;
    vN=mat3(modelMatrix)*normal;vCol=pigment;
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`,common+`
  varying vec3 vP,vN,vCol;
  void main(){
    vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);
    vec3 eye=normalize(cameraPosition-vP);
    float nd=dot(n,uSun);
    float diffuse=smoothstep(-.15,.06,nd);
    float rim=pow(1.-max(0.,dot(n,eye)),3.)*smoothstep(.12,.7,nd);
    vec3 col=vCol;
    #ifdef LANDMARK
      if(distance(cameraPosition,vP)<1.55) discard;
      float m=noise2(vP.xz*4.+vP.y);
      float l=smoothstep(-.1,.3,nd+m*.3)*sunlight(vP+n*.026);
      col*=mix(vec3(.54,.63,.75),vec3(1.09,1.02,.92),l);
      col*=.86+.18*m+.11*noise2(vP.xz*15.+vP.y*.51);
    #elif defined(INK)
      col*=.96+.04*nd;
    #elif defined(ROCK)
      vec2 uv=vec2(vP.x+vP.z*.57,vP.y-vP.z*.24);
      float m=fb(uv*6.);
      float wet=smoothstep(.53,.63,n.y*.57+m*.6-.18);
      col=mix(vCol,vec3(.47,.66,.23)+m*.16,wet);
      col+=floor(m*6.)*.029-.091;
      col*=mix(vec3(.43,.56,.71),vec3(1.04,1.,.86),(.35+.65*diffuse)*sunlight(vP+n*.024));
    #else
      col*=mix(vec3(.75,.71,.84),vec3(1.04,1.0,.98),diffuse)*(.96+nd*.065);
      col+=rim*vec3(.26,.21,.10);
      col+=pow(max(0.,dot(n,normalize(eye+uSun))),24.)*.075;
      col*=1.-smoothstep(.78,.99,1.-abs(dot(eye,n)))*.18;
    #endif
    gl_FragColor=vec4(aerial(col,vP),1.);
  }`,{defines:{[kind]:1},side:T.DoubleSide})
}
const mats={}
export function part(parent,geom,color,x=0,y=0,z=0,type='TOON'){
  geom.deleteAttribute('uv')
  const c=rgb(color),count=geom.attributes.position.count
  const colors=new Float32Array(count*3)
  for(let i=0;i<count;i++) c.toArray(colors,i*3)
  geom.setAttribute('pigment',new T.BufferAttribute(colors,3))
  const o=mesh(parent,geom,mats[type]??=paint(type),type!=='INK')
  o.position.set(x,y,z);return o
}
// Bake unmoving sibling pieces together, keeping movable joints separate.
export function batch(parent){
  const sets=new Map()
  for(const o of [...parent.children]){
    if(!o.isMesh||!o.geometry.attributes.pigment)continue
    const a=sets.get(o.material)||[]
    sets.set(o.material,a)
    o.updateMatrix()
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry
    g.applyMatrix4(o.matrix);a.push(g);parent.remove(o)
  }
  sets.forEach((gs,m)=>{mesh(parent,mergeGeometries(gs),m,!m.defines.INK);gs.forEach(g=>g.dispose())})
}
export function ball(p,c,x,y,z,rx,ry=rx,rz=rx,type='TOON',quality=22){
  return part(p,new T.SphereGeometry(1,quality,Math.ceil(quality*.72)).scale(rx,ry,rz),c,x,y,z,type)
}
export function rod(p,c,a,b,r1,r2=r1,type='TOON',sides=12){
  const A=new T.Vector3(...a), B=new T.Vector3(...b),d=B.clone().sub(A)
  const g=new T.CylinderGeometry(r2,r1,d.length(),sides)
  const o=part(p,g,c,...A.lerp(B,.5).toArray(),type)
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o
}
export function line(p,c,points,w,type='TOON',closed=false){
  const path=new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q)),closed)
  return part(p,new T.TubeGeometry(path,max(8,points.length*3),w,6,closed),c,0,0,0,type)
}
export function texture(size,draw){
  const el=document.createElement('canvas'); el.width=el.height=size
  draw(el.getContext('2d'),size)
  const tex=new T.CanvasTexture(el);tex.colorSpace=T.NoColorSpace;return tex
}
