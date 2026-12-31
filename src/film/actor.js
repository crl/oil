import * as T from 'three'
import {rng,rod,line,part,ball,group,batch,mesh,material,uniforms} from '../light.js'
import {v,PI,TWO,ramp,gate,curve,clamp,mix,sin,cos,sqrt,min,max,blend,sat,abs} from './track.js'
import {geom} from './world.js'
import {gold,pale,white} from './pen.js'

// Curved leaves are meshes with a centre fold and a thin pigmented edge.
function petal(parent,base,high,w,l,bend,tip=.91){
  const pts=[],shade=[],idx=[]
  const low=new T.Color().setHex(parseInt(base,16),T.LinearSRGBColorSpace)
  const bright=new T.Color().setHex(parseInt(high,16),T.LinearSRGBColorSpace)
  for(let i=0;i<=15;i++){
    const u=i/15
    for(let j=0;j<=6;j++){
      const k=i*7+j,m=j/3-1
      const width=w*(.032+sin(powSafe(u,tip)*PI)**.62)
      pts.push(m*width,l*u-bend*u*u*.492,bend*(u*u*.84+.097*sin(PI*u))+.023*m*m*sin(PI*u))
      shade.push(...low.clone().lerp(bright,clamp(.63*u+.42*m*m+.047*sin(PI*u*4))).toArray())
      if(i&&j)idx.push(k-8,k-1,k,k,k-7,k-8)
    }
  }
  const g=geom({position:[pts,3],shade:[shade,3]},idx)
  g.computeVertexNormals()
  return mesh(parent,g,petalMat,true)
}
const powSafe=(k,p)=>k>=1?.999999:k**p
const petalMat=material(`
  attribute vec3 shade;varying vec3 c;
  void main(){
    vec3 n=normalize(mat3(modelMatrix)*normal);
    float glow=abs(dot(n,normalize(vec3(-.54,.81,.43))));
    c=shade*(.81+.219*glow);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`,`varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}`,{side:T.DoubleSide})
