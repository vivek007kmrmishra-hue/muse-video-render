// Train demo in ricks-clips stack (Three.js + Remotion). No character, no captions (Vivek's order).
// Logic: rails x=+-0.75, rail-head top y=0.85; wheel r=0.42, centre y=1.27 -> bottom exactly on rail top.
// Flange r=0.505 on INNER side of each wheel (toward track centre), inside the rails.
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, interpolate, Easing, Audio, staticFile, Sequence} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {EffectComposer} from '@react-three/postprocessing';
import {BlendFunction, BloomEffect, NoiseEffect, ToneMappingEffect, ToneMappingMode} from 'postprocessing';
import {InkPass, GradeEffect} from './engine/look/ink';
import {AOPass, ColourEffect} from './engine/look/premium';
import * as THREE from 'three';

const RAIL_X = 0.75, RAIL_TOP = 0.85, WHEEL_R = 0.42, WHEEL_Y = RAIL_TOP + WHEEL_R;

const Box: React.FC<{p:[number,number,number]; s:[number,number,number]; c:string; rough?:number; metal?:number; ry?:number}> =
({p,s,c,rough=0.85,metal=0,ry=0}) => (
  <mesh position={p} rotation={[0,ry,0]} castShadow receiveShadow>
    <boxGeometry args={s}/><meshStandardMaterial color={c} roughness={rough} metalness={metal}/>
  </mesh>);

const Cyl: React.FC<{p:[number,number,number]; r:number; h:number; c:string; rot?:[number,number,number]; rough?:number; metal?:number; seg?:number}> =
({p,r,h,c,rot=[0,0,0],rough=0.8,metal=0,seg=24}) => (
  <mesh position={p} rotation={rot} castShadow receiveShadow>
    <cylinderGeometry args={[r,r,h,seg]}/><meshStandardMaterial color={c} roughness={rough} metalness={metal}/>
  </mesh>);

// deterministic scatter
const rnd = (i:number)=>{ const x=Math.sin(i*127.1+311.7)*43758.5453; return x-Math.floor(x); };

function canvasTex(w:number,h:number,draw:(g:any)=>void,rx=1,ry=1){
  const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'); draw(g);
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rx,ry);
  t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; return t;}
const noiseFill=(g:any,w:number,h:number,base:string,cols:string[],n:number,sz:number)=>{
  g.fillStyle=base; g.fillRect(0,0,w,h);
  for(let i=0;i<n;i++){g.fillStyle=cols[i%cols.length]; g.globalAlpha=0.25+((i*37)%50)/100;
    g.fillRect((i*73)%w,(i*149)%h,sz+((i*31)%sz),sz+((i*17)%sz));} g.globalAlpha=1;};
let _tex:any=null;
const TEX=()=>{ if(_tex) return _tex;
  _tex={
   grass:canvasTex(512,512,g=>noiseFill(g,512,512,'#4a7a36',['#477437','#4f803c','#558744','#42702f'],16000,3),26,26),
   ballast:canvasTex(512,512,g=>{noiseFill(g,512,512,'#666b72',['#7d838c','#565b62','#8b9097','#494e55'],2600,16);},3,30),
   rock:canvasTex(512,512,g=>{noiseFill(g,512,512,'#5d7a4a',['#4a6b3c','#718c58','#7a6a52','#3d5c33'],5000,9);
     g.strokeStyle='rgba(60,50,38,.35)'; for(let i=0;i<40;i++){g.beginPath();g.moveTo((i*97)%512,(i*61)%512);g.lineTo((i*97+80)%512,(i*61+120)%512);g.stroke();}},4,2),
   red:canvasTex(512,256,g=>{noiseFill(g,512,256,'#a51f16',['#961a12','#b3271c','#8c160f'],2500,4);
     g.strokeStyle='rgba(0,0,0,.28)'; g.lineWidth=2; for(let x=0;x<=512;x+=64){g.beginPath();g.moveTo(x,0);g.lineTo(x,256);g.stroke();}
     g.fillStyle='rgba(255,255,255,.10)'; g.fillRect(0,18,512,10);},3,1),
   cream:canvasTex(512,256,g=>{noiseFill(g,512,256,'#efe3c2',['#e6d7b4','#f6edd4','#dccda6'],1800,4);
     g.strokeStyle='rgba(90,70,40,.25)'; for(let x=0;x<=512;x+=64){g.beginPath();g.moveTo(x,0);g.lineTo(x,256);g.stroke();}},3,1),
   wood:canvasTex(256,128,g=>{noiseFill(g,256,128,'#5a3d1e',['#4a3016','#6b4a26','#3d2812'],900,5);
     g.strokeStyle='rgba(0,0,0,.3)'; for(let y=8;y<128;y+=14){g.beginPath();g.moveTo(0,y);g.bezierCurveTo(80,y+4,170,y-4,256,y+2);g.stroke();}},1,1),
   sky:canvasTex(64,512,g=>{const gr=g.createLinearGradient(0,0,0,512);
     gr.addColorStop(0,'#2f6fd0'); gr.addColorStop(0.4,'#5f9ae2'); gr.addColorStop(0.7,'#a9cdf0'); gr.addColorStop(0.9,'#e8eff4'); gr.addColorStop(1,'#f6ead8');
     g.fillStyle=gr; g.fillRect(0,0,64,512);}),
  }; return _tex;};
