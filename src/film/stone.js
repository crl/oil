import * as T from 'three'
import {rng,group,mesh,texture,noise} from '../light.js'
import {TREE,STONE,LAWN,PI,TWO,min,max,cos,sin,abs,sqrt,hypot,pow,floor,clamp,mix,ramp,gate,sat,curve,blend,v} from './track.js'
import {art,field,unbound,geom,lab,mossAt,heightAt,road} from './world.js'
import {white,gold,pale,lineColor} from './pen.js'

// Seamless flake field. Store the gradients in the red and green channels and
// the tonal plane in blue. The three source frequencies are shown in the film.
function flakes(size=512){
  const r=rng(91852),buffer=new Float32Array(size*size),crack=new Float32Array(size*size)
  const px=new Uint8Array(size*size*4)
  const sheets=[],borders=[]
  const seam=new Float32Array(size*size),coarse=new Float32Array(size*size)
  for(const [nx,ny,w] of [[4,6,.59],[9,15,.286],[19,34,.124]]){
    const tile=Array.from({length:nx*ny},()=>[r(.13,.87),r(.12,.875),r(.16,.88),r(-.26,.26),r(-.29,.27),r()])
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const u=i/size,v=j/size
      const x=u*nx+.085*sin(TWO*6*v+.28*sin(TWO*5*u))+.036*sin(TWO*(21*v-7*u))
      const y=v*ny+.135*cos(TWO*4*u)+.055*sin(TWO*11*u+2*sin(TWO*3*v))
      const a=floor(x),b=floor(y)
      let hit=0,first=9,next=9,bias=0
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const cell=tile[(a+dx+nx)%nx+((b+dy+ny)%ny)*nx]
        const x1=x-a-dx-cell[0],y1=y-b-dy-cell[1]
        const d=x1*x1+y1*y1
        if(d<first){
          next=first;first=d
          hit=cell[2]+cell[3]*x1+cell[4]*y1;bias=cell[5]
        }else if(d<next)next=d
      }
      const edge=sqrt(next)-sqrt(first)
      const k=j*size+i
      const plane=mix(.295,hit,.29+.71*ramp(edge,.0,.18))-.154*sqrt(first)
      buffer[k]+=w*plane
      seam[k]=1-ramp(edge,.0,.162)
      if(nx===4)coarse[k]=1-ramp(edge,.026,.152)
      crack[k]+=w*(1-ramp(edge,0,.049))*(bias>.90&&nx===4?.928:.19)
    }
    const img=document.createElement('canvas');img.width=img.height=size
    const c=img.getContext('2d'),paint=c.createImageData(size,size)
    const rim=document.createElement('canvas');rim.width=rim.height=size
    const brush=rim.getContext('2d'),out=brush.createImageData(size,size)
    const sample=(x,y)=>buffer[(x+size)%size+((y+size)%size)*size]
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const a=i+j*size
      const u=(sample(i+2,j)-sample(i-2,j))*1.53
      const d=(sample(i,j+2)-sample(i,j-2))*1.34
      const value=clamp((buffer[a]-.37)*.50+.52-crack[a]+r(-.03,.03))
      px[a*4]=clamp(.5+u)*255;px[a*4+1]=clamp(.5+d)*255;px[a*4+2]=value*255;px[a*4+3]=coarse[a]*255
      const h=clamp(.606+1.63*(value-.489)+u*.533+d*1.781-.122*seam[a])
      out.data[a*4]=253;out.data[a*4+1]=173;out.data[a*4+2]=72;out.data[a*4+3]=clamp(seam[a]*1.222)*255
      paint.data[a*4]=h*247;paint.data[a*4+1]=h*238;paint.data[a*4+2]=h*225;paint.data[a*4+3]=255
    }
    c.putImageData(paint,0,0);sheets.push(img)
    brush.putImageData(out,0,0);borders.push(rim)
  }
  const map=new T.DataTexture(px,size,size,T.RGBAFormat)
  map.generateMipmaps=true;map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true
  return {map,sheets,borders}
}
// The wide shot sees the reverse face. Use the identical transform when
// distributing the code fragments, so the ledges stay under their letters.
const bluff=[-8.897,-.064,1.239], scales=[-1.717,1.192,1.015]
const blocks=[
  [.126,.181,-.129,1.631,1.067,1.028],
  [.924,.018,.765,.775,.397,.571],
  [-1.29,.006,.586,.395,.287,.396],
  [.57,.148,-.88,.738,.793,.512]
]
const smoothUnion=(a,b,h)=>min(a,b)-.25*h*max(0,1-abs(a-b)/h)**2
function surface(x,y,z,j){
  const [u,h,v,a,b,c]=blocks[j]
  const rx=abs((x-u)/a),rz=abs((z-v)/c),ry=abs((y-h)/b)
  const dxz=(rx**2.822+rz**2.822)**(1/2.822)
  return ((dxz*(1+y*.069))**4.26+ry**4.26)**(1/4.26)-1
}
export const planes=[
 [-.97,.24,.08,1.34],[-.78,.32,.52,1.269],[-.54,.73,-.44,1.18],
 [-.18,.98,.083,1.03],[.28,.91,.30,1.067],[.06,.76,.66,1.082],
 [.65,.63,.43,1.236],[.81,.32,-.36,1.317],[.92,.313,.21,1.348],
 [.25,.0,.97,.93],[.57,.42,.76,1.196],[.84,.46,-.27,1.27],
 [.21,.923,-.33,1.116],[-.586,.44,.692,1.206],[-.26,.13,.92,.923]
]
function makeRock(){
  // The mesh is a radial parameterization of a smooth union. Keep intermediate
  // surfaces on the same topology to avoid popping as each plane clips it.
  const sp=new T.SphereGeometry(1,176,112)
  const n=sp.attributes.position.count
  const fields=Array.from({length:6},()=>new Float32Array(3*n))
  const cutTime=[],targets=[]
  const pos=sp.attributes.position
  const offset=.256
  for(let i=0;i<n;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    let length=0
    for(let j=0;j<4;j++){
      let lo=length,hi=2.8
      for(let h=0;h<14;h++){
        let m=(lo+hi)/2
        const a=x*m,b=y*m+offset,c=z*m
        let dist=surface(a,b,c,0)
        for(let k=1;k<=j;k++)dist=smoothUnion(dist,surface(a,b,c,k),.078)
        if(dist<0)lo=m;else hi=m
      }
      length=lo
      fields[j].set([x*lo,y*lo+offset,z*lo],i*3)
    }
    let L=length,id=-1
    for(let k=0;k<planes.length;k++){
      const [u,w,f,d]=planes[k],proj=u*x+w*y+f*z
      if(proj<=.0001)continue
      const hit=(d-.146*w+.051*u)/proj
      if(hit<L){L=hit;id=k}
    }
    const along=y*L+offset
    L=mix(length,L,mix(.204,1,ramp(along,.342,.59)))
    const q=sin(x*5.01+y*2.16+z*3.32)*.021+cos(x*8.16-z*9.17)*.009
    L+=q
    // Split a low shelf off the left section and press a seam into the
    // right flank, using the same vertices for the cut and the chipped state.
    const X=x*L,Y=y*L+offset,Z=z*L
    const shelf=(1-ramp(X,-1.206,-.791))*ramp(Z,.21,.644)
    const toe=.152*shelf*ramp(Y,.0,.244)
    const ledge=ramp(X,.04,.979)*ramp(Z,.0,.529)
    const fold=.097*ledge*Math.exp(-((Y-.537-.167*(X-.73))**2)*67)
    const fillet=.084*ramp(X,1.158,1.525)*ramp(Z,.729,1.083)
    const cutXYZ=(R)=>[x*R-fold*.83-fillet+.055*(1-ramp(X,-1.22,-.97)),y*R+offset-toe-.029*ledge,z*R-fold-fillet]
    fields[4].set(cutXYZ(L),i*3)
    cutTime.push(id<0?.43:id===0?0:.18+.765*(id/planes.length))
    const chip=clamp(1.-((x-.654)**2+(z-.368)**2+(y-.666)**2)*10)
    const crease=clamp(1.-abs(y+.13*x-.326)*13)*max(0.,x)
    let delta=.015*sin(x*13.+y*5.+z*6.3)+.012*sin(z*15.+y*8.72-x*11.)+.009*cos(28*x+18*z+14*y)
    delta-=chip*.197+.061*crease
    const F=L+delta
    const final=cutXYZ(F)
    fields[5].set(final,i*3)
    if(i%7===0&&final[1]>.054)targets.push([bluff[0]+final[0]*scales[0],bluff[1]+final[1]*scales[1],bluff[2]+final[2]*scales[2],1])
  }
  const g=new T.BufferGeometry()
  g.setIndex(sp.index)
  for(let j=0;j<6;j++){
    sp.setAttribute('position',new T.BufferAttribute(fields[j],3));sp.computeVertexNormals()
    g.setAttribute(j===5?'position':'phase'+j,sp.getAttribute('position'))
    if(j===0||j>=3)g.setAttribute(j===5?'normal':'norm'+j,sp.getAttribute('normal').clone())
  }
  g.setAttribute('when',new T.Float32BufferAttribute(cutTime,1));g.computeBoundingSphere()
  return {g,targets}
}
const stoneSamples=[
  [562,317,.94],[641,382,.17],[581,265,.80],[812,300,.26],
  [753,351,.73],[871,374,.76],[878,444,.32]
]
function paintStone(map){
  return art(field+`
    attribute vec3 phase0,phase1,phase2,phase3,phase4,norm0,norm3,norm4;
    attribute float when;
    varying vec3 p,n,loc;
    varying float fresh;
    varying vec4 clipSpot;
    void main(){
      float t=uPhase;
      vec3 a=position,b=normal;
      fresh=0.;
      if(t>30.12&&t<38.){
        float first=smoothstep(31.166,31.424,t);
        float second=smoothstep(31.578,31.808,t);
        float third=smoothstep(31.759,31.892,t);
        float fourth=smoothstep(31.81,31.984,t);
        a=mix(phase0,phase1,second);
        a=mix(a,phase2,third);
        a=mix(a,phase3,fourth);
        b=mix(norm0,norm3,(second+third+fourth)/3.);
        float d=34.269+1.055*when;
        float cut=smoothstep(d,d+.293,t);
        a=mix(a,phase4,cut);b=mix(b,norm4,cut);
        float flake=36.259+(.5-.4*position.x)*.67+sin(18.*position.z)*.037;
        float chip=smoothstep(flake,flake+.314,t);
        a=mix(a,position,chip);b=mix(b,normal,chip);
        fresh=sin(3.14159*cut)*.83+sin(3.14159*chip)*.47;
        a*=vec3(.02+.98*first,first,.02+.98*first);
      }
      p=(modelMatrix*vec4(a,1.)).xyz;
      n=normalize(mat3(modelMatrix)*b);loc=a;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      clipSpot=gl_Position;
    }
  `,field+`
    varying vec4 clipSpot;
    uniform sampler2D flake;uniform float uThreshold;
    uniform vec3 stonePins[7];
    varying vec3 p,n,loc;
    varying float fresh;
    vec3 face(vec2 uv){
      vec3 a=texture2D(flake,uv).rgb;
      vec3 b=texture2D(flake,uv*2.12+.616).rgb;
      return mix(a,b,.267);
    }
    void main(){
      if(disk(p.xz)>.03||p.y<-.026)discard;
      float t=uPhase;
      vec3 norm=normalize(n);
      float show=1.;
      if(t>30.&&t<34.141)show=smoothstep(0.,.208,(t-33.218)*3.56-loc.y+.046);
      vec3 u=abs(norm);u=u*u*u+.0001;u/=dot(u,vec3(1.));
      vec3 f1=face(loc.xy*.512),f2=face(loc.zy*.512),f3=face(loc.xz*.512);
      vec3 a=f1*u.z+f2*u.x+f3*u.y;
      vec2 grad=a.rg-.5;
      vec3 offset=vec3(grad.x*(1.-u.x),grad.y*(1.-u.y),grad.x*u.x+grad.y*u.y);
      float tone=fb(loc.xz*1.76+loc.y*1.9);
      norm=normalize(norm+show*offset*1.73);
      float light=dot(norm,normalize(vec3(-.74,.697,.172)));
      float key=smoothstep(-.318,.227,light);
      vec3 sun=mix(vec3(.26,.402,.487),vec3(.973,.927,.865),key*.614+.386*(light*.5+.5));
      vec3 col=vec3(.899,.844,.754)*sun;
      float l=t<30.?1.:smoothstep(37.387,37.847,t);
      vec3 granite=mix(vec3(.541,.548,.539),vec3(.797,.78,.714),smoothstep(.234,.782,tone+.536*(a.b-.49)));
      col=mix(col,sun*granite*1.126,l);
      float lines=noise2(vec2(loc.x+loc.z,loc.y-loc.z*.18)*4.31);
      col+=show*((a.b-.493)*.648+.089*(lines-.41));
      float shear=abs(loc.y-.54-.184*(loc.x-.73)+.024*sin(4.58*loc.x));
      float chisel=exp(-22.*shear)*smoothstep(.159,1.091,loc.x)*smoothstep(.27,.65,loc.z);
      col*=1.-.43*chisel*show;
      float fissure=abs(noise2(loc.xz*2.81+vec2(.76*loc.y,1.84*loc.y))-.488);
      col-=show*vec3(.18,.156,.124)*(1.-smoothstep(.000,.016,fissure))*smoothstep(.603,.74,tone);
      col*=mix(.813,1.,smoothstep(.0,.29,loc.y));
      col*=1.-.32*show*exp(-67.*abs(loc.y-.46+.072*loc.x))*smoothstep(.68,1.16,abs(loc.x));
      if(t>37.31&&t<38.08){
        // Nearest sample cells in the stone close-up. Project the actual
        // fragments against the seven overlay coordinates, including depth.
        vec2 st=vec2(.5)+vec2(.5,-.5)*clipSpot.xy/clipSpot.w;
        vec2 uv=st*vec2(960.,540.)+vec2(5.8*(a.g-.5),4.4*(a.b-.5));
        float first=1e5,next=1e5,weight=0.;
        for(int i=0;i<7;i++){
          vec3 pin=stonePins[i];
          float r=distance(uv,pin.xy);
          if(r<first){next=first;first=r;weight=pin.z;}
          else next=min(next,r);
        }
        vec3 stain=mix(vec3(.578,.572,.526),vec3(.923,.843,.699),weight);
        stain+=.137*(a.b-.486)+.031*(tone-.4);
        stain*=.908+.102*light;
        float facet=uv.x-.788*(uv.y-325.)+.122*(uv.y-uv.x*.49)+13.*(lines-.47);
        float enter=(t-37.481)*2254.+332.-facet;
        float leave=facet-539.-6360.*(t-37.91);
        float surface=smoothstep(-15.,15.,min(enter,leave));
        float edge=exp(-.041*abs(min(enter,leave)));
        col=mix(col,stain,.861*surface);
        col=mix(col,vec3(1.,.681,.354),.68*edge+.183*surface*exp(-.067*(next-first)));
      }
      float damp=fb(loc.xz*1.7+loc.y*.716);
      float high=norm.y*.762+.665*(damp-.294)+.327*(tone-.489)+.314*(a.b-.467)-.173*chisel;
      float scenic=wideShot();
      float layer=high-.129*scenic+.018*scenic*sin(loc.z*38.);
      float edge=smoothstep(uThreshold+.008,uThreshold+.058,layer);
      float green=t<30.?1.:smoothstep(38.247,38.314,t-.023*abs(loc.x)-.059*(1.-clamp(loc.y,0.,1.)));
      vec3 moss=mix(vec3(.153,.348,.079),vec3(.443,.654,.237),smoothstep(.21,.76,damp+.61*(a.b-.5)));
      if(t>38.24&&t<38.65)moss=mix(vec3(.234,.432,.136),moss,smoothstep(38.416,38.575,t));
      col=mix(col,moss*(.876+.185*light)+.048*(lines-.5),green*edge);
      col*=.862+.138*smoothstep(.0,.41,loc.y);
      col+=vec3(.367,.127,.015)*fresh;
      if(t>35.217&&t<37.372){
        float big=exp(-.34*pow(abs(4.*(t-35.542)),2.))*smoothstep(35.38,35.547,t)*(1.-smoothstep(35.593,35.825,t));
        float burst=smoothstep(36.41,36.703,t)*(1.-smoothstep(36.775,37.176,t));
        float vein=texture2D(flake,loc.xy*.487+.108).a*u.z+texture2D(flake,loc.zy*.487+.18).a*u.x+texture2D(flake,loc.xz*.487).a*u.y;
        col=mix(col,vec3(.976,.672,.348),.323*big+burst*.809*vein);
      }
      if(t<30.||t>40.16)col=mix(col*.95,col*vec3(.431,.568,.696),.46);
      if(scenic>.0){
        float sparkle=fb(loc.xz*3.+loc.y*2.);
        float spot=smoothstep(.566,.723,sparkle+.13*sin(loc.x*4.41+loc.y*2.23));
        float mainRock=1.-smoothstep(-4.,-3.,p.x);
        vec3 slate=mix(col,col*vec3(.663,.733,.737)+vec3(.039,.082,.071),.884*mainRock);
        vec3 base=mix(vec3(.153,.232,.242),vec3(.374,.449,.457),.554*tone+.27*lines+.291*norm.y);
        slate=mix(slate,base,.572*mainRock);
        float split=abs(loc.x+.782+.48*loc.y-.021*sin(9.*loc.y));
        slate*=1.-.617*exp(-58.*split)*smoothstep(.144,.477,loc.y)*mainRock;
        slate+=vec3(.207,.154,.089)*spot*smoothstep(.146,.752,loc.y);
        slate*=1.-.152*smoothstep(.764,1.02,loc.y)*mainRock;
        slate=mix(slate,vec3(.078,.221,.072),.734*edge*mainRock);
        col=mix(col,slate,scenic);
      }
      gl_FragColor=vec4(col,1.);
    }`,{flake:{value:map},stonePins:{value:stoneSamples.map(p=>v(...p))}},{side:T.DoubleSide})
}
function planeShow(scene,sheet){
  const texture2=new T.CanvasTexture(sheet)
  const reflections=[]
  const normals=[v(0,0,1),v(1,0,0),v(0,1,0)]
  const faceCamera=new T.Quaternion().setFromEuler(new T.Euler(-.296,.131,0,'YXZ'))
  const rotations=normals.map(n=>new T.Quaternion().setFromUnitVectors(v(0,0,1),n))
  for(let i=0;i<3;i++){
    const s=mesh(scene,new T.PlaneGeometry(3.23,2.34),art(`
      varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,`
      uniform sampler2D map; uniform float opacity;
      varying vec2 st;
      void main(){
        vec3 c=texture2D(map,st).rgb;
        float k=step(.496,max(abs(st.x-.5),abs(st.y-.5)));
        gl_FragColor=vec4(mix(c,vec3(1.,.824,.515),k),opacity*(.787+.167*k));
      }`,{map:{value:texture2},opacity:{value:0}},{transparent:true,side:T.DoubleSide,depthWrite:false}))
    s.quaternion.setFromUnitVectors(v(0,0,1),normals[i]);s.renderOrder=2+i
    reflections.push(s)
  }
  const cards=planes.map(([x,y,z,r],j)=>{
    const s=mesh(scene,new T.PlaneGeometry(j?1.17:1.56,j?1.31:2.26,1,1),art(`
      varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,`
      uniform float opacity;
      varying vec2 st;
      void main(){
        vec2 grid=abs(fract(10.*st)-.5);
        float edge=step(.49,max(abs(st.x-.5),abs(st.y-.5)));
        float line=smoothstep(.465,.499,max(grid.x,grid.y));
        gl_FragColor=vec4(1.,.722,.334,opacity*(.246+.063*line+.58*edge));
      }`,{opacity:{value:0}},{transparent:true,side:T.DoubleSide,depthWrite:false}))
    s.quaternion.setFromUnitVectors(v(0,0,1),v(x,y,z).normalize());s.renderOrder=4+j
    return s
  })
  return t=>{
    for(let j=0;j<3;j++){
      const s=reflections[j],u=ramp(t,33.018+j*.006,33.278+.016*j),d=ramp(t,[33.218,33.324,33.388][j],[33.469,33.62,33.674][j])
      s.visible=t>33.004&&t<33.677
      if(!s.visible)continue
      s.material.uniforms.opacity.value=gate(t,33.004,33.061,33.407+.061*j,33.55+.059*j)
      // Begin as a single square facing the camera, unfold to the three UV
      // planes, then sweep them through the volume along their own normals.
      s.scale.set(mix(1.766/3.23,j===1?.762:1.02,u),mix(1.766/2.34,j===2?1.11:1.,u),1)
      s.quaternion.copy(faceCamera).slerp(rotations[j],ramp(t,33.01,33.186+.009*j))
      const reach=[1.198,1.724,1.144][j]
      s.position.set(STONE[0]+mix(-3.268,.049,u),mix(.344,j===2?1.226:1.366,u)+.09*sin(PI*u),STONE[2])
        .addScaledVector(normals[j],u*reach*(1-2*d))
    }
    for(let j=0;j<planes.length;j++){
      const s=cards[j],start=j===0?33.966:34.335+j*.048
      const u=ramp(t,start,start+.381),[x,y,z,d]=planes[j]
      const f=gate(t,start,start+.182,start+.264,start+.532)
      s.visible=f>.001
      if(!s.visible)continue
      s.material.uniforms.opacity.value=j===0?f*1.21:f*.758
      if(j===0)s.quaternion.setFromUnitVectors(v(0,0,1),v(x,y,.394).normalize())
      s.position.set(STONE[0],j?.311:.419,STONE[2]).addScaledVector(v(x,y,z).normalize(),d+(j?.87:.64)*(1-u))
    }
  }
}
function chips(scene){
  const random=rng(932)
  const g=new T.IcosahedronGeometry(1,0),n=149
  const m=art(`
    varying vec3 norm;varying float tint;
    void main(){
      norm=mat3(instanceMatrix)*normal;
      tint=fract(19.*float(gl_InstanceID)*.6211);
      gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
    }
  `,`
    varying vec3 norm;varying float tint;uniform float uTime;
    void main(){
      float f=dot(normalize(norm),normalize(vec3(-.53,.72,.13)));
      vec3 c=mix(vec3(.296,.313,.329),vec3(.963,.86,.687),smoothstep(-.6,.53,f));
      c+=vec3(.29,.102,-.14)*smoothstep(.49,.63,tint)*(1.-smoothstep(36.84,37.17,uTime));
      gl_FragColor=vec4(c,1.);
    }`,{},{side:T.DoubleSide})
  const o=new T.InstancedMesh(g,m,n)
  scene.add(o);o.frustumCulled=false
  const cap=group(scene)
  const enamel=art(`
    varying vec3 n;varying float rim;
    void main(){
      n=normalize(mat3(modelMatrix)*normal);rim=1.-smoothstep(.018,.104,position.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,`
    varying vec3 n;varying float rim;
    void main(){
      float lit=dot(normalize(n),normalize(vec3(-.35,.77,.38)));
      vec3 c=mix(vec3(.241,.304,.333),vec3(.951,.882,.764),smoothstep(-.356,.464,lit));
      gl_FragColor=vec4(mix(c,vec3(1.,.698,.292),rim*.722),1.);
    }`,{},{side:T.DoubleSide})
  mesh(cap,new T.SphereGeometry(1,21,8,0,TWO,0,PI/2),enamel)
  mesh(cap,new T.CircleGeometry(1,21).rotateX(PI/2),enamel)
  const buf=Array.from({length:n},(_,i)=>{
    const a=random(-.4,3.45)
    const p=v(cos(a)*1.148,random(.535,1.2),sin(a)*.892)
    return {p,dir:v(1.342*cos(a),random(1.13,3.1),1.15*sin(a)),size:random(.028,.082),birth:36.665+random(0,.191),spin:random(-11,16)}
  })
  buf[0]={p:v(.96,.939,.56),dir:v(.669,2.737,-.82),size:.398,birth:36.087,spin:4.35}
  const dummy=new T.Object3D()
  return t=>{
    o.visible=t>=36.08&&t<37.542
    cap.visible=o.visible&&t>36.087&&t<37.155
    if(!o.visible)return
    buf.forEach(({p,dir,size,birth,spin},i)=>{
      const a=t-birth
      const span=i?.687:1.068
      const life=ramp(a,0,.042)*(1-ramp(a,span*.56,span))
      dummy.position.set(...STONE).add(p).addScaledVector(dir,a)
      dummy.position.y-=(i?5.36:2.782)*a*a
      dummy.rotation.set(1.3+spin*a,a*10.2,spin*a*1.39)
      if(!i){
        cap.position.copy(dummy.position)
        cap.rotation.set(.412-.444*a-1.662*ramp(a,.491,.82),.229+1.64*a,-.785+1.645*a)
        cap.scale.set(1.009,.628,.81).multiplyScalar(life*size)
      }
      dummy.scale.set(1.08,.68,.317).multiplyScalar(i?life*size:0)
      dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix)
    })
    o.instanceMatrix.needsUpdate=true
  }
}

function stones(scene){
  const random=rng(3494),n=256
  const o=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),art(field+`
    varying vec3 p,n;
    void main(){
      p=(instanceMatrix*vec4(position,1.)).xyz;n=mat3(instanceMatrix)*normal;
      if(gl_InstanceID>=22&&gl_InstanceID<63&&uPhase<30.)p.y-=smoothstep(5.68,6.025,uPhase)*4.;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,field+`
    varying vec3 p,n;
    void main(){
      if(disk(p.xz)>.0||p.y<-.03)discard;
      float l=dot(normalize(n),uSun);
      vec3 c=mix(vec3(.318,.301,.275),vec3(.83,.764,.62),smoothstep(-.26,.67,l));
      c+=vec3(.112,.109,.08)*(fb(p.xz*5.)-.5);
      gl_FragColor=vec4(mist(shade(c,p),p),1.);
    }`),n)
  o.frustumCulled=false;scene.add(o)
  const dummy=new T.Object3D()
  for(let j=0;j<n;j++){
    let x=random(-6.2,5.4),z=random(-5.26,5.57),s=random(.021,.063)
    if(j<22){
      const a=random(-.66,3.97)
      x=STONE[0]+1.926*cos(a);z=STONE[2]+1.183*sin(a)
      s=random(.081,.193)
    }else if(j<63){
      x=random(-20,13);z=random(-20,-8.17);s=random(.28,1.29)
    }else if(road(x,z)>.43)s*=.07
    dummy.position.set(x,heightAt(x,z),z)
    dummy.scale.set(s,s*random(.359,.878),s*random(.69,1.32));dummy.rotation.y=random(0,TWO)
    dummy.updateMatrix();o.setMatrixAt(j,dummy.matrix)
  }
  return t=>{o.visible=t<6.21||t>23.012&&t<24.31||t>49.15}
}
export function boulder(scene){
  const flake=flakes(),{g,targets}=makeRock()
  const rock=mesh(scene,g,paintStone(flake.map),true)
  rock.position.set(...STONE);rock.frustumCulled=false
  const background=mesh(scene,g,rock.material,true)
  background.frustumCulled=false
  background.position.set(-3.742,-.121,-7.952)
  background.rotation.y=.38
  const flakesFly=chips(scene),show=planeShow(scene,flake.sheets[2]),other=stones(scene)
  function update(t){
    rock.visible=t<6.61||t>22.89&&t<24.47||t>31.054&&t<40.089||t>48.28
    let size=(1-ramp(t,24.043,24.47))*(1-gate(t,5.88,6.46,22.89,23.094))+gate(t,31,31.052,39.893,40.086)+ramp(t,48.28,48.81)
    const b=gate(t,30.44,30.94,40.063,40.23)
    rock.scale.set(mix(1.481,1,b),mix(.944+.315*gate(t,22.88,23,24.29,24.47),1,b),1).multiplyScalar(max(.0001,size))
    rock.position.set(STONE[0],-.081*(1-gate(t,31,31.04,39.72,39.99))-.186*gate(t,22.86,22.893,22.917,23.17)-.54*gate(t,39.842,40.073,40.1,40.42),STONE[2])
    if(t<6.61||t>48.28){
      rock.scale.set(...scales).multiplyScalar(max(.0001,size))
      rock.position.set(...bluff)
    }
    if(t<31||t>39.81)rock.layers.enable(1);else rock.layers.disable(1)
    const hill=max(1-ramp(t,5.947,6.174),ramp(t,48.509,49.094))
    background.visible=hill>.001
    background.scale.set(1.166,.933*max(.0001,hill),1.011)
    other(t);show(t);flakesFly(t)
  }
  return {sheets:flake.sheets,borders:flake.borders,targets,update}
}
export function stoneNotes(t,b,P,stone){
  if(t<30.71||t>39.82)return
  const {c,path,label,arrow,dot,glow,alpha,code}=b
  const q=(x,y,z)=>P(x+STONE[0],y,z+STONE[2])
  alpha(gate(t,30.807,31.053,31.812,31.979),()=>{
    const a=q(0,.336,0),x=q(-1.38,.336,0),y=q(0,1.236,0)
    const selected=t<31.406?0:t<31.67?1:t<31.818?2:3
    const source=['r * 0.86, h','r * 0.58, high','r * 0.50, high','r * 0.26, high']
    const numbers=['1.38, 0.90','0.93, 0.64','0.80, 0.54','0.42, 0.36']
    code('boulder.ts',151,source.map((s,j)=>{
      const val=j===selected?'`'+(t>31.091?numbers[j]:s)+'`':j<selected?numbers[j]:s
      return [[161,165,167,169][j],(j===0?'block(0, 0, ':'block(..., ')+val+', ...)',j>selected?.81:1]
    }),34.75,56)
    alpha(gate(t,30.966,31.151,31.47,31.706),()=>{
      const u=ramp(t,31.009,31.36)
      const X=blend(a,x,u),Y=blend(a,y,u)
      path([X,a,Y],lineColor,4.43,16);dot(a,6,gold)
      label('1.38',blend([479,210],[(a[0]+x[0])*.5,a[1]+43],u),u>.91?white:gold,32,u>.91,15)
      label('0.90',blend([587,210],[a[0]+69,(a[1]+y[1])*.5],u),u>.9?white:gold,32,u>.9,14)
    })
  })
  alpha(gate(t,31.958,32.111,32.827,32.985),()=>{
    const i=t<32.35?0:t<32.651?1:2
    code('main.go',145,['4, 6','9, 15','19, 34'].map((d,j)=>[77+j,'flakes(x, y, '+(i===j?'`'+d+'`':d)+', ...)']),33.7,55.1)
  })
  alpha(gate(t,31.933,32.051,33.011,33.061),()=>{
    const x=168,y=431,s=462
    c.fillStyle='#9a9386';c.fillRect(x,y,s,s)
    for(let j=0;j<3;j++){
      const a=[32.118,32.382,32.633][j]
      alpha(ramp(t,a+.102,a+.261),()=>c.drawImage(stone.sheets[j],x,y,s,s))
      alpha(gate(t,a,a+.114,a+.173,a+.27)*.948,()=>{
        c.shadowColor=gold;c.shadowBlur=16-j*4
        c.drawImage(stone.borders[j],x,y,s,s)
      })
    }
    c.lineWidth=1.7;c.strokeStyle='#f4c78791';c.strokeRect(x,y,s,s)
  })
  for(let j=0;j<3;j++){
    const a=[31.984,32.258,32.564][j],u=ramp(t,a,a+.173)
    const pt=blend([455,206+55*j],[393+42*j,654-38*j],u)
    alpha(gate(t,a,a+.075,a+.166,a+.25),()=>{
      glow(pt,68,'255,180,86',.19)
      label(['4, 6','9, 15','19, 34'][j],pt,gold,32,u>.49,16)
    })
  }
  alpha(gate(t,32.966,33.092,33.538,33.736),()=>{
    code('rocks.ts',142,['xy','zy','xz'].map((s,i)=>[i?'':244,'texture2D(uFace, '+(t>33.225?'`p.'+s+'`':'p.'+s)+' * tile)']),34.5)
  })
  alpha(gate(t,33.836,34.069,35.397,35.683),()=>{
    const u=ramp(t,33.985,34.29)
    const text=t<34.166?'planes.push(`nx, ny, nz, nx * x + ny * y + nz * z`);':t<34.486?'planes.push(`-0.97, 0.24, 0.08, 1.34`);':'planes.push(-0.97, 0.24, 0.08, 1.34);'
    code('boulder.ts',151,[[67,text]],34.2)
    alpha(1-ramp(t,34.47,34.764),()=>{
      const p=q(0,.23,0),end=q(-1.34,.522,.099),handle=q(-1.94,.774,.17)
      label('-0.97, 0.24, 0.08',blend([553,215],[handle[0]-69,handle[1]-32],u),u<.88?gold:white,30,u>.86,12)
      if(u>.18){
        path([p,end],lineColor,3.5,14);arrow(end,blend(end,handle,u),lineColor,29,4)
        const h=blend(p,end,.53)
        label('1.34',[h[0],h[1]+39],white,31,true)
      }
    })
  })
  alpha(gate(t,35.664,35.902,37.194,37.365),()=>{
    const k=t<36.52
    code('boulder.ts',150,[[136,'d -= '+(k?'`0.200`':'0.200')+' * s * (flake.high - 0.10);'],[142,'d -= '+(k?'0.060':'`0.060`')+' * s * (flake.high - 0.10) * some;']],34.4)
    const p=q(1.036,.903,.49)
    alpha(gate(t,35.867,36.043,36.496,36.77),()=>{
      const ps=[[.796,1.061,.469],[1.196,1.014,.357],[1.342,.819,.574],[1.136,.67,.835],[.833,.871,.730]].map(a=>q(...a))
      path(ps,gold,5.8,27,'#ffaf4f38',true);label('0.200',[p[0]-58,p[1]-97],white,31,true)
    })
    alpha(gate(t,36.51,36.698,36.948,37.19),()=>label('0.060',q(-.681,1.34,.07),gold,30,true))
  })
  alpha(gate(t,37.214,37.337,37.882,37.99),()=>{
    code('rocks.ts',146,[[255,'mix(${hex("■9B9F9F#9B9F9F")},'],['','${hex("■CDC3AD#CDC3AD")}, k);']],34)
    for(const [j,[x,y,val]] of stoneSamples.entries()){
      const hit=[2*x,2*y]
      if(j<2){
        const f=sat(t,37.33+j*.082,37.577+j*.069)
        b.swatch(j?'#cdc3ad':'#9b9f9f',j?[303,264]:[386,207],hit,f,42,57)
      }
      const start=j<2?37.268:37.53+.023*(j-2)
      alpha(gate(t,start,start+.065,37.81,37.912),()=>label(val.toFixed(2),hit,white,32,true,5))
    }
  })
  alpha(gate(t,37.953,38.091,39.466,39.796),()=>{
    const n=mossAt(t).toFixed(2)
    code('rocks.ts',141,[[270,'mix(${hex("■4B8033#4B8033")},'],['','${hex("■8BB64C#8BB64C")}, ...);'],null,[269,'float moss = smoothstep(`'+n+'`, ..., look);',ramp(t,38.18,38.499)]],34.3)
    b.swatch('#4b8033',[387,202],[1278,491],sat(t,38.067,38.316),43,73)
    b.swatch('#8bb64c',[303,259],[978,852],sat(t,38.171,38.467),42,100)
    alpha(ramp(t,38.433,38.598),()=>{
      const x=149+(1.21-n)*592
      path([[149,522],[648,522]],'#f0eadc83',3)
      path([[149,522],[x,522]],lineColor,4.1,17)
      dot([x,522],14.3,gold,24);label(n,[x,476],white,32)
    })
  })
}
