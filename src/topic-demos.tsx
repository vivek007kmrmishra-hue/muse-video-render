import React,{useEffect,useMemo,useRef,useState} from 'react';
import {AbsoluteFill,continueRender,delayRender,staticFile,useCurrentFrame,useVideoConfig,interpolate,Easing} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {clone as skeletonClone} from 'three/examples/jsm/utils/SkeletonUtils.js';

function prep(src:THREE.Object3D,target:number){
 const o=skeletonClone(src);const b=new THREE.Box3().setFromObject(o);const s=b.getSize(new THREE.Vector3());const c=b.getCenter(new THREE.Vector3());
 o.position.set(-c.x,-b.min.y,-c.z);const g=new THREE.Group();g.add(o);g.scale.setScalar(target/s.y);
 g.traverse((x:any)=>{if(x.isMesh){x.castShadow=true;x.receiveShadow=true}});
 const outer=new THREE.Group();outer.add(g);return outer;
}
const Title:React.FC<{top:string;bottom?:string;color?:string}>=({top,bottom,color='#fff'})=>(
 <div style={{position:'absolute',top:36,left:0,right:0,textAlign:'center',fontFamily:'Arial Black,Arial',pointerEvents:'none'}}>
  <div style={{display:'inline-block',background:'rgba(0,0,0,.55)',borderRadius:18,padding:'12px 22px'}}>
   <div style={{color,fontSize:40,lineHeight:1.05,textShadow:'0 3px 0 rgba(0,0,0,.4)'}}>{top}</div>
   {bottom&&<div style={{color:'#ffd54a',fontSize:26,marginTop:4}}>{bottom}</div>}
  </div>
 </div>);
const Lights=()=><>
 <ambientLight intensity={.6}/>
 <directionalLight position={[-12,22,-10]} intensity={2.4} castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={30} shadow-camera-bottom={-30}/>
</>;
function useCam(fn:(t:number,cam:THREE.Camera)=>void){
 const frame=useCurrentFrame();const {fps}=useVideoConfig();const t=frame/fps;const {camera}=useThree();
 useEffect(()=>{fn(t,camera);camera.updateProjectionMatrix();});
 return t;
}