const TexBox: React.FC<{p:[number,number,number]; s:[number,number,number]; map:any; rough?:number; metal?:number}> =
({p,s,map,rough=0.85,metal=0}) => (
  <mesh position={p} castShadow receiveShadow>
    <boxGeometry args={s}/><meshStandardMaterial map={map} roughness={rough} metalness={metal}/>
  </mesh>);

let SHOW_TRACK=true, SHOW_FLANGE=true, TRACK_Y=0;
const Track: React.FC = () => { if(!SHOW_TRACK) return null;
  const sleepers = useMemo(()=>Array.from({length:61},(_,i)=>-30+i),[]);
  const stones = useMemo(()=>Array.from({length:500},(_,i)=>({
    x:(rnd(i)-0.5)*3.4, z:(rnd(i+900)-0.5)*60, s:0.05+rnd(i+300)*0.09, r:rnd(i+600)*Math.PI})),[]);
  return (<group>
    {/* ballast bed */}
    <TexBox p={[0,0.18,0]} s={[3.8,0.36,62]} map={TEX().ballast} rough={1}/>
    {sleepers.map(z=><TexBox key={z} p={[0,0.45,z]} s={[3.1,0.18,0.55]} map={TEX().wood} rough={0.95}/>)}
    {[-RAIL_X,RAIL_X].map(x=>(<group key={x}>
      <Box p={[x,0.58,0]} s={[0.3,0.08,62]} c="#7d838c" metal={0.85} rough={0.4}/>
      <Box p={[x,0.70,0]} s={[0.09,0.18,62]} c="#8b929c" metal={0.9} rough={0.35}/>
      <Box p={[x,0.815,0]} s={[0.16,0.07,62]} c="#aeb6c0" metal={0.95} rough={0.22}/>
    </group>))}
    {stones.map((st,i)=>(<mesh key={i} position={[st.x,0.38,st.z]} rotation={[st.r,st.r*2,0]} castShadow>
      <dodecahedronGeometry args={[st.s]}/><meshStandardMaterial color={i%3?'#7a7e85':'#5f646b'} roughness={1}/></mesh>))}
  </group>);
};

const Wheelset: React.FC<{z:number; spin:number}> = ({z,spin}) => (
  <group position={[0,0,z]}>
    <Cyl p={[0,WHEEL_Y,0]} r={0.1} h={1.7} c="#9aa2ac" rot={[0,0,Math.PI/2]} metal={0.9} rough={0.3}/>
    {[-RAIL_X,RAIL_X].map(x=>{
      const inner = x<0?1:-1; // toward track centre
      return (<group key={x} position={[x,WHEEL_Y,0]} rotation={[spin,0,0]}>
        <Cyl p={[0,0,0]} r={WHEEL_R} h={0.16} c="#23262b" rot={[0,0,Math.PI/2]} metal={0.6} rough={0.45}/>
        {SHOW_FLANGE && <Cyl p={[inner*0.11,0,0]} r={0.505} h={0.06} c="#c8a028" rot={[0,0,Math.PI/2]} metal={0.7} rough={0.35}/>}
        <Cyl p={[-inner*0.1,0,0]} r={0.15} h={0.06} c="#9aa2ac" rot={[0,0,Math.PI/2]} metal={0.9} rough={0.3}/>
      </group>);})}
  </group>);

