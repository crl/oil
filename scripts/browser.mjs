import {chromium} from "playwright-core"
import {resolve} from "node:path"
import {pathToFileURL} from "node:url"
export async function open(width=1440,height=900, query='test'){
  const browser=await chromium.launch({executablePath:process.env.CHROME || (process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/google-chrome'),headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width,height}})
  const errors=[]
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('console',msg=>{if(['error','warning'].includes(msg.type()))console.log(msg.text());if(msg.type()==='error')errors.push(msg.text())})
  if(query!==null) await page.goto(pathToFileURL(resolve('dist/index.html')).href+'?'+query)
  if(query==='test')await page.waitForFunction(()=>!!window.studio,null,{timeout:15000})
  return {page,browser,errors}
}
