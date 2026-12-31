import './review.mjs'
import {open} from './browser.mjs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {FRAMES,SHOTS} from '../src/film/track.js'
await mkdir('outputs/film',{recursive:true})
const {browser,page,errors}=await open(1536,870,null)
try{
  const url=pathToFileURL(resolve('outputs/逐镜对照.html')).href
  await page.goto(url+'?t=1.5667')
  const idle=()=>page.waitForFunction(()=>document.querySelector('video').readyState>=2&&!document.querySelector('video').seeking,null,{timeout:20000})
  await idle()
  const ready=()=>page.waitForTimeout(120)
  const read=()=>page.evaluate(()=>[Number(document.getElementById('seek').value),Math.floor(document.querySelector('video').currentTime*60+.0001),document.getElementById('current').textContent,document.querySelector('canvas').width])
  await ready()
  console.log('Initial state',await read())
  assert.equal(await page.locator('#failure').isVisible(),false)
  assert.equal(await page.locator('#directory button').count(),SHOTS.length)
  assert.deepEqual(await read(),[94,94,'字符汇流',1920])
  const snap=async name=>{await idle();await ready();await page.screenshot({path:'outputs/film/'+name+'.png'})}
  await snap('review-side')
  const jump=async i=>{
    const n=Math.round(SHOTS[i][0]*60)
    await page.locator('#directory button').nth(i).click()
    await idle()
    const [f,t,title]=await read()
    assert.equal(f,n);assert.equal(t,n);assert.equal(title,SHOTS[i][1])
  }
  for(let i=0;i<SHOTS.length;i++)await jump(i)
  await page.keyboard.press('Digit8')
  await idle()
  assert.equal((await read())[0],3120)
  await page.keyboard.press('BracketRight')
  await page.click('#next');await idle()
  assert.equal((await read())[1],3201)
  await page.keyboard.press('ArrowLeft')
  await idle()
  assert.equal((await read())[1],3200)
  for(const mode of ['miguo','source','mix','wipe']){
    await page.click('[data-mode="'+mode+'"]')
    assert.equal((await read())[3],960)
  }
  await page.fill('#seek','3285')
  const box=await page.locator('canvas').boundingBox()
  await page.mouse.move(box.x+box.width*.92,box.y+box.height*.4)
  await page.mouse.down();await page.mouse.move(box.x+box.width*.33,box.y+box.height*.54);await page.mouse.up()
  assert(Math.abs(+(await page.inputValue('#balance'))-33)<2)
  await snap('review-wipe')
  await page.click('[data-mode="pair"]')
  await page.selectOption('#speed','1.5')
  await page.click('#sound')
  await jump(0)
  await page.click('#loop')
  await page.waitForTimeout(1245)
  let state=await page.evaluate(()=>{let v=document.querySelector('video');return [v.currentTime,v.paused,v.muted,v.playbackRate]})
  console.log('Short loop at 1.5×',state)
  assert(state[0]<.57&&!state[1]&&!state[2]&&state[3]===1.5)
  await page.click('#loop')
  await page.click('#sound')
  await page.waitForTimeout(733)
  assert((await read())[0]>32)
  await page.click('#play')
  await page.fill('#seek',String(FRAMES-1));await idle()
  assert.equal((await read())[1],FRAMES-1)
  await page.click('#play');await page.waitForTimeout(488);assert((await read())[0]<150)
  await page.setViewportSize({width:390,height:844})
  await jump(32)
  await snap('review-mobile')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390)
  await page.click('[data-mode="mix"]')
  await page.fill('#balance','65')
  await snap('review-mobile-mix')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390)
  assert.equal(errors.length,0)
  console.log('All 56 frame marks, stepping, wipe, mix, video, loop, sound, restart and mobile passed.')
}finally{await browser.close()}
