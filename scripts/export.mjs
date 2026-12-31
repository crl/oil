import {build} from 'esbuild'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {open} from './browser.mjs'
const avatar=(await readFile('assets/school.glb')).toString('base64')
const result=await build({entryPoints:['scripts/avatar-studio.js'],bundle:true,write:false,format:'iife',define:{AVATAR:JSON.stringify(avatar)},target:'es2021'})
const {browser,page,errors}=await open(1024,1024,null)
try{
  await mkdir('outputs',{recursive:true})
  await page.addScriptTag({content:result.outputFiles[0].text})
  const data=await page.evaluate(()=>window.exportModel())
  if(errors.length)throw Error(errors.join('\n'))
  await writeFile('outputs/Miguo.glb',Buffer.from(data,'base64'))
  for(const [name,a] of [['front',0],['profile',Math.PI*.5],['back',Math.PI]]){
    const image=await page.evaluate(a=>preview(a),a)
    await writeFile('outputs/avatar-'+name+'.png',Buffer.from(image.split(',')[1],'base64'))
  }
}finally{await browser.close()}
