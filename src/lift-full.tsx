import React,{useEffect} from 'react';
import {AbsoluteFill,Audio,staticFile,useCurrentFrame,useVideoConfig,interpolate,Easing} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';

const clamp={extrapolateLeft:'clamp' as const,extrapolateRight:'clamp' as const};
const seg=(t:number,a:number,b:number,from:number,to:number)=>interpolate(t,[a,b],[from,to],{...clamp,easing:Easing.inOut(Easing.quad)});
const Box:React.FC<{p:[number,number,number];s:[number,number,number];c:string;e?:number;o?:number;r?:[number,number,number]}>=({p,s,c,e=0,o=1,r})=>(
 <mesh position={p} rotation={r} castShadow receiveShadow><boxGeometry args={s}/><meshStandardMaterial color={c} roughness={.82} emissive={c} emissiveIntensity={e} transparent={o<1} opacity={o}/></mesh>);
const Cyl:React.FC<{p:[number,number,number];r?:[number,number,number];rad:number;h:number;c:string;e?:number}>=({p,r,rad,h,c,e=0})=>(
 <mesh position={p} rotation={r} castShadow><cylinderGeometry args={[rad,rad,h,20]}/><meshStandardMaterial color={c} roughness={.5} metalness={.4} emissive={c} emissiveIntensity={e}/></mesh>);
const Arrow:React.FC<{p:[number,number,number];up?:boolean;c:string;s?:number}>=({p,up=true,c,s=1})=>(
 <group position={p} scale={s}>
  <Cyl p={[0,0,0]} rad={.08} h={1.0} c={c} e={.7}/>
  <mesh position={[0,up?.75:-.75,0]} rotation={up?[0,0,0]:[Math.PI,0,0]}><coneGeometry args={[.3,.55,14]}/><meshStandardMaterial color={c} emissive={c} emissiveIntensity={.7}/></mesh>
 </group>);

// One continuous camera: keyframes eased, never cuts. Scene still times land on keys.
const KEYS:[number,[number,number,number],[number,number,number],number][]=[
 [0,   [-7,60,20],    [0,57.5,0], 52],
 [2.5, [-6.5,61,20],  [-0.4,59.5,0],50],
 [5,   [-4.6,62.5,12],[-0.7,60.8,0.6],46],
 [8,   [2.5,65,13],   [0.1,64,0.6],46],
 [11,  [5.2,66.5,12], [0.3,64.8,0.7],44],
 [15,  [8,56,24],     [0.6,53,0.5],48],
 [20,  [8,52,32],     [0.3,52,0.5],50],
 [24,  [3,52,30],     [0.3,52,0.5],50],
 [28,  [-9,52,32],    [0.3,52,0.5],50],
 [32,  [-6,54,22],    [0.2,52.5,0.5],47],
 [36,  [8.5,66.8,13], [1.2,65.3,0.2],48],
 [40,  [5,58,16],     [-0.2,55,0.6],46],
 [43.5,[-4,55.5,13],  [-0.8,54,0.7],46],
 [46.5,[-1.2,52,12],  [-0.7,51.3,0.8],46],
 [50,  [-7,52,20],    [-0.4,51.5,0.5],48],
 [54,  [-4,53,26],    [0.2,53,0.5],50],
 [57,  [0,55,27],     [0.3,55,0.5],50],
 [60,  [2.5,55.5,27], [0.3,55.5,0.5],50],
 [62.52,[4,56,26],   [0.3,56,0.5],49],
];
function camAt(t:number){
 let i=0; while(i<KEYS.length-2 && t>KEYS[i+1][0]) i++;
 const a=KEYS[i],b=KEYS[i+1]; const u=seg(t,a[0],b[0],0,1);
 const lerp=(x:number,y:number)=>x+(y-x)*u;
 return {pos:[lerp(a[1][0],b[1][0]),lerp(a[1][1],b[1][1]),lerp(a[1][2],b[1][2])] as [number,number,number],
         look:[lerp(a[2][0],b[2][0]),lerp(a[2][1],b[2][1]),lerp(a[2][2],b[2][2])] as [number,number,number],
         fov:lerp(a[3],b[3])};
}

