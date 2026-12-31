import {execFileSync,spawn} from 'node:child_process'
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {FRAMES,RATE,END,CHAPTERS,SHOTS} from '../src/film/track.js'

const original=process.argv[2]||process.env.REFERENCE
if(!original)throw Error('请传入原片的本机路径')
const movie='outputs/Miguo-Full-Process.mp4'
const comparison='outputs/Miguo-Comparison.mp4'
const raw=resolve('outputs/film')
await mkdir(raw,{recursive:true})
const ff=(...args)=>execFileSync('ffmpeg',['-hide_banner','-v','error','-nostdin','-y',...args],{stdio:['ignore','ignore','inherit']})
const probe=file=>JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams','-show_chapters',file],{encoding:'utf8'}))
const font=process.env.CN_FONT||'/System/Library/Fonts/Hiragino Sans GB.ttc'
const mono=process.env.MONO_FONT||'/System/Library/Fonts/Menlo.ttc'
function titles(){
  const title=(x,text,tint='0xf6faf6',size=25)=>"drawtext=fontfile='"+font+"':fontsize="+size+":text='"+text+"':fontcolor="+tint+":x="+x+":y=(70-text_h)/2"
  const middle="drawtext=fontfile='"+mono+"':fontsize=20:text='%{pts\\:hms}     %{eif\\:n+1\\:d\\:4} / "+FRAMES+"':fontcolor=0xd1d4cd:x=(w-text_w)/2:y=(70-text_h)/2"
  const shotNames=SHOTS.map(([t,name],i)=>{
    const start=Math.round(t*RATE),end=Math.round((SHOTS[i+1]?.[0]??END)*RATE)-1
    return title('205',String(i+1).padStart(2,'0')+'   '+name,'0xbccec3',23)+":enable='between(n,"+start+","+end+")'"
  })
  return ['pad=1920:610:0:70:color=0x151918',
    'drawbox=x=959:y=70:w=2:h=540:color=0x151918:t=fill',title(35,'参考原片'),
    'drawbox=x=171:y=21:w=2:h=28:color=0x556159:t=fill',
    ...shotNames,title('w-text_w-35','米果 · 三维复刻','0xf3d494'),middle].join(',')
}
if(process.argv.includes('--label')){
  ff('-ss','0.5','-i',original,'-ss','0.5','-i',original,'-filter_complex','[0:v]scale=960:540[a];[1:v]scale=960:540[b];[a][b]hstack=inputs=2,'+titles()+'[out]','-map','[out]','-frames:v','1','-q:v','2',raw+'/test-header.jpg')
  process.exit()
}
const stats=probe(movie),source=probe(original)
for(const file of [stats,source]){
  assert.equal(+file.streams[0].nb_frames,FRAMES)
  assert.equal(file.streams[0].r_frame_rate,RATE+'/1')
  assert.equal(file.streams[0].width,1920)
  assert.equal(file.streams[0].height,1080)
}
function measure(){
  // Decode both files at every timestamp. Retain the maximum frame-to-frame
  // change and luminance spans; these flag rendering faults, not likeness.
  const w=128,h=72,n=w*h
  const proc=spawn('ffmpeg',['-v','error','-nostdin','-i',original,'-i',movie,'-filter_complex',
    '[0:v]scale='+w+':'+h+':flags=area,format=gray[a];[1:v]scale='+w+':'+h+':flags=area,format=gray[b];[a][b]vstack[out]',
    '-map','[out]','-fps_mode','passthrough','-f','rawvideo','pipe:1'],{stdio:['ignore','pipe','inherit']})
  const results=[]
  let rest=Buffer.alloc(0),last=null
  proc.stdout.on('data',chunk=>{
    rest=Buffer.concat([rest,chunk])
    while(rest.length>=n*2){
      const a=rest.subarray(0,n*2);rest=rest.subarray(n*2)
      let y0=0,y1=0,d0=0,d1=0,err=0,lo=255,hi=0
      for(let k=0;k<n;k++){
        y0+=a[k];y1+=a[n+k];err+=Math.abs(a[k]-a[n+k])
        lo=Math.min(lo,a[n+k]);hi=Math.max(hi,a[n+k])
        if(last){d0+=Math.abs(a[k]-last[k]);d1+=Math.abs(a[n+k]-last[n+k])}
      }
      results.push({frame:results.length+1,ref:y0/n,film:y1/n,motion:d1/n,refmotion:d0/n,diff:err/n,span:hi-lo})
      last=a
    }
  })
  return new Promise((res,rej)=>{proc.on('error',rej);proc.on('close',code=>code?rej(new Error('decoder failed '+code)):res(results))})
}
const metrics=await measure()
assert.equal(metrics.length,FRAMES)
const dull=metrics.filter(f=>f.span<13).length
assert.equal(dull,0)
const rows=metrics.map(r=>[r.frame,...[r.ref,r.film,r.motion,r.refmotion,r.diff].map(y=>y.toFixed(4)),r.span].join(','))
await writeFile(raw+'/luma.csv','frame,ref,render,delta,ref_delta,abs_diff,range\n'+rows.join('\n')+'\n')
const report=SHOTS.map(([t,title],i)=>{
  const a=Math.round(t*RATE),b=Math.round((SHOTS[i+1]?.[0]??END)*RATE)
  const span=metrics.slice(a,b)
  const mean=k=>(span.reduce((s,e)=>s+e[k],0)/span.length).toFixed(2)
  const peak=span.reduce((p,e)=>p.motion>e.motion?p:e)
  return [title,a+1,b,mean('ref'),mean('film'),mean('motion'),mean('refmotion'),mean('diff'),peak.frame,peak.motion.toFixed(2)]
})
await writeFile(raw+'/shot-report.csv','title,in,out,reference,film,motion,orig_motion,abs_diff,peak_frame,peak_delta\n'+report.map(r=>r.join(',')).join('\n')+'\n')
console.log(FRAMES,'frames decoded, no blank frames. Peak differences',metrics.slice().sort((a,b)=>(b.motion-b.refmotion)-(a.motion-a.refmotion)).slice(0,14).map(r=>[r.frame,(r.frame/60).toFixed(3),r.motion.toFixed(2),r.refmotion.toFixed(2)]))
if(process.argv.includes('--measure'))process.exit()
ff('-i',original,'-i',movie,'-filter_complex','[0:v]scale=960:540:flags=lanczos,setsar=1[a];[1:v]scale=960:540:flags=lanczos,setsar=1[b];[a][b]hstack=inputs=2,'+titles()+',format=yuv420p[out]',
  '-map','[out]','-map','1:a:0','-map_chapters','1','-metadata','title=米果与风之原野 · 同步分镜对照','-c:v','libx264','-preset','fast','-crf','17.7','-g','120','-force_key_frames',CHAPTERS.map(([t])=>t).join(','),'-movflags','+faststart','-c:a','copy',raw+'/compare-draft.mp4')
