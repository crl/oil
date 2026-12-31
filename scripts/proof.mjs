import './build.mjs'
import {open} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const folder=process.env.PROOF || 'outputs/film'
await mkdir(folder,{recursive:true})
const args=process.argv.slice(2),width=Number(process.env.PROOF_WIDTH||1280),height=Math.round(width*9/16)
const {page,browser,errors}=await open(width,height)
try{
  const frames=args.length?args.map(Number):[0,1.5,3,5,7.25,9,10.4,11.24,12.6,15,17.5,20,23.5,25.6,26.6,28.5,29.75,31.7,33.63,35.12,37,38.95,41,42.68,44.53,46.62,48.62,50.47,52.5,54,55.14,56.5]
  for(let t of frames){
    const data=await page.evaluate(t=>{
      studio.film(t)
      return document.querySelector('#view').toDataURL('image/jpeg',.965).split(',')[1]
    },t)
    await writeFile(join(folder,'scene-'+t+'.jpg'),Buffer.from(data,'base64'))
    if(errors.length>0)throw new Error(errors.join('\n'))
  }
  console.log(frames.length+' scenes verified at '+width+'x'+height)
}finally{await browser.close()}
