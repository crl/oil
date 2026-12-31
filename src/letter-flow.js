import * as T from 'three'
import {material, mesh, rng, tau} from './light.js'

// Each strip is an exact sub-rectangle of a line of source. Before takeoff the
// strips join edge to edge. A strip stays attached to one destination on replay.
const PANELS=21, ROWS=92, PIECES=8, R=15.3
function destinations(world,rand){
  const shoots=[],stems=[],stones=[],low=[]
  world.updateMatrixWorld()
  const p=new T.Vector3()
  world.traverse(o=>{
    if(!o.isMesh)return
    const {place,position}=o.geometry.attributes, defs=o.material.defines||{}
    if(defs.LEAF){
      for(const [A,B,r] of o.userData.axes){
        const a=new T.Vector3(...A),b=new T.Vector3(...B)
        const amount=Math.ceil(a.distanceTo(b)*(r>.18?108:9))
        for(let k=0;k<amount;k++){
          p.lerpVectors(a,b,k/amount)
          if(p.y>0)stems.push([p.x+rand(-r,r),p.y,p.z+rand(-r,r),2])
        }
      }
      for(let k=0;k<place.count;k++){
        p.fromBufferAttribute(place,k).applyMatrix4(o.matrixWorld)
        if(p.z>2||Math.abs(p.x)>15-p.z*.58)continue
        const d=Math.hypot(p.x,p.z)
        if(d>16&&rand()>.29)continue
        const size=place.getW(k)*.24
        const pt=[p.x+rand(-size,size),p.y+rand(-size,size),p.z,0]
        if(p.y>1.55)shoots.push(pt)
        else if(p.z<0)low.push(pt)
      }
    }else if(defs.ROCK){
      for(let k=0;k<position.count;k+=3){
        p.fromBufferAttribute(position,k).applyMatrix4(o.matrixWorld)
        if(p.z>1||p.z<-25||Math.abs(p.x)>15||p.y<0)continue
        if(p.y>.1)stones.push([p.x,p.y,p.z,1])
      }
    }
  })
  const picks=[]
  const n=PANELS*ROWS*PIECES
  for(let i=0;i<n;i++){
    const s=rand()
    const bag=s<.59?shoots:s<.67?stems:s<.728?stones:low
    let dest=bag[Math.floor(rand()*bag.length)]
    if(!dest||s>.789){
      // Long horizontal fragments of the hills behind the trunks.
      let x=rand(-29,29)
      dest=[x,rand(-.1,2.2)+.68*Math.cos(.34*x),rand(-25,-16),3]
    }
    const [x,y,z,type]=dest
    const key=Math.atan2(x+1.7,10-z)+rand(-.17,.17)
    const clearAt=type===1?3.25:type===3?3.22:3.51+Math.min(1,Math.hypot(x,z)/16)*.51
    picks.push({x,y,z,type,key,end:clearAt+rand(-.14,.21)})
  }
  return picks.sort((a,b)=>a.key-b.key)
}

