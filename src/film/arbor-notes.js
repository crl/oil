import {TREE,v,PI,TWO,sin,cos,curve,sunZ,ramp,sat,gate,clamp,mix,blend,min,max,abs,floor} from './track.js'
import {clusters,bole,radiusAt} from './trees.js'
import {leafTotal} from './world.js'
import {white,pale,gold,lineColor} from './pen.js'
import {rng} from '../light.js'
const rows=[
 '[0.1, 5.7, 0.0, 2.0, 1.55]',
 '[2.35, 4.85, 0.35, 1.55, 1.08]',
 '[1.0, 4.70, 2.15, 1.50, 1.00]',
 '[-1.45, 4.95, 1.85, 1.45, 1.10]',
 '[-2.50, 4.75, -0.35, 1.55, 1.02]',
 '[-0.95, 5.00, -2.20, 1.45, 1.10]',
 '[1.45, 4.80, -1.90, 1.50, 1.05]',
 '[1.20, 6.55, 0.95, 1.35, 1.10]',
 '[-1.25, 6.60, 0.55, 1.40, 1.15]',
 '[0.15, 6.50, -1.30, 1.35, 1.05]',
 '[0.05, 7.35, 0.05, 1.30, 0.95]'
]
export function arborNotes(t,b,P,tree){
  if(t<6.57||t>16.1)return
  const {c,path,alpha,dot,arrow,ring,star,label,code,glow,cursor}=b
  const q=(x,y,z)=>P(TREE[0]+x,y,TREE[2]+z)
  const count=leafTotal(t)
  alpha(gate(t,6.528,6.82,7.707,7.855),()=>{
    const radius=radiusAt(t).toFixed(2)
    code('trees.ts',204,[[94,'radius.push(`'+radius+'`);']],39,56)
    let n=curve(t,[[6.9,.03],[7.23,2],[7.5,5],[7.79,9]],true)
    for(let i=0;i<Math.min(10,n+.01);i++){
      const [x,y,z,r]=bole[i]
      const pos=q(x,max(0,y),z),spot=q(x+r,max(0,y),z)
      const a=clamp(n-i)
      alpha(clamp(1.13-(n-i)*.144),()=>{
        ring((angle,r)=>q(x+cos(angle)*r*(1+.063*cos(angle*7)),max(0,y),z+sin(angle)*r),r,0,TWO*a,lineColor,3.5,10)
        if(i>0){
          const [u,v,w,d]=bole[i-1]
          for(let j=0;j<9;j++){
            const angle=j*TWO/9
            path([q(u+d*cos(angle),v,w+d*sin(angle)),q(x+r*cos(angle),y,z+r*sin(angle))],'#ffc5748c',1.35)
          }
        }
        if(n-i<1.1){
          dot(pos,6);path([pos,spot],white,3,9)
          glow(spot,58,'244,157,62',.38)
          label(radius,[spot[0]+57,spot[1]-12],gold,36,false,16)
        }
      })
    }
  })
  alpha(gate(t,7.813,7.998,9.249,9.43),()=>{
    const lines=rows.map((str,i)=>{
      let active=i>0&&t>8.79+i*.047&&t<9.01+i*.047
      let text=(i===0?'[':'')+str+(i===10?']':',')
      if(i===0){
        for(const [j,h] of ['0.1','5.7','0.0','2.0','1.55'].entries()){
          const start=[7.884,7.958,8.041,8.263,8.444][j]
          if(t>start&&t<start+.378)text=text.replace(h,'`'+h+'`')
        }
      }else if(active)text='`'+text+'`'
      return [i===0?20:i===7?21:'',text,i===0||active?1:.79]
    })
    code('trees.ts',209,lines,35.2,57)
    const a=q(0,0,0),p=q(.1,5.7,0),d=q(2.1,5.7,0),h=q(.1,7.25,0)
    const k=ramp(t,8.171,8.363),top=blend(a,p,k)
    alpha(1-ramp(t,8.7,9.1),()=>{
      if(k>0){path([a,top],gold,3.4,10);dot(top,7.5,lineColor,20)}
      for(const [j,item] of [
        ['0.1',216,7.946,8.252,[a[0]+12,a[1]-18],19],
        ['5.7',327,8.018,8.299,[a[0]+85,(a[1]+p[1])*.50],54],
        ['0.0',427,8.072,8.346,[p[0]-28,p[1]-16],146]
      ].entries()){
        const [text,x0,start,end,target,arc]=item
        const u=clamp((t-start)/(end-start)),pt=blend([x0,269],target,ramp(u,0,1))
        pt[1]-=arc*sin(PI*u)
        let amount=ramp(t,start,start+.037)*(j===1?1:1-ramp(t,end-.026,end+.069))
        alpha(amount,()=>label(text,pt,gold,40,false,21))
      }
      if(t>8.24){
        const u=ramp(t,8.25,8.58),end=blend(p,d,u)
        path([p,end],lineColor,3,12);dot(end,6)
        label('2.0',blend([535,277],[d[0]-12,d[1]-38],u),gold,38,false,23)
      }
      if(t>8.485){
        const u=ramp(t,8.485,8.806),end=blend(p,h,u)
        path([p,end],lineColor,3,10);dot(end,5)
        label('1.55',blend([650,284],[h[0]+67,h[1]-13],u),gold,36,false,20)
        ring((a,r)=>q(.1+r*cos(a),5.7,r*sin(a)),2,0,ramp(t,8.485,8.63)*TWO,'#ffca78',3.8,15)
      }
    })
    for(let j=1;j<11;j++){
      const u=sat(t,8.788+j*.047,9.036+j*.047)
      if(u===0||u===1)continue
      const a=q(...clusters[j].slice(0,3)),s=[810,j*57+270]
      alpha(sin(PI*u),()=>{
        path([blend(s,a,clamp(u*1.9-1)),blend(s,a,clamp(u*1.8))],lineColor,2.1,8)
        dot(blend(s,a,clamp(u*1.8)),6,gold,14)
      })
    }
  })
  alpha(gate(t,9.428,9.616,10.993,11.299),()=>{
    code('foliage.ts',210,[[269,'const x = '+(t>9.6&&t<10.26?'`m.x + dx`':'m.x + dx')+', y = '+(t>9.644&&t<10.26?'`m.y + dy`':'m.y + dy')+','],['','z = '+(t>9.693&&t<10.26?'`m.z + dz`':'m.z + dz')+';']],34.6)
  })
  alpha(gate(t,10.11,10.4,11.34,11.53),()=>{
    code('trees.ts',420,[[142,'const LEAFY = [['+(t<10.78?'1500':'`1500`')+', 1.20], ...];']],34.5)
  })
  alpha(gate(t,9.916,10.014,11.37,11.472),()=>{
    label(String(count),[498,689],count>1152?pale:'#eca948',137,false,6)
  })
  if(t>9.432&&t<10.93){
    // The enlarged diagram uses the same alpha texture as the 1500 cards.
    // The first sample rotates into the actual front ellipsoid. Subsequent
    // cards are foreshortened until the matching instance takes over.
    const seed=q(-2.64,5.11,2.213)
    alpha(gate(t,9.497,9.684,10.342,10.608),()=>dot(seed,7.6,gold,19))
    for(let j=0;j<6;j++){
      const at=[9.941,10.15,10.25,10.35,10.45,10.55][j]
      const f=sat(t,j===0?9.658:at-.31,at)
      if(j>0&&f<=0)continue
      const p=q(...tree.first.slice(j*4,j*4+3))
      const u=ramp(f,0,1)
      const start=j===0?[420,662]:[p[0]-127*cos(j*2.1),p[1]-256+106*sin(j*2.26)]
      const a=blend(start,p,u)
      a[1]-=(j===0?19:52)*sin(f*PI)
      const size=j===0?mix(344,82,u)*ramp(t,9.443,9.596):mix(42,83,u)
      const k=(j===0?1:ramp(f,0,.29))*(1-ramp(t,at+.122,at+.371))
      if(size<.45)continue
      alpha(k,()=>{
        const tilt=j===0?-.824*u:.458*j+u*.73
        c.save();c.translate(a[0],a[1]);c.rotate(tilt)
        if(j!==0)c.scale(1,.16+.84*u)
        c.fillStyle='#ffbf6206';c.strokeStyle='#f7b55fd6';c.lineWidth=2.5
        c.fillRect(-size/2,-size/2,size,size);c.strokeRect(-size/2,-size/2,size,size)
        c.filter='sepia(1) saturate(1.19) brightness(1.025)'
        c.drawImage(tree.stamp.image,-size/2,-size/2,size,size)
        c.restore()
        if(j===0&&f>.69)alpha(ramp(f,.69,.986),()=>path([seed,a],gold,3.6,15))
      })
    }
  }
  alpha(gate(t,11.323,11.457,12.571,12.83),()=>{
    code('wood.ts',214,[[177,'vec3 dark = ${hex("■6E5A48#6E5A48")} + ...;'],[178,'vec3 pale = ${hex("■9E866B#9E866B")} + ...;']],32.5)
    alpha(ramp(t,11.73,11.972),()=>code('trees.ts',413,[[46,'const TINTS = [new Color(`■569E40`#569E40),...']],32.5))
    const end=q(0,1.328,.325),u=ramp(t,11.934,12.161),intro=ramp(t,11.52,11.692)
    const x=mix(420,end[0],u),y=mix(689,end[1],u)
    const w=mix(298,45,u)*intro,h=mix(298,136,u)*intro
    alpha((1-ramp(t,12.132,12.232))*ramp(t,11.489,11.563),()=>{
      if(w<1)return
      c.save();c.translate(x,y);c.scale(w/300,h/300)
      c.beginPath();c.roundRect(-150,-150,300,300,4);c.clip()
      c.fillStyle='#6e5a48';c.fillRect(-150,-150,300,300)
      const band=ramp(t,11.693,11.813)
      if(band>0){
        c.save();c.beginPath();c.rect(-150,150-band*300,300,300*band);c.clip()
        c.fillStyle='#9e866b';c.fillRect(-150,-150,300,300)
        const gen=rng(2648)
        for(let i=0;i<29;i++){
          const q=gen(-162,162),f=gen(0,12),speed=gen(.064,.181),amp=gen(1,9)
          const line=Array.from({length:28},(_,j)=>[q+sin(j*speed+f)*amp+1.61*cos(j*.41+f),j*13-171])
          path(line,i%2?'#dbbd9748':'#3e2e248f',gen(3.6,16.8),gen(2,6))
        }
        c.restore()
      }
      c.restore()
      c.lineWidth=1.95;c.strokeStyle='#e9d9c8d1';c.beginPath();c.roundRect(x-w/2,y-h/2,w,h,4);c.stroke()
    })
    b.swatch('#6e5a48',[531,275],[420,689],sat(t,11.395,11.578),46,-23)
    b.swatch('#9e866b',[531,332],[420,792],sat(t,11.539,11.766),48,-21)
    b.swatch('#569e40',[655,474],q(-.693,3.612,1.28),sat(t,12.053,12.348),64,78)
  })
  alpha(gate(t,12.758,13.057,15.57,15.991),()=>{
    const z=sunZ(t),active=t>=14.36&&t<15.74
    const tok=(active?'`':'')+z.toFixed(2)+(active?'`':'')
    code('air.ts',408,[[11,'export const SUN = new Vector3(-0.60,'],['','0.70, '+tok+').normalize();'],null,[33,'vec3 sunlit(vec3 paint, float light) {',t>13.75?1:.48],['','  return paint * mix(uShade, uSunTint,',t>13.75?1:.48],['','  light); }',t>13.75?1:.48]],33.2,56)
    const origin=[1032,329],x=[861,318],y=[861,89],end=[861-z*168,89-z*20]
    alpha(ramp(t,13.06,13.53),()=>{
      const draw=(a,b,t0)=>path([a,blend(a,b,ramp(t,t0,t0+.24))],t<13.736?lineColor:'#b0b1a5',2,7)
      draw(origin,x,13.05);draw(x,y,13.23);draw(y,end,13.42)
      dot(origin,5.2);label('-0.60',[931,366],t<13.66?gold:white,31)
      label('0.70',[804,205],t<13.66?gold:white,31)
      label(z.toFixed(2),[end[0]+7,end[1]-30],active?gold:white,31)
      alpha(ramp(t,13.51,13.81),()=>arrow(origin,end,white,31,4.2))
    })
    for(let j=0;j<9;j++){
      const u=sat(t,13.46+.045*j,14.01+.043*j)
      if(u<=0||u===1)continue
      const target=[1110+j*59,272-j*13],from=[target[0]-326,target[1]-327]
      const lead=blend(from,target,clamp(u*1.74))
      alpha(sin(PI*u),()=>{path([blend(from,target,clamp((u-.43)*1.73)),lead],gold,2.2,8);dot(lead,4.6,pale,14)})
    }
    alpha(gate(t,14.11,14.3,15.61,15.84),()=>{
      const u=ramp(t,14.11,14.46)
      const px=mix(646,322,u)+(z-.38)*78,py=mix(796,552,u)+11*sin((t-14.4)*5)
      if(active)glow([px,py],46,'255,174,52',.36)
      cursor(px,py)
    })
  })
}
