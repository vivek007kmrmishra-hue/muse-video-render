import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, Easing, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
function CamRig({pos}:{pos:THREE.Vector3}){
  const camera=useThree(s=>s.camera);
  camera.position.copy(pos);camera.lookAt(0,1.9,0);
  return null;
}
import * as THREE from 'three';

const clamp={extrapolateLeft:'clamp' as const,extrapolateRight:'clamp' as const};
const seg=(t:number,a:number,b:number,f:number,to:number)=>interpolate(t,[a,b],[f,to],{...clamp,easing:Easing.inOut(Easing.quad)});
const sstep=(a:number,b:number,v:number)=>{const u=Math.max(0,Math.min(1,(v-a)/(b-a)));return u*u*(3-2*u);};
const rand=(seed:number)=>{const x=Math.sin(seed*127.1+311.7)*43758.5453;return x-Math.floor(x);};

// ---------- fireworks: deterministic bursts ----------
const BURSTS:{t0:number,x:number,y:number,z:number,color:string}[]=[];
const FCOLORS=['#ffd93b','#ff5e8a','#4dc9ff','#7dff6a','#ff9f43','#c77dff','#ffffff'];
for(let i=0;i<26;i++){
  BURSTS.push({t0:0.15+i*0.46+rand(i*3)*0.25,x:(rand(i*7)-0.5)*17,y:5.2+rand(i*11)*4.6,z:-7-rand(i*13)*5,color:FCOLORS[i%FCOLORS.length]});
}
function Firework({b,t}:{b:typeof BURSTS[0];t:number}){
  const N=90;
  const geo=useMemo(()=>{
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));
    return g;
  },[]);
  const age=t-b.t0;
  if(age<0||age>1.7) return null;
  const pos=geo.attributes.position as THREE.BufferAttribute;
  for(let i=0;i<N;i++){
    const th=rand(b.t0*100+i*1.3)*Math.PI*2, ph=Math.acos(2*rand(b.t0*200+i*2.7)-1);
    const sp=1.6+rand(i*5+b.t0)*1.9;
    const d=sp*(1-Math.exp(-age*2.2))/2.2*2.2;
    pos.setXYZ(i,
      b.x+Math.sin(ph)*Math.cos(th)*d,
      b.y+Math.cos(ph)*d-age*age*0.55,
      b.z+Math.sin(ph)*Math.sin(th)*d*0.5);
  }
  pos.needsUpdate=true;
  const fade=1-sstep(0.9,1.7,age);
  return (
    <points geometry={geo}>
      <pointsMaterial color={b.color} size={0.17} transparent opacity={fade} depthWrite={false} blending={THREE.AdditiveBlending}/>
    </points>
  );
}

// ---------- confetti ----------
function Confetti({t}:{t:number}){
  const N=260;
  const items=useMemo(()=>Array.from({length:N},(_,i)=>({
    x:(rand(i*3.1)-0.5)*11,z:(rand(i*5.7)-0.5)*7+1.5,
    fall:0.55+rand(i*7.3)*0.7,off:rand(i*9.1)*9,
    rot:rand(i*11)*Math.PI*2,rs:1.5+rand(i*13)*3,
    c:FCOLORS[i%FCOLORS.length],s:0.07+rand(i*17)*0.06,
  })),[]);
  return (<>{items.map((c,i)=>{
    const y=8.5-((t*c.fall+c.off)%9.5);
    return <mesh key={i} position={[c.x+Math.sin(t*1.7+i)*0.25,y,c.z]}
      rotation={[c.rot+t*c.rs,c.rot*2+t*c.rs*0.7,t*1.3]}>
      <planeGeometry args={[c.s,c.s*1.6]}/>
      <meshBasicMaterial color={c.c} side={THREE.DoubleSide}/>
    </mesh>;
  })}</>);
}

// ---------- stars + city ----------
function Stars(){
  const geo=useMemo(()=>{
    const g=new THREE.BufferGeometry();const p=new Float32Array(420*3);
    for(let i=0;i<420;i++){p[i*3]=(rand(i*1.7)-0.5)*70;p[i*3+1]=6+rand(i*2.9)*26;p[i*3+2]=-18-rand(i*4.3)*14;}
    g.setAttribute('position',new THREE.BufferAttribute(p,3));return g;
  },[]);
  return <points geometry={geo}><pointsMaterial color="#dfeaff" size={0.09} transparent opacity={0.85}/></points>;
}
function City(){
  const buildings=useMemo(()=>Array.from({length:22},(_,i)=>{
    const x=-15+i*1.45+(rand(i*3)-0.5)*0.5;
    return {x,w:1.1+rand(i*7)*0.7,h:2.2+rand(i*11)*3.6,z:-9.5-rand(i*13)*2.5,
      c:['#131c38','#182447','#101830','#1b2a52'][i%4],seed:i*37};
  }),[]);
  return (<>{buildings.map((b,i)=>(
    <group key={i} position={[b.x,0,b.z]}>
      <mesh position={[0,b.h/2,0]}><boxGeometry args={[b.w,b.h,1]}/><meshStandardMaterial color={b.c} roughness={0.9}/></mesh>
      {Array.from({length:14},(_,j)=>{
        const wx=(rand(b.seed+j*3)-0.5)*(b.w-0.3), wy=0.35+rand(b.seed+j*7)*(b.h-0.6);
        if(rand(b.seed+j*11)<0.35) return null;
        return <mesh key={j} position={[wx,wy,0.51]}><planeGeometry args={[0.13,0.18]}/>
          <meshBasicMaterial color={rand(b.seed+j)>0.4?'#ffd98a':'#bfe3ff'}/></mesh>;
      })}
    </group>))}</>);
}