const cmp=probe(raw+'/compare-draft.mp4')
assert.equal(+cmp.streams[0].nb_frames,FRAMES)
assert.equal(cmp.chapters.length,CHAPTERS.length)
await rename(raw+'/compare-draft.mp4',comparison)
const selected=[0.131,0.631,1.097,1.565,2.728,3.801,4.981,6.025,7.432,8.529,9.288,10.117,11.18,12.347,14.087,15.022,17.086,17.69,18.123,18.585,20.17,21.58,22.746,23.637,24.302,25.064,25.53,26.043,26.677,27.682,28.81,29.612,30.67,31.641,32.583,33.474,34.671,36.759,37.81,38.831,40.334,41.428,42.511,43.56,44.588,45.24,46.544,47.748,48.747,50.083,50.692,51.237,52.973,54.072,54.718,56.369]
assert.equal(selected.length,SHOTS.length)
for(const [i,t] of selected.entries())assert(t>=SHOTS[i][0]&&t<(SHOTS[i+1]?.[0]??END))
for(const [name,times,cols,len] of [['all',selected,2,864],['cover',[1.517,2.77,9.27,14.046,18.51,25.555,34.49,38.873,44.521,48.323,50.59,54.666],2,902]]){
  const sel=times.map(t=>'eq(n\\,'+Math.round(t*RATE)+')').join('+')
  ff('-i',comparison,'-vf','select=\''+sel+'\',scale='+len+':-2:flags=lanczos,tile='+cols+'x'+Math.ceil(times.length/cols)+':padding=5:color=0x161c19','-frames:v','1','-q:v','2',name==='cover'?'outputs/Miguo-Shots.jpg':raw+'/all.jpg')
}
console.log(comparison,cmp.streams[0].duration)