/* ---------- 1. WHAT IF GRAVITY DOUBLES ---------- */
const GFILES=['two_storey_house_1.glb','street_shop_1.glb','hotel.glb','carro.glb','taxi.glb','street_palm_tree.glb','street_light.glb'];
const GravityScene:React.FC<{m:Record<string,THREE.Object3D>;heroSrc:THREE.Object3D;anims:THREE.AnimationClip[]}>=({m,heroSrc,anims})=>{
 const t=useCam((tt,cam)=>{
  const a=interpolate(tt,[0,5],[-0.32,0.28],{easing:Easing.inOut(Easing.quad)});
  cam.position.set(Math.sin(a)*18,6.5+tt*0.3,Math.cos(a)*18-2);
  (cam as THREE.PerspectiveCamera).fov=50;cam.lookAt(0,1.4,0);
 });
 const hero=useMemo(()=>prep(heroSrc,1.9),[heroSrc]);
 const mixer=useRef<THREE.AnimationMixer|null>(null);
 useEffect(()=>{
  if(!mixer.current){mixer.current=new THREE.AnimationMixer(hero);}
  const want=t<2.1?'jump':'idle';
  if((mixer.current as any)._want!==want){(mixer.current as any)._want=want;mixer.current.stopAllAction();const c=anims.find(a=>a.name===want)||anims[0];if(c)mixer.current.clipAction(c).play();}
  mixer.current.setTime(want==='jump'?Math.min(t,1.1):t-2.1);
 },[t,hero,anims]);
 const M=useMemo(()=>({home:prep(m['two_storey_house_1.glb'],7),shop:prep(m['street_shop_1.glb'],6),hotel:prep(m['hotel.glb'],11),car:prep(m['carro.glb'],1.5),taxi:prep(m['taxi.glb'],1.5),palm:prep(m['street_palm_tree.glb'],6),lamp:prep(m['street_light.glb'],5.5)}),[m]);
 // hero jump: tiny height, fast fall (2g) starting t=1.2
 const jt=Math.max(0,t-1.2);const jumpY=jt<0.9?Math.max(0,2.2*jt-4.9*jt*jt):0;
 const squash=t>2.05&&t<2.45?0.78:1;
 // falling crates/ball with 2g from t=0.6
 const fall=(h:number,start:number)=>{const dt=Math.max(0,t-start);return Math.max(0.35,h-9.8*dt*dt);};
 const arrows=[-3.2,0,3.2].map((x,i)=>{const y=6.5-((t*3.2+i*1.7)%4.5);return {x,y};});
 return <>
  <fog attach="fog" args={['#c7e5f4',45,110]}/><Lights/>
  <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.02,0]} receiveShadow><planeGeometry args={[80,80]}/><meshStandardMaterial color="#7fae6d" roughness={1}/></mesh>
  <mesh position={[0,.01,0]} receiveShadow><boxGeometry args={[7,.04,60]}/><meshStandardMaterial color="#33383f" roughness={.95}/></mesh>
  {[-4.4,4.4].map(x=><mesh key={x} position={[x,.06,0]} receiveShadow><boxGeometry args={[1.8,.12,60]}/><meshStandardMaterial color="#cfc8ba" roughness={1}/></mesh>)}
  <primitive object={skeletonClone(M.home)} position={[-12,0,-6]} rotation={[0,Math.PI/2,0]}/>
  <primitive object={skeletonClone(M.shop)} position={[12,0,-8]} rotation={[0,-Math.PI/2,0]}/>
  <primitive object={skeletonClone(M.hotel)} position={[14,0,8]} rotation={[0,-Math.PI/2,0]}/>
  <primitive object={skeletonClone(M.car)} position={[-1.9,0,-9]}/>
  <primitive object={skeletonClone(M.taxi)} position={[2.2,0,7]} rotation={[0,Math.PI,0]}/>
  <primitive object={skeletonClone(M.palm)} position={[6.2,0,-3]}/>
  <primitive object={skeletonClone(M.lamp)} position={[-4.9,0,2]} rotation={[0,Math.PI/2,0]}/>
  <primitive object={hero} position={[3.6,.12+jumpY,1]} rotation={[0,-Math.PI/2.4,0]} scale={[1,squash,1]}/>
  {/* falling objects */}
  <mesh position={[1.2,fall(7,0.6),-2]} castShadow><boxGeometry args={[.7,.7,.7]}/><meshStandardMaterial color="#c98a4b" roughness={.8}/></mesh>
  <mesh position={[-1.4,fall(8,1.0),1.5]} castShadow><sphereGeometry args={[.38,24,18]}/><meshStandardMaterial color="#e53935" roughness={.5}/></mesh>
  <mesh position={[2.6,fall(6,1.5),3]} castShadow><boxGeometry args={[.55,.55,.55]}/><meshStandardMaterial color="#5b8dd9" roughness={.8}/></mesh>
  {/* gravity arrows */}
  {arrows.map((a,i)=><group key={i} position={[a.x,a.y,-4]}>
    <mesh><cylinderGeometry args={[.09,.09,1.1,10]}/><meshStandardMaterial color="#ff5722" emissive="#ff5722" emissiveIntensity={.5}/></mesh>
    <mesh position={[0,-.75,0]} rotation={[Math.PI,0,0]}><coneGeometry args={[.3,.55,12]}/><meshStandardMaterial color="#ff5722" emissive="#ff5722" emissiveIntensity={.5}/></mesh>
  </group>)}
 </>;
};
export const DemoGravity:React.FC=()=>{
 const [data,setData]=useState<any>(null);const [handle]=useState(()=>delayRender('gravity'));
 useEffect(()=>{(async()=>{
  const loader=new GLTFLoader();const m:Record<string,THREE.Object3D>={};
  for(const f of GFILES){const g=await loader.loadAsync(staticFile(`city/${f}`));m[f]=g.scene;}
  const heroG=await loader.loadAsync(staticFile('city/character-vivek-white.glb'));
  const env=await new RGBELoader().loadAsync(staticFile('city/sky.hdr'));env.mapping=THREE.EquirectangularReflectionMapping;
  setData({m,hero:heroG.scene,anims:heroG.animations,env});continueRender(handle);
 })()},[handle]);
 if(!data)return <AbsoluteFill style={{background:'#bcd9ea'}}/>;
 return <AbsoluteFill style={{background:'linear-gradient(#8ec9ee,#dff2fb)'}}>
  <ThreeCanvas width={540} height={960} shadows gl={{antialias:true}} camera={{fov:50,near:.1,far:300,position:[0,4,14]}} onCreated={({scene,gl})=>{scene.environment=data.env;scene.environmentIntensity=.4;gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.12}}>
   <GravityScene m={data.m} heroSrc={data.hero} anims={data.anims}/>
  </ThreeCanvas>
  <Title top="WHAT IF GRAVITY" bottom="DOUBLES?  2× ↓↓"/>
 </AbsoluteFill>;
};

