import './build.mjs'
import {open} from './browser.mjs'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {mkdir,writeFile,rename} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {FRAMES,RATE,END,CHAPTERS,SHOTS} from '../src/film/track.js'

const width=1920,height=1080
const root=resolve('outputs')
const temp=resolve('outputs/film')
await mkdir(temp,{recursive:true})
const dest=resolve(root,'Miguo-Full-Process.mp4'),draft=resolve(temp,'rendering.mp4')
const meta=resolve(temp,'chapters.ffmeta'),start=performance.now()
const chapters=CHAPTERS.map(([t,name],i)=>['[CHAPTER]','TIMEBASE=1/'+RATE,'START='+Math.round(t*RATE),'END='+Math.round((CHAPTERS[i+1]?.[0]??END)*RATE),'title='+name].join('\n'))
await writeFile(meta,[';FFMETADATA1','title=米果与风之原野 · 全流程','comment=动画画面使用 Three.js 分帧渲染。原声来自用户提供的参考视频。',...chapters].join('\n')+'\n')
const lines=SHOTS.map(([t,title],i)=>{
  const begin=Math.round(t*RATE),end=Math.round((SHOTS[i+1]?.[0]??END)*RATE)
  return [i+1,begin+1,end,(begin/RATE).toFixed(3),(end/RATE).toFixed(3),title].join(',')
})
await writeFile(resolve(root,'镜头时间表.csv'),'\uFEFF镜头,首帧,末帧,开始秒,结束秒,内容\n'+lines.join('\n')+'\n')
const {page,browser,errors}=await open(width,height)
let proc
try{
  proc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-y',
    '-f','image2pipe','-framerate',String(RATE),'-c:v','mjpeg','-i','-',
    '-i','assets/reference-audio.m4a','-f','ffmetadata','-i',meta,
    '-map','0:v:0','-map','1:a:0','-map_metadata','2','-map_chapters','2',
    '-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-c:v','libx264','-preset','medium','-crf','16.5','-maxrate','38M','-bufsize','61M',
    '-g','120','-force_key_frames',CHAPTERS.map(([t])=>t).join(','),'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-c:a','copy','-movflags','+faststart',draft],{stdio:['pipe','inherit','inherit']})
  const done=once(proc,'close')
  proc.stdin.on('error',err=>errors.push(err.message))
  const checks=new Set(SHOTS.map(([t])=>Math.round(t*RATE)))
  checks.add(FRAMES-1)
  for(let i=0;i<FRAMES;i++){
    const bytes=await page.evaluate(t=>{
      studio.film(t)
      const view=document.querySelector('#view')
      return view.toDataURL('image/jpeg',.985).split(',')[1]
    },i/RATE)
    if(errors.length)throw Error(errors.join(', '))
    const buf=Buffer.from(bytes,'base64')
    if(!(i%120)||i===FRAMES-1){
      const seconds=(performance.now()-start)/1000
      console.log((i+1)+'/'+FRAMES+' · '+(i/RATE).toFixed(3)+' s · '+Math.round(seconds)+' s elapsed')
    }
    if(checks.has(i))await writeFile(resolve(temp,'f'+String(i+1).padStart(4,'0')+'.jpg'),buf)
    if(!proc.stdin.write(buf))await once(proc.stdin,'drain')
  }
  proc.stdin.end();assert.equal((await done)[0],0)
  const ff=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_chapters','-of','json',draft],{encoding:'utf8'}))
  const video=ff.streams.find(s=>s.codec_type==='video'),audio=ff.streams.find(s=>s.codec_type==='audio')
  assert.equal(video.width,width);assert.equal(video.height,height)
  assert.equal(+video.nb_frames,FRAMES);assert.equal(video.r_frame_rate,RATE+'/1')
  assert(Math.abs(Number(video.duration)-END)<.001);assert(Math.abs(Number(audio.duration)-END)<.023)
  assert.equal(ff.chapters.length,CHAPTERS.length)
  await rename(draft,dest)
  console.log(dest,video.nb_frames,video.duration,audio.duration,ff.chapters.length,'chapters')
}finally{
  if(proc&&proc.exitCode===null)proc.kill()
  await browser.close()
}