// ---------- character ----------
function Character({t}:{t:number}){
  // entrance hop, happy bounce, big jump near the end
  const enter=sstep(0,0.55,t);
  const bounce=Math.abs(Math.sin(t*3.4))*0.09*sstep(0.6,1.2,t)*(1-sstep(10.4,11,t));
  const jump=Math.sin(sstep(10.2,10.75,t)*Math.PI)*0.85+Math.sin(sstep(11.0,11.55,t)*Math.PI)*0.6;
  const y=-2.6*(1-enter)+bounce+jump;
  const spin=seg(t,10.2,11.55,0,Math.PI*2);
  const sway=Math.sin(t*3.4)*0.05;
  // right arm waves the whole time; left arm raises for the comment line
  const wave=Math.sin(t*7.5)*0.55;
  const leftUp=sstep(5.9,6.5,t);
  const headTilt=Math.sin(t*1.9)*0.07;
  const blink=(t%3.1)>2.96?0.12:1;
  const skin='#f2b183',shirt='#e63329',pants='#1d3a8f';
  return (
    <group position={[0,y,0]} rotation={[0,spin,sway]}>
      {/* legs + shoes */}
      {[-0.21,0.21].map((x,i)=>(
        <group key={i} position={[x,0.62,0]} rotation={[Math.sin(t*3.4+(i?Math.PI:0))*0.14*(1-sstep(10,10.4,t)),0,0]}>
          <mesh position={[0,-0.28,0]} castShadow><capsuleGeometry args={[0.15,0.34,6,14]}/><meshStandardMaterial color={pants} roughness={0.75}/></mesh>
          <mesh position={[0,-0.58,0.09]} castShadow><boxGeometry args={[0.26,0.15,0.46]}/><meshStandardMaterial color="#ffffff" roughness={0.5}/></mesh>
          <mesh position={[0,-0.63,0.09]}><boxGeometry args={[0.28,0.06,0.48]}/><meshStandardMaterial color="#ffd93b" roughness={0.5}/></mesh>
        </group>))}
      {/* body */}
      <mesh position={[0,1.32,0]} castShadow><capsuleGeometry args={[0.52,0.55,8,20]}/><meshStandardMaterial color={shirt} roughness={0.65}/></mesh>
      {/* left arm */}
      <group position={[-0.56,1.66,0]} rotation={[0,0,-0.55-leftUp*1.95+Math.sin(t*7.5+1)*0.18*leftUp]}>
        <mesh position={[0,-0.34,0]} castShadow><capsuleGeometry args={[0.14,0.42,6,14]}/><meshStandardMaterial color={shirt} roughness={0.65}/></mesh>
        <mesh position={[0,-0.72,0]}><sphereGeometry args={[0.17,18,14]}/><meshStandardMaterial color={skin} roughness={0.6}/></mesh>
      </group>
      {/* right arm waving */}
      <group position={[0.56,1.66,0]} rotation={[0,0,2.45+wave]}>
        <mesh position={[0,-0.34,0]} castShadow><capsuleGeometry args={[0.14,0.42,6,14]}/><meshStandardMaterial color={shirt} roughness={0.65}/></mesh>
        <mesh position={[0,-0.74,0]}><sphereGeometry args={[0.18,18,14]}/><meshStandardMaterial color={skin} roughness={0.6}/></mesh>
      </group>
      {/* head */}
      <group position={[0,2.42,0]} rotation={[0,Math.sin(t*1.4)*0.1,headTilt]}>
        <mesh castShadow><sphereGeometry args={[0.62,32,24]}/><meshStandardMaterial color={skin} roughness={0.55}/></mesh>
        {/* hair */}
        <mesh position={[0,0.17,-0.07]} rotation={[0.5,0,0]}><sphereGeometry args={[0.64,32,20,0,Math.PI*2,0,Math.PI*0.52]}/><meshStandardMaterial color="#241a12" roughness={0.85}/></mesh>
        {/* party hat */}
        <group position={[0.28,0.72,0]} rotation={[0,0,-0.28]}>
          <mesh castShadow><coneGeometry args={[0.3,0.78,24]}/><meshStandardMaterial color="#7b2ff7" roughness={0.45}/></mesh>
          <mesh position={[0,-0.12,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[0.24,0.045,10,24]}/><meshStandardMaterial color="#ffd93b" roughness={0.4}/></mesh>
          <mesh position={[0,0.44,0]}><sphereGeometry args={[0.12,16,12]}/><meshStandardMaterial color="#ffd93b" roughness={0.5}/></mesh>
        </group>
        {/* eyes */}
        {[-0.22,0.22].map((x,i)=>(
          <group key={i} position={[x,0.08,0.55]} scale={[1,blink,1]}>
            <mesh><sphereGeometry args={[0.105,18,14]}/><meshStandardMaterial color="#ffffff" roughness={0.25}/></mesh>
            <mesh position={[0,0,0.07]}><sphereGeometry args={[0.055,14,10]}/><meshStandardMaterial color="#1a120b" roughness={0.2}/></mesh>
            <mesh position={[0.025,0.03,0.11]}><sphereGeometry args={[0.018,8,8]}/><meshBasicMaterial color="#ffffff"/></mesh>
          </group>))}
        {/* brows, nose, cheeks, smile */}
        {[-0.22,0.22].map((x,i)=>(
          <mesh key={i} position={[x,0.3,0.56]} rotation={[0,0,i?0.15:-0.15]}><boxGeometry args={[0.2,0.045,0.04]}/><meshStandardMaterial color="#241a12"/></mesh>))}
        <mesh position={[0,-0.08,0.62]}><sphereGeometry args={[0.085,14,10]}/><meshStandardMaterial color="#e89a68" roughness={0.6}/></mesh>
        {[-0.38,0.38].map((x,i)=>(
          <mesh key={i} position={[x,-0.18,0.47]}><sphereGeometry args={[0.11,14,10]}/><meshStandardMaterial color="#ff9d9d" roughness={0.7}/></mesh>))}
        <mesh position={[0,-0.22,0.52]} rotation={[0.25,0,Math.PI]}><torusGeometry args={[0.2,0.04,10,24,Math.PI*0.85]}/><meshStandardMaterial color="#8a3b2e" roughness={0.5}/></mesh>
      </group>
    </group>
  );
}

function Balloons({t}:{t:number}){
  const items=useMemo(()=>Array.from({length:9},(_,i)=>({
    x:(i%2?1:-1)*(2.6+rand(i*7)*1.6),y:1.6+rand(i*11)*2.6,z:-1.5-rand(i*13)*2,
    c:FCOLORS[i%FCOLORS.length],ph:rand(i*17)*6,
  })),[]);
  return (<>{items.map((b,i)=>(
    <group key={i} position={[b.x,b.y+Math.sin(t*1.3+b.ph)*0.22,b.z]}>
      <mesh><sphereGeometry args={[0.34,20,16]}/><meshStandardMaterial color={b.c} roughness={0.25}/></mesh>
      <mesh position={[0,-0.75,0]}><cylinderGeometry args={[0.008,0.008,0.85,6]}/><meshBasicMaterial color="#cfd8ff"/></mesh>
    </group>))}</>);
}

function Scene({t}:{t:number}){
  return (<>
    <color attach="background" args={['#0a1030']}/>
    <fog attach="fog" args={['#0a1030',16,34]}/>
    <ambientLight intensity={0.55}/>
    <hemisphereLight args={['#8fb7ff','#1c1440',0.7]}/>
    <directionalLight position={[4,8,7]} intensity={2.1} color="#fff2d9" castShadow
      shadow-mapSize={[1024,1024]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={8} shadow-camera-bottom={-2}/>
    <pointLight position={[-5,4,4]} intensity={26} color="#ff5e8a"/>
    <pointLight position={[5,4.5,4]} intensity={26} color="#4dc9ff"/>
    <Stars/>
    {/* moon */}
    <mesh position={[6.4,9.4,-15]}><sphereGeometry args={[0.62,24,18]}/><meshBasicMaterial color="#f6efce"/></mesh>
    <City/>
    {/* ground plaza */}
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-0.02,0]} receiveShadow>
      <circleGeometry args={[11,48]}/><meshStandardMaterial color="#232c52" roughness={0.55}/>
    </mesh>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,0.005,0]}>
      <ringGeometry args={[1.55,1.75,48]}/><meshBasicMaterial color="#ffd93b"/>
    </mesh>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,0.004,0]}>
      <ringGeometry args={[2.5,2.62,48]}/><meshBasicMaterial color="#4dc9ff"/>
    </mesh>
    {BURSTS.map((b,i)=><Firework key={i} b={b} t={t}/>)}
    <Confetti t={t}/>
    <Balloons t={t}/>
    <Character t={t}/>
  </>);
}

