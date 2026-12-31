import * as T from 'three'
export const {cos,sin,PI,min,max,pow,abs,sqrt,hypot,exp,log,floor}=Math
export const W=1920,H=1080,FRAMES=3399,RATE=60,END=FRAMES/RATE,A=W/H,TWO=PI*2
export const TREE=[-5.16,0,-4.52],STONE=[-8.37,0,1.64],LAWN=[-5.74,0,-1.96],LAND=[-2.6,0,-2.55],HERO=[0,0,0],RADIUS=9.35
export const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,f)=>a+(b-a)*f
export const sat=(t,a,b)=>clamp((t-a)/(b-a))
export function ramp(t,a,b){let u=sat(t,a,b);return u*u*(3-2*u)}
export const gate=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d))
export const blend=(a,b,f)=>a.map((x,i)=>mix(x,b[i],f))
export function curve(t,points,linear=false){
  let [x,y]=points[0]
  if(t<=x)return y
  for(let i=1;i<points.length;i++){
    const [u,v]=points[i]
    if(t<u)return mix(y,v,(linear?sat:ramp)(t,x,u))
    x=u;y=v
  }
  return y
}
export const v=(...p)=>new T.Vector3(...p)
export const CHAPTERS=[
 [0,'代码成景','代码墙、光环与草原'],
 [5.65,'树木','树干、树冠、叶片与光照'],
 [16.05,'草叶','顶点、弯曲、旋转与铺草'],
 [24,'地面','随机网格、噪声与混色'],
 [30.05,'岩石','体块、贴图、切面与苔藓'],
 [39.75,'粒子','发光、速度、阻力与寿命'],
 [46,'还原草原','生长、代码化与重建'],
 [52,'米果','推镜、捧花与散落的花瓣']
]
export const SHOTS=[
 [0,'环形代码墙'],[.42,'地面法阵'],[.86,'网格向外翻开'],[1.32,'字符汇流'],[2.3,'树木代码轮廓'],[3.34,'远景着色'],[4.48,'草原全景'],
 [5.65,'缩成孤岛'],[6.72,'轮廓与树干截面'],[7.83,'树冠坐标'],[8.76,'椭球簇'],[9.46,'第一张叶片'],[10.21,'叶片实例化'],[11.44,'木纹与叶色'],[12.95,'日照向量'],[14.38,'拖动光源'],
 [16.05,'镜头钻入草丛'],[17.44,'聚焦一株草'],[17.92,'顶点与索引'],[18.34,'二次弯曲'],[18.88,'黄金角排列'],[20.84,'格中随机位置'],[22.37,'实例铺满草地'],[23.26,'草原切片'],
 [24,'剥离植被'],[24.87,'路径边界'],[25.12,'哈希网格'],[25.71,'插值噪声'],[26.35,'拉伸采样'],[26.91,'渐变映射'],[28.04,'沙土遮罩'],[29.21,'叠加细节'],
 [30.05,'推进石块'],[31,'圆角体块'],[31.98,'三层鳞片纹理'],[32.97,'三面投影'],[34,'切割平面'],[35.72,'崩角与碎屑'],[37.34,'石面混色'],[38.12,'苔藓阈值'],
 [39.75,'转向米果'],[40.55,'光柱与叶丛'],[42.14,'冻结粒子'],[42.78,'初始坐标与速度'],[43.92,'轨迹展开'],[44.91,'粒子寿命'],
 [46,'树木长出'],[47.27,'向外扩散的代码环'],[48.38,'字符草原'],[49.49,'第二次施法'],[50.33,'森林复原'],[51.11,'天空复原'],
 [52,'镜头推进'],[53.33,'米果捧花'],[54.32,'抛出花瓣'],[55.38,'放下手臂并眨眼']
]