/* ---------- 2. HOW A LIFT WORKS (cutaway) ---------- */
const Box:React.FC<{p:[number,number,number];s:[number,number,number];c:string;e?:number}>=({p,s,c,e=0})=>(
 <mesh position={p} castShadow receiveShadow><boxGeometry args={s}/><meshStandardMaterial color={c} roughness={.85} emissive={c} emissiveIntensity={e}/></mesh>);
const LiftScene:React.FC=()=>{
 const t=useCam((tt,cam)=>{
  const d=interpolate(tt,[0,5],[36,31],{easing:Easing.inOut(Easing.quad)});
  cam.position.set(interpolate(tt,[0,5],[-5,4]),8.6,d);
  (cam as THREE.PerspectiveCamera).fov=46;cam.lookAt(0,7.6,0);
 });
 const p=interpolate(t,[0.4,4.4],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp',easing:Easing.inOut(Easing.quad)});
 const cabinY=1.6+p*10.4;            // cabin rises floors 0->4
 const weightY=12.0-p*10.4;          // counterweight falls opposite
 const pulleyRot=-p*Math.PI*6;
 const floors=[0,1,2,3,4];
 return <>
  <fog attach="fog" args={['#dfeef7',50,120]}/><Lights/>
  <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.02,0]} receiveShadow><planeGeometry args={[70,50]}/><meshStandardMaterial color="#8a9a7b" roughness={1}/></mesh>
  {/* building cutaway: back wall + side walls + floor slabs, open front */}
  <Box p={[0,7.5,-2.6]} s={[11,15,.5]} c="#f0e6d2"/>
  <Box p={[-5.5,7.5,0]} s={[.5,15,5.6]} c="#d9c9ae"/>
  <Box p={[5.5,7.5,0]} s={[.5,15,5.6]} c="#d9c9ae"/>
  <Box p={[0,15.2,0]} s={[11.6,.5,6]} c="#8a5a44"/>
  {floors.map(i=><React.Fragment key={i}>
    <Box p={[0,i*3.1,0]} s={[11,.32,5.6]} c="#cbbfa3"/>
    {/* windows on back wall, lit */}
    <Box p={[-3.6,i*3.1+1.7,-2.3]} s={[1.7,1.5,.12]} c="#ffe9a8" e={.55}/>
    <Box p={[3.6,i*3.1+1.7,-2.3]} s={[1.7,1.5,.12]} c="#bfe3f2" e={.3}/>
    {/* door opening marker beside shaft */}
    <Box p={[-1.9,i*3.1+1.15,-2.32]} s={[1.1,2.3,.1]} c="#7a6a52"/>
  </React.Fragment>)}
  {/* shaft rails */}
  {[-1.15,1.15].map(x=><Box key={x} p={[x,7.5,1.4]} s={[.16,15,.16]} c="#555c66"/>)}
  {/* cabin */}
  <group position={[0,cabinY,1.4]}>
    <Box p={[0,0,0]} s={[2.1,2.5,1.9]} c="#f2b134"/>
    <Box p={[0,.15,.98]} s={[1.5,1.9,.08]} c="#37414f"/>
    <Box p={[0,1.45,0]} s={[2.3,.25,2.1]} c="#8a5a44"/>
    {/* passenger silhouette */}
    <mesh position={[0,-.25,1.05]}><capsuleGeometry args={[.26,.75,6,12]}/><meshStandardMaterial color="#2e7d6b"/></mesh>
    <mesh position={[0,.62,1.05]}><sphereGeometry args={[.3,20,16]}/><meshStandardMaterial color="#f2c9a0"/></mesh>
  </group>
  {/* counterweight */}
  <group position={[3.1,weightY,1.4]}>
    <Box p={[0,0,0]} s={[.9,2.6,.7]} c="#45505c"/>
    {[ -.8,0,.8].map(y=><Box key={y} p={[0,y,.4]} s={[.95,.18,.1]} c="#ffd54a"/>)}
  </group>
  <Box p={[3.1,7.5,1.4]} s={[.12,15,.12]} c="#555c66"/>
  {/* motor + pulley on roof */}
  <group position={[1.55,15.9,1.4]}>
    <mesh rotation={[Math.PI/2,0,pulleyRot]} castShadow><cylinderGeometry args={[1.05,1.05,.4,28]}/><meshStandardMaterial color="#37414f" roughness={.6}/></mesh>
    <mesh rotation={[Math.PI/2,0,pulleyRot]}><torusGeometry args={[1.05,.09,10,36]}/><meshStandardMaterial color="#ffd54a"/></mesh>
    <Box p={[0,0,-.55]} s={[1.5,1.1,.7]} c="#c0392b"/>
  </group>
  {/* cables: cabin up over pulley down to counterweight */}
  <mesh position={[0,(cabinY+1.55+15.9)/2,1.4]}><cylinderGeometry args={[.045,.045,15.9-(cabinY+1.55),8]}/><meshStandardMaterial color="#222"/></mesh>
  <mesh position={[3.1,(weightY+1.3+15.9)/2,1.4]}><cylinderGeometry args={[.045,.045,15.9-(weightY+1.3),8]}/><meshStandardMaterial color="#222"/></mesh>
  <mesh position={[1.55,16.95,1.4]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.045,.045,3.1,8]}/><meshStandardMaterial color="#222"/></mesh>
  {/* direction arrows */}
  <group position={[-2.2,cabinY+.4,1.4]}>
    <mesh><cylinderGeometry args={[.09,.09,1.0,10]}/><meshStandardMaterial color="#2ecc71" emissive="#2ecc71" emissiveIntensity={.6}/></mesh>
    <mesh position={[0,.75,0]}><coneGeometry args={[.3,.55,12]}/><meshStandardMaterial color="#2ecc71" emissive="#2ecc71" emissiveIntensity={.6}/></mesh>
  </group>
  <group position={[4.3,weightY-.4,1.4]}>
    <mesh><cylinderGeometry args={[.09,.09,1.0,10]}/><meshStandardMaterial color="#ff5722" emissive="#ff5722" emissiveIntensity={.6}/></mesh>
    <mesh position={[0,-.75,0]} rotation={[Math.PI,0,0]}><coneGeometry args={[.3,.55,12]}/><meshStandardMaterial color="#ff5722" emissive="#ff5722" emissiveIntensity={.6}/></mesh>
  </group>
 </>;
};
export const DemoLift:React.FC=()=>(
 <AbsoluteFill style={{background:'linear-gradient(#a8d4f0,#e8f4fb)'}}>
  <ThreeCanvas width={540} height={960} shadows gl={{antialias:true}} camera={{fov:46,near:.1,far:300,position:[0,8,23]}} onCreated={({gl})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.1}}>
   <LiftScene/>
  </ThreeCanvas>
  <Title top="HOW A LIFT WORKS" bottom="cabin ↑  counterweight ↓"/>
 </AbsoluteFill>);