// Subdivide at the same cadence as the monospace text. The seven pieces
// share one deformation at both ends but can tumble separately in flight.
function typeStrip(){
  const g=new T.InstancedBufferGeometry()
  const pos=[],uv=[],anchors=[],index=[]
  for(let j=0;j<7;j++){
    const s=j*4
    for(let [x,y] of [[0,0],[1,0],[1,1],[0,1]]){
      pos.push((j+x)/7-.5,y-.5,0)
      uv.push((j+x)/7,y)
      anchors.push((j+.5)/7-.5)
    }
    index.push(s,s+1,s+2,s,s+2,s+3)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('glyphCentre',new T.Float32BufferAttribute(anchors,1))
  g.setIndex(index)
  return g
}
export function codeStreams(world,atlas,clock,cinema=null){
  const {panels:PANELS=21,rows:ROWS=92,pieces:PIECES=8,radius:R=15.3,lineHeight=.235}=cinema||{}
  const system=new T.Scene(), rand=rng(3731)
  const geometry=cinema?typeStrip():new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,4,1))
  const places=cinema?cinema.targets(PANELS*ROWS*PIECES,rand):destinations(world,rand)
  const wall=[],landing=[],rect=[],timing=[],route=[]
  const panelWidth=2*R*Math.tan(Math.PI/PANELS)*.921
  // Shuffle within a panel, leaving the local groups of lines in the same
  // current. This is deterministic even for out-of-order export frames.
  const perPanel=ROWS*PIECES
  for(let j=0;j<PANELS;j++){
    const az=(j-(PANELS-1)*.5)*tau/PANELS
    const a=az+(cinema?.offset||0)
    const points=places.slice(j*perPanel,(j+1)*perPanel)
    // Correlate destination neighbours so that departing rows bend as ribbons.
    const groups=[]
    points.sort((a,b)=>(a.type-b.type)*1e5+Math.floor(a.y*1.1)*1000-Math.floor(b.y*1.1)*1000+a.x-b.x)
    for(let k=0;k<perPanel;k+=PIECES)groups.push(points.slice(k,k+PIECES))
    for(let k=ROWS-1;k>0;k--){
      const l=Math.floor(rand()*(k+1))
      const tmp=groups[k];groups[k]=groups[l];groups[l]=tmp
    }
    const column=j%4,offset=Math.floor(rand(0,95))
    for(let row=0;row<ROWS;row++){
      const y=(row+.53)*lineHeight+(cinema?.base||0)
      const current=rand(0,tau), start=cinema?.timing?cinema.timing(az,row,rand):.686+.267*Math.abs(a)+row*.00067+rand(-.032,.047)
      const duration=cinema?rand(.81,1.229):rand(.90,1.13)
      for(let k=0;k<PIECES;k++){
        const b=(k+.5)/PIECES-.5, w=panelWidth*b
        const source=[R*Math.sin(a)+w*Math.cos(a),y,-R*Math.cos(a)+w*Math.sin(a)]
        if(cinema&&Math.abs(az)>1.62){
          // Off-camera panels feed side streams without passing through the lens.
          source[0]=Math.sign(az)*(52+5.6*(Math.abs(az)-1.62))+w*.47
          source[2]=-4.6-4.3*(Math.abs(az)-1.62)
        }
        const dst=groups[row][k]
        if(cinema)route.push(current,b,start,duration)
        wall.push(...source,a)
        landing.push(dst.x,dst.y,dst.z,dst.type)
        rect.push((column*512+494*k/PIECES)/2048,1-(((row+offset)%96)+1)*21/2048,494/PIECES/2048,21/2048)
        timing.push(start+b*.078, duration+rand(-.01,.01),current+b*.94,dst.end)
      }
    }
  }
  for(const [name,values] of Object.entries({wall,landing,rect,timing})){
    geometry.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(values),4))
  }
  if(cinema)geometry.setAttribute('route',new T.InstancedBufferAttribute(new Float32Array(route),4))
  geometry.instanceCount=places.length
  const type=material(`
    uniform float time;
    attribute vec4 wall,landing,rect,timing;
    #ifdef CINEMA
      attribute float glyphCentre;
      attribute vec4 route;
    #endif
    varying vec2 letter;
    varying vec3 hue;
    varying float strength;
    void main(){
      float q=clamp((time-timing.x)/timing.y,0.,1.);
      float u=q*q*(3.-2.*q);
      #ifdef CINEMA
        float rowPhase=route.x;
        float column=route.y+position.x/8.;
        float az=wall.w-.245;
        float radial=az+.391*column;
        float spread=abs(radial);
        float gap=min(.769,abs(radial-.056)*.644)-min(.769,abs(az)*.644);
        float delay=route.z+gap+.181*smoothstep(6.,23.,wall.y)*(1.-smoothstep(.6,1.4,abs(az)));
        if(az>1.62&&az<2.57)delay-=.392-.135*(az-1.68);
        if(az< -1.62&&az> -2.53)delay-=.037;
        if(abs(az)>1.62)delay+=.225*(fract(route.x*12.46)-.53);
        float branch=1.-smoothstep(3.97,5.68,distance(landing.xz,vec2(-5.16,-4.52)));
        float wood=(landing.w==2.?1.:0.)*branch;
        float earlyRows=branch*smoothstep(.36,.94,fract(rowPhase*11.62));
        float trunkTime=.746+.092*abs(radial)+.0062*max(0.,wall.y)+.051*sin(2.*rowPhase);
        delay=mix(delay,min(delay,trunkTime),max(.847*wood,.342*earlyRows));
        float helper=1.-smoothstep(1.97,3.,distance(landing.xz,vec2(3.335,-6.92)));
        float grove=1.-smoothstep(3.13,4.61,distance(landing.xz,vec2(12.96,-8.25)));
        delay-=.162*helper*step(.42,abs(az))+.258*grove;
        q=clamp((time-delay)/(route.w*(.957-.189*wood-.07*earlyRows)),0.,1.);
        u=smoothstep(.016,.976,q);
      #endif
      float flight=sin(3.141593*u);
      float a=timing.z, along=position.x;
      #ifdef CINEMA
        float atom=glyphCentre;
        float seed=fract(a*33.174+atom*13.2411);
        float loosen=flight*smoothstep(.295,.69,q)*smoothstep(.312,.929,seed);
        float turn=loosen*(2.13*sin(a*23.3+atom*18.34)+.83*cos(12.*u));
        along+=loosen*(glyphCentre-along)*(1.-cos(turn));
      #endif
      vec3 span=vec3(cos(wall.w),0.,sin(wall.w));
      vec3 source=wall.xyz+span*along*${(panelWidth/PIECES).toFixed(6)}+vec3(0.,${lineHeight.toFixed(5)}*position.y,0.);
      vec3 target=landing.xyz;
      float ridge=step(2.5,landing.w);
      float yaw=.063*sin(a*13.+target.x)+ridge*.091*sin(target.x*.19);
      float pulse=sin(time*1.6+a*8.);
      target.x+=.034*pulse;
      target.y+=.028*cos(time*2.1+a);
      float size=(.33+.124*sin(a*217.)+.16*ridge)*clamp((10.-target.z)/13.,.71,1.7);
      if(landing.w==2.)size*=.76;
      #ifdef CINEMA
        float boost=1.-smoothstep(2.34,3.82,time);
        float hero=1.-smoothstep(3.9,5.5,distance(target.xz,vec2(-5.16,-4.52)));
        float x0=target.x;
        target.y+=boost*(1.047+.142*max(0.,target.y-.47))+hero*.072*target.y;
        target.y-=boost*hero*.82*smoothstep(5.2,9.5,target.y);
        float autumn=1.-smoothstep(1.96,3.12,distance(landing.xz,vec2(3.335,-6.92)));
        float rightTree=1.-smoothstep(3.13,4.61,distance(landing.xz,vec2(12.96,-8.25)));
        target.x+=boost*(1.396-.029*hero+.866*autumn+5.06*rightTree)+hero*(x0+5.16)*.139;
        target.y+=boost*(.737*autumn+.84*rightTree);
        float focus=1.-smoothstep(1.537,2.325,time);
        target.x+=hero*focus*(1.11-.724*(x0+5.16))+autumn*focus*(-.319-.537*(x0-3.335));
        target.y+=hero*focus*(.366-.052*(target.y-7.486));
        // The endpoints above the roots stay together until the first fork.
        // Pressure travelling up the trunk releases the branch tips in order.
        float bundle=1.-smoothstep(1.282,1.789,time);
        target.x+=hero*bundle*(1.229-.687*(target.x+2.38));
        target.y+=bundle*hero*(1.19-1.64*wood);
        target.y+=.85*boost*autumn;
        target.y-=.03*wood*boost;
        target.y+=boost*wood*(1.-bundle)*.28;
        target.x+=wood*boost*(1.-bundle)*(x0+5.16)*.531;
        float fork=wood*smoothstep(2.,3.61,landing.y)*smoothstep(.11,1.03,abs(x0+5.16));
        float limb=atan(max(.019,landing.y-2.47),max(.051,abs(x0+5.16)));
        yaw=mix(yaw,limb*sign(x0+5.16),.949*fork);
        target.y-=.426*wood*boost*smoothstep(1.,3.,landing.y);
        target.x-=.576*wood*focus*smoothstep(1.376,1.745,time);
        target.x-=.399*hero*focus*(1.-smoothstep(1.14,3.9,landing.y));
        target.y-=.545*wood*focus*(1.-smoothstep(.47,3.48,landing.y));
        target.x+=.118*hero*(1.-wood)*boost*(x0+5.16);
        target.y-=.593*wood*boost*smoothstep(1.94,2.669,time)*(1.-smoothstep(.9,2.8,landing.y));
        target.z+=boost*.782;
        size=(.818+.165*sin(a*217.)+.28*ridge)*clamp((16.-target.z)/21.,.78,1.92);
        if(landing.w==2.)size*=.506+.347*fork;
        yaw+=ridge*.126*cos(target.x*.67+target.z*.39);
      #endif
      vec2 xy=vec2(along*size,position.y*size*.335);
      target.xy+=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*xy;
      vec3 p=mix(source,target,u);
      #ifndef CINEMA
      float sweep=sin(wall.y*.88+time*2.7);
      p.x+=flight*sweep*1.66;
      p.y+=flight*(.67+cos(u*3.7+wall.y*.6)*1.12);
      // A transverse wave travels down each line as it is released. It folds
      // towards a vortex, slows down and unwinds at the target volume.
      float phi=a+u*5.2+along*.16+wall.y*.14;
      p.x+=flight*(1.2*sin(phi)+.82*sin(u*4.8+wall.y*.8)-1.10*sin(wall.w*2.));
      p.y+=flight*(1.75*cos(phi)+.77*sin(phi*1.8)+.54);
      p.z+=flight*(2.3*sin(phi*.89)+.89);
      #else
        // During takeoff an entire row follows one curve. Its edge vertices
        // share both time and position with the edge of the neighbouring strip.
        // First bend the middle of the text wall into a narrow waterfall.
        float wave=smoothstep(0.,.561,q);
        float curl=sin(wave*3.14159);
        float phi=wall.y*.35+radial*7.3+q*7.35+.45*rowPhase;
        float ribbon=smoothstep(.013,.194,q)*(1.-smoothstep(.372,.823,q));
        float approach=1.-smoothstep(.13,1.248,spread);
        float open=smoothstep(1.419,1.797,time);
        float early=approach*(1.-open);
        float side=clamp(radial*1.83,-1.,1.);
        float lift=7.73+.214*(wall.y-9.)+1.135*cos(.16*wall.y+side*.96+q*3.);
        vec3 neck=vec3(.676+3.94*radial+cos(phi)*.648,lift,-9.415+1.01*sin(phi));
        float fold=1.-smoothstep(1.251,1.656,time);
        float sweep=sin(q*8.09+.181*wall.y+radial*3.55);
        neck.x+=fold*(.76+.89*sweep);
        neck.y+=fold*(.83+1.49*cos(radial*3.+.079*wall.y+q*6.7));
        // Keep the streams from the far panels separated so they cross the
        // picture from the outer edges. At this stage a row still reads as text.
        vec3 fan=vec3(1.62+3.39*side+.27*(wall.x-6.297),6.97+.20*(wall.y-9.)+
          1.36*cos(wall.y*.459+.96*side),-8.7+2.66*sin(phi));
        fan.x+=1.6*sin(phi*.91)+.52*cos(rowPhase*2.);
        vec3 anchor=mix(fan,neck,early);
        vec3 path=mix(source,anchor,wave);
        path.xy+=curl*vec2(1.6*sin(.21*wall.y+q*4.1),1.17*sin(column*4.8+az*3.21+.337*wall.y+q*3.41));
        path.y+=ribbon*(.16*sin(rowPhase*1.65+q*6.28)+.19*cos(13.*radial));
        // Open the funnel onto the true branches and canopy, then lock each
        // letter to its own point. Keep the curls on the path to the trunk.
        float arrive=smoothstep(.322,.943-.09*wood,q);
        float spin=sin(arrive*3.14159);
        float twist=sin(phi+rowPhase*1.43);
        vec3 toward=target;
        vec3 late=vec3(1.321*twist-.765*side,
                       .944*cos(phi+rowPhase)+.403*sin(1.46*wall.y+q*6.3),
                       1.752+1.65*sin(rowPhase+.98*phi));
        p=mix(path,toward,arrive)+spin*late*(1.-.534*wood)*(.96-.31*early);
        // A set of continuous curls joins the folded centre panel to the
        // first branches. Columns on both sides share the same endpoints.
        float foldIn=smoothstep(.013,.383,q)*(1.-smoothstep(.496,.864,q));
        float spiral=8.116*q+5.128*column+.395*wall.y+.363*rowPhase;
        vec3 spine=vec3(3.312-5.023*q+1.317*radial+.799*cos(spiral),
                       3.436+6.66*q+.283*(wall.y-8.)+1.331*sin(spiral),
                       -8.91+1.112*cos(spiral));
        float tendril=(1.-smoothstep(.163,.661,spread))*fold;
        p=mix(p,spine,.931*foldIn*tendril);
        p.y+=curl*(1.-smoothstep(.134,.382,spread))*fold*1.8*(.57+sin(5.6*column+.124*wall.y+q*3.461));
        p.y+=2.64*curl*fold*clamp(wall.y-11.,0.,1.);
        float sculpt=smoothstep(1.176,1.49,time)*(1.-smoothstep(1.89,2.26,time));
        float form=smoothstep(.249,.831,q)*sin(3.14159*q)*sculpt;
        p.x+=form*(.39*branch+.216*autumn+.16*rightTree)*(target.x-p.x);
        p.y+=form*.351*(target.y-p.y);
        // Give the strip the proper projected font height even at the bend.
        // Blending all four corners into a single point thins the glyphs there.
        p.y+=position.y*wave*(1.-arrive)*(.241+.021*open);
        p.x+=along*wave*(1.-arrive)*.502;
        p.xy+=(1.-early*.49)*spin*along*vec2(.823,.46*twist);
        p.xy+=ribbon*vec2(.052,.056)*sin(column*31.+wall.y*.61+q*17.);
        p.xy+=spin*vec2(-.132,.157)*vec2(sin(6.4*along+q*6.+a),cos(4.47*along+q*5.+a));
        // Released letters trace small helices about the row. Only a few
        // float away from their neighbours before locking to the bark.
        float spark=smoothstep(.18,.76,fract(a*61.97));
        float split=(.041+.599*spark)*loosen*(.965-.659*fold);
        vec2 bend=vec2(cos(phi+atom*12.442),sin(phi+.397+atom*16.44));
        p.xy+=split*bend*vec2(.893,1.14);
        p.z+=split*(2.051+1.54*sin(atom*16.+a));
        // A few loose glyphs catch the updraft before they join the branches.
        float glint=smoothstep(.891,.991,fract(a*15.416+atom*3.31));
        float air=glint*smoothstep(1.182,1.637,time)*sin(q*3.14159)*(.877-.489*wood);
        p+=air*vec3(3.371*cos(phi+atom*9.),3.98*sin(7.612*a+atom*21.19+q*4.51)+1.,6.06+1.74*cos(a*17.2));
        p.xy+=air*vec2(-.313*position.y,.824*(position.x-atom))*sin(1.96*a+q*11.73);
        p.xy+=loosen*vec2(-position.y*.29*sin(turn),(position.x-atom)*1.23*sin(turn));
        p.y+=loosen*position.y*.269*(cos(turn)-1.);

      #endif
      vec4 eye=viewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*eye;
      letter=rect.xy+uv*rect.zw;
      hue=mix(vec3(.91,.91,.90),mix(vec3(.87,1.1,1.2),vec3(1.22,1.08,.82),.5+.5*sin(a*73.)),u);
      strength=(.73+.19*sin(a*9.))*(1.+.14*flight+.04*u);
      strength*=1.-smoothstep(timing.w-.25,timing.w+.16,time);
      strength*=smoothstep(1.,4.,-eye.z);
      strength*=1.-.49*u*ridge;
      float fade=fract(sin(a*3.7)*213.94);
      #ifdef CINEMA
        strength*=1.-smoothstep(.46,.92,u)*smoothstep(.284,.642,fade)*(1.-.673*fork);
        strength*=1.-u*.077;
        if(landing.w==2.)strength*=1.+u*.37;
        vec3 spectrum=mix(vec3(.441,.956,1.471),vec3(1.196,1.273,.39),.5+.5*sin(a*73.));
        spectrum=mix(spectrum,vec3(1.58,.644,1.24),smoothstep(.78,1.,fract(a*138.)));
        hue=mix(hue,spectrum,u*.914);
        strength*=1.+flight*.41*seed;
        strength*=.82+flight*.205;
        float lifting=smoothstep(.03,.256,q)*(1.-smoothstep(.676,.999,q));
        float passing=fract(rowPhase*142.35);
        strength*=mix(1.,.055+.863*smoothstep(.31,.922,passing),lifting);
        strength*=1.-.653*smoothstep(1.37,1.62,abs(az))*(1.-smoothstep(.681,.981,q));
        strength*=1.-.299*smoothstep(1.207,1.548,time)*(1.-smoothstep(1.999,2.447,time))*(1.-.97*wood);
        strength*=1.-.62*(1.-smoothstep(1.258,1.51,time))*smoothstep(.571,1.21,spread)*lifting;
        strength*=1.+.837*early*tendril*lifting;
        strength*=1.-.416*lifting*sculpt*(1.-.593*branch);
        strength*=1.-.094*(1.-smoothstep(.682,1.099,time));
        strength*=1.-.17*wood*sculpt;
        strength*=1.+.493*sculpt*wood*(1.-smoothstep(.8,4.1,landing.y));
        strength*=1.+(.412-.791*smoothstep(1.917,2.412,time))*fork*u;
        strength*=1.-.563*smoothstep(.35,.92,u)*step(.7,landing.w)*step(landing.w,1.34);
        strength*=1.+.945*rightTree*focus+.279*rightTree+.582*autumn*focus;
        strength*=1.+u*ridge*.36;
        float ownField=(1.-smoothstep(1.8,5.5,abs(target.x+4.31)))*smoothstep(2.,3.4,target.y)*(1.-smoothstep(4.82,6.65,target.y));
        strength*=1.-ownField*(1.-wood)*.922*smoothstep(1.481,1.97,time);
        strength*=1.-.491*lifting*sculpt*(1.-branch)*smoothstep(.441,.929,passing);
        strength*=1.+.247*u*ridge;
        strength*=1.-.388*smoothstep(3.101,3.626,time);
        strength*=1.-.15*smoothstep(2.119,2.558,time)*(1.-.89*wood);
        strength+=(.236+.174*seed)*air*smoothstep(.0,.45,q);
        strength+=.184*lifting*smoothstep(.54,.819,seed)*(1.-smoothstep(1.328,1.552,time));
      #else
        strength*=1.-smoothstep(.25,.95,u)*smoothstep(.37,.54,fade);
      #endif
    }
  `,`
    varying vec2 letter;
    varying vec3 hue;
    varying float strength;
    uniform sampler2D atlas;
    void main(){
      vec4 glyph=texture2D(atlas,letter,-.52);
      if(glyph.a<.015)discard;
      gl_FragColor=vec4(glyph.rgb*hue*strength*.97,min(1.,glyph.a*strength*1.24));
    }
  `,{defines:cinema?{CINEMA:1}:{},extra:{atlas:{value:atlas},time:clock},side:T.DoubleSide,transparent:true,premultipliedAlpha:true,depthWrite:false,depthTest:false})
  type.forceSinglePass=true
  const strands=mesh(system,geometry,type)
  strands.frustumCulled=false
  // Pinpricks of light start on the moving ring. Some rise and arc back down,
  // others shoot along it at grazing angles. Their sizes are in world space.
  const dust=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  const particles=[]
  for(let k=0;k<680;k++)particles.push(rand(0,tau),rand(),rand(),rand())
  dust.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(particles),4))
  dust.instanceCount=particles.length/4
  const sparkMat=material(`
    uniform float time;
    attribute vec4 seed;
    varying vec2 local;
    varying vec3 tint;
    void main(){
      float t=time-.24-seed.w*.78;
      float k=clamp(t/(.43+seed.y*.97),0.,1.);
      float a=seed.x+k*(.18+seed.z*.49);
      float r=seed.w*7.1+k*(2.5+6.3*seed.z);
      float y=.05+k*(1.-k)*(1.1+seed.y*seed.y*9.);
      vec4 p=viewMatrix*vec4(cos(a)*r,y,sin(a)*r,1.);
      float blink=sin(3.1415926*k);
      float size=.052+.17*pow(seed.z,4.)+.33*pow(seed.y,9.);
      p.xy+=position.xy*size*blink;
      local=position.xy*2.;
      tint=mix(vec3(1.,.78,.32),vec3(.88,1.,.47),seed.y)*blink;
      gl_Position=projectionMatrix*p;
    }`,`
    varying vec2 local;
    varying vec3 tint;
    void main(){
      float d=length(local);
      float star=exp(-41.*abs(local.x*local.y))*(1.-smoothstep(.0,1.,d));
      gl_FragColor=vec4(tint*(star*1.3+.4*exp(-7.*d*d)),1.);
    }`,{extra:{time:clock},depthTest:false,depthWrite:false,transparent:true,blending:T.AdditiveBlending})
  if(cinema)sparkMat.uniforms.time=clock
  const sparks=mesh(system,dust,sparkMat)
  sparks.frustumCulled=false;sparks.renderOrder=1
  return system
}