const Coach: React.FC<{z:number; spin:number}> = ({z,spin}) => (
  <group position={[0,0,z]}>
    <TexBox p={[0,2.45,0]} s={[2.9,1.6,14]} map={TEX().red} rough={0.35} metal={0.15}/>
    <TexBox p={[0,3.82,0]} s={[2.9,1.15,14]} map={TEX().cream} rough={0.4}/>
    <Box p={[0,4.52,0]} s={[3.0,0.28,14.2]} c="#2b2f36" rough={0.6}/>
    <Box p={[0,3.22,0]} s={[2.94,0.14,14]} c="#2b2f36"/><Box p={[0,1.72,0]} s={[2.94,0.1,14]} c="#e8b81e" rough={0.4}/>{[-4,0,4].map(az=><Box key={az} p={[0,4.82,az]} s={[1.7,0.32,2.6]} c="#8b929c" rough={0.5} metal={0.5}/>)}
    {[-1.47,1.47].map(x=>(<group key={x}>
      {[-5.2,-3.4,-1.6,0.2,2.0,3.8,5.6].map(wz=>(<group key={wz}>
        <Box p={[x,3.88,wz]} s={[0.06,0.92,1.4]} c="#2b2f36"/>
        <Box p={[x*1.005,3.88,wz]} s={[0.07,0.78,1.25]} c="#3d7ca6" rough={0.12} metal={0.5}/>
        <Box p={[x*1.01,4.12,wz-0.3]} s={[0.02,0.3,0.5]} c="#bfe0f2" rough={0.1}/>
      </group>))}
      {[-6.6,6.6].map(dz=><Box key={dz} p={[x,3.1,dz]} s={[0.05,2.2,0.95]} c="#3a3f47"/>)}
    </group>))}
    {[-4.8,4.8].map(bz=>(<group key={bz}>
      <Box p={[0,1.52,bz]} s={[1.35,0.34,3.4]} c="#23262b" rough={0.6}/>
      {[-1.02,1.02].map(sx=><Box key={sx} p={[sx,1.35,bz]} s={[0.14,0.5,3.3]} c="#2e333b" rough={0.55} metal={0.4}/>)}
      {[-0.7,0,0.7].map(oz=><Cyl key={oz} p={[0,1.62,bz+oz]} r={0.16} h={0.3} c="#4a4f57" metal={0.6}/>)}
      <Wheelset z={bz-1.05} spin={spin}/><Wheelset z={bz+1.05} spin={spin}/>
    </group>))}
  </group>);

const Scenery: React.FC = () => {
  const trees = useMemo(()=>Array.from({length:70},(_,i)=>{
    const side=i%2?1:-1; return {x:side>0?30+rnd(i+50)*14:-(15+rnd(i+50)*14), z:(rnd(i+150)-0.5)*64, s:0.8+rnd(i+250)*1.1};}),[]);
  return (<group>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,0,0]} receiveShadow>
      <planeGeometry args={[120,120]}/><meshStandardMaterial map={TEX().grass} roughness={1}/></mesh>
    {[[-30,-18,9],[32,-24,11],[-28,22,8],[34,18,10],[-6,-40,13]].map(([x,z,s],i)=>(
      <mesh key={i} position={[x,s*0.32,z]} castShadow>
        <coneGeometry args={[s,s*0.72,9]}/><meshStandardMaterial map={TEX().rock} roughness={1} flatShading/></mesh>))}
    {trees.map((t,i)=>(<group key={i} position={[t.x,0,t.z]} scale={t.s} rotation={[0,rnd(i+400)*3,0]}>
      <Cyl p={[0,0.9,0]} r={0.14} h={1.8} c="#5a3d1e"/>
      {i%2===0 ? (<group>
        {[0,1,2].map(l=>(<mesh key={l} position={[0,2.0+l*0.85,0]} castShadow>
          <coneGeometry args={[1.25-l*0.32,1.7,8]}/>
          <meshStandardMaterial color={['#2a5c28','#33702f','#3d8438'][l]} roughness={0.95} flatShading/></mesh>))}
      </group>) : (<group>
        {[[0,2.6,0,1.15],[0.7,2.1,0.3,0.8],[-0.65,2.2,-0.25,0.85],[0.15,3.3,-0.2,0.75]].map(([ox,oy,oz,r],j)=>(
          <mesh key={j} position={[ox,oy,oz]} castShadow><icosahedronGeometry args={[r,1]}/>
            <meshStandardMaterial color={['#2e6b2a','#3d7f33','#4c9440','#357a30'][j]} roughness={0.95} flatShading/></mesh>))}
      </group>)}
    </group>))}
    {/* clouds */}
    {[[-26,20,-30],[14,23,-38],[30,19,6],[-32,22,14],[2,25,-52]].map(([x,y,z],i)=>(
      <group key={'c'+i} position={[x,y,z]}>
        {[[0,0,0,3.2],[2.8,-0.3,0.5,2.3],[-2.7,-0.4,-0.4,2.1],[1.2,0.7,-0.6,2.0]].map(([ox,oy,oz,r],j)=>(
          <mesh key={j} position={[ox,oy,oz]} scale={[1,0.45,0.8]}>
            <sphereGeometry args={[r,18,12]}/>
            <meshStandardMaterial color="#ffffff" roughness={1} transparent opacity={0.92}/></mesh>))}
      </group>))}
    {[-24,-12,0,12,24].map(z=>(<group key={z} position={[-3.4,0,z]}>
      <Cyl p={[0,2.6,0]} r={0.09} h={5.2} c="#4a4f57" metal={0.6}/>
      <Box p={[0.7,5.0,0]} s={[1.6,0.1,0.1]} c="#4a4f57" metal={0.6}/>
    </group>))}
  </group>);
};

