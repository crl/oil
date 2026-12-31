import './build.mjs'
import {open} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

await mkdir('outputs/film',{recursive:true})
const {page,browser,errors}=await open(1280,720,null)
try{
  await page.goto(pathToFileURL(resolve('dist/index.html')).href+'?pause')
  await page.waitForFunction(()=>!document.querySelector('#cinema').hidden)
  const report=await page.evaluate(async()=>{
    const stats=[],pause=document.querySelector('#toggle'),seek=document.querySelector('#seek')
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    for(const t of [0,1.9,4.15,7.2,10.83,14.75,17.83,21.27,25.19,32.77,40.89,41.49,43.22,44.49,45.56,48.45,50.2,54.03]){
      seek.value=String(Math.round(t*60))
      seek.dispatchEvent(new Event('input'))
      await frame();await frame()
      pause.click()
      const times=[await frame()]
      while(times[times.length-1]-times[0]<659)times.push(await frame())
      pause.click()
      const d=times.slice(1).map((time,i)=>time-times[i])
      stats.push([t,Math.round((times.length-1)*1000/(times.at(-1)-times[0])),Math.round(Math.max(...d))])
    }
    return stats
  })
  console.table(report)
  if(errors.length)throw Error(errors.join('; '))
  await writeFile('outputs/film/motion.json',JSON.stringify(report))
}finally{await browser.close()}