// ---------- subtitles: measured word timings + 0.6s offset ----------
const LINES:{words:{w:string;s:number;e:number}[]}[]=[
  {words:[['Happy',0,.36],['New',.36,.6],['Year',.6,.78],['to',.78,.98],['all',.98,1.38],['of',1.38,1.6],['you!',1.6,1.9]].map(([w,s,e])=>({w:w as string,s:(s as number)+0.6,e:(e as number)+0.6}))},
  {words:[['From',1.78,2.3],['Workings',2.3,2.86],['In',2.86,3.0],['3D,',3.0,3.6]].map(([w,s,e])=>({w:w as string,s:(s as number)+0.6,e:(e as number)+0.6}))},
  {words:[['thank',3.9,4.2],['you',4.2,4.4],['for',4.4,4.54],['watching!',4.54,5.1]].map(([w,s,e])=>({w:w as string,s:(s as number)+0.6,e:(e as number)+0.6}))},
  {words:[['Comment',5.44,5.7],['Happy',5.7,6.26],['New',6.26,6.52],['Year,',6.52,6.9]].map(([w,s,e])=>({w:w as string,s:(s as number)+0.6,e:(e as number)+0.6}))},
  {words:[['and',6.76,7.34],['tell',7.34,7.64],['me',7.64,7.8],['your',7.8,7.92],['location!',7.92,8.7]].map(([w,s,e])=>({w:w as string,s:(s as number)+0.6,e:(e as number)+0.6}))},
];