const CamRig: React.FC<{f:number; trainZ:number}> = ({f,trainZ}) => {
  const {camera} = useThree();
  const cx = interpolate(f,[0,55,110,150],[19,15.5,22,23.5],{easing:Easing.inOut(Easing.cubic),extrapolateRight:'clamp'});
  const cy = interpolate(f,[0,55,110,150],[4.5,2.6,9.5,10.5],{easing:Easing.inOut(Easing.cubic),extrapolateRight:'clamp'});
  const cz = interpolate(f,[0,55,110,150],[-14,-8,-6,-4],{easing:Easing.inOut(Easing.cubic),extrapolateRight:'clamp'});
  camera.position.set(cx,cy,trainZ+cz);
  camera.lookAt(0,2.3,trainZ-2);
  (camera as THREE.PerspectiveCamera).fov = 47;
  camera.updateProjectionMatrix();
  return null;
};

const Post: React.FC = () => {
  const {camera, scene} = useThree();
  const fx = React.useMemo(()=>{
    const bloom=new BloomEffect({blendFunction:BlendFunction.ADD,intensity:0.33,luminanceThreshold:0.92,luminanceSmoothing:0.25,mipmapBlur:true,levels:6,radius:0.75});
    const grade=new GradeEffect({ky:[0.0,0.1,0.25,0.5,0.76,0.905,0.985],sat:[1.0,1.18,1.05],tintS:[0.006,0.01],tintM:[0.01,0.002],tintH:[-0.01,0.012],vig:[0.32,0.42]},1);
    grade.black=[10/255,9/255,20/255];
    const noise=new NoiseEffect({blendFunction:BlendFunction.OVERLAY,premultiply:true}); noise.blendMode.opacity.value=0.035;
    const ao=new AOPass(camera as THREE.PerspectiveCamera,{radius:0.9,strength:1.0,bias:0.004,color:'#2a2440',scale:0.5,gain:6});
    const ink=new InkPass(scene,camera as THREE.PerspectiveCamera); ink.set({farOpacity:0.5,fadeNear:9,fadeFar:26});
    const cv=new ColourEffect({vib:[0.12,0.08,0.3,0.5],hue:[0.55,0.05,0.0,-0.45],hue2:[0.0,0.85]});
    const tone=new ToneMappingEffect({mode:ToneMappingMode.NEUTRAL});
    return {ao,bloom,ink,tone,cv,grade,noise};
  },[camera,scene]);
  return (<EffectComposer multisampling={0}>
    <primitive object={fx.bloom} dispose={null}/>
    <primitive object={fx.tone} dispose={null}/>
    <primitive object={fx.cv} dispose={null}/><primitive object={fx.grade} dispose={null}/>
    <primitive object={fx.noise} dispose={null}/>
  </EffectComposer>);
};

