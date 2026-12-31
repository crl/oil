import * as T from 'three'
import {sin,cos,sqrt,PI,tau,max,rng,group,ball,part,mesh,rod,line,batch,material,common} from './light.js'

const ivory='fffdf4',gold='ffbc4b',orange='ff9229',navy='232343'
const brown='57323a',dark='311e2d'
// Cross sections [height, radius X, radius Z, centre X, centre Z].
function loft(parent,c,rows,warp,segments=40,type='TOON'){
  const g=new T.BufferGeometry(),ps=[],ids=[]
  for(let k=0;k<rows.length;k++){
    const [y,w,d,x=0,z=0]=rows[k]
    for(let i=0;i<segments;i++){
      let a=i*tau/segments,q=[x+w*sin(a),y,z+d*cos(a)]
      ps.push(...(warp?warp(q,a,k):q))
      if(k){
        const j=(k-1)*segments+i,next=(k-1)*segments+(i+1)%segments
        ids.push(j,next,j+segments,next,next+segments,j+segments)
      }
    }
  }
  g.setIndex(ids);g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.computeVertexNormals()
  return part(parent,g,c,0,0,0,type)
}
function gem(parent,x,y,z,r,c=gold){
  const shape=new T.Shape()
  for(let i=0;i<8;i++){
    let a=i*PI/4,l=i%2?.31:1
    shape[i?'lineTo':'moveTo'](r*l*sin(a)*.79,r*l*cos(a))
  }
  shape.closePath()
  return part(parent,new T.ExtrudeGeometry(shape,{depth:r*.086,bevelThickness:r*.074,bevelSize:r*.053,bevelSegments:1}),c,x,y,z)
}
function daisy(parent,x,y,z,r){
  for(let i=0;i<8;i++){
    let a=i*tau/8
    ball(parent,ivory,x+r*.60*sin(a),y+r*.60*cos(a),z,r*.23,r*.51,r*.18,'TOON',10).rotation.z=-a
  }
  ball(parent,gold,x,y,z+r*.22,.38*r,.38*r,.21*r)
}
function ear(head,j){
  const e=group(head,j*.318,.268,-.018)
  e.rotation.z=-j*.55;e.rotation.y=.55*j
  const rows=[
    [-.041,.16,.095],[.038,.164,.10],[.077,.16,.092],
    [.162,.139,.081],[.283,.079,.048],[.351,.038,.024],[.382,.003,.002]
  ]
  for(let k=1;k<rows.length;k++)loft(e,k===3||k===6?'2a1d26':orange,[rows[k-1],rows[k]])
  loft(e,ivory,[[.009,.117,.04,0,.065],[.123,.087,.037,0,.071],[.269,.047,.024,0,.054],[.334,.002,.004,0,.018]])
  loft(e,'f2a28b',[[.055,.06,.031,0,.093],[.149,.07,.029,0,.087],[.311,.002,.006,0,.045]])
  for(let i=0;i<6;i++){
    const q=i/5-.5
    loft(e,ivory,[[-.05,.038,.029,q*.16,.086],[.043,.043,.039,q*.18,.102],[.136+.035*cos(7*i),.001,.001,.20*q,.125]],null,9)
  }
  batch(e)
  return e
}
function fox(p,x,y,z,s,rotation=0){
  const badge=group(p,x,y,z);badge.rotation.y=rotation
  for(let j of [-1,1]){
    rod(badge,orange,[j*.51,.25,0],[j*.79,1.03,.03],.388,.045,'TOON',8)
    ball(badge,ivory,j*.35,-.23,.09,.45,.31,.19,'TOON',10)
  }
  ball(badge,orange,0,.114,0,.794,.583,.24,'TOON',12)
  for(let j of [-1,1])ball(badge,dark,j*.344,.015,.242,.11,.133,.06,'INK',8)
  ball(badge,dark,0,-.332,.293,.144,.101,.089,'INK',8)
  badge.scale.setScalar(s);batch(badge)
}
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