function wand(scene){
  const root=group(scene),staff=group(root)
  const brass='cc8825',honey='fac355',gold='ffe397',leaf='47955b'
  // Local origin is at the grip. The upper end is a lily of folded metal and enamel.
  rod(staff,brass,[0,-1.431,0],[0,.891,0],.020,.0222,'TOON',18)
  rod(staff,gold,[-.012,-1.411,.017],[-.013,.882,.018],.0068,.0084,'TOON',10)
  for(let i=0;i<3;i++)rod(staff,i===1?honey:brass,[0,-.14+.093*i,0],[0,-.046+.093*i,0],.022,.022)
  for(let y of [-1.422,-1.365,-.071,.256,.662,.724,.772]){
    rod(staff,gold,[0,y-.019,0],[0,y+.018,0],.034,.034)
    ball(staff,brass,0,y,0,.042,.014,.042)
  }
  for(let side of [-1,1]){
    line(staff,honey,[[0,.78,0],[side*.071,.86,0],[side*.088,.901,0],[side*.018,.989,.01],[side*.117,1.074,.026],[side*.14,1.163,.036],[side*.111,1.148,.051]],.0128)
    line(staff,gold,[[0,.953,.012],[side*.069,1.03,.057],[side*.12,1.12,.055]],.0081)
  }
  part(staff,new T.OctahedronGeometry(.064,0).scale(.714,1.36,.6),'90e9a6',0,.87,.006)
  for(let i=0;i<5;i++){
    const a=i*1.25664,u=group(staff,0,.971,0);u.rotation.y=a
    const w=petal(u,'357555','ffffd9',.071,.342,.196,1.144)
    w.rotation.x=.153
    const k=group(staff,0,1.092,0);k.rotation.y=a+.65
    const p=petal(k,'a0be76','fffff6',.063,.33,.211,1.11)
    p.rotation.x=.207
  }
  const gem=part(staff,new T.OctahedronGeometry(.102).scale(.646,1.48,.61),'9ff9a6',0,1.294,0)
  staff.scale.set(.999,.864,.999);staff.position.y=-.112
  const tip=group(root,0,1.082,0)
  batch(staff)
  return {root,tip}
}
function marigold(scene){
  const flower=group(scene),head=group(flower,0,.206,.008)
  const petals=[]
  line(flower,'67a336',[[0,-.045,0],[.022,.076,.014],[.016,.171,0],[0,.211,0]],.009)
  for(const j of [-1,1]){
    const bud=group(flower,.017,.058,0);bud.rotation.z=j*.924;bud.rotation.x=.29
    petal(bud,'50852f','b1db54',.033,.132,.031,.87)
  }
  ball(head,'ffcc43',0,0,0,.057,.06,.058)
  for(let j=0;j<9;j++){
    const a=j*TWO/9,r=j%2?.147:.184
    const o=group(head);o.rotation.y=a
    const p=petal(o,j%2?'bf4309':'d14706',j%2?'ffbd3c':'ffe35f',.066,r,.062,1.44)
    p.rotation.x=.882+.188*cos(a*3)
    petals.push(p)
    const x=.036*cos(a),z=.036*sin(a)
    rod(head,'e2a72c',[.022*cos(a),.008,.022*sin(a)],[x,.079,z],.004,.002)
    ball(head,'fff282',x,.079,z,.0102)
  }
  for(const e of [flower,head])batch(e)
  const free=[]
  const random=rng(6517)
  for(let j=0;j<12;j++){
    const o=group(scene)
    const p=petal(o,j%3?'f37916':'f09114',j%2?'ffcc43':'ffe373',random(.028,.054),random(.089,.148),.053,1.36)
    free.push({o,a:random(.07,.65),speed:random(1.11,2.26),rise:random(.9,2.08),rot:random(0,TWO),spin:random(-10,10),delay:random(.0,.19)})
  }
  return {root:flower,head,free}
}
function solveArm(upper,lower,wrist,point,pole,finger,back){
  // Solve the arm triangle in the shoulder's frame. A pole below and to the
  // side keeps the elbow away from the chest throughout the toss.
  const space=upper.parent
  space.updateWorldMatrix(true,false)
  const target=space.worldToLocal(point.clone()),hint=space.worldToLocal(pole.clone())
  const rel=target.clone().sub(upper.position),l1=lower.position.clone().multiply(upper.scale).length()
  const l2=wrist.position.length()*.952
  const dist=clamp(rel.length(),abs(l1-l2)+.002,l1+l2-.002)
  rel.normalize()
  const stretch=(dist*dist+l1*l1-l2*l2)/(2*dist)
  const axis=hint.sub(upper.position);axis.addScaledVector(rel,-axis.dot(rel)).normalize()
  const mid=axis.multiplyScalar(sqrt(max(0,l1*l1-stretch*stretch))).addScaledVector(rel,stretch)
  upper.quaternion.setFromUnitVectors(lower.position.clone().multiply(upper.scale).normalize(),mid.normalize())
  upper.updateWorldMatrix(true,false)
  const d=upper.worldToLocal(point.clone()).sub(lower.position).normalize()
  lower.quaternion.setFromUnitVectors(wrist.position.clone().normalize(),d)
  lower.updateWorldMatrix(true,false)
  const mat=new T.Matrix4().copy(lower.matrixWorld).invert()
  const x=finger.transformDirection(mat),y=back.transformDirection(mat)
  const z=v().crossVectors(x,y).normalize();y.crossVectors(z,x).normalize()
  wrist.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
  wrist.updateWorldMatrix(true,true)
}
export function performanceFor(scene,girl){
  const b=name=>girl.root.getObjectByName('J_Bip_'+name)
  const wandProp=wand(scene),flower=marigold(scene)
  const bones=[],faces=[],extras=[]
  girl.wandTip=wandProp.tip
  girl.root.traverse(o=>{
    if(o.isBone)bones.push([o,o.quaternion.clone(),o.position.clone()])
    if(o.isSkinnedMesh&&o.morphTargetInfluences)faces.push(o.morphTargetInfluences)
  })
  for(const o of [wandProp.root,flower.root,...flower.free.map(l=>l.o)])o.traverse(k=>k.layers.enable(3))
  const arm=side=>[b(side+'_UpperArm'),b(side+'_LowerArm'),b(side+'_Hand')]
  const right=arm('R'),left=arm('L')
  const head=b('C_Head')
  const curl=(side,strength)=>{
    const dir=side==='L'?1:-1
    for(const finger of ['Index','Middle','Ring','Little']){
      for(let j=1;j<=3;j++)b(side+'_'+finger+j).rotation.z=dir*strength*[0,.824,1.113,.779][j]
    }
    const thumb=b(side+'_Thumb1')
    thumb.rotation.set(.19*strength,dir*.256*strength,dir*.202*strength)
    b(side+'_Thumb2').rotation.y=-dir*.66*strength
  }
  const restore=()=>{
    for(const [bone,rot,pos] of bones){bone.quaternion.copy(rot);bone.position.copy(pos)}
    girl.root.rotation.set(0,0,0)
  }
  function update(t){
    restore()
    const raise=max(1-ramp(t,.08,.603),gate(t,40.055,40.445,40.78,41.184),.316*gate(t,49.1,49.396,49.616,50.123))
    const lift=gate(t,40.598,40.845,41.16,41.39)
    const magic=gate(t,39.98,40.404,45.942,46.49)
    const present=gate(t,52.01,53.52,54.398,54.725)
    const toss=gate(t,54.218,54.716,55.092,55.817)
    const carry=gate(t,52.12,53.53,54.557,54.771)
    const reach=ramp(t,54.22,54.735),lower=ramp(t,55.014,55.862)
    const bow=gate(t,53.218,53.957,54.174,54.479)
    const blink=max(gate(t,53.923,54.09,54.16,54.303),gate(t,55.835,55.966,56.038,56.213),gate(t,40.768,40.87,41.016,41.11))
    girl.update(t,raise,0,0,0)
    girl.star.visible=false
    girl.root.position.set(0,lift*.122+.024*sin(t*4.122)*magic,0)
    girl.root.rotation.y=.067*sin(t*1.31)+.097*magic-.023*present
    const knee=gate(t,40.66,40.973,45.728,46.31)
    b('R_UpperLeg').rotation.x=.284*knee;b('R_LowerLeg').rotation.x=-.644*knee
    b('C_Chest').rotation.y=.042*sin(t*1.87)-.12*raise+.104*present
    head.rotation.x+=-.286*bow+.048*toss-.057*knee
    head.rotation.y+=.191*present+.126*toss-.06*bow
    head.rotation.z+=.071*present-.073*toss-.04*knee
    for(const m of faces){
      if(t>52||magic>.1)m[4]=blink
      m[2]=.215+.226*toss;m[8]=.15+.141*toss+.061*ramp(t,55,56.24)
    }
    const reachOut=gate(t,40.674,41.2,45.921,46.571)
    const stand=.019*sin(t*1.85)
    const close=ramp(t,52.04,53.937)
    const p=v(-.546+raise*.328+.057*magic-.044*close,1.376+raise*.588+.008*sin(t*1.77)+.077*close,.151+raise*.295+.011*cos(t*2.04)+.091*close)
    solveArm(...right,p,v(-.803,1.246+raise*.41,-.091),v(-.378,.041,1),v(-1,.09,-.38))
    curl('R',1.107)
    const grip=right[2].localToWorld(v(.0618,-.0151,.002))
    wandProp.root.position.copy(grip)
    wandProp.root.rotation.set(.029*raise,.23*sin(2*t),-.021*stand-.05*raise+.027*magic)
    wandProp.root.visible=girl.root.visible
    // She stands a little closer to the front of the smaller terrain cutaway.
    const platformZ=t>22.24&&t<31.2?1.51:0
    let point=v(.367+stand,.991,.068)
    point.lerp(v(.57,1.391,.182),reachOut)
    point.lerp(v(.287,1.536+.013*cos(3*t),.362),carry)
    point.lerp(v(.619,2.048,.164),toss)
    point.x+=.177*lower*(1-lower)*4
    const palm=v(-.188,1.,-.13).lerp(v(-.85,.38,-.5),reachOut)
    palm.lerp(v(-.32,-.024,-1),present)
    palm.lerp(v(-.41,-.88,-.22),toss)
    const back=v(1,.2,-.36).lerp(v(.25,-1,.1),max(present,reachOut)).lerp(v(.12,.263,-1),toss)
    solveArm(...left,point,v(.697,1.178+reach*.34,-.211),palm,back)
    curl('L',.114+.318*carry-.078*toss)
    const hand=left[2].localToWorld(v(-.061,-.014,.0))
    flower.root.position.copy(hand)
    flower.root.visible=t>52.15&&t<54.774
    flower.root.scale.setScalar(max(.0001,gate(t,52.21,53.16,54.54,54.735)))
    flower.root.rotation.set(.288-.21*toss,.31*sin(1.48*t),-.291+.168*toss)
    flower.head.rotation.set(.362,.056,.087*sin(2.31*t))
    girl.root.position.z+=platformZ
    wandProp.root.position.z+=platformZ
    for(const {o,delay,a,speed,rise,rot,spin,from} of flower.free){
      const age=t-54.471-delay
      o.visible=age>0&&age<1.24
      if(!o.visible||!from)continue
      const h=max(0,age)
      const fade=gate(h,0,.066,.793,1.042)
      o.position.copy(from).add(v(.066*a+speed*h,rise*h-1.387*h*h+.052*(sin(8*h+rot)-sin(rot)),.033*a+.376*h*cos(rot)))
      o.rotation.set(rot+spin*h,2*h+rot,rot-.45*spin*h)
      o.scale.setScalar(fade)
    }
  }
  // Resolve each release point on the animated flower itself. The result is
  // independent of render order and survives both reverse stepping and scrubs.
  for(const f of flower.free){
    update(54.471+f.delay)
    f.from=flower.head.getWorldPosition(v())
  }
  restore();girl.root.position.set(0,0,0);girl.star.visible=true
  return {update,restore,flower,wandProp}
}
