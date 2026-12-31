import './build.mjs'
import {open} from './browser.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const width=1920,height=1080,fps=30,frames=21*fps
await mkdir('outputs',{recursive:true})
const {page,browser,errors}=await open(width,height)
try{
  // An explicit frame clock keeps every pose independent of the wall clock.
  const proc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','-','-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','fast','-crf','19','-maxrate','18M','-bufsize','32M','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','outputs/Miguo-Windsong.mp4'],{stdio:['pipe','inherit','inherit']})
  const done=once(proc,'close')
  for(let i=0;i<frames;i++){
    const bytes=await page.evaluate(t=>{studio.reel(t);return document.querySelector('canvas').toDataURL('image/jpeg',.961).split(',')[1]},i/fps)
    if(!proc.stdin.write(Buffer.from(bytes,'base64')))await once(proc.stdin,'drain')
    if(!(i%60))console.log('Frame',i,'of',frames)
    if(errors.length)throw Error(errors.join(', '))
  }
  proc.stdin.end();assert.equal((await done)[0],0)
}finally{await browser.close()}
