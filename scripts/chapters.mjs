import {execFileSync} from 'node:child_process'
import {resolve,join} from 'node:path'
import {mkdir,rename,writeFile,unlink} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {FRAMES,RATE,END,CHAPTERS} from '../src/film/track.js'

const root=resolve(process.argv[2]||'outputs')
const source=join(root,'Miguo-Full-Process.mp4'),dir=join(root,'分段'),temp=join(root,'film','parts')
await Promise.all([dir,temp].map(d=>mkdir(d,{recursive:true})))
const ff=(...args)=>execFileSync('ffmpeg',['-v','error','-nostdin','-y',...args],{encoding:'utf8',maxBuffer:4*1024*1024})
const probe=file=>JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_chapters','-of','json',file],{encoding:'utf8'}))
const hashes=file=>ff('-i',file,'-map','0:v:0','-fps_mode','passthrough','-f','framemd5','-').trim().split('\n').filter(r=>r&&!r.startsWith('#')).map(row=>row.split(',').at(-1).trim())
const ref=probe(source)
assert.equal(+ref.streams[0].nb_frames,FRAMES)
assert.equal(ref.chapters.length,CHAPTERS.length)
const decoded=hashes(source)
assert.equal(decoded.length,FRAMES)
const produced=[],checks=[]
for(const [i,[start,name]] of CHAPTERS.entries()){
  const n=String(i+1).padStart(2,'0'),end=CHAPTERS[i+1]?.[0]??END
  const first=Math.round(start*RATE),last=Math.round(end*RATE),frames=last-first
  const len=(end-start).toFixed(6),filename=n+'-'+name+'.mp4'
  assert(Math.abs(+ref.chapters[i].start_time-start)<.0001)
  const video=join(temp,'v'+n+'.mp4'),mix=join(temp,filename)
  // A closed keyframe at every chapter head lets us copy the encoded video.
  // Count packets, not a time span, to retain the last two reordered B frames.
  ff('-ss',String(start),'-i',source,'-map','0:v:0','-frames:v',String(frames),'-map_chapters','-1','-map_metadata','-1','-c:v','copy',video)
  // Trim the original soundtrack on audio sample boundaries. AAC packets do
  // not divide evenly into video frames, so re-encode only the chapter audio.
  ff('-i',video,'-ss',String(start),'-t',len,'-i',source,'-map','0:v:0','-map','1:a:0','-map_chapters','-1','-map_metadata','-1',
    '-metadata','title='+n+' · '+name+' | 米果与风之原野','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',mix)
  const [v,a]=probe(mix).streams
  assert.equal(+v.nb_frames,frames);assert.equal(v.r_frame_rate,RATE+'/1')
  assert.equal(+v.width,1920);assert.equal(+v.height,1080)
  assert.equal(+v.start_time,0);assert.equal(+a.start_time,0)
  assert(Math.abs(+v.duration-Number(len))<.001)
  assert(Math.abs(+a.duration-Number(len))<=.001)
  const part=hashes(mix)
  assert.equal(part.length,frames)
  for(let j=0;j<frames;j++)assert.equal(part[j],decoded[first+j],filename+' decoded mismatch at '+(first+j+1))
  checks.push([filename,first+1,last,frames,v.duration,a.duration,part.length].join(','))
  console.log(filename,frames,'matching frames',v.duration,a.duration)
  produced.push([mix,join(dir,filename)])
  await unlink(video)
}
assert.equal(checks.length,8)
for(const [from,to] of produced)await rename(from,to)
await writeFile(join(root,'film','chapter-check.csv'),'\uFEFF文件,首帧,末帧,帧数,视频时长,音频时长,画面一致帧数\n'+checks.join('\n')+'\n')
console.log(FRAMES,'frames identical to master after decoding.')