export const NewYear:React.FC=()=>{
  const frame=useCurrentFrame();
  const {fps,width,height}=useVideoConfig();
  const t=frame/fps;
  // camera: wide -> push in -> gentle orbit -> pull back hero
  const dist=seg(t,0,1.6,10.5,7.4)+seg(t,9.6,11.8,0,1.8);
  const ang=seg(t,1.6,9.6,-0.16,0.16);
  const camY=seg(t,0,1.6,3.4,2.5)+seg(t,9.6,11.8,0,0.9);
  const cam=new THREE.Vector3(Math.sin(ang)*dist,camY,Math.cos(ang)*dist);
  const titlePop=sstep(0.25,0.7,t);
  const titleScale=0.6+0.4*titlePop+Math.sin(Math.min(1,titlePop)*Math.PI)*0.08;
  const line=LINES.find(l=>t>=l.words[0].s-0.05&&t<=l.words[l.words.length-1].e+0.45);
  return (
    <AbsoluteFill style={{background:'#0a1030'}}>
      <ThreeCanvas width={width} height={height} camera={{position:cam.toArray(),fov:46,near:0.1,far:80}}
        gl={{antialias:true}} shadows>
        <CamRig pos={cam}/>
        <Scene t={t}/>
      </ThreeCanvas>
      {/* title */}
      <div style={{position:'absolute',top:64,left:0,right:0,textAlign:'center',
        transform:`scale(${titleScale})`,opacity:titlePop,fontFamily:'Arial Black, Arial, sans-serif'}}>
        <div style={{fontSize:74,fontWeight:900,letterSpacing:2,color:'#ffd93b',
          textShadow:'0 4px 0 #b3541e, 0 8px 22px rgba(0,0,0,0.65)',lineHeight:1.05}}>HAPPY<br/>NEW YEAR</div>
        <div style={{fontSize:56,fontWeight:900,color:'#ffffff',marginTop:6,
          textShadow:'0 3px 0 #274b9f, 0 8px 20px rgba(0,0,0,0.65)'}}>2027</div>
      </div>
      {/* word-by-word yellow subtitles */}
      {line&&(
        <div style={{position:'absolute',bottom:215,left:24,right:24,textAlign:'center',
          fontFamily:'Arial Black, Arial, sans-serif',fontSize:40,fontWeight:900,
          textTransform:'uppercase',lineHeight:1.25}}>
          {line.words.map((w,i)=>(
            <span key={i} style={{color:t>=w.s&&t<w.e+0.12?'#ffe600':'#ffffff',
              textShadow:'-3px -3px 0 #000,3px -3px 0 #000,-3px 3px 0 #000,3px 3px 0 #000,0 6px 14px rgba(0,0,0,0.7)',
              marginRight:14}}>{w.w}</span>
          ))}
        </div>
      )}
      <div style={{position:'absolute',bottom:120,left:0,right:0,textAlign:'center',
        fontFamily:'Arial, sans-serif',fontSize:30,fontWeight:700,color:'#cfe0ff',
        textShadow:'0 2px 10px rgba(0,0,0,0.8)',opacity:sstep(2.2,3,t)}}>⚙️ Workings In 3D</div>
    </AbsoluteFill>
  );
};