// A pose pins a point in the model to an exact position in the 16:9 picture.
// Interpolate the framing about a shared point so even the macro zoom stays continuous.
const set=(p,x,y,d,pitch,yaw=0,f=1.14)=>({p,x,y,d,pitch,yaw,f})
function directions(pitch,yaw){
  const c=cos(yaw),s=sin(yaw),b=cos(pitch),q=sin(pitch)
  return [v(c,0,-s),v(-s*q,b,-c*q),v(s*b,q,c*b)]
}
function position({p,x,y,d,pitch,yaw,f}){
  const [right,up,back]=directions(pitch,yaw)
  return v(...p).addScaledVector(right,(.5-x)*A*d/f).addScaledVector(up,(y-.5)*d/f).addScaledVector(back,d)
}
function pin(k,p){
  const rel=v(...p).sub(position(k))
  const [right,up,back]=directions(k.pitch,k.yaw)
  const d=-rel.dot(back)
  return set(p,.5+rel.dot(right)*k.f/d/A,.5-rel.dot(up)*k.f/d,d,k.pitch,k.yaw,k.f)
}
function tween(a,b,u,p=b.p){
  if(u<=0)return a
  if(u>=1)return b
  a=pin(a,p);b=pin(b,p)
  const lerp=k=>mix(a[k],b[k],u)
  return set(p,lerp('x'),lerp('y'),exp(mix(log(a.d),log(b.d),u)),lerp('pitch'),lerp('yaw'),lerp('f'))
}
const intro=set(HERO,.50,.706,19.6,.062,-.245,1.055)
const plain=set(HERO,.651,.868,10.69,.098,.084,1.004)
const crown=set(TREE,.702,.776,14.61,.263,-.183,1.105)
const stalk=set(LAWN,.659,.726,.599,.535,-.242,1.04)
const plot=set(LAWN,.653,.591,1.332,.594,.361,1.11)
const garden=set(TREE,.592,.466,22.37,.373,.071,1.455)
const diagram=set(LAND,.700,.507,33.787,.693,.1145,1.776)
const boulder=set(STONE,.662,.725,6.006,.296,.131,1.556)
const magic=set(HERO,.691,.801,9.75,.113,.103,1.15)
const face=set([0,2.00,0],.535,.422,2.488,-.094,-.093,1.119)
// Pan through the stone, the empty stretch of grass, then settle on the hand.
// Values are relative positions along the camera move, with velocities per second.
function sweep(t){
  const marks=[[39.54,0,0],[39.785,.205,1.38],[39.993,.495,1.16],
    [40.174,.607,.378],[40.36,.686,.508],[40.647,.861,.643],[40.923,1,0]]
  let [x,p,m]=marks[0]
  for(const [y,q,n] of marks.slice(1)){
    if(t<y){
      const u=sat(t,x,y),s=1-u
      return mix(p,q,u*u*(3-2*u))+(y-x)*u*s*(s*m-u*n)
    }
    x=y;p=q;m=n
  }
  return 1
}
export function viewpoint(t){
  if(t<5.15)return tween(intro,plain,ramp(t,1.076,4.967))
  if(t<6.57){
    const k=tween(plain,crown,ramp(t,5.15,6.57))
    if(t<=5.15)return k
    const pan=gate(t,5.176,5.617,5.851,6.423)
    const turn=gate(t,5.217,6.011,6.036,6.548)
    const crane=gate(t,5.273,6.063,6.12,6.565)
    k.x-=.026*pan-.026*gate(t,5.876,6.077,6.139,6.516)
    k.y-=.022*pan+.036*turn+.023*gate(t,5.562,5.899,5.956,6.284)
    k.yaw+=.15*turn
    k.pitch+=.173*crane
    k.d+=.586*turn
    return k
  }
  if(t<16.06)return crown
  if(t<17.49){
    const a=sat(t,16.06,17.46),u=a*a*a*(10-15*a+6*a*a)
    const k=tween(crown,stalk,u**1.175)
    k.pitch+=.109*gate(t,16.584,17.09,17.154,17.449)
    k.yaw+=.311*gate(t,16.391,16.903,16.964,17.407)
    return k
  }
  if(t<20.60)return stalk
  if(t<21.21)return tween(stalk,plot,ramp(t,20.6,21.21))
  if(t<22.21)return plot
  if(t<23.72){
    const a=sat(t+.144*gate(t,22.788,23.139,23.185,23.708),22.21,23.72),s=ramp(a,0,1)
    const k=tween(plot,garden,1-(1-s)**1.819,LAWN)
    k.pitch-=.035*gate(t,22.463,22.798,22.829,23.23)
    k.yaw+=.137*gate(t,22.497,22.723,22.785,23.213)
    return k
  }
  if(t<24.88)return tween(garden,diagram,ramp(t,23.94,24.88))
  if(t<30.08)return diagram
  if(t<31.29)return tween(diagram,boulder,ramp(t,30.08,31.29))
  if(t<39.54)return boulder
  if(t<41.0){
    const mid=set([-4.50,0,.53],.55,.823,8.4,.27,-.14,1.06)
    const a=sweep(t)
    const out=tween(boulder,magic,a,mid.p)
    out.d*=1+.287*sin(PI*a)
    return out
  }
  if(t<45.334)return magic
  if(t<50.55){
    const k={...tween(magic,plain,ramp(t,46.67,50.55))}
    const push=gate(t,45.341,45.831,45.938,46.937)
    k.y-=.035*gate(t,45.929,46.678,47.32,48.893)
    k.d-=.947*push
    k.f+=.034*push
    k.pitch-=.059*push
    return k
  }
  if(t<52.025)return plain
  if(t<54.107)return tween(plain,face,ramp(t,52.025,54.107)**.785,face.p)
  return {...face,d:face.d-.041*ramp(t,54.25,56.65)}
}
export function track(camera,t){
  const k=viewpoint(t)
  camera.position.copy(position(k))
  camera.rotation.set(-k.pitch,k.yaw,0,'YXZ')
  camera.aspect=A;camera.near=.018;camera.far=188
  camera.fov=2*Math.atan(.5/k.f)*180/PI
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
export function projector(camera){
  const m=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),q=v()
  return (x,y,z)=>{
    if(Array.isArray(x))q.fromArray(x)
    else if(x?.isVector3)q.copy(x)
    else q.set(x,y,z)
    q.applyMatrix4(m)
    return [(q.x+1)*.5*W,(1-q.y)*.5*H,q.z]
  }
}
export {sunCue as sunZ} from './cues.js'
