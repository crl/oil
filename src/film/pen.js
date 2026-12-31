import * as T from 'three'
import {W,H,TWO,cos,sin,PI,clamp,blend} from './track.js'
export const gold='#f7b55f',pale='#fff8d9',lineColor='#ffca7f',white='#fffbee'
const dl='#c9cfb0',ink='#d6d6d4',blue='#92d4ef',num='#b6caa2'
function attr(word){
  if(/^-?[0-9]/.test(word))return num
  if(/^['"#]/.test(word))return '#d9a78b'
  if(/^(const|float|vec[234]|let|new|int|bool|void|double|of)$/.test(word))return '#73b8ef'
  if(/^(return|export|if|for|else|in|switch)$/.test(word))return '#ca90cc'
  if(/^(Math|Vector3|Color|normalize)$/.test(word))return '#67d4b0'
  if(/^(LEAFY|SUN|NEAR|TINTS|SPARK|SPARKLES)$/.test(word))return '#61c9eb'
  if(/^(mix|hex|noise2|texture2D|sunlit|fract|dot|floor|skirtBurst|sqrt|hash1|flakes|block|push|smoothstep|random)$/.test(word))return '#e7e5ae'
  if(/^[a-zA-Z_$]/.test(word))return blue
  return ink
}
export function pen(){
  const el=document.createElement('canvas');el.width=W;el.height=H
  const c=el.getContext('2d',{alpha:true})
  const tex=new T.CanvasTexture(el)
  tex.generateMipmaps=false;tex.minFilter=T.LinearFilter
  tex.premultiplyAlpha=true
  const font=(size,weight=400)=>weight+' '+size+'px Menlo,Consolas,monospace'
  function begin(){
    c.resetTransform();c.globalAlpha=1;c.globalCompositeOperation='source-over'
    c.lineCap='round';c.lineJoin='round';c.textBaseline='middle';c.textAlign='left'
    c.shadowBlur=0;c.clearRect(0,0,W,H)
  }
  function alpha(op,fn){
    if(op<=.001)return
    c.save();c.globalAlpha*=clamp(op);fn();c.restore()
  }
  function path(ps,color=white,width=2,blur=0,fill=null,close=false){
    if(!ps.length)return
    c.beginPath();c.moveTo(ps[0][0],ps[0][1])
    for(let i=1;i<ps.length;i++)c.lineTo(ps[i][0],ps[i][1])
    if(close)c.closePath()
    c.shadowBlur=blur;c.shadowColor=color;c.strokeStyle=color;c.lineWidth=width
    if(fill){c.fillStyle=fill;c.fill()}
    if(width>0)c.stroke()
    c.shadowBlur=0
  }
  function dot(p,r=6,color=white,blur=12){
    c.fillStyle=color;c.shadowColor=color;c.shadowBlur=blur
    c.beginPath();c.arc(p[0],p[1],r,0,TWO);c.fill();c.shadowBlur=0
  }
  function glow(p,r,color='255,198,97',power=.62,sy=1){
    if(!(r>0))return
    c.save();c.translate(p[0],p[1]);c.scale(1,sy)
    const g=c.createRadialGradient(0,0,0,0,0,r)
    for(let [t,q] of [[0,1],[.12,.87],[.29,.54],[.55,.22],[1,0]])g.addColorStop(t,'rgba('+color+','+q*power+')')
    c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore()
  }
  function label(s,p,color=white,size=31,box=false,blur=10,align='center',weight=400){
    c.save();c.font=font(size,weight);c.textAlign=align
    if(box){
      const w=c.measureText(s).width
      c.fillStyle='#141315c0';c.fillRect(p[0]-w*.5-15,p[1]-size*.59,w+30,size*1.21)
    }
    c.fillStyle=color;c.shadowBlur=blur;c.shadowColor=blur>12?color:'#131006'
    c.fillText(s,p[0],p[1]);c.restore()
  }
  function arrow(a,b,col=gold,sz=15,width=3){
    const t=Math.atan2(b[1]-a[1],b[0]-a[0])
    path([a,b],col,width,9)
    const end=d=>[b[0]-sz*cos(t+d),b[1]-sz*sin(t+d)]
    path([end(.49),b,end(-.49)],col,width,8)
  }
  function ring(p,r,from=0,to=TWO,col=gold,w=2,glow=6){
    const steps=68
    path(Array.from({length:steps+1},(_,i)=>p(from+(to-from)*i/steps,r)),col,w,glow)
  }
  // Use the reference's filenames and line numbers as on-screen captions.
  // Only the moving operands are marked with backticks in the display strings.
  function code(file,y,rows,size=35,lh=57,base=150){
    if(file){
      label(file.endsWith('go')?'GO':'TS',[base-69,y],'#5eacc3',20,false,6,'left',500)
      label(file,[base,y],'#c4c6c5',24,false,6,'left')
      y+=61
    }
    for(const entry of rows){
      if(!entry){y+=lh*.45;continue}
      const [n,s,opacity=1]=entry
      alpha(opacity,()=>{
        if(n!==null&&n!=='')label(String(n),[base-46,y],'#929291',size,false,0,'right')
        let x=base,highlight=false,level=0
        const chars=s.match(/`|■[0-9a-fA-F]{6}|#[0-9a-fA-F]{6}|-?\d+(?:\.\d+)?|[a-zA-Z_$][\w$]*|\s+|./g)||[]
        c.font=font(size)
        for(const w of chars){
          if(w==='`'){highlight=!highlight;continue}
          if(w[0]==='■'){
            c.fillStyle='#'+w.slice(1);c.fillRect(x,y-size*.37,size*.69,size*.69)
            c.strokeStyle='#fffcdd96';c.lineWidth=1.5;c.strokeRect(x,y-size*.37,size*.69,size*.69);x+=size*.81;continue
          }
          const width=c.measureText(w).width
          if(w.trim()){
            let col=attr(w)
            if('([{'.includes(w))col=['#ffe45b','#da7bda','#74daf4'][level++%3]
            if(')]}'.includes(w))col=['#ffe45b','#da7bda','#74daf4'][level=Math.max(0,level-1)]
            if(highlight){
              glow([x+width/2,y],55+width*.5,'255,151,56',.155,.9)
              label(w,[x,y],lineColor,size,false,24,'left',600)
            }else label(w,[x,y],col,size,false,0,'left')
          }
          x+=width
        }
      })
      y+=lh
    }
  }
  function star(p,s,color='#ffffb6',angle=0,halo=1){
    c.save();c.globalCompositeOperation='lighter'
    if(halo>0)glow(p,s*1.85,color==='#ffffb6'?'255,224,123':color==='#ffffff'?'255,253,227':'185,246,57',.43*halo)
    c.translate(p[0],p[1]);c.rotate(angle);c.scale(s,s)
    c.beginPath();c.moveTo(0,-1)
    c.quadraticCurveTo(.04,-.08,.82,0);c.quadraticCurveTo(.06,.054,0,1)
    c.quadraticCurveTo(-.06,.054,-.82,0);c.quadraticCurveTo(-.04,-.08,0,-1)
    c.fillStyle=color;c.fill();c.restore()
  }
  // Send a color token from the code gutter to a projected point on a mesh.
  // The same normalized phase drives arrival size, the glint and its trail.
  function swatch(color,from,to,phase,width=42,lift=65){
    if(phase<=0||phase>=1)return
    const u=phase*phase*(3-2*phase),pos=blend(from,to,u)
    pos[1]-=lift*sin(u*PI)
    const w=24+(width-24)*u
    const a=Math.min(1,phase*14,(1-phase)*9)
    alpha(a,()=>{
      glow(pos,1.9*w,'255,222,148',.17)
      c.fillStyle=color;c.strokeStyle='#fffbe5bf';c.lineWidth=1.6
      c.fillRect(pos[0]-w/2,pos[1]-w/2,w,w)
      c.strokeRect(pos[0]-w/2,pos[1]-w/2,w,w)
    })
  }
  function cursor(x,y){
    const points=[[0,0],[3,40],[12,30],[20,46],[27,42],[19,27],[33,26]]
    path(points.map(([a,b])=>[x+a,y+b]),'#201e1c',2,5,'#f9f5eb',true)
  }
  return {el,c,tex,begin,alpha,path,dot,glow,label,arrow,ring,code,star,swatch,cursor}
}
