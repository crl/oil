import {readFile} from 'node:fs/promises'
const file=process.argv[2]
if(!file)throw Error('Pass one .glb or .vrm file')
const bytes=await readFile(file)
if(bytes.length<20||bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length||bytes.toString('ascii',16,20)!=='JSON')throw Error('Expected a complete binary glTF 2.0 file')
const g=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)))
const vrm=g.extensions?.VRMC_vrm||g.extensions?.VRM
const meshes=g.meshes??[],nodes=g.nodes??[],skins=g.skins??[]
const unique=values=>[...new Set(values)]
const labels=meshes.flatMap(m=>m.extras?.targetNames||m.primitives.flatMap(p=>p.extras?.targetNames||[]))
const jointIds=unique(skins.flatMap(s=>s.joints))
const images=g.images??[]
const summary={
  file,license:vrm?.meta?.licenseName??vrm?.meta?.licenseUrl??g.asset?.copyright??null,
  author:vrm?.meta?.author??vrm?.meta?.authors??null,
  meshes:meshes.length,joints:jointIds.length,
  namedJoints:jointIds.map(id=>nodes[id]?.name).filter(n=>/Head|Arm|Hand|Foot|Hips|Neck/i.test(n)),
  morphTargets:unique(labels),
  materials:unique((g.materials||[]).map(m=>m.name).filter(Boolean)),
  embeddedImages:images.filter(m=>m.bufferView!==undefined||m.uri?.startsWith('data:')).length,
  externalFiles:unique([...images,...g.buffers??[]].map(m=>m.uri).filter(s=>s&&!s.startsWith('data:'))),
  animations:(g.animations||[]).map((a,i)=>a.name??i)
}
console.log(JSON.stringify(summary,null,2))
