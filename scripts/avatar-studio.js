import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {miguo} from '../src/miguo.js'
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true})
renderer.setSize(1000,1000)
document.body.appendChild(renderer.domElement)
const lens=new T.OrthographicCamera(-1,1,1,-1,.1,10)
lens.position.z=2
// Write the wardrobe shader's albedo to UV space. Expand the triangle
// borders before the centre pass so bilinear filtering cannot expose seams.
function bake(o){
  const mat=o.material
  const fragment=mat.fragmentShader.split('#if defined(FACE)||')[0]+'gl_FragColor=vec4(c,1.);}'
  const atlas=new T.ShaderMaterial({
    vertexShader:`
      varying vec2 vUV;varying vec3 vN,vWorld,rest;
      uniform vec2 delta;
      void main(){
        rest=position;vN=normal;vWorld=position;vUV=uv;
        gl_Position=vec4(2.*uv-1.+delta,0.,1.);
      }
    `,
    fragmentShader:fragment,defines:mat.defines,side:T.DoubleSide,depthWrite:false,depthTest:false,
    uniforms:{...mat.uniforms,delta:{value:new T.Vector2()}}
  })
  const scene=new T.Scene()
  const piece=new T.Mesh(o.geometry,atlas);piece.frustumCulled=false;scene.add(piece)
  const n=mat.defines.SOCK||mat.defines.SHIRT||mat.defines.FACE||mat.defines.IRIS?1024:512
  const rt=new T.WebGLRenderTarget(n,n,{depthBuffer:false})
  renderer.setRenderTarget(rt);renderer.setClearColor(0,0);renderer.clear()
  renderer.autoClear=false
  for(let s=2;s>=0;s--){
    const count=s===0?1:8
    for(let i=0;i<count;i++){
      const a=i*Math.PI*.25
      atlas.uniforms.delta.value.set(Math.cos(a),Math.sin(a)).multiplyScalar(2*s/n)
      renderer.render(scene,lens)
    }
  }
  const pixels=new Uint8Array(n*n*4)
  renderer.readRenderTargetPixels(rt,0,0,n,n,pixels)
  renderer.setRenderTarget(null);renderer.autoClear=true;atlas.dispose();rt.dispose()
  const canvas=document.createElement('canvas');canvas.width=canvas.height=n
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer),n,n),0,0)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.flipY=false
  const key=Object.keys(mat.defines)[0]
  map.name='Miguo_'+key
  return new T.MeshStandardMaterial({name:map.name,map,alphaTest:.42,side:mat.side,roughness:.89})
}
function trim(g){
  // The source shares the full vertex array between material groups.
  // Keep indexed vertices and their corresponding morph and skin attributes.
  const lookup=[...new Set(g.index.array)]
  const ids=new Map(lookup.map((id,index)=>[id,index]))
  function copy(a){
    const data=new a.array.constructor(lookup.length*a.itemSize)
    lookup.forEach((k,i)=>data.set(a.array.subarray(k*a.itemSize,(k+1)*a.itemSize),i*a.itemSize))
    return new T.BufferAttribute(data,a.itemSize,a.normalized)
  }
  const next=new T.BufferGeometry()
  for(const [key,v] of Object.entries(g.attributes))next.setAttribute(key,copy(v))
  for(const [key,v] of Object.entries(g.morphAttributes))next.morphAttributes[key]=v.map(copy)
  next.morphTargetsRelative=g.morphTargetsRelative
  next.setIndex(Array.from(g.index.array,k=>ids.get(k)));return next
}
window.exportModel=async()=>{
  const set=new T.Scene(),girl=await miguo(set)
  girl.update(1,0,0,0,0)
  const rig=girl.root.children[0]
  const bone=n=>rig.getObjectByName('J_Bip_'+n)
  bone('R_UpperArm').rotation.z=-1.226
  bone('R_LowerArm').rotation.set(0,0,.045)
  bone('R_Hand').rotation.set(.35,0,-.201)
  bone('C_Head').rotation.set(0,0,0)
  rig.name='Miguo'
  rig.userData={base:'Base_Female · VRoid Project / pixiv Inc. (CC0)',costume:'Windsong · Miguo'}
  let id=0
  rig.traverse(o=>{
    if(!o.isMesh)return
    if(o.isSkinnedMesh){
      o.material=bake(o);o.geometry=trim(o.geometry);o.name=o.material.name+'_'+id++
      if(o.morphTargetInfluences){
        const names=['Fun','Joy','BrowSmile','Relax','Blink','EyeSmile','LipUp','Smile','Laugh','Ah']
        o.morphTargetDictionary=Object.fromEntries(names.map((s,i)=>[s,i]))
      }
    }else{
      o.name='Detail_'+id++
      const geom=o.geometry,attr=geom.getAttribute('pigment')
      for(let i=0;i<attr.count;i++){
        const col=new T.Color().fromBufferAttribute(attr,i).convertSRGBToLinear()
        attr.setXYZ(i,col.r,col.g,col.b)
      }
      geom.setAttribute('color',attr);geom.deleteAttribute('pigment')
      o.material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.8})
    }
  })
  rig.updateMatrixWorld(true)
  const file=await new GLTFExporter().parseAsync(rig,{binary:true,trs:true})
  const {scene:check}=await new GLTFLoader().parseAsync(file,'')
  const studio=new T.Scene()
  studio.background=new T.Color('#dce9e8')
  const key=new T.DirectionalLight('#ffebd5',2.1);key.position.set(-3,4,5)
  studio.add(check,key,new T.HemisphereLight(0xffffff,0xffefed,2))
  const camera=new T.OrthographicCamera(-1.43,1.43,1.43,-1.43,.01,30)
  camera.position.set(0,1.3,7);camera.lookAt(0,1.3,0)
  window.preview=angle=>{check.rotation.y=angle;renderer.render(studio,camera);return renderer.domElement.toDataURL()}
  const data=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(new Blob([file]))})
  return data.split(',')[1]
}
