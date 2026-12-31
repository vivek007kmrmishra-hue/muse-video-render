// Train demo in ricks-clips stack (Three.js + Remotion). No character, no captions (Vivek's order).
// Logic: rails x=+-0.75, rail-head top y=0.85; wheel r=0.42, centre y=1.27 -> bottom exactly on rail top.
// Flange r=0.505 on INNER side of each wheel (toward track centre), inside the rails.
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, interpolate, Easing} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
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

const Track: React.FC = () => {
  const sleepers = useMemo(()=>Array.from({length:61},(_,i)=>-30+i),[]);
  const stones = useMemo(()=>Array.from({length:500},(_,i)=>({
    x:(rnd(i)-0.5)*3.4, z:(rnd(i+900)-0.5)*60, s:0.05+rnd(i+300)*0.09, r:rnd(i+600)*Math.PI})),[]);
  return (<group>
    {/* ballast bed */}
    <Box p={[0,0.18,0]} s={[3.8,0.36,62]} c="#6b6f75" rough={1}/>
    {sleepers.map(z=><Box key={z} p={[0,0.45,z]} s={[3.1,0.18,0.55]} c="#5a3d1e" rough={0.95}/>)}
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
        {/* flange: inner side, larger radius, hangs beside rail head inside the track */}
        <Cyl p={[inner*0.11,0,0]} r={0.505} h={0.06} c="#c8a028" rot={[0,0,Math.PI/2]} metal={0.7} rough={0.35}/>
        <Cyl p={[-inner*0.1,0,0]} r={0.15} h={0.06} c="#9aa2ac" rot={[0,0,Math.PI/2]} metal={0.9} rough={0.3}/>
      </group>);})}
  </group>);

const Coach: React.FC<{z:number; spin:number}> = ({z,spin}) => (
  <group position={[0,0,z]}>
    <Box p={[0,2.45,0]} s={[2.9,1.6,14]} c="#a51f16" rough={0.35} metal={0.15}/>
    <Box p={[0,3.82,0]} s={[2.9,1.15,14]} c="#efe3c2" rough={0.4}/>
    <Box p={[0,4.52,0]} s={[3.0,0.28,14.2]} c="#2b2f36" rough={0.6}/>
    <Box p={[0,3.22,0]} s={[2.94,0.14,14]} c="#2b2f36"/>
    {[-1.47,1.47].map(x=>(<group key={x}>
      {[-5.2,-3.4,-1.6,0.2,2.0,3.8,5.6].map(wz=>
        <Box key={wz} p={[x,3.88,wz]} s={[0.05,0.78,1.25]} c="#274b63" rough={0.15} metal={0.4}/>)}
      {[-6.6,6.6].map(dz=><Box key={dz} p={[x,3.1,dz]} s={[0.05,2.2,0.95]} c="#3a3f47"/>)}
    </group>))}
    {[-4.8,4.8].map(bz=>(<group key={bz}>
      <Box p={[0,1.52,bz]} s={[1.35,0.34,3.4]} c="#23262b" rough={0.6}/>
      <Wheelset z={bz-1.05} spin={spin}/><Wheelset z={bz+1.05} spin={spin}/>
    </group>))}
  </group>);

const Scenery: React.FC = () => {
  const trees = useMemo(()=>Array.from({length:70},(_,i)=>{
    const side=i%2?1:-1; return {x:side*(15+rnd(i+50)*14), z:(rnd(i+150)-0.5)*64, s:0.8+rnd(i+250)*1.1};}),[]);
  return (<group>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,0,0]} receiveShadow>
      <planeGeometry args={[90,90]}/><meshStandardMaterial color="#4d7c3a" roughness={1}/></mesh>
    {[[-20,-18,9],[18,-24,11],[-14,22,8],[22,18,10],[0,-34,13]].map(([x,z,s],i)=>(
      <mesh key={i} position={[x,s*0.32,z]} castShadow>
        <coneGeometry args={[s,s*0.72,7]}/><meshStandardMaterial color={i%2?'#3f6d35':'#527f42'} roughness={1}/></mesh>))}
    {trees.map((t,i)=>(<group key={i} position={[t.x,0,t.z]} scale={t.s}>
      <Cyl p={[0,0.8,0]} r={0.13} h={1.6} c="#5a3d1e"/>
      <mesh position={[0,2.3,0]} castShadow><icosahedronGeometry args={[1.1,1]}/>
        <meshStandardMaterial color={i%3?'#2e6b2a':'#3d7f33'} roughness={0.95}/></mesh>
    </group>))}
    {[-24,-12,0,12,24].map(z=>(<group key={z} position={[-3.4,0,z]}>
      <Cyl p={[0,2.6,0]} r={0.09} h={5.2} c="#4a4f57" metal={0.6}/>
      <Box p={[0.7,5.0,0]} s={[1.6,0.1,0.1]} c="#4a4f57" metal={0.6}/>
    </group>))}
  </group>);
};

const CamRig: React.FC<{f:number; trainZ:number}> = ({f,trainZ}) => {
  const {camera} = useThree();
  const k = interpolate(f,[0,60,150],[0,0.35,1],{easing:Easing.inOut(Easing.cubic),extrapolateRight:'clamp'});
  const cx = interpolate(k,[0,1],[10.5,16]), cy = interpolate(k,[0,1],[2.4,9]);
  camera.position.set(cx,cy,trainZ-9+k*4);
  camera.lookAt(0,2.2,trainZ+1.5);
  (camera as THREE.PerspectiveCamera).fov = 42;
  camera.updateProjectionMatrix();
  return null;
};

export const TrainDemo: React.FC = () => {
  const f = useCurrentFrame();
  const trainZ = interpolate(f,[0,150],[-13,13]);
  const spin = (trainZ+13)/WHEEL_R;
  return (
    <AbsoluteFill style={{background:'linear-gradient(#7db3e8,#cfe6f7)'}}>
      <ThreeCanvas width={540} height={960} shadows
        camera={{position:[6.2,1.7,-17],fov:42,near:0.1,far:200}}>
        <fog attach="fog" args={['#cfe0ee',35,85]}/>
        <hemisphereLight args={['#bcd8f5','#4d6b3a',0.85]}/>
        <directionalLight position={[14,20,-8]} intensity={2.6} color="#ffd9a8" castShadow
          shadow-mapSize={[2048,2048]} shadow-camera-left={-22} shadow-camera-right={22}
          shadow-camera-top={22} shadow-camera-bottom={-22} shadow-camera-far={70} shadow-bias={-0.0004}/>
        <CamRig f={f} trainZ={trainZ}/>
        <Scenery/><Track/>
        <Coach z={trainZ} spin={spin}/>
        <Coach z={trainZ-14.6} spin={spin}/>
      </ThreeCanvas>
    </AbsoluteFill>);
};
