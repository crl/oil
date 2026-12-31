import * as T from 'three'
import {texture} from '../light.js'
import {codeStreams} from '../letter-flow.js'
import {listing} from '../spell.js'
import {TREE,STONE,LAWN,PI,TWO,mix,cos,sin,max,min,abs,sqrt,hypot,v,ramp,gate} from './track.js'
import {heightAt} from './world.js'

// Keep the three distances on separate strips of one texture. The sky is
// set in longer lines, the branches in compact blocks and the ground uses
// a perspective correction. All three layers carry actual scene source.
function landscapeText(){
  const tex=texture(2048,(c,n)=>{
    const section=(group,col,y,rows,size,leading)=>{
      const list=group.flatMap(k=>SKETCH[k].split('\n')).map(s=>s.trim()).filter(s=>s.length>6)
      const w=n/col
      for(let j=0;j<col;j++){
        const x=w*j+6
        let id=Math.floor(j*list.length/col)
        c.save();c.beginPath();c.rect(x,y,w-12,n/3);c.clip()
        c.font='500 '+size+'px Menlo,monospace';c.textBaseline='top'
        for(let r=0;r<rows;r++){
          let line=list[id++%list.length]
          const indent=(r*17+j*91+r*r)%5
          const offset0=x+size*.603*indent
          let offset=offset0
          const maxLen=Math.floor((w-14)/(size*.602))-indent
          const target=y===0?(r%3===2?26:45):y===683?39-2*(r%5):r%3===0?9:27
          const span=y===1366?[.91,.76,.41,.77,.58,.86,.31]:[.94,.77,.86,.56,.69,.91,.52]
          const width=Math.floor(maxLen*span[(r+5*j)%span.length])
          while(line.length<target)line+='  '+list[id++%list.length]
          if(line.length>width)line=line.slice(0,width).replace(/[a-zA-Z_0-9]+$/,'')
          for(const word of line.split(/(\b(?:const|void|float|export|if|return|function|vec[234])\b|[0-9]+\.?[0-9]*)/)){
            c.fillStyle=/^\d/.test(word)?'#ffddb4':/^(const|if|void|export|float|return)$/.test(word)?'#9aceeb':'#f0f6ee'
            c.fillText(word,offset,y+r*leading);offset+=c.measureText(word).width
          }
        }
        c.restore()
      }
    }
    section([4,0],2,0,25,18.63,27.25)
    section([5,8],3,683,35,13.87,19.47)
    section([6,7,0],3,1366,31,15.76,22)
  })
  tex.premultiplyAlpha=true;tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}

