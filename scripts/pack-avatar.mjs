// Flatten the CC0 VRM sample to the subset of glTF used by the performance.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const data=fs.readFileSync('assets/base.vrm')
const length=data.readUInt32LE(12),g=JSON.parse(data.subarray(20,20+length))
assert.equal(data.length,data.readUInt32LE(8))
assert.equal(g.extensions.VRM.meta.title,'Base_Female')
assert.equal(g.extensions.VRM.meta.licenseName,'CC0')
function view(i){
  let v=g.bufferViews[i],start=28+length+v.byteOffset
  return data.subarray(start,start+v.byteLength)
}
const thumbs=[],maps=[],tex=[],blocks=[],views=[]
let offset=0
function append(bytes,extra={}){
  const n=views.push({...extra,buffer:0,byteOffset:offset,byteLength:bytes.length})-1
  const padding=Buffer.alloc((4-bytes.length%4)%4)
  blocks.push(bytes,padding);offset+=bytes.length+padding.length
  return n
}
for(let [i,m] of g.materials.entries()){
  const index=m.pbrMetallicRoughness.baseColorTexture.index
  const image=g.images[g.textures[index].source]
  let bytes=view(image.bufferView)
  if(bytes.length>240000){
    const res=i===7||i===10?1024:512
    bytes=execFileSync('ffmpeg',['-loglevel','error','-i','pipe:0','-vf','scale='+res+':-1:flags=lanczos','-pix_fmt','rgba','-vcodec','png','-compression_level','9','-f','image2pipe','pipe:1'],{input:bytes,maxBuffer:8e6})
  }
  maps.push({...image,bufferView:append(bytes)})
  tex.push({source:i})
  m.pbrMetallicRoughness={baseColorTexture:{index:i}}
  delete m.normalTexture;delete m.emissiveTexture
}
const keep=[2,3,7,11,13,16,26,30,31,37]
const accessors=[],accessorMap=new Map()
function copy(index){
  if(accessorMap.has(index))return accessorMap.get(index)
  const obj=g.accessors[index],v=obj.bufferView
  const copy={...obj,bufferView:append(view(v),g.bufferViews[v])}
  const ix=accessors.push(copy)-1
  accessorMap.set(index,ix);return ix
}
for(const skin of g.skins)skin.inverseBindMatrices=copy(skin.inverseBindMatrices)
for(const m of g.meshes){
  m.primitives=m.primitives.filter(p=>p.material!==11&&p.material!==8)
  for(const p of m.primitives){
    p.indices=copy(p.indices)
    for(const [a,i] of Object.entries(p.attributes))p.attributes[a]=copy(i)
    if(p.targets){
      p.targets=keep.map(k=>({POSITION:copy(p.targets[k].POSITION),NORMAL:copy(p.targets[k].NORMAL)}))
      p.extras.targetNames=keep.map(k=>p.extras.targetNames[k])
    }
  }
}
delete g.extensions;g.extensionsUsed=['KHR_materials_unlit']
g.asset.copyright='VRoid Project / pixiv Inc. Base_Female (CC0). Runtime adaptation for Windsong.'
Object.assign(g,{images:maps,textures:tex,buffers:[{byteLength:offset}],accessors,bufferViews:views})
const json=Buffer.from(JSON.stringify(g))
const text=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
const uint=x=>{const out=Buffer.alloc(4);out.writeUInt32LE(x);return out}
fs.writeFileSync('assets/school.glb',Buffer.concat([Buffer.from('glTF'),uint(2),uint(28+offset+text.length),uint(text.length),Buffer.from('JSON'),text,uint(offset),Buffer.from('BIN\0'),...blocks]))
console.log('Packed',Math.round(offset/1024),'KiB')