export const TrainDemoV2: React.FC = () => {
  const f = useCurrentFrame();
  const trainZ = interpolate(f,[0,150],[-13,13]);
  const spin = (trainZ+13)/WHEEL_R;
  return (
    <AbsoluteFill style={{background:'linear-gradient(#7db3e8,#cfe6f7)'}}>
      <ThreeCanvas width={540} height={960} shadows
        camera={{position:[6.2,1.7,-17],fov:42,near:0.1,far:200}}>
        <mesh><sphereGeometry args={[95,24,16]}/><meshBasicMaterial map={TEX().sky} side={THREE.BackSide} fog={false}/></mesh>
        <fog attach="fog" args={['#bcd2ee',30,110]}/>
        <ambientLight intensity={0.24} color="#c0c2dc"/>
        <hemisphereLight args={['#b4b8dc','#c8ae9a',0.8]}/>
        <directionalLight position={[26,27,25]} intensity={2.8} color="#fff3e2" castShadow
          shadow-mapSize={[2048,2048]} shadow-camera-left={-26} shadow-camera-right={26}
          shadow-camera-top={26} shadow-camera-bottom={-26} shadow-camera-far={110} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={8}/>
        <directionalLight position={[-14,10,-20]} intensity={0.9} color="#e4e6f4"/>
        <directionalLight position={[0,-2,14]} intensity={0.3} color="#ffd8b0"/>
        <CamRig f={f} trainZ={trainZ}/>
        <Scenery/><Track/>
        <Coach z={trainZ} spin={spin}/>
        <Coach z={trainZ-14.6} spin={spin}/>
        <Post/>
      </ThreeCanvas>
    </AbsoluteFill>);
};

const CAPS:[number,number,string][]=[
[0,2.2,"Train ka steering hi nahi hota!"],[2.2,4.56,"Phir turning par girti kyun nahi?"],
[4.56,8.2,"Socho, ek bhaari dabba pahiyon par"],[8.2,11.8,"Seedha chalega hi nahi... idhar, udhar!"],
[11.8,14.2,"Isiliye neeche lohe ki patri bichhai"],[14.2,16.74,"Ab pahiye patri par chalne lage"],
[16.74,19.6,"Lekin mod aate hi train utarne lagi"],[19.6,22.15,"Pahiye bilkul seedhe aur chaude the"],
[22.15,25.2,"Pahiye ke andar ek chhota kinara banaya"],[25.2,27.77,"Isi kinare ko kehte hain... FLANGE!"],
[27.77,30.8,"Flange hamesha patri ke andar rehta hai"],[30.8,33.35,"Train bahar jaye, flange rok deta hai"],
[33.35,36.2,"Lekin asli kamaal abhi baaki hai"],[36.2,38.8,"Pahiya tedha hai — andar mota, bahar patla"],
[38.8,41.6,"Train jhuke, bada hissa wapas dhakelta hai"],[41.6,44.59,"Train khud beech mein aa jaati hai"],
[44.59,47.8,"Pahiya patri ko sikke jitna chhoota hai"],[47.8,50.68,"Phir bhi hazaaron ton sambhal leta hai"],
[50.68,54.8,"Takhte aur patthar wazan baant dete hain"],[54.8,59.2,"Pahiyon ke jode ghumte hain, train mudti hai"],
[59.2,62.4,"Steering nahi... phir bhi train daudti hai!"],[62.4,65.6,"Patri raasta dikhati hai, pahiya girne nahi deta"]];
const SFX:[number,string][]=[[0,'whoosh_soft.wav'],[11.8,'slide.wav'],[16.74,'buzz_wrong.wav'],[25.2,'ding.wav'],[33.35,'riser.wav'],[44.59,'coin.wav'],[50.68,'thud.wav'],[59.2,'chime_up.wav']];

const Host:React.FC<{f:number}> = ({f})=>{
 const bob=Math.sin(f/9)*4, arm=Math.sin(f/11)*14;
 return (<svg width="150" height="220" style={{position:'absolute',left:18,bottom:104}}>
  <ellipse cx="75" cy="184" rx="42" ry="9" fill="rgba(0,0,0,0.28)"/><g transform={`translate(75 ${70+bob})`}>
   <circle cx="0" cy="-42" r="30" fill="#f2c79b" stroke="#222" strokeWidth="5"/>
   <path d="M-32 -52 A32 32 0 0 1 32 -52 L32 -44 L-32 -44 Z" fill="#1d3557" stroke="#222" strokeWidth="4"/>
   <circle cx="-10" cy="-40" r="3.5" fill="#222"/><circle cx="11" cy="-40" r="3.5" fill="#222"/>
   <path d="M-9 -26 Q0 -18 10 -26" fill="none" stroke="#222" strokeWidth="4" strokeLinecap="round"/>
   <path d="M0 -12 L0 52" stroke="#e8a812" strokeWidth="22" strokeLinecap="round"/>
   <path d={`M0 2 L${44} ${-18+arm}`} stroke="#222" strokeWidth="9" strokeLinecap="round"/>
   <path d="M0 2 L-38 30" stroke="#222" strokeWidth="9" strokeLinecap="round"/>
   <path d="M0 52 L-24 104 M0 52 L26 104" stroke="#14505c" strokeWidth="13" strokeLinecap="round"/>
  </g></svg>);};

