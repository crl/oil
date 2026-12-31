import * as T from 'three'
import {noise,common,material,mesh,uniforms,rng,rgb} from '../light.js'
import {TREE,LAWN,LAND,RADIUS,sunZ,v,gate,ramp,curve,blend,mix,cos,sin,min,max,hypot,abs,PI,TWO,clamp} from './track.js'
export const lab={
  uDisk:{value:v(0,0,112)},uFade:{value:1},uMagic:{value:0},uTurf:{value:1},
  uSky:{value:1},uPhase:{value:0},uFull:{value:1},uGhost:{value:0},uThreshold:{value:.86},
  uLeafCount:{value:1500},uSurface:{value:0},uRaw:{value:0},uCut:{value:1},uChip:{value:1},
  uGrassShow:{value:0},uNear:{value:7200},uMoss:{value:1},uBark:{value:1},
  uLightMix:{value:1},uShadowMix:{value:1},uSunColor:{value:0}
}
export const art=(vert,frag,extra={},style={})=>material(vert,frag,{extra:{...lab,...extra},...style})
export function geom(attributes,index=null,instance=false){
  const g=instance?new T.InstancedBufferGeometry():new T.BufferGeometry()
  for(const [name,[array,size,isInstance]] of Object.entries(attributes)){
    const Type=isInstance?T.InstancedBufferAttribute:T.BufferAttribute
    g.setAttribute(name,new Type(new Float32Array(array),size))
    if(isInstance)g.instanceCount=array.length/size
  }
  if(index)g.setIndex(index)
  return g
}
export function unbound(parent,geometry,material,shadow=false){
  const o=mesh(parent,geometry,material,shadow)
  o.frustumCulled=false
  return o
}
export const skyFog=`
vec3 mist(vec3 color,vec3 p){
  float d=distance(p,cameraPosition);
  float ft=1.-exp(-max(0.,d-17.93)*.0223);
  ft+=.189*smoothstep(5.75,11.41,-p.z)*exp(-max(p.y,0.)*.238);
  vec3 haze=mix(vec3(.599,.779,.803),vec3(.698,.815,.721),smoothstep(22.,83.,d));
  return mix(color,haze,clamp(ft,0.,1.));
}
`
export const field=common+skyFog+`
uniform vec3 uDisk;
uniform float uFade,uTurf,uSky,uPhase,uGhost,uMagic,uFull,uLightMix,uShadowMix,uSunColor;
const vec2 treeBase=vec2(-5.16,-4.52), lawn=vec2(-5.74,-1.96), rockBase=vec2(-8.37,1.64);
float sliceAspect(){
  return 1.-.359*smoothstep(22.52,23.294,uPhase)*(1.-smoothstep(24.,24.778,uPhase));
}
float disk(vec2 q){return length((q-uDisk.xy)/vec2(1.,sliceAspect()))-uDisk.z;}
// Keep the edge, the grass seeds and the cutaway's mask on the same path.
float trail(vec2 p){
  float z=p.y;
  float x=mix(-1.52+.62*sin(z*.77),.287,smoothstep(-10.4,-6.,z));
  x=mix(x,-4.791+.362*sin(1.56*z),smoothstep(-4.661,-.75,z));
  x-=5.58*smoothstep(3.13,4.68,z);
  float right=mix(1.62,8.911,smoothstep(-10.84,-6.62,z));
  x=mix(5.5+2.2*sin(.483*z),x,smoothstep(-14.75,-8.03,z));
  right=max(right,x+1.637);
  float wide=max(x-p.x,p.x-right);
  float isle=length((p-rockBase-vec2(.37,1.531))*vec2(.62,1.18))-1.332;
  // A tapering grass bank between the path and the autumn tree.
  float verge=1.-length((p-vec2(-1.282,-3.524-0.061*p.x))*vec2(.162,.952));
  return max(min(wide,isle),min(1.53*verge,3.882-p.x));
}
float dirt(vec2 p){
  vec2 warp=vec2(fb(p*.943),fb(p.yx*1.24))-.5;
  float road=trail(p+.683*warp)+.881*(fb(p*1.153)-.48)+.413*(fb(p*5.11)-.51);
  return road;
}
float relief(){
  return 1.-.886*smoothstep(5.427,5.905,uPhase)*(1.-smoothstep(6.183,6.69,uPhase));
}
float hill(vec2 p){
  float r=length(p-vec2(-2.6,-2.55));
  float y=1.7+1.3*sin(p.x*.34+.82)+.93*cos(.42*p.y+p.x*.15)+1.2*sin(p.x*.21+p.y*.35);
  y+=max(0.,r-15.)*(.113+.076*sin(p.x*.18+p.y*.035));
  return smoothstep(9.55,23.,r)*y*.543*relief();
}
// Soft pools of occlusion below distant trees extend beyond the small
// depth atlas. Wind moves the pinholes of light by a few centimetres.
float wideShot(){
  return max(1.-smoothstep(5.37,6.531,uPhase),smoothstep(48.33,49.27,uPhase));
}
float sunPatch(vec2 q){
  float wide=wideShot()*smoothstep(3.499,3.934,uPhase);
  if(wide<=.0)return 0.;
  vec2 wind=q+vec2(.035*uWind*sin(uTime*1.68+q.x),0.);
  float flecks=fb(wind*vec2(2.81,5.22))-.49;
  float edge=noise2(wind*vec2(.72,1.08))-.53;
  float d=length((q-vec2(-2.07,-4.27))*vec2(.241,.581));
  float d2=length((q-vec2(-10.31,-8.16))*vec2(.199,.326));
  float d3=length((q-vec2(-6.877,1.753))*vec2(.267,1.284));
  float d4=length((q-vec2(3.96,-6.93))*vec2(.358,.711));
  float shell=min(min(d,d2),min(d3,d4))+.342*edge+.32*flecks;
  float holes=smoothstep(.164,.322,flecks+.139*edge);
  return wide*(1.-smoothstep(.879,1.011,shell))*(1.-holes*.977);
}
vec3 shade(vec3 c,vec3 p){
  float l=mix(1.,sunlight(p+vec3(0,.022,0)),uShadowMix);
  return c*mix(mix(vec3(.389,.566,.623),vec3(.218,.396,.424),wideShot()),vec3(1.),min(l,1.-.956*sunPatch(p.xz)));
}
float spotlight(vec2 p){
  float r=length(p-lawn);
  float w=1.276+1.79*smoothstep(20.65,21.19,uPhase)+6.84*smoothstep(22.34,22.92,uPhase);
  return 1.-smoothstep(.126*w,.472*w,r);
}
vec3 wash(vec3 c,vec3 p){
  float g=uFade;
  g*=1.-uTurf*(1.-spotlight(p.xz)*(.61+.62*smoothstep(21.99,22.67,uPhase)));
  c*=g;
  c=mix(c,vec3(.11765),uTurf*(1.-spotlight(p.xz)));
  return mix(c,mist(c,p),uSky);
}
`
export function heightAt(x,z){
  const r=hypot(x+2.6,z+2.55)
  const y=1.7+1.3*sin(x*.34+.82)+.93*cos(.42*z+x*.15)+1.2*sin(x*.21+z*.35)+max(0,r-15)*(.113+.076*sin(x*.18+z*.035))
  return ramp(r,9.55,23)*y*.543
}
export function road(x,z){
  let left=mix(-1.52+.62*sin(z*.77),.287,ramp(z,-10.4,-6))
  left=mix(left,-4.791+.362*sin(1.56*z),ramp(z,-4.661,-.75))-5.58*ramp(z,3.13,4.68)
  left=mix(5.5+2.2*sin(.483*z),left,ramp(z,-14.75,-8.03))
  const right=max(mix(1.62,8.911,ramp(z,-10.84,-6.62)),left+1.637)
  const verge=1-hypot((x+1.282)*.162,(z+3.524+.061*x)*.952)
  return max(min(max(left-x,x-right),hypot((x+8)*.62,(z-3.171)*1.18)-1.332),min(1.53*verge,3.882-x))
}
import {leafCue,grassCue,mossCue} from './cues.js'
export const mossAt=mossCue
export const leafTotal=t=>t<9.7?1500:leafCue(t)
export const tuftTotal=t=>t<16.8?11000:t<22.22?Math.round(curve(t,[[21.33,1],[21.8,2],[22.02,3],[22.22,4]],true)):grassCue(t)
export function setLight(t){
  const opening=1-ramp(t,5.473,6.365),sky=max(1-ramp(t,5.644,5.918),ramp(t,49.491,50.693))
  const treeCut=gate(t,5.57,6.58,22.65,23.173)
  const inPatch=gate(t,17.113,17.375,22.538,22.826)
  const terrain=gate(t,24.765,25.024,29.48,29.78)
  const framing=gate(t,5.953,6.561,16.04,16.869)
  const diskPos=blend(blend(LAND,[-4.97,0,-4.31],treeCut),[-4.341,0,1.847],framing)
  const radius=mix(mix(RADIUS,6.015,treeCut),8.169,framing)+1.449*gate(t,30.516,31.177,39.584,40.418)+2.74*gate(t,39.75,40.183,40.455,40.916)+64*max(opening**2,ramp(t,48.21,49.65)**2)
  lab.uDisk.value.set(diskPos[0],diskPos[2]+4.71*gate(t,5.817,6.077,6.104,6.483)+2.081*gate(t,22.52,23.294,24.,24.778),radius+2.67*gate(t,5.847,6.123,6.154,6.491))
  lab.uSky.value=sky
  lab.uFade.value=(1-.42*gate(t,6.1,6.6,12.126,12.669))*(1-.603*gate(t,30.57,31.01,39.24,39.663))*(1-.184*gate(t,39.772,40.415,49.4,49.961))*(1-.664*gate(t,42.1,42.42,45.16,45.52))
  lab.uTurf.value=inPatch
  lab.uGhost.value=gate(t,6.53,6.91,10.91,11.42)
  lab.uSurface.value=terrain
  lab.uPhase.value=t
  lab.uLeafCount.value=leafTotal(t)
  lab.uNear.value=tuftTotal(t)
  lab.uThreshold.value=mossAt(t)
  lab.uBark.value=1-gate(t,6.68,7.0,11.96,12.70)
  lab.uLightMix.value=1-gate(t,11.99,12.48,13.82,14.21)
  lab.uShadowMix.value=ramp(t,3.33,3.98)*(1-gate(t,12.01,12.86,13.76,14.13))*(1-gate(t,24.805,25.02,29.355,29.696))
  lab.uSunColor.value=1-gate(t,6.58,6.84,12.16,12.73)
  uniforms.uSun.value.set(-.6,.7,sunZ(t)).normalize()
  uniforms.uTime.value=t;uniforms.uWind.value=1
  uniforms.uHero.value.set(0,0,0)
}
// Two passes use separate shadow targets. Save the other camera's uniforms
// so seeking in the film cannot leave stale light data in the free camera.
export function depthStage(renderer,scene){
  const size=2048
  const map=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size,T.UnsignedIntType)})
  const cam=new T.OrthographicCamera(-13,13,13,-13,.1,63)
  const depth=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
  cam.layers.set(1)
  const centre=v(-2.35,0,-2.36)
  return ()=>{
    cam.position.copy(uniforms.uSun.value).multiplyScalar(31).add(centre);cam.lookAt(centre)
    cam.updateMatrixWorld()
    uniforms.uShadow.value=map.depthTexture
    uniforms.uLightSpace.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    scene.overrideMaterial=depth
    renderer.setRenderTarget(map);renderer.render(scene,cam)
    renderer.setRenderTarget(null);scene.overrideMaterial=null
  }
}