const CABIN_X=-0.9, WEIGHT_X=1.5, SHEAVE_X=0.3, SHEAVE_Y=65.0, SHEAVE_R=1.2;
const FLOOR_H=3.4; // cabin total 3.08 fits within one 3.4 floor; cabin/motor unchanged
const CABLE_Z=[0.55,0.69,0.83,0.97,1.11,1.25]; // 6 grooves, same set both sides

const Passenger:React.FC<{x:number;z:number;s:number;shirt:string;skin:string;hair:string}>=({x,z,s,shirt,skin,hair})=>(
 <group position={[x,-1.25,z]} scale={s}>
  {/* shoes on cabin floor (local y=0 is floor top) */}
  <Box p={[-.14,.05,.06]} s={[.17,.1,.34]} c="#26303a"/><Box p={[.14,.05,.06]} s={[.17,.1,.34]} c="#26303a"/>
  <Cyl p={[-.14,.45,0]} rad={.1} h={.72} c="#33424f"/><Cyl p={[.14,.45,0]} rad={.1} h={.72} c="#33424f"/>
  <mesh position={[0,1.12,0]} castShadow><capsuleGeometry args={[.3,.55,6,14]}/><meshStandardMaterial color={shirt} roughness={.85}/></mesh>
  <Cyl p={[-.42,1.08,.02]} r={[0,0,.22]} rad={.085} h={.72} c={shirt}/><Cyl p={[.42,1.08,.02]} r={[0,0,-.22]} rad={.085} h={.72} c={shirt}/>
  <mesh position={[-.5,.68,.05]}><sphereGeometry args={[.1,12,10]}/><meshStandardMaterial color={skin}/></mesh>
  <mesh position={[.5,.68,.05]}><sphereGeometry args={[.1,12,10]}/><meshStandardMaterial color={skin}/></mesh>
  <mesh position={[0,1.78,0]} castShadow><sphereGeometry args={[.3,22,18]}/><meshStandardMaterial color={skin} roughness={.65}/></mesh>
  <mesh position={[0,1.9,-.04]}><sphereGeometry args={[.31,22,12,0,Math.PI*2,0,Math.PI*.52]}/><meshStandardMaterial color={hair}/></mesh>
  <mesh position={[-.11,1.8,.27]}><sphereGeometry args={[.035,8,8]}/><meshStandardMaterial color="#20242a"/></mesh>
  <mesh position={[.11,1.8,.27]}><sphereGeometry args={[.035,8,8]}/><meshStandardMaterial color="#20242a"/></mesh>
 </group>);