export const TrainFull:React.FC=()=>{
 const f=useCurrentFrame(); const t=f/30;
 SHOW_TRACK = !(t>=4.56 && t<11.8);
 SHOW_FLANGE = !(t<22.15);
 const trainZ=-18+t*0.55;
 const spin=(trainZ+18)/WHEEL_R;
 let tx=0,ty=SHOW_TRACK?0:-0.85,tilt=0,ry=0;
 if(t<4.56){tx=0.55;tilt=0.10;ry=0.12;}
 else if(t<11.8){tx=Math.sin((t-4.56)*1.7)*1.5;ry=Math.sin((t-4.56)*1.7)*0.22;tilt=Math.sin((t-4.56)*3.4)*0.03;}
 else if(t>=16.74&&t<22.15){tx=interpolate(t,[16.74,20,22.15],[0,0.85,0.95]);tilt=0.09;ry=0.10;}
 else if(t>=38.8&&t<44.59){tx=Math.sin((t-38.8)*1.4)*0.28*(1-(t-38.8)/7);}
 const cap=CAPS.find(c=>t>=c[0]&&t<c[1]);
 const close = (t>=22.15&&t<50.68);
 const camPos:[number,number,number] = close? [5.6,1.7,trainZ+1.8] : t>=50.68&&t<59.2? [10,4.5,trainZ-9] : [17,5.5,trainZ-12];
 const look:[number,number,number] = close? [0.4,1.15,trainZ-3.8] : [0,2.4,trainZ-1];
 return (<AbsoluteFill style={{background:'linear-gradient(#7db3e8,#cfe6f7)',fontFamily:'Arial, sans-serif'}}>
  <Audio src={staticFile('train-narration.mp3')}/>
  {SFX.map(([s,n])=>(<Sequence key={n+s} from={Math.round(s*30)} durationInFrames={45}><Audio src={staticFile('sfx/'+n)} volume={0.3}/></Sequence>))}
  <ThreeCanvas width={540} height={960} shadows camera={{position:camPos,fov:47,near:0.1,far:200}}>
   <mesh><sphereGeometry args={[95,24,16]}/><meshBasicMaterial map={TEX().sky} side={THREE.BackSide} fog={false}/></mesh>
   <fog attach="fog" args={['#bcd2ee',30,110]}/>
   <ambientLight intensity={0.24} color="#c0c2dc"/><hemisphereLight args={['#b4b8dc','#c8ae9a',0.8]}/>
   <directionalLight position={[26,27,25]} intensity={2.8} color="#fff3e2" castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-26} shadow-camera-right={26} shadow-camera-top={26} shadow-camera-bottom={-26} shadow-camera-far={110} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={8}/>
   <directionalLight position={[-14,10,-20]} intensity={0.9} color="#e4e6f4"/>
   <CamLook p={camPos} l={look}/>
   <Scenery/><Track/>
   <group position={[tx,ty,0]} rotation={[0,ry,tilt]}>
     <Coach z={trainZ} spin={spin}/><Coach z={trainZ-14.6} spin={spin}/>
   </group>
   {t>=44.59&&t<50.68&&(<group position={[2.2,0.72,trainZ-5.6]}>
     <Cyl p={[0,0,0]} r={0.36} h={0.08} c="#e8b81e" rot={[Math.PI/2,0,0]} metal={0.8} rough={0.25}/>
     
   </group>)}
   
   <Post/>
  </ThreeCanvas>
  <Host f={f}/>
  {cap&&(<div style={{position:'absolute',left:24,right:24,top:34,textAlign:'center'}}>
    <span style={{background:'rgba(0,0,0,0.72)',color:'#FFD400',fontSize:30,fontWeight:800,lineHeight:1.25,padding:'8px 14px',borderRadius:14,boxDecorationBreak:'clone',WebkitBoxDecorationBreak:'clone',textShadow:'0 2px 3px rgba(0,0,0,0.9)'}}>{cap[2]}</span>
  </div>)}
 </AbsoluteFill>);};
const CamLook:React.FC<{p:[number,number,number];l:[number,number,number]}>=({p,l})=>{
 const {camera}=useThree(); camera.position.set(...p); camera.lookAt(...l);
 (camera as THREE.PerspectiveCamera).fov=47; camera.updateProjectionMatrix(); return null;};