/* ---------- 3. GREENLAND vs AFRICA (true scale) ---------- */
// Simplified continent outlines (x east, y north), roughly proportioned
const AFRICA:[number,number][]=[[-2,6.5],[0,7],[2.5,7.2],[4.5,6.8],[6,5.5],[7,4],[6.6,2.2],[7.6,.6],[8.6,-.6],[8.2,-2.2],[7,-4.5],[6,-6.8],[4.8,-8.6],[3.4,-9.8],[2,-9.4],[1.2,-7.5],[.2,-5.5],[-.6,-3.5],[-1.6,-1.8],[-2.6,-.2],[-3.4,1.2],[-4.2,2.6],[-4.6,4.2],[-3.8,5.6]];
const GREENLAND:[number,number][]=[[0,2.6],[1.1,2.2],[1.7,1.2],[1.9,0],[1.5,-1.2],[.8,-2.1],[0,-2.7],[-.8,-2],[-1.4,-.8],[-1.7,.6],[-1.3,1.8],[-.6,2.5]];
function shapeGeo(pts:[number,number][],scale:number){
 const s=new THREE.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x*scale,y*scale):s.moveTo(x*scale,y*scale));s.closePath();
 return new THREE.ExtrudeGeometry(s,{depth:.55,bevelEnabled:true,bevelThickness:.08,bevelSize:.08,bevelSegments:2});
}
const MapScene:React.FC=()=>{
 const t=useCam((tt,cam)=>{
  const d=interpolate(tt,[0,5],[44,38],{easing:Easing.inOut(Easing.quad)});
  cam.position.set(interpolate(tt,[0,5],[-2,0]),d*.82,d*.62);
  (cam as THREE.PerspectiveCamera).fov=46;cam.lookAt(0,0,0);
 });
 // Africa height ~16.8 units. True linear scale: sqrt(30.3/2.16)=3.74, Greenland height 5.3/ (16.8/3.74=4.49) -> scale 0.85
 const africa=useMemo(()=>shapeGeo(AFRICA,0.62),[]);
 const green=useMemo(()=>shapeGeo(GREENLAND,0.53),[]);
 // Greenland slides from left onto Africa to prove fit
 const gx=interpolate(t,[1.6,3.6],[-7.2,0.4],{extrapolateLeft:'clamp',extrapolateRight:'clamp',easing:Easing.inOut(Easing.quad)});
 const gz=interpolate(t,[1.6,3.6],[3.5,-.5],{extrapolateLeft:'clamp',extrapolateRight:'clamp',easing:Easing.inOut(Easing.quad)});
 const lift=t>1.6&&t<3.6?Math.sin((t-1.6)/2*Math.PI)*1.6:0;
 return <>
  <fog attach="fog" args={['#bfe0f2',55,130]}/><Lights/>
  {/* ocean */}
  <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.05,0]} receiveShadow><planeGeometry args={[70,60]}/><meshStandardMaterial color="#2e7fb8" roughness={.55}/></mesh>
  {/* Africa lying flat: rotate extrude (XY) to XZ */}
  <mesh geometry={africa} rotation={[-Math.PI/2,0,0]} position={[0.4,0,.5]} castShadow receiveShadow>
    <meshStandardMaterial color="#e0a458" roughness={.9}/>
  </mesh>
  {/* Greenland */}
  <mesh geometry={green} rotation={[-Math.PI/2,0,0]} position={[gx,.12+lift,gz]} castShadow>
    <meshStandardMaterial color="#eef6f2" roughness={.7} emissive="#cfe8dd" emissiveIntensity={.25}/>
  </mesh>
  {/* equator line */}
  <mesh position={[0,.02,-.5]}><boxGeometry args={[34,.03,.14]}/><meshStandardMaterial color="#ffffff" transparent opacity={.65}/></mesh>
 </>;
};
export const DemoMap:React.FC=()=>(
 <AbsoluteFill style={{background:'linear-gradient(#8ec9ee,#dff2fb)'}}>
  <ThreeCanvas width={540} height={960} shadows gl={{antialias:true}} camera={{fov:46,near:.1,far:300,position:[0,24,18]}} onCreated={({gl})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.1}}>
   <MapScene/>
  </ThreeCanvas>
  <Title top="GREENLAND vs AFRICA" bottom="real size: Africa is 14× bigger!"/>
  <div style={{position:'absolute',bottom:44,left:0,right:0,textAlign:'center',fontFamily:'Arial Black,Arial',color:'#fff',fontSize:24,textShadow:'0 2px 6px rgba(0,0,0,.6)'}}>maps lie — 3D shows truth</div>
 </AbsoluteFill>);
