import {build} from 'esbuild'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
await mkdir('dist',{recursive:true})
const text=path=>readFile(path,'utf8')
const files=['meadow','miguo','light','spell','film/sky','film/trees','film/grass','film/land','film/stone']
const source=await Promise.all(files.map(f=>text('src/'+f+'.js')))
const soundtrack=(await readFile('assets/reference-audio.m4a')).toString('base64')
const avatar=(await readFile("assets/school.glb")).toString("base64")
const result=await build({entryPoints:['src/index.js'],bundle:true,minify:true,write:false,format:'iife',define:{AVATAR:JSON.stringify(avatar),SKETCH:JSON.stringify(source)},target:'es2021',legalComments:'inline'})
const html=await text('src/view.html')
const css=await text('src/ui.css')
const license=await text('node_modules/three/LICENSE')
await writeFile('dist/index.html',html.replace('<!--AUDIO-->',()=>soundtrack).replace('/*STYLE*/',()=>css).replace('/*BUNDLE*/',()=>result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))+'\n<!-- Three.js\n'+license+'\n-->')
