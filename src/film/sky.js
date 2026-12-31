import * as T from 'three'
import {texture,rng,noise} from '../light.js'
import {art,unbound,geom} from './world.js'
import {PI,TWO,cos,sin,ramp,mix,sqrt} from './track.js'

function cloudbank(){
  const tex=texture(2048,(c,n)=>{
    const random=rng(8728)
    // Cloud rims and cool undersides are painted once onto the skydome.
    for(let [cx,cy,len,ht] of [[.762,.796,.179,.084],[.197,.380,.106,.039],[.32,.321,.127,.038],[.84,.526,.129,.042],[.527,.803,.166,.093],[.435,.792,.099,.038],[.622,.703,.094,.117],[.329,.816,.092,.043],[.055,.778,.121,.103]]){
      const p=[]
      for(let j=0;j<175;j++){
        let x=random(-1,1),h=1-x*x,ry=ht*random(.14,.43)*(h*.76+.24)
        const peak=Math.pow(h,1.74)*(.74+.2*cos(7.8*x))
        let y=cy-ht*(.46*peak+.1*cos(x*14)+random(-.17,.16))
        let r=ry*.48+len*random(.01,.04)
        p.push([cx+len*.50*x,y,r*.48,ry])
      }
      for(let layer=0;layer<4;layer++){
        c.fillStyle=['#fffff6','#f9fbfb','#e0edf3','#c0d9e8'][layer]
        for(let [x,y,rx,ry] of p){
          c.beginPath();c.ellipse((x+layer*.0016)*n,(y+layer*ht*.078)*n,rx*n,ry*n*(1-layer*.045),0,0,TWO);c.fill()
        }
      }
    }
  })
  tex.premultiplyAlpha=true
  return tex
}
export function backdrop(scene){
  const dome=unbound(scene,new T.SphereGeometry(150,64,38),art(`
    varying vec3 d;
    void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+d,1.);}
  `,noise+`
  varying vec3 d;
  uniform sampler2D clouds;uniform float uTime,uSky;
  void main(){
    vec3 ray=normalize(d);
    vec2 sky=ray.xy/max(.31,-ray.z);
    vec2 uv=vec2(.5+sky.x*.407+uTime*.000065,.185+sky.y*1.34);
    float n=noise2(sky*vec2(490.,550.))*.28+fb(sky*88.)*.70;
    vec4 cloud=texture2D(clouds,clamp(uv+(n-.48)*vec2(.006,.013),vec2(.003),vec2(.997)));
    vec3 top=vec3(.196,.494,.748),low=vec3(.68,.824,.913);
    vec3 c=mix(low,top,smoothstep(-.12,.397,sky.y));
    float k=sky.x*.715-sky.y*.666;
    float beam=noise2(vec2(k*41.,1.3))*.667+noise2(vec2(k*78.,.8))*.37;
    c+=vec3(.262,.184,.084)*smoothstep(.392,.899,beam)*smoothstep(.083,.412,sky.y)*(1.-smoothstep(.082,.691,abs(sky.x-.139)));
    c=mix(c,cloud.rgb/max(.001,cloud.a),cloud.a*(.8+.21*smoothstep(.04,.25,sky.y)));
    c+=vec3(.115,.077,.02)*exp(-1.7*dot(sky+vec2(.44,-.45),sky+vec2(.44,-.45)));
    gl_FragColor=vec4(mix(vec3(.11765),c,uSky),1.);
  }`,{clouds:{value:cloudbank()}},{side:T.BackSide,depthWrite:false}))
  dome.renderOrder=-3;dome.layers.enable(2)
  const mountains=[]
  for(let i=0;i<3;i++){
    const pos=[],idx=[],r=[92,71,47][i]
    for(let j=0;j<1000;j++){
      const x=(j/999-.5)*PI*1.32
      const h=2.72+i*.2+Math.pow(.5+.5*sin(8*x+1.5*i+3.07),2)*(i===0?7.48:4.12)+1.69*cos(9*x)+.28*sin(23*x+.6*i)
      for(let f=0;f<3;f++)pos.push(r*sin(x),-3+(3+h*.816)*f*.5,-r*cos(x))
      const k=j*3
      if(j>0)for(let a=k;a<=k+1;a++)idx.push(a-3,a-2,a,a-2,a,a+1)
    }
    const o=unbound(scene,geom({position:[pos,3]},idx),art(`
      varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
    `,noise+`
    uniform float uSky;varying vec3 p;
    void main(){
      float v=fb(p.xy*vec2(.39,1.57)+vec2(.0,.289*p.x));
      vec3 tint=vec3(`+['.512,.713,.77','.491,.706,.59','.478,.704,.318'][i]+`);
      vec3 c=mix(vec3(.494,.672,.466),tint,smoothstep(.1,8.,p.y+v*2.))+.094*(v-.44);
      c=mix(c,vec3(.617,.773,.794),.34);
      gl_FragColor=vec4(mix(vec3(.11765),c,uSky),1.);
    }`,{},{side:T.DoubleSide}))
    o.renderOrder=-1;o.layers.enable(2);mountains.push(o)
  }
  return t=>{for(let m of mountains)m.visible=t<6||t>49.42}
}
