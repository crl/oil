import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {CHAPTERS,SHOTS,FRAMES,RATE} from '../src/film/track.js'
await mkdir('outputs',{recursive:true})
const html=await readFile('src/review.html','utf8')
const data={frames:FRAMES,rate:RATE,chapters:CHAPTERS.map(([t,title,detail])=>[Math.round(t*RATE),title,detail]),shots:SHOTS.map(([t,title])=>[Math.round(t*RATE),title])}
await writeFile('outputs/逐镜对照.html',html.replace('/*TIMELINE*/',()=>JSON.stringify(data)))