// Reuse the sample's UV folds, lashes and eye details. Match the palette in
// unposed model space so cloth patterns move with the joints.
function wardrobe(original){
  const name=original.name,tex=original.map
  tex.colorSpace=T.NoColorSpace
  let kind=name.includes('Tops')?'SHIRT':name.includes('Bottoms')?'SKIRT':
    name.includes('Shoes')?'SHOES':name.includes('Body')?'SOCK':
    name.includes('Hair')?'HAIR':name.includes('Iris')?'IRIS':
    name.includes('Brow')?'BROW':name.includes('Eyeline')||name.includes('Eyelash')?'LASH':
    name.includes('SKIN')?'FACE':'OTHER'
  return material(`
    #include <common>
    #include <morphtarget_pars_vertex>
    #include <skinning_pars_vertex>
    varying vec2 vUV;
    varying vec3 vN,vWorld,rest;
    void main(){
      vUV=uv;rest=position;
      #include <beginnormal_vertex>
      #include <morphnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <morphtarget_vertex>
      #include <skinning_vertex>
      vWorld=(modelMatrix*vec4(transformed,1.)).xyz;
      vN=mat3(modelMatrix)*objectNormal;
      gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
    }
  `,common+`
  varying vec2 vUV;varying vec3 vN,vWorld,rest;uniform sampler2D pigment;
  void main(){
    vec4 ink=texture2D(pigment,vUV);
    if(ink.a<.36)discard;
    vec3 c=ink.rgb, n=normalize(vN);
    float shade=dot(n,uSun);
    float luma=dot(c,vec3(.27,.59,.14));
    vec3 eye=normalize(cameraPosition-vWorld);
    float edge=pow(max(0.,1.-abs(dot(n,eye))),3.);
    float sun=smoothstep(-.22,-.055,shade)*.72+.28*(.5+.5*shade);
    #if defined(SHIRT)
      float folds=clamp((luma-.135)*1.16,-.13,.072);
      if(vUV.y<.37||abs(vUV.x-.5)<.072&&vUV.y<.47)folds=clamp((luma-.91)*.31,-.18,.09);
      // Keep the hem broad and the cloth lightly woven.
      if(rest.y<.951)folds=.012*sin(rest.y*470.);
      c=vec3(.869,.899,.411)+folds*.773;
      // Warm woven cotton. The folds live on the unposed shirt, so neither
      // the weave nor the darker collar seam slides as the wrists move.
      vec2 cloth=rest.xy*vec2(42.,26.)+vec2(9.34,-.38)*rest.z;
      float weave=fb(cloth+noise2(cloth*.48)*1.91);
      float thread=sin((vUV.x+vUV.y)*861.)*sin(vUV.x*503.);
      float creases=smoothstep(.36,.63,fb(cloth*.315+vec2(2.*weave,.22*weave)));
      c+=.009*thread+.058*(weave-.51)+.048*(creases-.61);
      c-=vec3(.086,.064,.029)*exp(-135.*abs(rest.y-.916));
      c*=1.-.173*smoothstep(1.168,1.31,rest.y)*(1.-smoothstep(.07,.189,abs(rest.x)));
      c*=1.-.084*smoothstep(.084,.136,abs(rest.x))*(1.-smoothstep(.136,.193,abs(rest.x)));
    #elif defined(SKIRT)
      c=vec3(.073,.081,.162)+.61*luma;
      c+=.017*(fb(rest.xy*vec2(235.,48.))-.44);
      c+=vec3(.056,.067,.10)*step(abs(rest.y-.633),.003);
    #elif defined(SOCK)
      if(rest.y<.448){
        float bands=min(abs(rest.y-.404),abs(rest.y-.384));
        c=mix(vec3(.998,.974,.956),vec3(.104,.108,.201),1.-smoothstep(.004,.006,bands));
      }
    #elif defined(SHOES)
      c=vec3(.72,.71,.69)+min(.31,luma*1.61);
      if(rest.y<.009||abs(rest.x)>.077&&rest.z>.016&&rest.y>.042)c*=vec3(1.,.67,.22);
    #elif defined(HAIR)
      c=vec3(.068,.035,.046)+vec3(.32,.185,.135)*luma;
      c+=vec3(.1,.055,.028)*smoothstep(.62,.76,luma);
    #elif defined(LASH)
      c=vec3(.223,.095,.068)*(.8+.2*luma);
    #elif defined(BROW)
      c=vec3(.275,.128,.075);
    #elif defined(IRIS)
      vec2 iris=vec2((fract(vUV.x*2.)-.5),vUV.y-.5)*4.;
      float r=length(iris);
      c=vec3(.075,.027,.022)+vec3(1.26,.671,.35)*pow(luma,1.142);
      c+=vec3(.23,.15,.06)*smoothstep(.31,.65,iris.y)*(1.-smoothstep(.69,.88,r));
      c=mix(c,vec3(1.,.997,.958),1.-smoothstep(.125,.17,length(iris-vec2(-.27,-.23))));
      c=mix(c,vec3(1.,.945,.755),1.-smoothstep(.049,.09,length(iris-vec2(.33,.28))));
    #elif defined(FACE)
      float blush=length((abs(rest.xy-vec2(0.,1.428))-vec2(.046,0.))*vec2(1.,1.54));
      c=mix(c,vec3(1.,.549,.432),.38*exp(-1150.*blush*blush)*step(rest.z,-.026));
      c*=mix(vec3(1.),vec3(.932,.843,.804),smoothstep(1.472,1.529,rest.y));
    #endif
    #if defined(FACE)||defined(IRIS)||defined(OTHER)||defined(BROW)||defined(LASH)
      c*=vec3(.992,.962,.957)+.026*sun;
      #ifdef FACE
        c*=mix(vec3(.926,.875,.865),vec3(1.,1.,1.),.19+.81*smoothstep(-.52,.53,shade));
      #endif
    #else
      c*=mix(vec3(.746,.748,.854),vec3(1.04,1.,.987),sun);
      #ifdef SHIRT
        c*=.884+.116*smoothstep(-.48,.822,shade);
      #endif
      c+=edge*max(shade,0.)*vec3(.29,.244,.145);
    #endif
    gl_FragColor=vec4(aerial(c,vWorld),1.);
  }`,{defines:{[kind]:1},extra:{pigment:{value:tex}},side:original.side})
}
// A lock has an oval cross section which narrows to a point, with parallel
// filaments near the temples. Its centreline stays in the head's local frame.
function strand(p,c,path,w,flat=.54){
  const curve=new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v)))
  const g=new T.TubeGeometry(curve,22,1,9,false),pos=g.attributes.position
  for(let i=0;i<pos.count;i++){
    let t=Math.floor(i/10)/22,v=curve.getPointAt(t)
    const radius=w*Math.pow(Math.sin(.026+t*3.11),.57)
    pos.setXYZ(i,v.x+(pos.getX(i)-v.x)*radius,v.y+(pos.getY(i)-v.y)*radius,v.z+(pos.getZ(i)-v.z)*radius*flat)
  }
  g.computeVertexNormals();return part(p,g,c)
}
function hairdo(head){
  const rand=rng(94),h=group(head,0,.076,.006)
  h.rotation.y=PI;h.scale.setScalar(.264)
  const ears=[ear(h,-1),ear(h,1)]
  for(let i=0;i<2;i++){ears[i].position.x=(i*2-1)*.365;ears[i].position.y=.292}
  // Tie the hairline into the crown so the swept locks share a continuous root.
  loft(h,'492726',[[.195,.365,.341,0,.063],[.22,.376,.361,0,.068],[.261,.364,.369,0,.059],[.374,.236,.22,0,.004],[.413,.09,.088]],([x,y,z],a,k)=>[x,y+(.023*cos(a*2)-.012*cos(4*a))*(1-k/4),z],72)
  const shades=['402228','542d28','62342a','4a2929','643729','391f24']
  const bun=group(h,0,.486,-.092)
  ball(bun,'42232a',0,0,0,.191,.15,.16)
  for(let i=0;i<16;i++){
    let a=i*tau/16,pts=[]
    for(let k=0;k<=9;k++){
      let b=k*PI/9,d=.11+.079*sin(b)
      pts.push([d*cos(a+b*.38),-.137*cos(b)+.024*sin(4*a),d*sin(a+b*.38)])
    }
    strand(bun,shades[i%6],pts,.057,.85)
    strand(bun,'9a5942',pts.map(([x,y,z])=>[x*1.25,y*1.1,z*1.24]),.003,.95)
  }
  for(let i=0;i<8;i++){
    let a=i*2.4
    line(bun,shades[i%6],Array.from({length:12},(_,k)=>{
      let b=k*tau/12
      return [.12*cos(a)+.079*cos(b),.081+.036*sin(4*a)+.093*sin(b),.095*sin(a)+.04*sin(2*b)]
    }),.009,'TOON',true)
  }
  for(let i=0;i<11;i++)ball(h,gold,.209*sin(i*tau/11),.433,-.026+.224*cos(i*tau/11),.028)
  for(const j of [-1,1]){
    for(let i=0;i<10;i++){
      const a=(i+.5)*.163,s=sin(a),k=cos(a)
      const path=[[j*s*.361,.063+k*.142,.067+.339*k],[j*s*.383,.127+k*.161,.063+.317*k],[j*s*.319,.263+k*.081,.027+.202*k],[j*s*.17,.358,.007+.12*k],[j*s*.09,.405,-.054]]
      strand(h,shades[i%6],path,.056,.88)
      strand(h,'875044',path.map(([x,y,z],i)=>[x*1.045,y+.017,z+(i===0?0:.035)*k]),.002)
    }
    for(let i=0;i<6;i++){
      let k=i*.019
      const path=[[j*(.006+k),.226,.424],[j*(.183+k),.204,.397-k*.66],[j*(.303+.64*k),.07,.305-k],[j*(.322+k),-.072,.211-k],[j*(.36+k),-.194,.211-k],[j*(.31+k),-.294-rand(-.033,.048),.182-k]]
      strand(h,shades[i%6],path,i===1?.021:rand(.003,.01))
    }
    for(let i=0;i<7;i++){
      const k=i/7
      // Fine wisps break up the hard hairline at each temple.
      strand(h,['4b2a27','633831','43252a'][i%3],[
        [j*(.035+.024*k),.271,.399],[j*(.087+.064*k),.223,.426],
        [j*(.183+.058*k),.179-.022*k,.396-.027*k],
        [j*(.231+.039*k),.098-.017*k,.355-.027*k],
        [j*(.254+.048*k),.030+.052*sin(i*1.17),.299-.046*k]
      ],i===4?.0067:.0027)
    }
    for(let i=0;i<3;i++){
      let a=.03*i
      strand(h,brown,[[j*.32,.17,.201],[j*(.4+a),.06,.086],[j*(.425+a),-.088,.067],[j*(.379+a),-.217,.091],[j*(.431+a),-.297,.063]],.0036)
    }
  }
  batch(bun);batch(h)
  return ears
}
function details(b){
  const upper=group(b('C_UpperChest'),0,0,.006)
  upper.rotation.y=PI
  // The tie arcs along the front of the shirt from collar to waist.
  for(let side of [-1,1]){
    const a=side
    const collar=new T.BufferGeometry()
    collar.setAttribute('position',new T.Float32BufferAttribute([
      .037*a,.133,.069, .104*a,.054,.105, .062*a,.068,.119, .029*a,.042,.133, .016*a,.079,.117
    ],3))
    collar.setIndex([0,1,2,0,2,4,2,3,4]);collar.computeVertexNormals()
    part(upper,collar,'f6f282')
    line(upper,'d2bf4a',[[.104*a,.054,.104],[.062*a,.068,.119],[.029*a,.042,.133]],.0016)
  }
  batch(upper)
  const rows=[[.006,.001,.001,0,.135],[.028,.024,.003,0,.137],[.11,.020,.005,0,.137],[.149,.018,.004,0,.137],[.185,.016,.004,0,.127]]
  const tie=group(upper,0,-.183,0)
  loft(tie,navy,rows)
  for(let i=0;i<5;i++){
    let y=.024+i*.032,z=.142-.005*Math.pow(i/4,2)
    let w=.018-i*.0012
    rod(tie,'fdb65a',[-w,y,z],[w,y+.024,z-.001],.00144,.00144)
  }
  loft(tie,navy,[[.173,.014,.006,0,.131],[.211,.026,.01,0,.115],[.214,.004,.012,0,.112]])
  for(const j of [-1,1])line(tie,navy,[[j*.046,.297,.047],[j*.031,.259,.09],[0,.207,.116]],.009)
  daisy(tie,0,.144,.151,.0268)
  for(let j=-1;j<2;j++){
    rod(tie,'b76a16',[j*.01,.092,.158],[j*.008,.129,.155],.006,.002)
    ball(tie,gold,j*.008,.124,.155,.004)
  }
  batch(tie)
  const badge=group(upper,.071,-.002,.116)
  badge.rotation.set(-.309,.244,0)
  for(let [w,c,z] of [[.027,orange,0],[.023,ivory,.003]]){
    loft(badge,c,[[-.031,.001,.001,0,z],[-.016,w,.003,0,z],[.024,w,.004,0,z],[.025,.001,.002,0,z]],null,18)
  }
  fox(badge,0,-.002,.01,.024);batch(badge)
  for(const j of [-1,1]){
    const foot=b(j<0?'L_Foot':'R_Foot')
    fox(foot,0,-.021,.059,.025)
  }
}
// Shape the rest mesh once. Preserve the weights and the expression deltas.
function fitSchoolUniform(o){
  const k=o.material.defines
  if(!k.FACE&&!k.SHIRT&&!k.SKIRT&&!k.SOCK)return
  const g=o.geometry=o.geometry.clone(),p=g.attributes.position
  const ramp=T.MathUtils.smoothstep
  for(let i=0;i<p.count;i++){
    let x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(k.FACE){
      const jaw=1-ramp(y,1.36,1.43)
      const chin=1-ramp(y,1.354,1.403)
      y+=.006*chin
      x*=1+.05*jaw
      z-=.0015*jaw*ramp(-z,.02,.064)
    }else if(k.SOCK){
      const covered=(1-ramp(Math.abs(x),.11,.152))*ramp(y,.866,1.025)*(1-ramp(y,1.228,1.279))
      z*=1-.31*covered
      if(y>1.298&&y<1.398&&Math.abs(x)<.056){x*=1.06;z-=.009}
    }else if(k.SKIRT){
      const hem=1-ramp(y,.713,.973)
      y-=.107*hem
      x*=1+.049*hem;z*=1+.048*hem
    }else{
      const trunk=1-ramp(y,1.14,1.225)
      const centre=1-ramp(Math.abs(x),.115,.134)
      const waist=ramp(y,.925,1.066)*trunk
      const low=1-ramp(y,.9,1.1)
      x*=1+.105*waist+.048*low
      // Smooth the front into a loose school shirt, from collar to hem.
      if(z<-.049){
        const mid=ramp(y,1.08,1.168)*(1-ramp(y,1.19,1.268))
        const front=-.127+.016*(x/.095)**2
        z=T.MathUtils.lerp(z,front,.98*centre*mid*ramp(-z,.05,.093))
        z-=.007*waist
      }
      if(y<.953)y-=.018*(1-ramp(y,.897,.953))
    }
    p.setXYZ(i,x,y,z)
  }
  if(k.SHIRT||k.SKIRT)g.computeVertexNormals()
}
export async function miguo(scene){
  const bytes=Uint8Array.from(atob(AVATAR),c=>c.charCodeAt(0))
  const {scene:rig}=await new GLTFLoader().parseAsync(bytes.buffer,'')
  const root=group(scene),faces=[]
  root.add(rig);rig.rotation.y=PI;rig.scale.setScalar(1.61)
  const b=name=>rig.getObjectByName('J_Bip_'+name)
  rig.traverse(o=>{
    if(!o.isSkinnedMesh)return
    o.frustumCulled=false;o.layers.enable(1)
    o.material=wardrobe(o.material);fitSchoolUniform(o)
    if(o.morphTargetInfluences)faces.push(o.morphTargetInfluences)
  })
  const head=b('C_Head'),hips=b('C_Hips'),chest=b('C_Chest')
  b('C_UpperChest').scale.x=.8937
  b('C_Neck').position.y-=.011
  head.scale.set(1.789,1.525,1.556)
  const leg=['L','R'].map(side=>b(side+'_UpperLeg'))
  const knees=['L','R'].map(side=>b(side+'_LowerLeg'))
  for(const side of ['L','R']){
    b(side+'_UpperLeg').scale.y=.782
    b(side+'_Foot').scale.y=1/.782
    b(side+'_UpperArm').scale.x=.93
  }
  hips.position.y-=.172
  const rest=hips.position.y
  const neck=group(b('C_Neck'))
  rod(neck,'ffd6bd',[0,-.037,-.018],[0,.088,-.026],.036,.04,'INK',28)
  batch(neck)
  const ears=hairdo(head);details(b)
  for(const side of ['L','R']){
    const eye=rig.getObjectByName('J_Adj_'+side+'_FaceEye')
    eye.rotation.y=side==='R'?-.038:.038
  }
  const right=b('R_UpperArm'),left=b('L_UpperArm'),elbow=b('L_LowerArm'),hand=b('R_Hand')
  const star=group(root)
  gem(star,0,0,0,.105,gold);gem(star,0,0,.016,.078,'fffac5')
  batch(star)
  const palm=new T.Vector3()
  return {root,star,update(t,cast,step,travel,wave){
    const breath=.012*sin(t*2.55)
    chest.rotation.x=.01+breath
    chest.rotation.y=.045*sin(t*1.87)+.09*wave
    head.rotation.set(-.015-.044*cast,.078*sin(.97*t)-.26*cast,.018+.035*sin(t*1.32)-.086*wave)
    for(let i=0;i<2;i++){
      const j=i*2-1
      ears[i].rotation.z=-j*(.55+.028*sin(2.3*t+i)+.086*cast)
      leg[i].rotation.x=travel*j*.26*sin(step)
      knees[i].rotation.x=-travel*.36*max(0,j*cos(step))
      leg[i].rotation.z=j*.041
    }
    hips.position.y=rest+.012*travel*Math.abs(sin(step))
    right.rotation.z=-1.13+.159*cast+.017*cos(t*2.38)
    b('R_LowerArm').rotation.z=1.16+.12*cast
    b('R_LowerArm').rotation.order='ZYX'
    b('R_LowerArm').rotation.x=1.49
    hand.rotation.x=1.25;hand.rotation.z=.049
    left.rotation.z=1.226-wave*.90+.028*sin(2*t)
    left.rotation.y=.094-.263*wave+travel*.32*sin(step)
    elbow.rotation.z=-.045-wave*(1.25+.26*sin(t*11))
    elbow.rotation.y=.087+wave*.22
    b('L_Hand').rotation.x=-.35-1.01*wave
    b('L_Hand').rotation.z=.201-.32*wave
    const blink=Math.pow(max(0,cos(1.81*(t+.385))),155)
    for(const m of faces){
      m[2]=.24;m[4]=blink;m[5]=.03*wave;m[6]=.6;m[7]=.36;m[8]=.146+.127*wave
    }
    palm.set(.09,0,0);hand.localToWorld(palm);root.worldToLocal(palm)
    star.position.copy(palm);star.position.y+=.18+.10*cast+.032*sin(t*2.79)
    star.rotation.set(.06,.44*sin(t*2.38),.138*cos(t*2))
    star.scale.setScalar(1+cast*.43+.066*cos(t*4))
  }}
}