const Scene:React.FC=()=>{
 const frame=useCurrentFrame(); const {fps}=useVideoConfig(); const t=frame/fps;
 const {camera}=useThree();
 useEffect(()=>{const c=camAt(t);camera.position.set(...c.pos);(camera as THREE.PerspectiveCamera).fov=c.fov;camera.lookAt(...c.look);camera.updateProjectionMatrix();});

 // Cabin story; counterweight always exactly opposite around balance height 13
 let cabinY=59.5; // bottom 57.96, top 61.04: inside floor 17 (57.8-61.2)
 cabinY+=seg(t,20,26,0,2.0);
 cabinY+=seg(t,26.5,32,0,-9.0);
 cabinY+=seg(t,39,43,0,2.0);
 const drop=seg(t,44.5,46.0,0,-3.0);
 const bounce=t>46&&t<47?Math.sin((t-46)*Math.PI*3)*0.06*(1-(t-46)):0;
 cabinY+=drop+bounce;
 cabinY+=seg(t,53,58,0,0.5);             // settles at 52.0 = balance height
 const weightY=104-cabinY;                // final: both 52.0, truly balanced
 const broken=t>4.6;
 const cableGlow=(t>8.8&&t<14.5)||t>56.5?0.85:0.1;
 const heroGlow=t>15&&t<23?0.5:0.06;
 const motorGlow=t>32&&t<39.5?0.75:0.08;
 const clawOut=seg(t,45.2,46.0,0,1)-seg(t,52,54.5,0,1);      // hidden (scale 0) until safety moment
 const clawGlow=t>43.5&&t<52.5?0.9:0.1;
 const cabinTop=cabinY+1.62, weightTop=weightY+1.62;
 const floors=Array.from({length:20},(_,i)=>i); // 20 floors, FLOOR_H apart
 return <>
  <fog attach="fog" args={['#d7ecf7',90,220]}/>
  <ambientLight intensity={.7}/>
  <directionalLight position={[-14,30,-6]} intensity={2.4} castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={76} shadow-camera-bottom={-6}/>
  <pointLight position={[CABIN_X,cabinY+1,5]} intensity={16} distance={15} color="#ffe2a8"/>
  <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.03,2]} receiveShadow><planeGeometry args={[90,70]}/><meshStandardMaterial color="#87a878" roughness={1}/></mesh>
  <Box p={[0,.02,8]} s={[34,.06,5]} c="#3a4048"/>
  {/* building cutaway: back + side walls, 20 floor rows */}
  <Box p={[0,34,-1.7]} s={[13.6,70,.5]} c="#f1e7d3"/>
  <Box p={[-6.8,34,0.2]} s={[.5,70,4.3]} c="#dcc9a8"/>
  <Box p={[6.8,34,0.2]} s={[.5,70,4.3]} c="#dcc9a8"/>
  <Box p={[0,68.6,0.2]} s={[14.2,.55,4.9]} c="#8a5a44"/>
  <Box p={[0,.12,0.2]} s={[13.6,.25,4.3]} c="#b7a888"/>
  {/* support columns */}
  {[-6.45,6.45].map(x=><Box key={x} p={[x,34,2.05]} s={[.34,70,.34]} c="#c9b48d"/>)}
  {[-2.5,2.45].map(x=><Box key={x} p={[x,34,-1.25]} s={[.34,70,.34]} c="#c9b48d"/>)}
  {floors.map(i=>{const y=i*FLOOR_H;return <React.Fragment key={i}>
    {/* floor slabs on wings only, shaft stays open; front edge line reads each floor */}
    {i<19&&<><Box p={[-4.6,y+.06,0.2]} s={[4.4,.14,4.3]} c="#cdbd9d"/>
    <Box p={[4.6,y+.06,0.2]} s={[4.4,.14,4.3]} c="#cdbd9d"/>
    <Box p={[-4.6,y+.06,2.32]} s={[4.4,.17,.1]} c="#a98f66"/>
    <Box p={[4.6,y+.06,2.32]} s={[4.4,.17,.1]} c="#a98f66"/></>}
    {/* lit windows, one row per floor */}
    <Box p={[-5.6,y+1.8,-1.42]} s={[.95,1.7,.1]} c={i%3?'#ffe9a8':'#bfe3f2'} e={.45}/>
    <Box p={[-3.9,y+1.8,-1.42]} s={[.95,1.7,.1]} c={i%4?'#bfe3f2':'#ffe9a8'} e={.4}/>
    <Box p={[3.9,y+1.8,-1.42]} s={[.95,1.7,.1]} c={i%3?'#bfe3f2':'#ffe9a8'} e={.4}/>
    <Box p={[5.6,y+1.8,-1.42]} s={[.95,1.7,.1]} c={i%4?'#ffe9a8':'#bfe3f2'} e={.45}/>
  </React.Fragment>;})}
  {/* machine beam over shaft, supported by posts */}
  <Box p={[0.3,62.35,-0.05]} s={[5.4,.3,.55]} c="#6b7a88"/>
  <Box p={[-2.25,61,0.9]} s={[.3,2.7,.3]} c="#6b7a88"/><Box p={[2.85,61,0.9]} s={[.3,2.7,.3]} c="#6b7a88"/>
  {/* guide rails to pit floor, bracketed to back wall */}
  {[CABIN_X-1.25,CABIN_X+1.25].map(x=><React.Fragment key={x}>
    <Box p={[x,32,0.9]} s={[.2,64,.26]} c="#4c545f"/>
    {[10,25,40,55].map(y=><Box key={y} p={[x,y,-0.35]} s={[.14,.16,2.4]} c="#6a737e"/>)}
  </React.Fragment>)}
  {[WEIGHT_X-.45,WEIGHT_X+.45].map(x=><React.Fragment key={x}>
    <Box p={[x,32,0.9]} s={[.14,64,.2]} c="#6a737e"/>
    {[10,25,40,55].map(y=><Box key={y} p={[x,y,-0.35]} s={[.12,.14,2.4]} c="#7d8791"/>)}
  </React.Fragment>)}
  {/* cabin, doors CLOSED (glass, passengers visible) */}
  <group position={[CABIN_X,cabinY,0.9]}>
    <Box p={[0,0,-.72]} s={[2.3,2.7,.3]} c="#e8a51f"/>
    <Box p={[-1.08,0,.1]} s={[.16,2.7,1.75]} c="#f2b134"/>
    <Box p={[1.08,0,.1]} s={[.16,2.7,1.75]} c="#f2b134"/>
    <Box p={[0,1.45,.1]} s={[2.5,.26,2.05]} c="#8a5a44"/>
    <Box p={[0,-1.38,.1]} s={[2.5,.24,2.05]} c="#6b4a38"/>
    <Passenger x={-.34} z={.18} s={1} shirt="#2e7d6b" skin="#f6e3ce" hair="#20242a"/>
    <Passenger x={.42} z={.12} s={.68} shirt="#c0392b" skin="#f2c9a0" hair="#3a2a1c"/>
    {/* closed glass doors with frames + centre seam + handles */}
    {[-1,1].map(s=><group key={s} position={[s*.51,.02,.98]}>
      <Box p={[0,0,0]} s={[.98,2.3,.06]} c="#9fd4e8" e={.15} o={.34}/>
      <Box p={[s*.47,0,.02]} s={[.08,2.3,.08]} c="#37414f"/>
      <Box p={[0,1.12,.02]} s={[.98,.09,.08]} c="#37414f"/>
      <Box p={[0,-1.12,.02]} s={[.98,.09,.08]} c="#37414f"/>
      <Cyl p={[-s*.36,-.25,.1]} rad={.028} h={.4} c="#37414f"/>
    </group>)}
    {/* safety claws: scale 0 (hidden) until 45.2s, then wedge OUT into both rails */}
    {clawOut>0.01&&[-1,1].map(s=><group key={s} position={[s*(0.98+clawOut*.24),-1.02,.42]} scale={clawOut}>
      <Box p={[0,0,0]} s={[.4,.46,.8]} c="#ff5722" e={clawGlow}/>
      <mesh position={[s*.34,.16,0]} rotation={[0,0,-s*Math.PI/2]}><coneGeometry args={[.17,.5,10]}/><meshStandardMaterial color="#d84315" emissive="#ff5722" emissiveIntensity={clawGlow}/></mesh>
      <mesh position={[s*.34,-.18,0]} rotation={[0,0,-s*Math.PI/2]}><coneGeometry args={[.17,.5,10]}/><meshStandardMaterial color="#d84315" emissive="#ff5722" emissiveIntensity={clawGlow}/></mesh>
    </group>)}
    {/* cable hitch bar across all 6 grooves */}
    <Box p={[0,1.66,0]} s={[.34,.2,1.05]} c="#37414f"/>
    {CABLE_Z.map(z=><Cyl key={z} p={[0,1.6,z-0.9]} rad={.07} h={.22} c="#ffd54a" e={cableGlow*.6}/>)}
  </group>
  {/* counterweight in a steel frame, plates stacked inside */}
  <group position={[WEIGHT_X,weightY,0.9]}>
    {[0,1,2,3,4].map(i=><Box key={i} p={[0,-1.12+i*.56,0]} s={[.78,.5,.66]} c={i%2?'#39434e':'#4b5764'} e={heroGlow}/>)}
    <Box p={[-.47,0,0]} s={[.12,3.0,.78]} c="#2f3842"/><Box p={[.47,0,0]} s={[.12,3.0,.78]} c="#2f3842"/>
    <Box p={[0,1.52,0]} s={[1.06,.2,.82]} c="#2f3842"/><Box p={[0,-1.52,0]} s={[1.06,.2,.82]} c="#2f3842"/>
    <Box p={[0,1.7,0]} s={[.34,.18,1.05]} c="#37414f"/>
    {CABLE_Z.map(z=><Cyl key={z} p={[0,1.64,z-0.9]} rad={.07} h={.22} c="#ffd54a" e={cableGlow*.6}/>)}
  </group>
  {/* motor BEHIND sheave, shaft visibly connecting motor -> sheave centre */}
  <group position={[SHEAVE_X,SHEAVE_Y,0]}>
    <Box p={[0,0,-.55]} s={[1.15,1.15,.8]} c="#45505c" e={motorGlow*.35}/>
    <Cyl p={[1.15,0,-.55]} r={[0,0,Math.PI/2]} rad={.17} h={1.35} c="#b8c4cf" e={motorGlow*.6}/>
    <Cyl p={[2.55,0,-.55]} r={[0,0,Math.PI/2]} rad={.82} h={1.7} c="#c0392b" e={motorGlow*.55}/>
    {[-.6,-.3,0,.3,.6].map(dx=><mesh key={dx} position={[2.55+dx,0,-.55]} rotation={[0,Math.PI/2,0]}><torusGeometry args={[.84,.06,8,32]}/><meshStandardMaterial color="#922b21" emissive="#c0392b" emissiveIntensity={motorGlow*.4}/></mesh>)}
    <Box p={[2.55,1.0,-.55]} s={[.7,.42,.7]} c="#37414f" e={motorGlow*.4}/>
    <Box p={[2.55,-1.05,-.55]} s={[1.5,.5,1.1]} c="#6b7a88"/>
    <Cyl p={[0,0,.55]} r={[Math.PI/2,0,0]} rad={.19} h={1.5} c="#b8c4cf" e={motorGlow*.5}/>
    {/* grooved sheave */}
    <mesh position={[0,0,.9]} rotation={[Math.PI/2,0,0]} castShadow><cylinderGeometry args={[SHEAVE_R,SHEAVE_R,.92,40]}/><meshStandardMaterial color="#54626f" roughness={.42} metalness={.55}/></mesh>
    {CABLE_Z.map(z=><mesh key={z} position={[0,0,z]}><torusGeometry args={[SHEAVE_R,.045,8,48]}/><meshStandardMaterial color="#141a20" roughness={.4} metalness={.6}/></mesh>)}
    {[0,1,2,3,4,5].map(i=>{const a=i*Math.PI/3-(cabinY-59.5)*.8;return <Cyl key={i} p={[Math.cos(a)*.62,Math.sin(a)*.62,1.4]} r={[Math.PI/2,0,0]} rad={.15} h={.1} c="#2b343d" e={motorGlow}/>;})}
    <Cyl p={[0,0,1.42]} r={[Math.PI/2,0,0]} rad={.26} h={.16} c="#ffd54a" e={motorGlow}/>
    {/* support legs to machine beam */}
    <Box p={[-.75,-1.55,.2]} s={[.24,1.9,.24]} c="#6b7a88"/><Box p={[.75,-1.55,.2]} s={[.24,1.9,.24]} c="#6b7a88"/>
  </group>
  {/* governor wheel + rope LOOP: down to tension pulley, clamp arm to cabin */}
  <group position={[-2.45,64.5,0.9]}>
    <mesh rotation={[Math.PI/2,0,(cabinY-59.5)*2]}><cylinderGeometry args={[.45,.45,.2,28]}/><meshStandardMaterial color="#37414f" metalness={.5} roughness={.45}/></mesh>
    <mesh><torusGeometry args={[.45,.05,8,36]}/><meshStandardMaterial color="#ff5722" emissive="#ff5722" emissiveIntensity={clawGlow}/></mesh>
    <Box p={[0,-.72,-.25]} s={[.7,.55,.5]} c="#45505c"/>
    <Box p={[.85,.35,-.25]} s={[1.7,.16,.16]} c="#6b7a88"/>
  </group>
  <group position={[-2.45,3.2,0.9]}>
    <mesh rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.4,.4,.18,24]}/><meshStandardMaterial color="#37414f" metalness={.5} roughness={.45}/></mesh>
    <Box p={[0,-.62,-.2]} s={[.6,.5,.45]} c="#45505c"/>
  </group>
  {/* rope strands: cabin-side strand + return strand, both end on pulleys */}
  <Cyl p={[-2.17,(64.5+3.2)/2,0.9]} rad={.03} h={61.3} c="#ff8a50" e={clawGlow*.7}/>
  <Cyl p={[-2.73,(64.5+3.2)/2,0.9]} rad={.03} h={61.3} c="#ff8a50" e={clawGlow*.45}/>
  <Box p={[-1.85,cabinY+.85,0.9]} s={[1.0,.16,.2]} c="#ff5722" e={clawGlow*.8}/>
  {/* 6 cables: cabin -> up -> arc over sheave groove -> down -> counterweight. Same count both sides. */}
  {CABLE_Z.map((z,i)=>{
    const isBroken=i===5&&broken;
    const col=cableGlow>.5?'#f5c542':'#39434e';
    if(isBroken){
      const breakY=cabinTop+1.15;
      return <React.Fragment key={i}>
        {/* lower frayed stub on cabin hitch */}
        <Cyl p={[CABIN_X,cabinTop+.42,z]} rad={.028} h={.85} c="#1d232a"/>
        {[-.35,0,.35].map(a=><Cyl key={a} p={[CABIN_X+Math.sin(a)*.14,breakY-.28,z]} r={[0,0,a]} rad={.016} h={.5} c="#39434e"/>)}
        {/* upper end dangling from sheave tangent, frayed */}
        <Cyl p={[CABIN_X,(SHEAVE_Y+breakY+.55)/2,z]} rad={.028} h={Math.max(.1,SHEAVE_Y-(breakY+.55))} c="#1d232a"/>
        {[-.3,.1,.4].map(a=><Cyl key={a} p={[CABIN_X+Math.sin(a)*.13,breakY+.42,z]} r={[0,0,a]} rad={.016} h={.45} c="#39434e"/>)}
        {/* spark star at the break */}
        {t>4.6&&t<6.2&&<group position={[CABIN_X,breakY,z+.15]}>
          <mesh><sphereGeometry args={[.13,12,10]}/><meshStandardMaterial color="#fff9c4" emissive="#ffeb3b" emissiveIntensity={2.6}/></mesh>
          {[0,1,2,3,4,5].map(k=>{const a=k*Math.PI/3+t*7;return <Cyl key={k} p={[Math.cos(a)*.2,Math.sin(a)*.2,0]} r={[0,0,a-Math.PI/2]} rad={.02} h={.34} c="#ffeb3b" e={2.2}/>;})}
        </group>}
      </React.Fragment>;
    }
    return <React.Fragment key={i}>
      <Cyl p={[CABIN_X,(SHEAVE_Y+cabinTop)/2,z]} rad={.028} h={Math.max(.1,SHEAVE_Y-cabinTop)} c={col} e={cableGlow}/>
      <mesh position={[SHEAVE_X,SHEAVE_Y,z]}><torusGeometry args={[SHEAVE_R,.034,8,40,Math.PI]}/><meshStandardMaterial color={col} emissive={col} emissiveIntensity={cableGlow}/></mesh>
      <Cyl p={[WEIGHT_X,(SHEAVE_Y+weightTop)/2,z]} rad={.028} h={Math.max(.1,SHEAVE_Y-weightTop)} c={col} e={cableGlow}/>
    </React.Fragment>;
  })}
  {/* motion arrows attached beside cabin / counterweight */}
  {t>19.5&&t<33&&<>
    <Arrow p={[CABIN_X-1.15,cabinY,2.45]} up={t<26.3} c="#2ecc71"/>
    <Arrow p={[WEIGHT_X+.82,weightY,2.45]} up={t>=26.3} c="#ff5722"/>
  </>}
  {t>43.5&&t<47&&<Arrow p={[CABIN_X+1.7,cabinY+.3,2.45]} up={false} c="#ff1744" s={1.1}/>}
  {/* final balance: equal small arrows, gold cables already connect both to sheave */}
  {t>56.5&&<>
    <Arrow p={[CABIN_X-1.15,cabinY,2.45]} up c="#2ecc71" s={.8}/>
    <Arrow p={[WEIGHT_X+.82,weightY,2.45]} up={false} c="#ff5722" s={.8}/>
  </>}
  {[-9.8,9.8].map(x=><group key={x} position={[x,0,4]}>
    <Cyl p={[0,1.1,0]} rad={.16} h={2.2} c="#7a5230"/>
    <mesh position={[0,3.0,0]} castShadow><sphereGeometry args={[1.35,20,16]}/><meshStandardMaterial color="#4e8f57" roughness={1}/></mesh>
  </group>)}
 </>;
};

export const LiftFull:React.FC=()=>(
 <AbsoluteFill style={{background:'linear-gradient(#9fd0ee,#eaf6fc)'}}>
  <ThreeCanvas width={540} height={960} shadows gl={{antialias:true}} camera={{fov:52,near:.1,far:400,position:[-7,60,20]}} onCreated={({gl})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.12}}>
   <Scene/>
  </ThreeCanvas>
  <Audio src={staticFile('lift-narration.mp3')}/>
  <Audio src={staticFile('lift-music.wav')} volume={0.35}/>
 </AbsoluteFill>);
