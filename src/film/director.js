import * as T from 'three'
import {mesh,uniforms,material,noise} from '../light.js'
import {W,H,A,track,projector,clamp,gate,END} from './track.js'
import {art,depthStage,setLight} from './world.js'
import {backdrop} from './sky.js'
import {ground,landNotes} from './land.js'
import {forest} from './trees.js'
import {arborNotes} from './arbor-notes.js'
import {vegetation,grassNotes} from './grass.js'
import {fxLayer,transitions} from './transition.js'
import {boulder,stoneNotes} from './stone.js'
import {performanceFor} from './actor.js'
import {spells} from './sparks.js'
import {pen} from './pen.js'

function compose(renderer,scene,camera,ink,fx,girl,wand){
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),samples:4})
  const quad=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
  const shaders=art(`
    varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
  `,noise+`
    uniform sampler2D photo,depthMap,glyph;
    uniform mat4 inverseVP;
    uniform vec3 eye;
    uniform vec2 px;
    uniform float uTime;
    varying vec2 st;
    `+transitions+`
    void main(){
      vec3 c=texture2D(photo,st).rgb;
      float z=texture2D(depthMap,st).r;
      if(uTime<4.63)c=opening(c);
      else if(uTime>6.5&&uTime<11.5)c=ghostEdge(c);
      else if(uTime>=47.14&&uTime<51.74)c=encoded(c,z);
      else if(uTime>=51.74)c=portrait(c,z);
      float full=smoothstep(3.768,4.456,uTime)*(1.-smoothstep(5.464,5.964,uTime))
                 +smoothstep(50.21,51.026,uTime);
      if(full>.0001)c=mix(c,atmosphere(c,z),full);
      // Dissolve the child and her staff as one silhouette with the topsoil.
      if((uTime>24.72&&uTime<25.07)||(uTime>29.33&&uTime<29.74)){
        vec4 body=texture2D(actor,st);
        float f=1.-smoothstep(24.765,25.041,uTime)+smoothstep(29.365,29.705,uTime);
        c=c*(1.-f*body.a)+f*body.rgb;
      }
      vec4 paint=texture2D(glyph,st);
      c=c*(1.-paint.a)+paint.rgb;
      // The halo is shared by every spark, so its cost stays fixed at burst peaks.
      if(uTime>40.08&&uTime<46.82){
        vec3 gleam=textureLod(glyph,st,3.12).rgb*.63+textureLod(glyph,st,4.48).rgb*.39;
        float strength=smoothstep(40.12,40.81,uTime)*(1.-smoothstep(41.99,42.43,uTime))
                      +smoothstep(45.08,45.6,uTime)*(1.-smoothstep(46.,46.8,uTime));
        c+=gleam*(.078+.163*strength)*smoothstep(.35,.61,st.x+max(.0,.54-st.y))*(1.-.57*c);
        // Preserve her face while allowing a smaller amount of light to wrap
        // her lower legs and the base of the wand.
        vec4 body=texture2D(actor,st);
        float guard=smoothstep(.15,.49,st.y)*.68+.178;
        c=mix(c,c*(1.-body.a)+body.rgb,guard*max(.60*smoothstep(42.,42.411,uTime)*(1.-smoothstep(45.09,45.609,uTime)),strength));
      }
      gl_FragColor=vec4(c,1.);
    }
  `,{...fx.extra,photo:{value:target.texture},depthMap:{value:target.depthTexture},glyph:{value:ink.tex},inverseVP:{value:new T.Matrix4()},eye:{value:camera.position},px:{value:new T.Vector2()}},{depthTest:false,depthWrite:false})
  mesh(quad,new T.PlaneGeometry(2,2),shaders)
  const dims=new T.Vector2()
  const matrix=shaders.uniforms.inverseVP.value
  return ()=>{
    renderer.getDrawingBufferSize(dims)
    let w=Math.min(dims.x,Math.round(dims.y*A)),h=Math.min(dims.y,Math.round(dims.x/A))
    const x=Math.floor((dims.x-w)/2),y=Math.floor((dims.y-h)/2)
    target.setSize(w,h)
    shaders.uniforms.px.value.set(1/w,1/h)
    const t=uniforms.uTime.value
    const cutaway=t>24.72&&t<25.07||t>29.33&&t<29.74
    fx.render(t,w,h,cutaway)
    if(cutaway)girl.root.visible=wand.visible=false
    renderer.setRenderTarget(target);renderer.render(scene,camera)
    if(cutaway)girl.root.visible=wand.visible=true
    matrix.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
    renderer.setRenderTarget(null);renderer.setClearColor(0x141414)
    renderer.setViewport(x/renderer.getPixelRatio(),y/renderer.getPixelRatio(),w/renderer.getPixelRatio(),h/renderer.getPixelRatio())
    renderer.render(quad,ortho)
    renderer.setViewport(0,0,dims.x/renderer.getPixelRatio(),dims.y/renderer.getPixelRatio())
  }
}
export function director(renderer,girl){
  const stage=new T.Scene(),camera=new T.PerspectiveCamera(),ink=pen()
  const grass=vegetation(stage)
  const terrain=ground(stage),sky=backdrop(stage),trees=forest(stage)
  const stone=boulder(stage)
  const actor=performanceFor(stage,girl),sparks=spells(stage,trees.sproutStars)
  const fx=fxLayer(renderer,stage,camera,girl,trees,stone)
  const shadow=depthStage(renderer,stage),draw=compose(renderer,stage,camera,ink,fx,girl,actor.wandProp.root)
  const oldScene=girl.root.parent,oldPos=new T.Vector3()
  const sun=new T.Vector3(),map=new T.Matrix4()
  let oldShadow,oldWind,oldHeading,cinema=false
  function restore(){
    if(!cinema)return
    actor.restore()
    oldScene.add(girl.root);girl.root.position.copy(oldPos)
    girl.root.rotation.y=oldHeading;girl.root.visible=true;girl.star.visible=true
    uniforms.uSun.value.copy(sun);uniforms.uLightSpace.value.copy(map)
    uniforms.uWind.value=oldWind;uniforms.uShadow.value=oldShadow;cinema=false
  }
  function film(t){
    if(!cinema){
      oldPos.copy(girl.root.position);oldHeading=girl.root.rotation.y
      sun.copy(uniforms.uSun.value);map.copy(uniforms.uLightSpace.value)
      oldShadow=uniforms.uShadow.value;oldWind=uniforms.uWind.value
      stage.add(girl.root);cinema=true
    }
    t=clamp(t,0,END-1/60)
    setLight(t);track(camera,t)
    const project=projector(camera)
    girl.root.visible=t<6.36||t>22.94&&t<25.07||t>29.33&&t<30.96||t>39.81
    actor.update(t);sparks.update(t)
    terrain(t);sky(t);trees.update(t);grass(t);stone.update(t)
    ink.begin()
    sparks.paint(t,ink,project,actor)
    arborNotes(t,ink,project,trees)
    grassNotes(t,ink,project)
    landNotes(t,ink,project)
    stoneNotes(t,ink,project,stone)
    const halo=t>40.08&&t<46.82
    ink.tex.generateMipmaps=halo
    ink.tex.minFilter=halo?T.LinearMipmapLinearFilter:T.LinearFilter
    ink.tex.needsUpdate=true
    shadow();draw()
  }
  return {film,restore}
}