// Each moving token has an address in the same model that eventually receives
// the paint. Re-evaluating an arbitrary frame never re-rolls the destinations.
function sampleTargets(trees,rock){
  const stem=trees.wood.getAttribute('position')
  const ribs=trees.wood.getAttribute('ridge')
  const sticks=[],forks=[],far=[],near=[],little=[],trunks=[]
  for(let i=0;i<stem.count;i++){
    const p=[TREE[0]+stem.getX(i),stem.getY(i),TREE[2]+stem.getZ(i),2]
    if(p[1]>.02&&p[1]<4.86&&ribs.getZ(i)<10)sticks.push(p)
    const kind=ribs.getZ(i),width=kind>=31?6:9
    if(kind>=10&&kind===ribs.getZ(i-width)){
      // Sample successive cross-sections of each arm at short intervals.
      // Give the primary forks more of the available text than the twigs.
      const prev=i-width,n=kind>=31?2:9
      for(let k=0;k<n;k++)forks.push([
        mix(p[0],TREE[0]+stem.getX(prev),k/n),mix(p[1],stem.getY(prev),k/n),
        mix(p[2],TREE[2]+stem.getZ(prev),k/n),2])
    }
    // Fill the spaces between the trunk's rings, using the same meridian
    // on consecutive sections of the bark mesh. This keeps the trunk solid.
    if(i>=17&&i<17*10){
      const k=i-17
      for(let r=1;r<8;r++)sticks.push([
        mix(p[0],TREE[0]+stem.getX(k),r/8),mix(p[1],stem.getY(k),r/8),
        mix(p[2],TREE[2]+stem.getZ(k),r/8),2])
    }
  }
  for(const [buf,out,base] of [[trees.crown,near,TREE],[trees.outer,far,[0,0,0]],[trees.low,little,[0,0,0]]]){
    for(let i=0;i<buf.length;i+=4){
      const x=base[0]+buf[i],y=base[1]+buf[i+1],z=base[2]+buf[i+2]
      if(z<-22||abs(x)>21)continue
      if(y<2)little.push([x,y,z,1])
      else if(y<10)out.push([x,y,z,0])
    }
  }
  const right=far.filter(([x,y,z])=>abs(z+8.25)<2.72&&abs(x-12.96)<3.151)
  const nearest=far.filter(([x,y,z])=>abs(z+6.92)<2.1&&abs(x-3.335)<2.18)
  for(const [x,y,z] of [[3.335,3.41,-6.92],[-14.2,5,-10],[-11.9,4.6,-13.5],[-9.32,4.45,-11],[12.96,4.78,-8.25]]){
    for(let j=0;j<83;j++)trunks.push([x+.1*cos(j),y*j/83,z+.1*sin(j),2])
  }
  return (count,rnd)=>{
    const picks=[],pick=list=>list[Math.floor(rnd(0,list.length))]
    for(let i=0;i<count;i++){
      const h=rnd()
      let pt=h<.252?pick(near):h<.313?pick(sticks):h<.381?pick(forks):h<.447?pick(nearest):h<.526?pick(right):h<.564?pick(trunks):h<.738?pick(far):h<.811?pick(little):null
      if(h>=.811&&h<.872){
        if(rock?.targets?.length)pt=pick(rock.targets)
        else{
          const a=rnd(0,TWO),r=rnd(0,1)
          pt=[STONE[0]+cos(a)*r*1.71,sqrt(1-r*r)*1.34,STONE[2]+sin(a)*r,1]
        }
      }
      if(!pt){
        const x=rnd(-42,42),z=rnd(-31,-18)
        pt=[x,2.74+1.72*cos(x*.217+.44*z)+.77*sin(.63*x)+rnd(-.74,.945),z,3]
      }
      const [x,y,z,type]=pt
      const s=type===2?.041:type===1?.148:.164
      const key=Math.atan2(x+2.1,16-z)+rnd(-.176,.176)
      const d=hypot(x,z)
      const end=type===3?3.738:type===1?3.658:3.572+.02*min(16,d)+.049*y
      picks.push({x:x+rnd(-s,s),y:y+rnd(-s,s),z,type,key,end:end+rnd(-.132,.19)})
    }
    return picks.sort((a,b)=>a.key-b.key)
  }
}
export const transitions=`
  uniform sampler2D bed,bedDepth,actor,words,atlas;
  uniform vec2 foot,tip;
  const vec3 black=vec3(.11765);
  const vec3 honey=vec3(1.,.852,.462);
  vec3 worldPos(float z){
    vec4 q=inverseVP*vec4(st*2.-1.,z*2.-1.,1.);
    return q.xyz/q.w;
  }
  vec3 withActor(vec3 c){
    vec4 player=texture2D(actor,st);
    vec2 dp=(st-tip)*vec2(1.777778,1.);
    float k=length(dp);
    c=c*(1.-player.a)+player.rgb;
    float q=exp(-32.*pow(abs(uTime-.394),2.))+exp(-18.*pow(abs(uTime-49.721),2.));
    float ray=exp(-1680.*abs(dp.x*dp.y)-k*38.);
    c+=vec3(.837,1.,.216)*(.41+.44*q)*(exp(-52.*k)+exp(-k*132.)+ray*.27);
    return c;
  }
  vec3 chamber(vec3 dir){
    vec3 c=black;
    float t=uTime;
    vec2 p=eye.xz+dir.xz*eye.y/max(.00001,-dir.y);
    float d=length(p),a=t-.171;
    float floorMask=step(dir.y,0.)*(1.-smoothstep(15.5,25.35,d));
    if(floorMask<.001)return c;
    // Rough black lacquer reflects the moving walls and the child above it.
    // Project from the bottom seam of the code drum. Roughness increases
    // away from contact. Two mip levels keep the reflected rows in focus
    // at the wall without repeating the last texel down the entire floor.
    float seam=foot.y+.019-.165*pow(abs(st.x-.5),1.65);
    float below=clamp((seam-st.y)*4.,0.,1.);
    vec2 s=vec2(st.x,2.*seam-st.y+.013);
    vec3 fall=textureLod(words,s,3.92+below*1.78).rgb*.251+
              textureLod(words,s,5.41+below*1.21).rgb*.229;
    vec2 refl=vec2(st.x,foot.y*2.-st.y);
    vec3 mirror=vec3(0.);
    float gap=abs(st.y-foot.y);
    vec2 blur=vec2(.014,.038)*(.17+2.7*gap);
    if(abs(st.x-foot.x)<.065){
      for(int i=0;i<29;i++){
        vec2 k=vec2(cos(float(i)*2.39996),sin(float(i)*2.39996));
        mirror+=texture2D(actor,refl+k*blur*sqrt((float(i)+.5)/29.)).rgb;
      }
    }
    vec2 beacon=(st-vec2(tip.x,foot.y*2.-tip.y))*vec2(3.,.62);
    mirror+=vec3(.612,.983,.105)*4.97*exp(-38.*length(beacon));
    c+=floorMask*(fall*vec3(.782,.995,1.231)*(1.-.79*below)+vec3(.001,.006,.009)+mirror*.0171*exp(-3.61*gap));
    float radius=a*17.13+.998*smoothstep(.77,1.012,t);
    float wave=radius-d;
    float fade=smoothstep(.093,.108,a)*(1.-smoothstep(.991,1.512,a));
    vec2 plane=mat2(.696,-.718,.718,.696)*p;
    vec2 g=abs(fract((plane+.043)/4.48)-.5)/max(fwidth(plane/4.48),vec2(.00008));
    float grid=1.-smoothstep(.11,1.2,min(g.x,g.y));
    float sweep=1.-.363*smoothstep(.51,.874,t);
    float band=sweep*(exp(-1.973*wave*wave)*.534+.201*exp(-1.295*abs(wave)));
    float trail=.077*exp(-d*.087)+.132*exp(-.761*abs(wave));
    float draw=smoothstep(-3.33,-.922,wave)*(.9+.1*noise2(p*.26));
    c+=floorMask*fade*vec3(1.,.938,.735)*(.841*band+.699*trail+grid*draw*.711*smoothstep(.409,.691,t));
    float angle=atan(p.y,p.x);
    float fork=sin(angle*7.+.236*sin(3.*d)+.12*sin(d*7.1));
    float guide=exp(-abs(fork)*7.31*max(d,.01));
    float power=smoothstep(.252,.343,t)*(1.-smoothstep(.458,.736,t));
    c+=floorMask*power*vec3(.708,1.,.253)*(exp(-1.216*d)+
       .853*guide*smoothstep(.09,.48,d)*(1.-smoothstep(1.24,2.86,d)));
    return c;
  }
  vec3 construction(vec3 c){
    float t=uTime,z=texture2D(bedDepth,st).r;
    vec3 p=worldPos(z);
    float d=length(p.xz);
    vec3 lawn=texture2D(bed,st).rgb;
    // The ground's spreading edge is near circular at first. As the curved
    // chamber falls away, it settles to a distant horizontal vanishing line.
    float soft=smoothstep(2.898,3.65,t);
    float crest=st.y+.01*(noise2(vec2(st.x*7.,1.11))-.5)+soft*(.019*sin(st.x*6.39+2.79)+.012*sin(st.x*13.-2.723));
    float horizon=smoothstep(.425+.012*soft,.443+.022*soft,crest);
    // First a blue band clears the letters at the horizon. Its light then
    // spreads upward behind the three crowns, before the hills come in.
    float billow=noise2(st*vec2(8.35,3.04)+vec2(.3,1.7))-.5;
    float upper=smoothstep(.741,1.037,st.y);
    float skyt=t-.101*upper+.145*billow;
    float sky=smoothstep(3.075,3.286,skyt);
    float height=smoothstep(.467,.964,st.y);
    vec3 dawn=mix(vec3(.164,.351,.478),vec3(.109,.366,.534),height);
    vec3 noon=mix(vec3(.625,.777,.842),vec3(.268,.563,.785),height);
    vec3 blue=mix(dawn,noon,smoothstep(3.181,3.719-.236*height,skyt));
    float fadeHill=smoothstep(3.763,4.182,t);
    vec3 backdrop=mix(blue,lawn,z>.999997?smoothstep(4.16,4.487,t):fadeHill);
    c=mix(c,backdrop,horizon*sky);
    if(z>.999998||horizon>=1.)return c;
    float fromHorizon=smoothstep(.271,.472,st.y);
    float beforeColor=1.-smoothstep(3.566,4.206,t);
    float greenMask=smoothstep(.001,.127,lawn.g-lawn.r);
    lawn*=1.-beforeColor*greenMask*vec3(.124,.123,.088);
    lawn=mix(lawn,vec3(.319,.521,.211)+vec3(.16,.204,.188)*noise2(p.xz*.193),
      .723*fromHorizon*fromHorizon*greenMask*beforeColor);
    float pathFill=(1.-smoothstep(.122,.362,st.y))*(1.-smoothstep(.263,.617,st.x));
    float fleck=fb(p.xz*.936);
    vec3 soil=mix(vec3(.791,.621,.383),vec3(1.,.902,.684),fleck);
    lawn=mix(lawn,soil,greenMask*pathFill*.937*(1.-smoothstep(1.722,2.721,t)));
    vec2 cell=mat2(.696,-.718,.718,.696)*p.xz*1.315;
    float id=hash(floor(cell));
    vec2 centre=mat2(.696,.718,-.718,.696)*(floor(cell)+.5)/1.315;
    float distanceToCell=length(centre)*mix(.92,1.,smoothstep(-6.,1.,centre.y));
    float stamped=.298+distanceToCell*.0758+.478*(id-.5)+.214*(noise2(floor(cell)*.246)-.5);
    float a=t-stamped+.189*smoothstep(.735,1.201,t)*smoothstep(.27,.65,1.-st.y);
    float edge=max(abs(fract(cell.x)-.5),abs(fract(cell.y)-.5));
    float k=.472*smoothstep(-.032,.061,a);
    float tile=1.-smoothstep(k-.044,k,edge);
    float stamp=smoothstep(-.039,.088,a)*mix(tile,1.,smoothstep(.063,.241,a));
    float border=tile*smoothstep(k-.109,k-.063,edge);
    float spark=hash(floor(cell)*1.22+5.751);
    float before=.41+distanceToCell*.0398;
    float early=smoothstep(before-.077,before+.052,t)*(1.-smoothstep(.047,.115,a))*
      step(.824,spark)*step(.36,hash(floor(cell).yx+.37));
    float extent=.42*smoothstep(before-.067,before+.131,t);
    float scale=1.-smoothstep(extent-.037,extent,edge);
    c+=(1.-smoothstep(13.64,19.54,d))*early*scale*vec3(.934,.824,.498)*(.25+.459*smoothstep(extent-.101,extent-.042,edge));
    float m=max(stamp,smoothstep(1.173,1.848,t-.144*(id-.5)-.394*st.y))*smoothstep(.303,.414,t);
    vec3 tint=mix(vec3(.648,.534,.321),vec3(.996,.853,.578),id);
    tint+=honey*.253*border;
    tint=mix(tint,vec3(.763,.975,.372),.71*smoothstep(.013,.30,lawn.g-lawn.r)*step(.736,hash(floor(cell)+9.)));
    float first=smoothstep(-.03,.038,a)*(1.-smoothstep(.082,.291,a));
    first*=1.-smoothstep(1.137,1.646,t);
    float shadow=length((p.xz-vec2(1.131,-.226))*mat2(.981,.208,-.208,.981)*vec2(.652,2.85));
    lawn*=1.-.53*(1.-smoothstep(.626,.964,shadow))*smoothstep(1.028,1.485,t)*(1.-smoothstep(3.38,3.941,t));
    vec3 ground=mix(lawn,tint,first*.808);
    ground+=.15*border*first*honey;
    ground*=1.+.021*smoothstep(.871,1.368,t)*(1.-smoothstep(1.348,2.014,t));
    float green=exp(-.454*abs(d-5.46*t))*.196;
    ground+=vec3(.531,.923,.134)*green*.486+first*honey*.067;
    ground=mix(ground,vec3(.968,.817,.529),.585*greenMask*(1.-smoothstep(.893,1.32,t)));
    ground+=honey*.113*exp(-.048*d*d)*smoothstep(.38,.711,t)*(1.-smoothstep(.816,1.141,t));
    ground=mix(ground,vec3(.936,.808,.579),.18*smoothstep(1.058,1.649,t)*(1.-smoothstep(3.42,4.3,t)));
    ground=mix(ground,vec3(.946,.781,.487),.372*exp(-11.*(t-.897)*(t-.897))*(1.-smoothstep(3.,8.,d)));
    float effect=1.-horizon;
    c+=vec3(.164,.155,.124)*smoothstep(.522,1.156,t)*(1.-smoothstep(1.37,1.8,t))*effect;
    // A warm reflection hangs below each tile as it materializes.
    c+=honey*.199*exp(-3.5*abs(a-.075))*smoothstep(.45,.844,t)*(1.-smoothstep(.95,1.45,t))*effect;
    return mix(c,ground,m*effect)+honey*(.061+id*.111)*effect*exp(-6.*abs(a-.114))*(1.-smoothstep(.98,1.667,t));
  }
  vec3 opening(vec3 pigment){
    float t=uTime;
    vec3 dir=normalize(worldPos(.81)-eye);
    vec3 c=construction(chamber(dir));
    vec3 text=texture2D(words,st).rgb;
    vec3 glow=texture2D(words,st,2.31).rgb*.489+texture2D(words,st,4.48).rgb*.323;
    vec3 aura=texture2D(words,st,6.01).rgb;
    c+=aura*(.075+.175*smoothstep(1.,1.82,t))*smoothstep(.403,.61,t)*(1.-smoothstep(3.11,3.63,t));
    float k=smoothstep(.88,1.937,t);
    vec3 glyphs=text*(1.088+.366*k)+glow*(.084+.659*k);
    float outdoor=smoothstep(.19,.559,c.g)*smoothstep(1.319,1.979,t);
    float background=1.-.599*outdoor;
    float colorIn=smoothstep(3.061,3.649,t);
    vec3 sheen=glyphs*background/(.987+(.379+.267*k)*glyphs);
    sheen*=1.-.354*colorIn*step(.421,st.y);
    c+=sheen*(1.-.173*c*outdoor);
    // Text on grass needs ink as well as additive light. Keep the cyan,
    // gold and lilac strokes legible as the ground underneath gets brighter.
    float weight=max(text.r,max(text.g,text.b));
    vec3 pigmentInk=text/max(.036,weight);
    float lawnSide=1.-smoothstep(.372,.502,st.y);
    vec3 icy=mix(vec3(1.,.962,.844),vec3(.472,.737,1.),smoothstep(.02,.39,pigmentInk.b-pigmentInk.r));
    vec3 stroke=mix(icy,pigmentInk,.604)+.055;
    stroke*=mix(vec3(1.01,.957,.947),vec3(1.014,.898,.972),lawnSide);
    c=mix(c,stroke,outdoor*(.55+.261*lawnSide-.209*colorIn*(1.-lawnSide))*smoothstep(.025,.264-.084*lawnSide,weight));
    if(t>3.099){
      float z=texture2D(depthMap,st).r;
      vec3 p=worldPos(z);
      float d=length(p.xz);
      float nearTree=1.-smoothstep(4.,6.,length(p.xz-vec2(-5.16,-4.52)));
      float onset=3.472+.044*min(16.,d)+.016*max(p.y,0.);
      float twig=fb(vec2(p.x-p.z*.22,p.y+.26*p.z)*1.59);
      float leaf=smoothstep(.013,.091,pigment.g-pigment.r)*smoothstep(2.56,4.14,p.y);
      onset=mix(onset,3.526+.042*max(p.y,0.)+.013*leaf+.088*(twig-.476),nearTree);
      if(distance(p.xz,vec2(3.335,-6.92))<2.167)onset=3.657+.052*max(p.y,0.);
      onset=mix(onset,3.861+.029*min(p.y,8.),smoothstep(20.,31.,d));
      float rock=(1.-smoothstep(2.179,3.007,distance(p.xz,vec2(-8.897,1.239))))*(1.-smoothstep(1.367,1.697,p.y));
      onset=mix(onset,3.346,rock);
      if(z>=.999997)onset=4.357;
      float fuzz=noise2(vec2(p.x*.84+p.z*.483,p.y)*4.637);
      onset+=.121*(fuzz-.52);
      float sweep=smoothstep(onset-.079-.149*rock,onset+.065+.127*rock,t);
      vec3 pale=mix(pigment,vec3(.917,.872,.76),.486*rock);
      pale=mix(pale,vec3(.686,.735,.524),.451*(1.-rock));
      pigment=mix(pale,pigment,smoothstep(3.348,3.769,t));
      sweep=max(sweep,smoothstep(4.20,4.601,t));
      c=mix(c,pigment,sweep);
      c=mix(c,vec3(.74,.838,.804),.263*sweep*smoothstep(12.3,21.,d)*(1.-smoothstep(3.823,4.378,t)));
    }
    vec2 ringP=(st-foot)*vec2(1.7778,2.3);
    c+=honey*.185*exp(-8.*length(ringP))*exp(-16.8*(t-.624)*(t-.624));
    c+=vec3(.322,.57,.032)*exp(-.8*length(ringP))*.059*exp(-10.*(t-.798)*(t-.798));
    return withActor(c);
  }
  // Each cell keeps its own time. The light front moves in world space on
  // nearby surfaces only. Projecting it onto the sky causes a single frame flash.
  vec3 encoded(vec3 c,float z){
    float t=uTime;
    vec3 p=worldPos(z);
    vec2 cell=floor(st*vec2(173.,89.));
    float v=hash(cell),jitter=hash(cell.yx+25.);
    float d=length(p.xz),h=clamp(p.y,0.,10.);
    float sky=step(.999997,z);
    float surface=(1.-sky)*(1.-smoothstep(11.7,17.3,d));
    float first=(t-47.311)*24.09-(min(18.,d)+.511*h);
    float rake=hash(vec2(cell.x,97.145))-.5;
    float growSky=48.71+.548*st.y+.103*rake+.079*(v-.5);
    float skyTime=smoothstep(growSky-.063,growSky+.045,t);
    float a=smoothstep(47.865,48.961,t);
    // Pin the first rows to the island. As the camera settles each column
    // narrows into the same silhouette as the patch of leaves behind it.
    float broad=1.-a;
    float ground=(1.-smoothstep(.312,.487,st.y))*(1.-smoothstep(.581,1.77,h));
    vec2 q=vec2(1.061*st.x+.121,.455*st.y+.226);
    if(ground>.31){
      q.x=st.x*.986+.036+(st.x-.68)*(.054+.12*st.y)*broad;
      q.y=st.y*.477+.095+.074*st.y*st.y+.015*(.724-st.x)*broad;
    }
    if(sky>.5)q=vec2(st.x*1.00+.013,.677+.467*(st.y-.378));
    q+=vec2(.048,-.039)*broad;
    // Keep neighbours on a source row, but stagger the left margins of
    // adjacent rows. This breaks up continuous dark seams across a crown.
    float lineHeight=sky>.5?27.25:ground>.31?22.:19.47;
    float topLine=sky>.5?0.:ground>.31?1366.:683.;
    float row=floor(((1.-q.y)*2048.-topLine)/lineHeight);
    q.x+=(hash(vec2(row,19.57))-.5)*(sky>.5?.181:.402);
    vec4 code=textureLod(atlas,q,.089);
    vec3 bleed=textureLod(atlas,q,3.39).rgb;
    vec3 tint=mix(vec3(.128),c,.874);
    float canopy=smoothstep(.131,.683,c.g-c.r);
    vec3 ink=mix(tint*1.185,tint*.918+.218,smoothstep(.32,.83,st.y));
    ink+=canopy*vec3(.094,.19,.092);
    vec3 metal=mix(code.rgb,vec3(code.a),.553);
    float groundWord=hash(vec2(floor(q.x*17.),floor(q.y*92.)));
    vec3 ui=black*.542+.173*tint+ink*(metal*1.22+bleed*.206);
    ui+=vec3(.027,.076,.033)*(1.-ground)*smoothstep(.11,.24,c.g-c.r);
    ui=mix(ui,black,mix(.012,.421,smoothstep(.538,.854,groundWord))*ground);
    ui+=vec3(.028,.021,.008)*broad;
    if(sky>.5){
      ui=vec3(.085)+.317*mix(code.rgb,vec3(code.a),.38);
      ui+=vec3(.358,.214,.086)*exp(-19.*abs(t-growSky))*(.164+.401*v+code.a);
    }
    float weight=smoothstep(-.41,.215,first+(v-.5)*1.09);
    // Leave the wood and the blue caps in the photo pass. The crowns take
    // their own code texture before turning into pinpricks of light.
    float treePage=(1.-sky)*(1.-smoothstep(48.285,48.368,t))*smoothstep(.02,.11,h);
    float crown=smoothstep(.074,.2,c.g-c.r)*smoothstep(.96,2.96,h);
    float leafTime=smoothstep(47.603,47.733,t+(v-.5)*.10);
    weight=mix(weight,crown*leafTime,treePage);
    ui=mix(ui,vec3(.147,.227,.095)+vec3(.788,1.08,.468)*(metal*.886+bleed*.327),treePage*crown);
    weight=max(weight,smoothstep(48.274,48.424,t)*smoothstep(.31,1.,h));
    weight=max(weight,smoothstep(48.032,48.535,t));
    weight=mix(weight,skyTime,sky);
    // A second, independent wave exposes the path first, then the tree
    // silhouettes in small type-sized rectangular blocks, then the skydome.
    float trunk=smoothstep(.47,1.91,h);
    float distal=smoothstep(1.42,3.44,p.x)*trunk;
    float middleTree=1.-smoothstep(3.069,6.,distance(p.xz,vec2(-5.16,-4.52)));
    float arrival=49.538+min(d,17.5)*.0558+.029*h+.206*distal;
    arrival=mix(arrival,49.993+.0189*h,middleTree*trunk*.871);
    float re=(t-arrival)*19.766;
    float blade=max(0.,min(1.,p.y*2.8));
    vec2 chip=floor(st*vec2(121.,64.));
    float order=mix(1.14*(v-.5)+.46*(jitter-.5),1.417*(hash(chip)-.5),trunk);
    float reveal=smoothstep(-.255,.391,re+order*(.97+1.618*blade));
    float hills=smoothstep(-.062,.069,(t-50.609)*.812-(st.y-.296)+order*.132);
    reveal=mix(reveal,hills,smoothstep(14.,24.,d));
    if(sky>.5){
      // Erase a complete letter cell at once. A warm shadow clings to the
      // last line and the blue tiles below it keep a brief afterimage.
      vec2 glyph=floor(st*vec2(171.,37.));
      float rip=(hash(glyph)-.5)*.153+.055*rake;
      float front=(t-51.186)*1.976+.457-(glyph.y+.5)/37.+rip;
      reveal=smoothstep(-.022,.011,front);
      ui+=vec3(.173,.111,.044)*exp(-11.*abs(front));
      c+=vec3(.167,.104,.055)*(hash(glyph*7.)-.34)*exp(-5.8*abs(front));
    }
    reveal=max(reveal,smoothstep(51.476,51.587,t));
    vec3 result=mix(c,ui,weight*(1.-reveal));
    float front=(exp(-2.35*abs(first))+.423*exp(-.89*abs(first-.13)))*(1.-smoothstep(47.748,48.013,t))*(1.-treePage);
    float scatter=exp(-.884*abs(re+order))*(.34+.66*v);
    float light=exp(-2.16*abs(re-.164))*smoothstep(49.362,49.532,t)*(1.-smoothstep(50.173,50.698,t));
    vec3 gold=honey*(front*.663+light*.717)+vec3(.517,.641,.153)*scatter*.368;
    gold+=honey*blade*exp(-.51*abs(re))*(.096+.559*v)*smoothstep(49.836,50.13,t);
    // Interval between the ring and its trail of bright squares.
    float onGround=1.-smoothstep(.044,.36,h);
    vec2 towardEye=normalize(eye.xz);
    vec2 plane=vec2(dot(p.xz,vec2(-towardEye.y,towardEye.x)),dot(p.xz,towardEye));
    float shell=(t-49.403)*21.941-length(plane*vec2(.991,1.515));
    gold+=honey*.914*onGround*exp(-2.587*abs(shell))*(1.-smoothstep(49.807,50.103,t))*smoothstep(49.477,49.503,t);
    gold+=honey*.451*onGround*exp(-.846*abs(shell))*(1.-smoothstep(49.718,49.911,t))*smoothstep(49.477,49.501,t);
    gold+=honey*.263*exp(-.63*abs(re))*(.337+v*.614);
    float flash=smoothstep(49.588,49.861,t)*(1.-smoothstep(50.157,50.819,t));
    float trailGlow=flash*(1.-smoothstep(4.4,13.1,d))*onGround;
    result=mix(result,vec3(.976,.846,.561),.562*trailGlow);
    result+=vec3(.088,.047,.003)*trailGlow;
    gold+=honey*.226*exp(-.555*d)*exp(-199.*(t-47.334)*(t-47.334));
    gold*=1.-.492*blade;
    gold*=1.-.29*smoothstep(49.431,49.69,t);
    result+=gold*surface*(1.-.476*result);
    result=mix(result,vec3(1.,.806,.381),trunk*exp(-.896*abs(re+order))*(.072+.32*v)*surface);
    result+=honey*.129*exp(-18.*(t-49.91)*(t-49.91))*(1.-st.y);
    return withActor(result);
  }
  vec3 ghostEdge(vec3 base){
    vec3 glow=vec3(0.);
    float f=smoothstep(6.66,6.91,uTime)*(1.-smoothstep(10.87,11.396,uTime));
    if(f>.001&&st.x>.417&&st.y>.19&&length(base-black)<.145){
      float d=0.;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        vec3 s=texture2D(photo,st+px*1.3*vec2(float(i),float(j))).rgb;
        d=max(d,min(.211,abs(s.g-base.g)*2.226));
      }
      glow=vec3(.854,.841,.829)*d*f;
    }
    return base+glow;
  }
  vec3 atmosphere(vec3 c,float z){
    if(z>=.999997)return c;
    vec3 p=worldPos(z);
    float q=distance(p,eye);
    float wide=1.-smoothstep(52.2,54.2,uTime);
    float depth=smoothstep(7.+wide*9.,17.+wide*10.,q);
    float below=1.-smoothstep(.0,9.,p.y);
    float sunward=exp(-pow(abs(p.x+.014*p.z+1.57)*.159,2.));
    float haze=(.057+.401*below*sunward)*depth;
    float midground=smoothstep(4.8,10.3,q)*(1.-wide)*(1.-smoothstep(20.,52.,q));
    haze+=midground*(.048+.17*below)*(.688+.312*sunward);
    haze+=.064*wide*smoothstep(15.,36.,q);
    float l=dot(c,vec3(.239,.668,.093));
    vec3 grade=mix(c,vec3(l),.062);
    grade*=mix(vec3(.895,.956,1.032),vec3(1.021,1.,.979),smoothstep(.143,.867,l));
    grade=mix(grade,vec3(.773,.838,.821),haze);
    grade*=1.-.041*smoothstep(49.984,50.372,uTime)*wide*step(.012,z);
    return grade;
  }
  vec3 portrait(vec3 c,float z){
    vec3 p=worldPos(z);
    float f=smoothstep(52.92,54.48,uTime)*smoothstep(4.,15.,distance(eye,p));
    if(f>.001){
      vec3 total=c;
      for(int j=0;j<12;j++){
        float a=float(j)*2.399;
        vec2 offset=px*f*sqrt(float(j)+.6)*vec2(cos(a),sin(a))*1.238;
        total+=texture2D(photo,st+offset).rgb;
      }
      c=total/13.;
    }
    return withActor(c);
  }
`
export function fxLayer(renderer,scene,camera,girl,trees,rock){
  const atlas=listing(),time={value:0}
  const stream=codeStreams(scene,atlas,time,{
    panels:15,rows:95,pieces:8,lineHeight:.397,radius:29.6,base:-6.41,offset:.245,
    timing:(a,row,r)=>.637+min(.769,.644*abs(a))+.00114*row+r(-.037,.049),
    targets:sampleTargets(trees,rock)
  })
  const bed=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
  const actor=new T.WebGLRenderTarget(1,1,{samples:4})
  const words=new T.WebGLRenderTarget(1,1,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const foot=new T.Vector2(),tip=new T.Vector2(),world=v(),clear=new T.Color()
  const extra={atlas:{value:landscapeText()},bed:{value:bed.texture},bedDepth:{value:bed.depthTexture},actor:{value:actor.texture},words:{value:words.texture},foot:{value:foot},tip:{value:tip}}
  girl.root.traverse(o=>o.layers.enable(3))
  function mark(o,out){
    o.getWorldPosition(world);world.project(camera)
    out.set(world.x*.5+.5,world.y*.5+.5)
  }
  function render(t,w,h,cutaway){
    if(!cutaway&&(t>=4.63&&t<40.08||t>=46.82&&t<47.14))return
    time.value=t
    const alpha=renderer.getClearAlpha()
    renderer.getClearColor(clear);renderer.setClearColor(0,0)
    mark(girl.root,foot);mark(girl.wandTip||girl.star,tip)
    function draw(surface,where,index){
      surface.setSize(w,h);camera.layers.set(index)
      renderer.setRenderTarget(surface);renderer.render(where,camera)
    }
    draw(actor,scene,3)
    if(t<4.63){
      draw(words,stream,0);draw(bed,scene,2)
    }
    camera.layers.set(0);renderer.setClearColor(clear,alpha)
  }
  return {extra,render}
}
