import * as T from 'three'
import {rng,texture,group,uniforms,mesh} from '../light.js'
import {TREE,STONE,LAWN,clamp,ramp,gate,sat,mix,blend,curve,sin,cos,PI,TWO,min,max,v,sqrt,hypot,pow,abs} from './track.js'
import {field,art,unbound,geom,heightAt,lab,leafTotal} from './world.js'

export const clusters=[
 [.10,5.70,.00,2.00,1.55],
 [2.35,4.85,.35,1.55,1.08],
 [1.00,4.70,2.15,1.50,1.00],
 [-1.45,4.95,1.85,1.45,1.10],
 [-2.50,4.75,-.35,1.55,1.02],
 [-.95,5.00,-2.20,1.45,1.10],
 [1.45,4.80,-1.90,1.50,1.05],
 [1.20,6.55,.95,1.35,1.10],
 [-1.25,6.60,.55,1.40,1.15],
 [.15,6.50,-1.30,1.35,1.05],
 [.05,7.35,.05,1.30,.95]
]
export const bole=[
 [0,-.09,0,.50],[-.042,.13,.014,.402],[-.027,.46,-.025,.350],[.012,1.08,.004,.31],
 [.042,1.88,-.045,.288],[.065,2.30,-.03,.26],[.038,2.74,-.006,.21],
 [.079,3.6,.028,.167],[.05,4.25,.08,.114],[.083,5.07,-.022,.07],[.1,5.69,0,.024],[.05,7.34,.05,.006]
]
export {radiusCue as radiusAt} from './cues.js'
function woodGeometry(simple=false){
  const rnd=rng(8488),pos=[],ids=[],data=[]
  function sweep(points,sides,seed=0){
    for(let i=0;i<points.length;i++){
      const [x,y,z,r]=points[i]
      const a=points[Math.max(0,i-1)],b=points[Math.min(i+1,points.length-1)]
      const d=v(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
      const right=v(d.y,-d.x,0).normalize(),front=right.clone().cross(d)
      const start=pos.length/3
      for(let j=0;j<sides;j++){
        const a=j*TWO/sides,ripple=1.+.046*cos(a*3+i*.63)+.066*sin(a*7+seed)+(y<.3?.156*cos(a*5):0)
        const p=v(x,y,z).addScaledVector(right,r*ripple*cos(a)).addScaledVector(front,r*ripple*sin(a))
        pos.push(...p.toArray());data.push(a,r,seed)
        if(i>0){
          const l=start+j,n=start+(j+1)%sides
          ids.push(l-sides,l,n,n,n-sides,l-sides)
        }
      }
    }
  }
  sweep(bole,simple?7:17)
  for(let j=0;j<(simple?6:10);j++){
    const a=j*2.4+.17
    sweep([[cos(a)*.77,-.06,sin(a)*.77,.085],[cos(a)*.455,.058,sin(a)*.455,.104],[cos(a)*.33,.23,sin(a)*.33,.108],[cos(a)*.16,.84+rnd(),sin(a)*.16,.068]],simple?4:7,j)
  }
  for(let j=1;j<clusters.length;j++){
    const [x,y,z]=clusters[j],start=j<7?rnd(2.08,2.87):rnd(3.02,3.88)
    const k=rnd(-.16,.16),q=rnd(.42,.60)
    const arm=[[.055,start-.126,-.008,.193],[x*.21,start+.25,z*.21,.149],[x*q+k,start+(y-start)*.48,z*q,.113],[x*.74,(y+start)*.57,z*.74+k,.076],[x,y-.04,z,.018]]
    sweep(arm,simple?5:9,10+j)
    if(!simple)for(let side of [-1,1]){
      let [a,b,c]=arm[2]
      sweep([[a,b,c,.069],[a+.16*x-.22*side*z,b+.46,c+.13*z+.22*side*x,.037],[a+.34*x-.31*side*z,y+.21,c+.28*z+.31*side*x,.008]],6,31+j)
    }
  }
  const g=geom({position:[pos,3],ridge:[data,3]},ids);g.computeVertexNormals();return g
}
function woodPaint(main){
  return art(field+`
    varying vec3 p,n,local,grain;attribute vec3 ridge;
    void main(){
      p=(modelMatrix*vec4(position,1.)).xyz;local=position;grain=ridge;
      n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,field+`
    varying vec3 p,n,local,grain;
    uniform float uBark;uniform float heroTree;
    void main(){
      float t=uPhase,h=local.y;
      if(disk(p.xz)>.08)discard;
      vec3 norm=normalize(n);
      vec2 uv=vec2(local.x*.94+local.z*.74+h*.083,local.y);
      float bark=fb(uv*vec2(16.,1.2)+.25*noise2(local.xz*4.5+local.y*.55));
      float ridge=fb(vec2(grain.x*7.+grain.z,h*1.56));
      vec3 base=mix(vec3(.229,.145,.098),vec3(.635,.517,.376),.69*bark+.32*ridge);
      base*=.89+floor(bark*6.)*.045;
      float diffuse=smoothstep(-.25,.32,dot(norm,uSun))*.68+.32;
      float sun=diffuse*mix(.23,1.,sunlight(p+norm*.042));
      base*=mix(vec3(.348,.36,.392),vec3(1.21,1.107,.922),sun);
      base=mix(mix(vec3(.41,.296,.206),vec3(.61,.51,.404),bark),base,uLightMix);
      if(heroTree>.5&&t>6.51&&t<13.){
        float top=6.94*smoothstep(7.144,7.825,t);
        float f=smoothstep(-.18,.14,top-h)*smoothstep(7.03,7.17,t);
        vec3 cream=vec3(.879,.791,.66)*(.314+.614*diffuse);
        float edge=abs(dot(norm,normalize(cameraPosition-p)));
        vec3 ghost=vec3(.147,.143,.141)+.14*pow(1.-edge,3.)+.015*bark;
        float sweep=(t-12.124)*23.64;
        float wood=smoothstep(-.21,.15,sweep-h);
        vec3 body=mix(cream,base,wood)+vec3(.58,.26,.028)*exp(-6.*abs(sweep-h))*step(11.96,t);
        body*=mix(.65,1.,smoothstep(7.71,7.989,t));
        body*=1.-smoothstep(2.37,5.18,h)*.77*(1.-smoothstep(8.719,9.694,t));
        body+=smoothstep(.4,1.,f)*vec3(.47,.228,.088)*exp(-3.*abs(top-h))*(1.-smoothstep(7.75,7.88,t));
        base=mix(base,mix(ghost,body,f),smoothstep(6.52,6.91,t));
      }
      // The trunk disappears from ground to crown. Each cut has a narrow
      // illuminated rim. Its matching spray is attached to the same mesh.
      if(heroTree<.5&&t>45.51&&t<48.381){
        float first=p.x< -5.?45.836:p.x<0.?45.923:45.801;
        if(grain.z>9.&&h>mix(1.95,8.7,smoothstep(first,46.192,t)))discard;
        float gold=1.-smoothstep(46.19,46.794,t);
        base=mix(base,vec3(.245,.193,.091)+vec3(.387,.354,.126)*diffuse,.388+.316*gold);
        base+=vec3(.183,.211,.039)*gold*(.502+.211*diffuse);
      }
      if(heroTree<.5&&t>47.566&&t<48.381){
        float remaining=p.y-(t-47.644)*14.59+.139*sin(grain.x*3.+p.y*2.8);
        if(remaining<0.)discard;
        base+=vec3(.95,.80,.37)*exp(-1.94*remaining);
      }
      if(heroTree>.5)base=mix(base,vec3(.11765),smoothstep(16.93,17.186,t)*(1.-smoothstep(22.656,22.822,t)));
      gl_FragColor=vec4(mist(base,p),1.);
    }`,{heroTree:{value:+main}},{side:T.DoubleSide})
}
export function makeLeaf(){
  const tex=texture(256,(c,n)=>{
    const random=rng(888)
    c.translate(n*.5,n*.5)
    for(let i=0;i<462;i++){
      const a=i*2.39996,q=sqrt(random()),l=random(4,12),r=q*(104+8*cos(9*a)+4*sin(12*a))
      c.save();c.translate(r*cos(a),r*sin(a));c.rotate(a+random(-1.40,1.4))
      c.fillStyle='hsl(0 0% '+random(51,100)+'%)';c.beginPath()
      c.moveTo(-l,0);c.quadraticCurveTo(-.32*l,-.78*l,1.27*l,-.28*l)
      c.quadraticCurveTo(.17*l,.86*l,-l,0);c.fill();c.restore()
    }
  })
  tex.anisotropy=4
  return tex
}
function cardGeometry(list){
  return geom({
    position:[[-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3],
    uv:[[0,0,1,0,1,1,0,1],2],
    seed:[list.p,4,true],radial:[list.n,4,true],style:[list.t,4,true]
  },[0,1,2,0,2,3],true)
}
function cardMaterial(stamp,main=false,ghost=false){
  return art(field+`
  attribute vec4 seed,radial,style;
  varying vec2 st; varying vec3 pigment,pos;varying float tint;
  uniform float uLeafCount;uniform float uBark;
  void main(){
    vec3 p=seed.xyz;
    float size=seed.w*min(1.,length(modelMatrix[1].xyz));
    float a=style.x;
    float t=uTime;
    vec3 n=radial.xyz;
    #ifdef MAIN
      #ifndef GHOST
        float birth=style.w;
        float life=clamp((uLeafCount-birth)/max(1.,uLeafCount*.15),0.,1.);
        float lag=t>9.54?(1.-life)*(1.-smoothstep(11.249,11.619,t)):0.;
        if(t>10.13&&t<11.14)lag+=.212*(1.-smoothstep(10.81,11.134,t));
        p+=n*lag*.551;
        a+=lag*1.72;
        size*=1.-.25*lag;
      #endif
    #endif
    p=(modelMatrix*vec4(p,1.)).xyz;
    #ifdef MAIN
      float shed=smoothstep(24.016,24.121,t-.026*style.z)*(1.-step(46.,t));
      size*=1.-shed;
      p.y-=.327*shed;
    #else
      if(t>5.2&&t<6.6){
        float localDelay=.029*style.y+.031*style.z+.009*(p.x+4.);
        float shed=smoothstep(5.36,5.664,t-localDelay);
        if(style.y>1.5)shed=smoothstep(5.656,5.97,t-.034*style.z);
        size*=1.-shed;
        p.y-=.684*shed;
      }
    #endif
    float budding=smoothstep(45.57,46.087,t)*(1.-smoothstep(48.15,48.368,t));
    if(budding>0.)size*=1.+.286*budding;
    float phase=t*1.58+p.y*1.16+p.x*.85;
    p.x+=.032*sin(phase)*uWind;p.y+=.016*cos(phase*1.12);
    vec3 lv=normalize(uSun);
    float l=dot(n,lv);
    float occlusion=radial.w;
    float b=clamp(.267+.512*l+.22*n.y+.126*(style.z-.5)-occlusion*.58,0.,1.);
    // Blend neighbouring leaves into larger painterly masses. A second,
    // broader normal across the whole canopy softens the ellipsoid seams.
    #ifdef MAIN
      vec3 wide=normalize(vec3(seed.x*.88,seed.y-5.6,seed.z));
      float crownLight=clamp(dot(wide,lv)*.59+.257+wide.y*.24,0.,1.);
      b=mix(b,crownLight,.293+.112*wideShot());
    #endif
    vec3 lo=vec3(.046,.248,.156),mid=vec3(.135,.403,.19),hi=vec3(.484,.786,.231);
    if(style.y>.5&&style.y<1.5){lo=vec3(.536,.337,.124);mid=vec3(.812,.565,.196);hi=vec3(.996,.809,.311);}
    if(style.y>1.5){lo=vec3(.048,.188,.109);mid=vec3(.182,.383,.115);hi=vec3(.61,.75,.20);}
    vec3 col=mix(mix(lo,mid,smoothstep(0.,.47,b)),hi,smoothstep(.36,1.,b));
    col*=.982+.053*style.z;
    if(style.y>1.5)col*=vec3(.651,.751,.715);
    #ifndef MAIN
      if(style.y>.5&&style.y<1.5){
        float globalLight=clamp(dot(normalize(vec3(p.x-3.31,p.y-4.36,p.z+6.91)),lv)*.46+.59,0.,1.);
        float golden=1.-smoothstep(2.11,3.36,length(p.xz-vec2(3.335,-6.92)));
        col=mix(col,mix(vec3(.492,.326,.169),vec3(1.,.795,.296),globalLight),golden*.533);
      }
    #endif
    tint=1.;
    #ifdef MAIN
      col+=vec3(.093,.128,.035)*(1.-smoothstep(3.697,4.24,t));
      col+=vec3(.024,.041,.002)*smoothstep(.247,.958,b);
      #ifdef GHOST
        col=vec3(.167,.162,.152)+n.y*.012;
      #else
        float paint=(t-12.218)*22.5-p.y;
        if(t<7.)col=mix(col,vec3(.167,.162,.152)+n.y*.012,smoothstep(6.435,6.834,t));
        if(t>9.21&&t<14.298){
          vec3 bone=vec3(.904,.815,.676)*(.43+.566*b+.115*style.z);
          bone=mix(bone,vec3(.985,.727,.428),smoothstep(.80,1.,style.w/max(1.,uLeafCount))*(1.-smoothstep(11.28,11.47,t)));
          vec3 unlit=vec3(.337,.62,.25)*(.913+.25*style.z);
          col=mix(bone,mix(unlit,col,uLightMix),smoothstep(-.08,.07,paint));
          col+=vec3(.44,.193,.019)*exp(-5.*abs(paint));
        }
      #endif
    #endif
    #ifndef MAIN
      if(t>47.71&&t<48.378){
        float burn=47.913+.017*(p.y-4.)+.161*(style.z-.5)+.038*sin(p.x*2.3+p.z);
        size*=1.-smoothstep(burn,burn+.139,t);
        col+=vec3(.25,.29,.024)*exp(-28.*abs(t-burn));
      }
      if(t>45.57&&t<47.88){
        vec3 local=normalize(vec3(seed.x*.78,seed.y-5.63,seed.z));
        float lit=clamp(.583*dot(local,lv)+.29+.23*local.y,0.,1.);
        vec3 paint=mix(vec3(.008,.248,.059),vec3(.589,.864,.291),lit);
        col=mix(col,paint,.813)+vec3(.035,.024,.008)*smoothstep(45.57,46.22,t);
      }
    #endif
    pos=p;pigment=mist(col,p);
    vec2 o=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*size;
    vec4 eye=viewMatrix*vec4(p,1.);
    eye.xy+=o;gl_Position=projectionMatrix*eye;st=uv;
  }
  `,field+`
    varying vec2 st;varying vec3 pigment,pos;varying float tint;
    uniform sampler2D leaves;
    void main(){
      vec4 tile=texture2D(leaves,st);
      if(tile.a<.38||disk(pos.xz)>.07)discard;
      if(pos.y<1.31&&uPhase>6.01&&uPhase<23.81&&disk(pos.xz)>-.12)discard;
      vec3 shade=pigment*(.584+.49*tile.r);
      #ifdef GHOST
        shade+=vec3(.025)*smoothstep(.33,.47,abs(st.x-.5)+abs(st.y-.5)*.2);
      #endif
      gl_FragColor=vec4(shade,1.);
    }`,{leaves:{value:stamp}},{defines:{...(main?{MAIN:1}:{}),...(ghost?{GHOST:1}:{})}})
}
function cardList(){return {p:[],n:[],t:[]}}
function fill(list,random,base,scale,detail,type=0,rot=0,main=false){
  const total=main?1500:detail
  const [sx,sy,sz]=scale
  for(let j=0;j<total;j++){
    let k=main&&j<6?3:Math.floor(random(0,clusters.length))
    if(main&&j<62)k=3
    const [x,y,z,r,h]=clusters[k]
    let yN=random(-1,1),a=random(0,TWO),rad=random(.84,1.034)
    if(main&&j<62){
      yN=j<6?[.19,.64,-.37,.32,.72,-.31][j]:yN
      a=j<6?[3.05,2.54,2.63,1.30,1.91,1.56][j]:.116+(a%2.978)
      rad=(j===0?1.161:1.026)+random(0,.044)
    }
    let side=sqrt(1-yN*yN),xN=side*cos(a),zN=side*sin(a)
    let px=x+xN*r*rad,py=y+yN*h*rad,pz=z+zN*r*rad
    let occ=0
    for(let i=0;i<clusters.length;i++){
      if(i===k)continue
      let [u,v,w,d,e]=clusters[i]
      const hit=1.23-Math.sqrt(((px-u)/d)**2+((py-v)/e)**2+((pz-w)/d)**2)
      if(hit>0)occ=min(1,occ+hit*.89)
    }
    const worldX=base[0]+(px*cos(rot)+pz*sin(rot))*sx,worldZ=base[2]+(pz*cos(rot)-px*sin(rot))*sz
    const diameter=(main?random(.68,1.059):total>250?random(1.08,1.63):random(1.61,2.34))*max(sx,sz)
    list.p.push(worldX,base[1]+py*sy,worldZ,diameter)
    list.n.push(xN*cos(rot)+zN*sin(rot),yN,zN*cos(rot)-xN*sin(rot),occ)
    list.t.push(random(0,TWO),type,random(),j)
    if(main){
      // The first colonies start low on the left then roll across the crown.
      // Sorting the completed buffers keeps the final silhouette intact.
      const fronts=[6,5,2,0,4,7,9,3,.41,8,5]
      const q=j<6?-50+j:(j<53?-.763+j/165:fronts[k]+.001*(j%287)-.663*zN+.169*yN)
      ;(list.sequence??=[]).push({q,j})
    }
  }
}
function shrub(list,rnd,x,z,r,h,count){
  let y=heightAt(x,z)
  for(let j=0;j<count;j++){
    const ny=rnd(0,1),a=rnd(0,TWO),side=sqrt(1-ny*ny),nx=cos(a)*side,nz=sin(a)*side
    list.p.push(x+nx*r,y+ny*h,z+nz*r,r*rnd(.61,1.13));list.n.push(nx,ny,nz,.10)
    list.t.push(rnd(0,TWO),2,rnd(),j)
  }
}
function guides(root){
  const outline=art(`
    varying vec3 n,p;
    void main(){p=position;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,`
    uniform float highlight;
    varying vec3 n,p;
    void main(){
      vec3 norm=normalize(n);
      float diffuse=.29+.72*smoothstep(-.92,1.,dot(norm,normalize(vec3(-.57,.77,.36))));
      vec3 c=mix(vec3(.646,.575,.46),vec3(1.,.668,.289),highlight)*diffuse;
      c*=.751+.238*clamp(1.+.78*norm.y-.4*norm.x,0.,1.);
      float line=min(abs(p.x+.27*p.z),min(abs(p.y),abs(p.z-.27*p.x)));
      c+=vec3(.166,.121,.071)*(1.-smoothstep(.002,.014,line));
      c+=pow(1.-abs(norm.z),5.)*.25;
      gl_FragColor=vec4(c,1.);
    }`,{highlight:{value:0}})
  const spheres=clusters.map(([x,y,z,r,h])=>{
    const s=mesh(root,new T.SphereGeometry(1,40,26),outline.clone())
    s.position.set(x,y,z);return s
  })
  return t=>spheres.forEach((s,j)=>{
    const start=8.677+(j>0?.23:0)+j*.0566
    const k=ramp(t,start,start+.206)*(1-ramp(t,11.16,11.52))
    const [x,y,z,r,h]=clusters[j]
    s.material.uniforms.highlight.value=1-ramp(t,start+.052,start+.343)
    s.visible=k>.001;s.scale.set(k*r,k*h,k*r)
  })
}
export function forest(scene){
  const random=rng(8801),stamp=makeLeaf()
  const root=group(scene,...TREE),crown=group(root)
  const stem=mesh(root,woodGeometry(),woodPaint(true),true)
  const list=cardList()
  fill(list,random,[0,0,0],[1,1,1],1500,0,0,true)
  const order=list.sequence.sort((a,b)=>a.q-b.q)
  for(const key of ['p','n','t'])list[key]=order.flatMap(({j})=>list[key].slice(j*4,j*4+4))
  for(let i=0;i<order.length;i++)list.t[i*4+3]=i
  const leafG=cardGeometry(list)
  const paint=unbound(crown,leafG,cardMaterial(stamp,true))
  const ghostG=cardGeometry(list)
  const ghost=unbound(crown,ghostG,cardMaterial(stamp,true,true))
  ghost.material.depthWrite=false;ghost.renderOrder=-.5
  const guide=guides(root)
  const blockers=group(root)
  for(const [x,y,z,r,h] of clusters){
    const o=mesh(blockers,new T.SphereGeometry(1,13,10),new T.MeshBasicMaterial())
    o.layers.set(1);o.position.set(x,y,z);o.scale.set(r*1.04,h*1.1,r*1.04)
  }
  const simple=woodGeometry(true),simpleMat=woodPaint(false)
  const outer=group(scene),farLeaves=cardList(),bushes=cardList(),small=group(scene),periphery=[]
  function tree(x,z,w,h,type=0,samples=250){
    const base=[x,heightAt(x,z),z],rot=random(0,TWO)
    fill(farLeaves,random,base,[w,h,w],samples,type,rot)
    const stem=mesh(outer,simple,simpleMat,true)
    stem.position.set(...base);stem.rotation.y=rot;stem.scale.set(w,h,w)
    const branch={stem,x,h,type}
    periphery.push(branch)
    if(samples>=270){
      const o=mesh(outer,new T.SphereGeometry(1,12,8),simpleMat)
      o.layers.set(1);o.position.set(x,base[1]+5.8*h,z);o.scale.set(3.1*w,2.29*h,3.1*w)
      branch.cast=o
    }
  }
  tree(3.335,-6.92,.378,.731,1,861)
  tree(-14.2,-10,.562,.928,0,737);tree(-11.91,-13.5,.69,.891,0,532)
  tree(-9.32,-11,.787,.731,0,406);tree(12.96,-8.25,.864,.822,0,624)
  tree(8.61,-15,.36,.55,1,357)
  tree(-2.75,-12.05,.47,.756,0,437);tree(-.74,-15.54,.43,.658,0,306)
  for(let j=0;j<44;j++){
    const z=random(-48,-14.1),x=random(-35,34)
    if(x>1.65&&x<21||x<-12&&z<-21||z<-26.14)continue
    const s=random(.40,.866)
    tree(x,z,s*random(.47,.82),s,j%10===0?1:0,126)
  }
  for(let i=0;i<137;i++){
    const z=random(-23,-8),x=random(-26,26)
    if(x>2&&x<7||x>9&&x<16&&z<-12)continue
    const size=random(.38,1.23)
    shrub(farLeaves,random,x,z,size,size*random(.68,1.24),22)
  }
  for(const [x,z,r] of [[-4.04,-4.46,.615],[-3.42,-4.14,.48],[-5.33,-4.71,.34],[-8.33,-.14,.46],[-8.72,-.58,.53],[-9.62,-6.58,.62]]){
    shrub(bushes,random,x,z,r,r*.9,92)
  }
  for(const [x,z,r] of [[-7.91,-4.32,.714],[-10.47,-5.68,.684],[-9.05,-6.32,.778],[-1.6,-4.85,.58],[1.01,-7.36,.628],[2.255,-8.841,.768],[4.561,-8.76,.848],[5.37,-8.91,.785],[-3.916,-3.91,.578],[-5.69,-4.192,.402]]){
    shrub(farLeaves,random,x,z,r,r*.844,102)
  }
  // Shrubs fill the lip of the shallow bank behind the rock. Keep a
  // separate seed stream so the particle demonstration is unchanged.
  const bankRand=rng(61735)
  for(const [x,z,r] of [[-13.98,-5.23,.81],[-12.15,-5.711,.763],[-12.86,-6.27,.98],[-11.621,-5.547,.581],[-11.17,-5.462,.511],[-10.68,-5.33,.57],[-9.96,-5.86,.522],[-10.87,-7.31,.543],[-9.754,-7.71,.811],[-13.671,-8.135,.772],[-8.41,-7.45,.681],[-10.192,-5.32,.324]]){
    shrub(farLeaves,bankRand,x,z,r,r*.827,61)
  }
  unbound(small,cardGeometry(bushes),cardMaterial(stamp))
  unbound(outer,cardGeometry(farLeaves),cardMaterial(stamp))
  const sprouts=[],sproutStars=[]
  const shadowHull=new T.SphereGeometry(1,14,10)
  const sparkRng=rng(83264)
  for(const [x,z,s] of [[-8.964,-4.15,.719],[-1.782,-8.41,.681],[2.655,-8.54,.655]]){
    const sprout=group(scene,x,0,z)
    const trunk=mesh(sprout,simple,simpleMat,true)
    const cloud=cardList()
    fill(cloud,random,[0,0,0],[1,1,1],371)
    const canopy=unbound(sprout,cardGeometry(cloud),cardMaterial(stamp))
    const shade=mesh(sprout,shadowHull,simpleMat)
    shade.layers.set(1)
    sprouts.push({sprout,trunk,canopy,s,shade,offset:x>1?-.086:x< -4?.102:.148})
    // Use a fixed subset of the instanced leaves and branch centres. Keep
    // the original world-space location after the mesh has disappeared.
    for(let i=0;i<cloud.p.length;i+=4*9){
      const [a,b,c]=cloud.p.slice(i,i+3)
      const dx=x+a*s*.87,y=(3.024+b*.775)*s*1.069,dz=z+c*s*.863
      const t=47.913+.017*(y-4)+.161*(cloud.t[i+2]-.5)+.038*sin(dx*2.3+dz)
      sproutStars.push([dx,y,dz,t,sparkRng(),sparkRng(0,TWO),1])
    }
    for(let i=0;i<11;i++){
      const y=(i+.23)*.523*s
      sproutStars.push([x+sparkRng(-.11,.11),y,z+sparkRng(-.136,.136),
        47.644+y/14.59,sparkRng(.42,1),sparkRng(0,TWO),0])
    }
  }
  function update(t){
    const size=(1-ramp(t,24.132,24.276))+ramp(t,48.307,48.638)
    root.visible=size>.0001&&(t<17.19||t>22.655)
    const opening=max(1-ramp(t,5.22,6.581),ramp(t,46.68,48.15))
    root.scale.set(size*(1+.135*opening),size*(1+.071*opening),size*(1+.108*opening))
    const shrubScale=(1-gate(t,16.17,16.837,22.858,23.137))*max(1-ramp(t,24.24,24.436),ramp(t,48.307,48.638))
    small.visible=shrubScale>.01
    small.scale.y=max(.0001,shrubScale)
    outer.visible=t<6.02||t>=48.637
    for(const {stem,x,h,type,cast} of periphery){
      const d=.006*(x+4.)+.137*type
      const shrink=gate(t,5.481+d,5.823+d,48.45,48.84)
      stem.scale.y=h*max(.0001,1-shrink)
      stem.visible=shrink<.997
      if(cast)cast.visible=t<5.374+d||t>48.84
    }
    guide(t)
    blockers.visible=!(t>24.051&&t<48.44)&&!(t>16.839&&t<22.811)
    ghost.visible=t>=6.834&&t<11.38
    paint.visible=t<6.834||t>=9.91
    leafG.instanceCount=leafTotal(t)
    for(const {sprout,trunk,canopy,s,shade,offset} of sprouts){
      // First extrude the stem, then spread the thin forks at its tip.
      // The middle tree is deliberately the last one to leaf out.
      const left=offset>.0&&offset<.14
      const start=left?45.539:offset>0?45.673:45.594
      const splitAt=left?45.836:offset>0?45.923:45.801
      sprout.visible=t>start&&t<48.374
      const a=ramp(t,start,46.167+offset*.107),fork=ramp(t,splitAt,46.217)
      const wake=left?46.219:offset>0?46.199:46.132
      const b=ramp(t,wake,wake+(left?.151:offset>0?.233:.193))
      sprout.scale.set(s,s*1.069,s)
      shade.visible=b>.019&&t<47.77
      shade.scale.set(2.952*b,1.961*b,2.712*b)
      shade.position.y=8.205*a-.821*b
      trunk.scale.set(.618+.131*fork,.004+1.288*a,.618+.131*fork)
      canopy.scale.set(.877*b,.775*b,.877*b)
      canopy.visible=b>.035
      canopy.position.y=8.204*a-5.18*b
    }
  }
  return {update,stamp,sproutStars,first:list.p.slice(0,6*4),wood:stem.geometry,crown:list.p,outer:farLeaves.p,low:bushes.p}
}
