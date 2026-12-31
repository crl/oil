import {makeReveal} from './reveal.js'
import * as T from 'three'
import {material,mesh,group,ball,batch,texture,common,rng,sin,cos,uniforms} from './light.js'

// Rasterize snippets of the running scene's own source code into a wrapping atlas.
export function listing(packed=false){
  const lines=SKETCH.slice(0,4).join('\n').split('\n').filter(l=>l.trim().length>4&&l.length<165)
  const t=texture(2048,(ctx,n)=>{
    ctx.font=packed?'500 15px Menlo,monospace':'bold 15px Menlo,monospace';ctx.textBaseline='top'
    let i=0
    for(let k=0;k<4;k++){
      ctx.save();ctx.beginPath();ctx.rect(k*512,0,494,n);ctx.clip()
      for(let row=0;row<98;row++){
        let s=lines[i++%lines.length],x=k*512+3
        if(packed){
          s=s.trim().replace(/([,;])/g,'$1 ')
          while(s.length<56)s+='  '+lines[i++%lines.length].trim()
        }
        for(const word of s.split(/(\b(?:const|let|function|return|if|vec[234]|float|for|void|export)\b|\d+(?:\.\d+)?|[a-zA-Z_$]+(?=\())/g)){
          ctx.fillStyle= /^\d/.test(word)?'#ffca80':/^(const|let|function|if|float|return|for|export)$/.test(word)?'#f49bbf':/^[\w]+$/.test(word)?'#77f9e5':'#88c4f8'
          ctx.fillText(word,x,row*21);x+=ctx.measureText(word).width
        }
      }
      ctx.restore()
    }
  })
  t.wrapS=t.wrapT=T.RepeatWrapping;t.premultiplyAlpha=true
  return t
}
export function atmosphere(scene){
  const rand=rng(913)
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  const seeds=[]
  for(let i=0;i<1050;i++)seeds.push(rand(),rand(),rand(),i<580?0:i<1020?1:2)
  g.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4));g.instanceCount=seeds.length/4
  const m=material(common+`
    attribute vec4 seed;
    varying vec2 v;varying float alpha;
    uniform float age;uniform vec3 star;
    void main(){
      vec3 p;float t=uTime,a=seed.x*6.28318;
      float sz=.04;alpha=1.;
      if(seed.w<.5){
        p=vec3(16.*seed.x-8.+sin(1.9*seed.y+t*.43),seed.y*4.8+.3*cos(t*.61+a),seed.z*12.-8.);
        sz=.013+seed.z*.033;
        alpha=pow(.51+.49*sin(t*1.76+seed.z*35.),3.)*.93;
      }else if(seed.w<1.5){
        float d=age-.7-.46*seed.z;
        float life=clamp(d/(1.12+seed.y*1.82),0.,1.);
        float radius=life*(2.7+6.7*seed.z);
        a+=life*.6;
        p=uHero+vec3(radius*cos(a),.16+life*(1.-life)*(4.+seed.y*9.),radius*sin(a));
        alpha=sin(life*3.14159265);sz=(.092+seed.x*.15)*alpha;
      }else{
        float local=fract(seed.y+uTime*.55);
        p=star+vec3(cos(a+t)*local*.36,.53*local-.21,sin(a+t)*.16);
        sz=.032+seed.x*.018;alpha=sin(local*3.14159)*.71;
      }
      v=position.xy*2.;
      vec4 clip=viewMatrix*vec4(p,1.);clip.xy+=position.xy*sz;
      gl_Position=projectionMatrix*clip;
    }
  `,`
    varying vec2 v;varying float alpha;
    void main(){
      float d=length(v);
      float sparkle=(1.-smoothstep(.0,.18,abs(v.x*v.y)*2.2))*(1.-smoothstep(.07,1.,d));
      gl_FragColor=vec4(1.,.95,.48,alpha*(sparkle+.52*exp(-8.*d*d)));
    }`,{transparent:true,blending:T.AdditiveBlending,depthWrite:false,extra:{age:{value:10},star:{value:new T.Vector3()}}})
  const sparks=mesh(scene,g,m);sparks.frustumCulled=false
  const glowMap=texture(128,(ctx,n)=>{
    const gr=ctx.createRadialGradient(64,64,0,64,64,64)
    gr.addColorStop(0,'#ffffeb');gr.addColorStop(.19,'#fff887b0');gr.addColorStop(.52,'#ffc23847');gr.addColorStop(1,'#ffb12000')
    ctx.fillStyle=gr;ctx.fillRect(0,0,n,n)
  })
  const light=new T.Sprite(new T.SpriteMaterial({map:glowMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
  scene.add(light)
  const butterflies=[]
  for(let i=0;i<8;i++){
    const b=group(scene),wings=[]
    for(const j of [-1,1]){
      const w=group(b)
      ball(w,i%2?'ff9e33':'88edff',j*.056,0,-.035,.061,.007,.042,'INK',10)
      ball(w,i%2?'ffca46':'55adff',j*.04,0,.023,.044,.006,.03,'INK',10)
      batch(w);wings.push(w)
    }
    butterflies.push({b,wings})
  }
  return (t,age,girl,amount)=>{
    g.instanceCount=580+Math.round(470*amount)
    m.uniforms.age.value=age
    girl.star.getWorldPosition(light.position);light.position.z+=.035
    m.uniforms.star.value.copy(light.position)
    light.material.opacity=amount*(.54+.32*Math.exp(-8*(age-.87)**2))
    light.scale.setScalar(.79+.12*sin(3*t)+.9*Math.exp(-9*(age-.87)**2))
    butterflies.forEach(({b,wings},i)=>{
      const a=t*.63+i*4.2
      b.position.set((i%2?-1:1)*(1.86+(i%4)*.54)+.72*sin(a),.92+.62*sin(a*.76)+.19*cos(a*4),-i*.72+1.68*cos(a))
      b.rotation.y=a;b.rotation.x=.45+.21*sin(a)
      wings[0].rotation.z=-(wings[1].rotation.z=.21+sin(t*16+i)*.94)
    })
  }
}
export function compositor(renderer,scene,camera,girl){
  return makeReveal(renderer,scene,camera,girl,listing())
}
