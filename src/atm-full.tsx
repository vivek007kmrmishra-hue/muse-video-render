import React,{useEffect,useMemo} from 'react';
import {AbsoluteFill,Audio,staticFile,useCurrentFrame,useVideoConfig,interpolate,Easing} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';

const clamp={extrapolateLeft:'clamp' as const,extrapolateRight:'clamp' as const};
const seg=(t:number,a:number,b:number,from=0,to=1)=>interpolate(t,[a,b],[from,to],{...clamp,easing:Easing.inOut(Easing.quad)});
const gate=(t:number,a:number)=>seg(t,a,a+0.8,0.001,1);

const Box:React.FC<{p:[number,number,number];s:[number,number,number];c:string;e?:number;o?:number;r?:[number,number,number];m?:number}>=({p,s,c,e=0,o=1,r,m=.15})=>(
 <mesh position={p} rotation={r} castShadow receiveShadow><boxGeometry args={s}/><meshStandardMaterial color={c} roughness={.65} metalness={m} emissive={c} emissiveIntensity={e} transparent={o<1} opacity={o}/></mesh>);
const Cyl:React.FC<{p:[number,number,number];r?:[number,number,number];rad:number;h:number;c:string;e?:number;o?:number}>=({p,r,rad,h,c,e=0,o=1})=>(
 <mesh position={p} rotation={r} castShadow><cylinderGeometry args={[rad,rad,h,24]}/><meshStandardMaterial color={c} roughness={.45} metalness={.35} emissive={c} emissiveIntensity={e} transparent={o<1} opacity={o}/></mesh>);
const Sph:React.FC<{p:[number,number,number];rad:number;c:string;e?:number;s?:[number,number,number]}>=({p,rad,c,e=0,s})=>(
 <mesh position={p} scale={s} castShadow><sphereGeometry args={[rad,20,14]}/><meshStandardMaterial color={c} roughness={.6} emissive={c} emissiveIntensity={e}/></mesh>);
// wire/pipe between two points in a constant-z plane
const Wire:React.FC<{a:[number,number,number];b:[number,number,number];c?:string;rad?:number}>=({a,b,c='#f4c542',rad=.035})=>{
 const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
 return <Cyl p={[(a[0]+b[0])/2,(a[1]+b[1])/2,a[2]]} r={[0,0,Math.atan2(dy,dx)-Math.PI/2]} rad={rad} h={len} c={c}/>;
};

function textTex(text:string,bg:string,fg:string,sub=''){
 const cv=document.createElement('canvas');cv.width=512;cv.height=256;const g=cv.getContext('2d')!;
 g.fillStyle=bg;g.fillRect(0,0,512,256);g.strokeStyle=fg;g.lineWidth=10;g.strokeRect(14,14,484,228);
 g.fillStyle=fg;g.textAlign='center';g.font=`bold ${text.length>7?64:92}px Arial`;g.fillText(text,256,sub?118:158);
 if(sub){g.font=`bold ${sub.length>12?40:52}px Arial`;g.fillText(sub,256,202);}
 const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;return tx;
}
const Plaque:React.FC<{p:[number,number,number];s:[number,number];text:string;sub?:string;bg:string;fg:string;r?:[number,number,number]}>=({p,s,text,sub,bg,fg,r})=>{
 const tx=useMemo(()=>textTex(text,bg,fg,sub),[text,bg,fg,sub]);
 return <mesh position={p} rotation={r}><planeGeometry args={s}/><meshBasicMaterial map={tx}/></mesh>;
};
// flat horizontal note, denomination readable from above/front
const Note:React.FC<{p:[number,number,number];den:string;c:string;r?:[number,number,number];stain?:number}>=({p,den,c,r,stain=0})=>{
 const tx=useMemo(()=>textTex('₹'+den,c,'#17351f'),[den,c]);
 return <group position={p} rotation={r}>
  <mesh castShadow><boxGeometry args={[1.7,.035,.86]}/><meshStandardMaterial color={c} roughness={0.9}/></mesh>
  <mesh position={[0,.025,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[1.66,.82]}/><meshBasicMaterial map={tx}/></mesh>
  {stain>0&&[[-.45,.15],[.3,-.12],[.6,.2]].map(([x,z],i)=>
   <mesh key={i} position={[x,.05,z]} rotation={[-Math.PI/2,0,0]} scale={stain}><circleGeometry args={[.5,18]}/><meshBasicMaterial color="#101c66" transparent opacity={.97}/></mesh>)}
 </group>;
};
// simple stylised hand: palm + fingers + sleeve
const Hand:React.FC<{p:[number,number,number];r?:[number,number,number];point?:boolean}>=({p,r,point})=>(
 <group position={p} rotation={r}>
  <Sph p={[0,0,0]} rad={.42} c="#c68863" s={[1,.55,1.25]}/>
  {point
   ? <><Cyl p={[0,.18,.75]} r={[Math.PI/2.4,0,0]} rad={.11} h={.85} c="#c68863"/>
       {[-.28,0,.28].map(x=><Sph key={x} p={[x,.05,.42]} rad={.13} c="#c68863"/>)}</>
   : [-.3,-.1,.1,.3].map(x=><Cyl key={x} p={[x,.12,.55]} r={[Math.PI/2.6,0,0]} rad={.1} h={.6} c="#c68863"/>)}
 </group>);

// One continuous camera per CAMERA-GUIDE: arrive before keyword, hold on word,
// angle+height+size change every beat, dolly-led, FOV 44-52, no repeated angle.
const KEYS:[number,[number,number,number],[number,number,number],number][]=[
 [0,    [-5.6,5.0,13.5],[-.2,6.0,1],   50],
 [1.0,  [-5.3,5.7,13.6],[-.1,6.3,1.3],47], // "press one button" ENTER CU
 [2.8,  [-2.4,6.1,14.2],[.5,6.5,1.6], 47], // "cash comes out" slot + notes out, keypad still in frame
 [4.6,  [1.8,6.8,13.5], [0,6.2,1],   49], // "inside this machine"
 [7.4,  [3.8,7.2,13],   [0,5.6,0],   50], // "full bank is hiding" panels begin opening
 [10.6, [5.4,4.6,12.6], [-.4,3.0,.5],47], // "strong steel safe" door swinging clear to the left
 [13.4, [3.0,3.5,9.9], [0,2.6,.55],46], // "cash kept in separate boxes" CASSETTES fill frame, no door
 [16.3, [-3.2,3.0,8.6], [-1.1,2.5,.55],45], // "one box for 500 notes"
 [18.6, [3.4,3.0,8.6],  [1.1,2.5,.55],45], // "one box for 200 notes"
 [21.0, [-.6,4.4,10.2], [0,2.6,.55], 47], // "each box knows exactly how many notes"
 [24.4, [3.4,8.7,9.5],  [0,7.9,.6],  45],
 [26.7, [4.3,7.9,11.2], [-.2,6.9,.4],45], // chip maths
 [30,   [6.4,7.0,9],    [.2,6.2,.4], 46],
 [34.8, [-6.2,5.6,10.2],[.1,5.75,.55],45], // rollers+note
 [38,   [4.2,6.9,9],    [.6,5.9,.5], 45],
 [44.6, [4.9,7.3,9.2], [1.35,5.75,.65], 44], // sensor beam+note+reject
 [49,   [-3,6.6,10.5],  [.4,6.0,.8], 46],
 [53.5, [3.6,4.6,11],   [0,3.0,.6],  47], // "attacks the machine" cassettes, door folded clear
 [56.1, [-2.7,4.0,11.6],[0,2.9,.7], 46], // "cash box locks" lock bar across CASSETTES
 [58.4, [2.7,4.5,11.2], [0,2.95,.7], 45], // "ink can destroy the notes" spray + stains on stacks
 [61.2, [-2.4,3.7,10.4],[0,2.75,.7], 45], // "useless paper" ink-destroyed notes CU
 [63.5, [4,5.8,12.5],   [0,5.4,.6],  48],
 [67.5, [-6.8,6.1,16.8], [-.2,5.7,1],  49], // final hero
 [71.44,[7.5,6.9,16],   [-.5,6.1,1],  49],
];
function camAt(t:number){
 let i=0;while(i<KEYS.length-2&&t>KEYS[i+1][0])i++;
 const a=KEYS[i],b=KEYS[i+1],u=seg(t,a[0],b[0]),L=(x:number,y:number)=>x+(y-x)*u;
 return {pos:[L(a[1][0],b[1][0]),L(a[1][1],b[1][1]),L(a[1][2],b[1][2])] as [number,number,number],
         look:[L(a[2][0],b[2][0]),L(a[2][1],b[2][1]),L(a[2][2],b[2][2])] as [number,number,number],fov:L(a[3],b[3])};
}

const Scene:React.FC=()=>{
 const frame=useCurrentFrame();const {fps}=useVideoConfig();const t=frame/fps;
 const {camera}=useThree();
 useEffect(()=>{const c=camAt(t);camera.position.set(...c.pos);(camera as THREE.PerspectiveCamera).fov=c.fov;camera.lookAt(...c.look);camera.updateProjectionMatrix();});

 const press=t>.3&&t<1.5?1:0;
 const open=seg(t,7.4,9.2)-seg(t,62.8,65);            // front panels slide open, fully close for hero
 const safeDoor=seg(t,9.4,11.8)-seg(t,62.8,64.6);     // safe door folds fully back against left wall (never blocks cassettes/ink), closes only for hero
 const lock=seg(t,55.1,56.4)*(1-seg(t,62,63.5));                        // lock bar slides across cash boxes at 'cash box locks'
 const stain=seg(t,57.44,58.6);                        // ink lands exactly on 'ink can destroy'
 const wheelSpin=t>31&&t<53?t*7:31*7;
 // progressive reveals: nothing appears before its story moment
 const gChip=t>22.5?1:0, gWheels=t>30.5?1:0, gSensor=t>38.5?1:0, gInk=t>53.5?1:0; // gated: nothing before its story beat
 const mathsGlow=t>24&&t<30.5?.9:.08;
 const sensorOn=t>39&&t<47.5;
 const alarm=t>53.8&&t<62?(Math.sin(t*9)>0?1.6:.2):0;
 // cash journey along connected path: cassette -> picker -> vertical chute -> belt/rollers -> sensor -> presenter
 const journey=(a:number,b:number)=>seg(t,a,b);
 const n1=journey(32.5,38), n2=journey(39.5,46.5), n3=journey(47.5,52.5);
 const pathPos=(u:number):[number,number,number]=>{
   if(u<.3)return[-1.35,3.75+2.03*(u/.3),.55];                       // up the chute
   if(u<.85)return[-1.35+2.9*((u-.3)/.55),5.74,.62];                  // along belt under rollers, through sensor
   return[1.55,5.85+0.85*((u-.85)/.15),.62+1.3*((u-.85)/.15)];};       // presenter lift to slot
 const rejectPos=(u:number):[number,number,number]=>{
   if(u<.62)return pathPos(u/.62*.72);                                 // chute+belt to sensor/diverter
   const v=(u-.62)/.38;return[1.5+0.5*v,5.74-0.62*v*v,.62+0.3*v];};   // diverter chute down into reject bin
 const cashEarly=seg(t,1.55,2.75)*(1-seg(t,3.9,4.7));                  // cash comes out right after ENTER ('cash comes out in 10 seconds'), hand takes it
 const cashOut=Math.max(cashEarly,seg(t,65.8,68.5));                    // + final hero cash
 const screenText=t<7?['₹ 2000','PRESS ENTER']:t<62?['₹ 2000','= 4 × ₹500']:['TAKE CASH','THANK YOU'];

 return <>
  <ambientLight intensity={1.15}/>
  <directionalLight position={[-8,16,14]} intensity={2.2} castShadow shadow-mapSize={[1024,1024]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={18} shadow-camera-bottom={-4}/>
  <pointLight position={[0,11.5,7]} intensity={60} distance={34} color="#ffe9c4"/>
  <pointLight position={[0,6,8]} intensity={30} distance={22} color="#fff3da"/>

  {/* ===== BANK INTERIOR HALL (ATM is inside the bank) ===== */}
  <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.02,4]} receiveShadow><planeGeometry args={[46,34]}/><meshStandardMaterial color="#cfc4ae" roughness={.9}/></mesh>
  {[-12,-8,-4,0,4,8,12].map(x=><Box key={'fx'+x} p={[x,.005,4]} s={[.09,.02,30]} c="#a89a7e"/>)}
  {[-4,0,4,8].map(z=><Box key={'fz'+z} p={[0,.005,z]} s={[30,.02,.09]} c="#a89a7e"/>)}
  <Box p={[0,6.8,-3.6]} s={[30,13.6,.6]} c="#e9dfc9"/>                       {/* back wall */}
  <Box p={[-11,6.8,4]} s={[.6,13.6,22]} c="#ded2ba"/>                        {/* side walls */}
  <Box p={[11,6.8,4]} s={[.6,13.6,22]} c="#ded2ba"/>
  <Box p={[0,13.7,4]} s={[30,.5,24]} c="#f2ead8"/>                           {/* ceiling */}
  {[-6,0,6].map(x=><Box key={'cl'+x} p={[x,13.4,3]} s={[4.4,.14,1.6]} c="#fff6dd" e={1.1}/>)} {/* ceiling lights */}
  {[-7.6,7.6].map(x=><group key={'win'+x}>
    <Box p={[x,8.6,-3.26]} s={[3.4,4.6,.14]} c="#bfe0f0" e={.3}/>
    {[7.2,8.2,9.2,10.2].map(y=><Box key={y} p={[x,y,-3.16]} s={[3.4,.12,.06]} c="#8fa5b2"/>)}
  </group>)}
  {/* bank counter left, waiting chairs right, pillars, queue posts, plant */}
  <group position={[-6.7,0,-1.6]}>
    <Box p={[0,1.5,0]} s={[5.6,3,1.7]} c="#7a5a3a"/>
    <Box p={[0,3.1,0]} s={[5.9,.24,2]} c="#3d2c1c"/>
    {[-1.8,0,1.8].map(x=><Box key={x} p={[x,3.9,-.4]} s={[1.1,1.4,.1]} c="#bfe0f0" e={.25}/>)}
  </group>
  {[5.9,7.7].map(x=><group key={'ch'+x} position={[x,0,-1.2]}>
    <Box p={[0,1.15,0]} s={[1.5,.18,1.4]} c="#2e6ea8"/>
    <Box p={[0,2.2,-.62]} s={[1.5,2,.16]} c="#2e6ea8"/>
    {[-.6,.6].map(dx=>[-.5,.5].map(dz=><Cyl key={dx+'_'+dz} p={[dx,.55,dz]} rad={.07} h={1.1} c="#5b6672"/>))}
  </group>)}
  {[-5.6,5.6].map(x=><group key={'pil'+x}>
    <Box p={[x,6.8,2.6]} s={[1.1,13.6,1.1]} c="#e2d6bd"/>
    <Box p={[x,12.9,2.6]} s={[1.5,.7,1.5]} c="#c9b992"/>
    <Box p={[x,.45,2.6]} s={[1.5,.9,1.5]} c="#c9b992"/>
  </group>)}
  {[-6.6,-4.9,4.9,6.6].map(x=><group key={'q'+x} position={[x,0,6.6]}>
    <Cyl p={[0,1.1,0]} rad={.09} h={2.2} c="#8a94a0"/>
    <Sph p={[0,2.25,0]} rad={.17} c="#c8d2da"/>
    <Cyl p={[0,.09,0]} rad={.42} h={.18} c="#5b6672"/>
  </group>)}
  <Wire a={[-6.6,2.05,6.6]} b={[-5.75,1.8,6.6]} c="#8c2f39" rad={.07}/>
  <Wire a={[-5.75,1.8,6.6]} b={[-4.9,2.05,6.6]} c="#8c2f39" rad={.07}/>
  <Wire a={[4.9,2.05,6.6]} b={[5.75,1.8,6.6]} c="#8c2f39" rad={.07}/>
  <Wire a={[5.75,1.8,6.6]} b={[6.6,2.05,6.6]} c="#8c2f39" rad={.07}/>
  <group position={[6.4,0,4.2]}>
    <Cyl p={[0,.55,0]} rad={.55} h= {1.1} c="#a85f36"/>
    {[0,1,2,3,4,5].map(k=>{const a=k*Math.PI/3;
      return <Sph key={k} p={[Math.cos(a)*.5,1.85+((k*37)%40)/60,Math.sin(a)*.5]} rad={.48} c="#3e7d44"/>;})}
  </group>

  {/* ===== ATM BODY ===== */}
  <Box p={[-3.05,5.1,-.6]} s={[.35,10.2,3]} c="#2e6ea8" m={.35}/>
  <Box p={[3.05,5.1,-.6]} s={[.35,10.2,3]} c="#2e6ea8" m={.35}/>
  <Box p={[0,10.35,0]} s={[6.45,.4,4.2]} c="#245a8c" m={.35}/>
  <Box p={[0,.2,0]} s={[6.45,.4,4.4]} c="#1d3d5c" m={.35}/>
  <Box p={[0,5.1,-2.05]} s={[6.1,10.2,.3]} c="#cfd8de"/>
  <Box p={[-3.05,5.1,1.45]} s={[.35,10.2,1.25]} c="#2e6ea8" m={.35}/>
  <Box p={[3.05,5.1,1.45]} s={[.35,10.2,1.25]} c="#2e6ea8" m={.35}/>
  {/* left front panel: screen + numbered keypad + card slot */}
  <group position={[-3.1,0,2.02]} rotation={[0,-open*2.72,0]}><group position={[3.1,0,-2.02]}>
    <Box p={[-1.55,5.1,2.02]} s={[3.1,10.2,.28]} c="#3a83c4" m={.35}/>
    <Box p={[-1.55,8.55,2.2]} s={[2.5,1.9,.12]} c="#0c2233" e={.25}/>
    <Plaque p={[-1.55,8.55,2.28]} s={[2.34,1.7]} text={screenText[0]} sub={screenText[1]} bg="#0e4d7a" fg="#bffbff"/>
    {/* keypad plate: every key seated flush in its own socket on one plate */}
    <Box p={[-1.225,5.97,2.17]} s={[2.55,2.15,.06]} c="#1d4e79" m={.4}/>
    {['1','2','3','4','5','6','7','8','9','*','0','#'].map((d,i)=>{const col=i%3,row=Math.floor(i/3);
      const kx=-2.15+col*.62,ky=6.75-row*.52;
      return <group key={d}>
        <Box p={[kx,ky,2.2]} s={[.56,.46,.05]} c="#10222f"/>
        <Box p={[kx,ky,2.22]} s={[.48,.38,.1]} c="#dfe9f0" e={.05}/>
        <Plaque p={[kx,ky,2.28]} s={[.34,.3]} text={d} bg="#dfe9f0" fg="#17304a"/>
      </group>;})}
    {/* CANCEL / CLEAR / ENTER: same column, same size, same row grid as numeric keys.
        ENTER centre x=-.32 (right edge -.06, inside left panel), row y=5.71 aligned with 7-8-9.
        Plaque centred exactly on the key body; key depresses .02 into its socket when pressed. */}
    {[{y:6.75,text:'CANCEL',bg:'#e2543e',fg:'#ffffff'},
      {y:6.23,text:'CLEAR',bg:'#f4c542',fg:'#17304a'},
      {y:5.71,text:'ENTER',bg:'#39d353',fg:'#0c3316'}].map(({y,text,bg,fg})=>{
      const kz=text==='ENTER'&&press?2.2:2.22;
      return <group key={text}>
        <Box p={[-.32,y,2.2]} s={[.6,.46,.05]} c="#10222f"/>
        <Box p={[-.32,y,kz]} s={[.52,.38,.1]} c={bg} e={text==='ENTER'?(press?1.1:.25):0}/>
        <Plaque p={[-.32,y,kz+.06]} s={[.48,.3]} text={text} bg={bg} fg={fg}/>
      </group>;})}
    {/* blank filler key completing the function column (no missing-key gap below ENTER) */}
    <Box p={[-.32,5.19,2.2]} s={[.6,.46,.05]} c="#10222f"/>
    <Box p={[-.32,5.19,2.22]} s={[.52,.38,.1]} c="#2a5d8f"/>
    <Box p={[-1.55,4.35,2.2]} s={[2.3,.34,.12]} c="#10222f"/>
    <Box p={[-.62,4.35,2.24]} s={[.14,.14,.06]} c="#2eff7a" e={1.2}/>
  </group></group>
  {/* inserted card (vertical, returned before panels open) + pressing hand: fingertip ON ENTER */}
  {t<2.1&&<>
    <Box p={[-1.85,4.58,2.3]} s={[.78,.82,.05]} c="#f4c542"/>
    <Box p={[-1.85,4.82,2.34]} s={[.78,.16,.02]} c="#17304a"/>
    <Sph p={[.18,5.42,3.05]} rad={.4} c="#c68863" s={[1,.6,1.2]}/>
    <Cyl p={[-.06,5.56,2.66]} r={[Math.PI/2,0,.35]} rad={.105} h={.78} c="#c68863"/>
    {/* fingertip pressed on the front face of ENTER (lower-right, text stays readable) */}
    <Sph p={[-.15,5.6,2.31]} rad={.115} c="#d69a72"/>
    {[-.08,.16,.4].map(x=><Sph key={x} p={[x,5.26,2.86]} rad={.13} c="#c68863"/>)}
    <Wire a={[.25,5.34,3.1]} b={[1.0,3.9,3.1]} c="#7a4a2b" rad={.34}/>
  </>}
  {/* right front panel: ATM sign + cash slot (cash only at final beat) */}
  <group position={[3.1,0,2.02]} rotation={[0,open*2.72,0]}><group position={[-3.1,0,-2.02]}>
    <Box p={[1.55,5.1,2.02]} s={[3.1,10.2,.28]} c="#357bb8" m={.35}/>
    <Plaque p={[1.55,9.2,2.18]} s={[2.5,1.1]} text="ATM" bg="#123a6e" fg="#ffffff"/>
    <Box p={[1.55,6.85,2.2]} s={[2.5,.5,.14]} c="#10222f"/>
    {cashOut>0&&<group position={[1.55,6.62,1.7+cashOut*.95]}>
      {[0,.1,.2,.3].map((dy,i)=><Note key={i} p={[0,dy,0]} den="500" c="#9fd49a" r={[.35,0,0]}/>)}
    </group>}
  </group></group>
  {t>2.5&&t<5.0&&<>
    <Sph p={[1.55,6.38,3.15]} rad={.42} c="#c68863" s={[1.15,.55,1.2]}/>
    {[-.3,-.1,.1,.3].map(x=><Cyl key={x} p={[1.55+x,6.52,2.82]} r={[Math.PI/2.15,0,0]} rad={.095} h={.62} c="#c68863"/>)}
    <Wire a={[1.75,6.25,3.2]} b={[2.55,4.7,3.2]} c="#7a4a2b" rad={.34}/>
  </>}
  {t>64&&<>
    <Sph p={[1.55,6.38,3.15]} rad={.42} c="#c68863" s={[1.15,.55,1.2]}/>
    {[-.3,-.1,.1,.3].map(x=><Cyl key={x} p={[1.55+x,6.52,2.82]} r={[Math.PI/2.15,0,0]} rad={.095} h={.62} c="#c68863"/>)}
    <Wire a={[1.75,6.25,3.2]} b={[2.55,4.7,3.2]} c="#7a4a2b" rad={.34}/>
  </>}
  {alarm>0&&<mesh position={[0,10.85,1.2]}><sphereGeometry args={[.3,16,12]}/>
    <meshStandardMaterial color="#ff3b30" emissive="#ff3b30" emissiveIntensity={alarm}/></mesh>}

  {/* ===== PROCESSOR PCB (revealed at maths beat) with wires to everything ===== */}
  <group scale={gChip*.72} position={[-.35,8.45,.45]}>
    <Box p={[0,0,-.1]} s={[3.0,1.6,.16]} c="#14532d" e={mathsGlow*.25}/>
    <Box p={[-.75,0,.06]} s={[.92,.92,.16]} c="#1c2733" e={mathsGlow}/>
    {[-1.25,-.85,-.45,-.05].map(x=><Box key={'pt'+x} p={[x,.68,.02]} s={[.11,.3,.08]} c="#f4c542" e={mathsGlow}/>)}
    {[-1.25,-.85,-.45,-.05].map(x=><Box key={'pb'+x} p={[x,-.68,.02]} s={[.11,.3,.08]} c="#f4c542" e={mathsGlow}/>)}
    <Box p={[.82,.05,.0]} s={[1.35,1.0,.12]} c="#22262c"/>                    {/* display bezel bolted to board */}
    <Plaque p={[.82,.05,.08]} s={[1.26,.9]} text={t<23?'READY':t<31?'2000':'DISPENSE'} sub={t<23?'ATM BRAIN':t<31?'4×₹500 + 0×₹200':'COUNT • CHECK'} bg="#fff7d6" fg="#17351f"/>
    <Wire a={[-.28,.3,.1]} b={[.14,.3,.1]} c="#f4c542" rad={.03}/>
    {[-1.32,1.32].map(x=>[-.62,.62].map(y=><Cyl key={x+'_'+y} p={[x,y,.02]} r={[Math.PI/2,0,0]} rad={.07} h={.1} c="#c8d2da"/>))}
  </group>
  {gChip>.5&&<>
    {[-1.3,.6].map(x=>[-.45,.45].map(y=><Box key={'so'+x+y} p={[x,8.45+y,-.35]} s={[.16,.16,1.5]} c="#8a94a0"/>))}
    {[-1.3,.6].map(x=>[-.45,.45].map(y=><Box key={'mp'+x+y} p={[x,8.45+y,-1.88]} s={[.3,.3,.08]} c="#5b6672" m={.5}/>))}
    <Box p={[-2.68,6.9,.9]} s={[.42,1.1,1.1]} c="#39434e" m={.5}/>            {/* card reader module */}
    <Box p={[-2.92,6.9,.9]} s={[.1,1.3,1.3]} c="#2c353f" m={.5}/>             {/* mount plate on side wall */}
    {[-.45,.45].map(dy=>[-.45,.45].map(dz=><Cyl key={dy+'_'+dz} p={[-2.86,6.9+dy,.9+dz]} r={[0,0,Math.PI/2]} rad={.06} h={.12} c="#c8d2da"/>))}
    <Plaque p={[-2.45,6.9,.9]} s={[.8,.4]} text="CARD" bg="#39434e" fg="#ffffff" r={[0,Math.PI/2,0]}/>
    <Box p={[-1.35,3.95,1.28]} s={[.55,.4,.3]} c="#39434e" m={.5}/>          {/* picker motor */}
    <Box p={[-1.35,3.7,1.28]} s={[.7,.12,.45]} c="#5b6672" m={.5}/>           {/* picker motor bracket */}
    {/* wires routed around parts: orthogonal runs with plugs */}
    <Box p={[-1.55,8.5,.85]} s={[.22,.22,.22]} c="#22262c"/>
    <Box p={[1.55,8.6,.85]} s={[.22,.22,.22]} c="#22262c"/>
    <Box p={[-.9,7.62,1.05]} s={[.2,.24,.6]} c="#22262c"/>
    <Wire a={[-1.5,8.5,.85]} b={[-2.68,8.5,.9]} c="#e2543e"/><Wire a={[-2.68,8.5,.9]} b={[-2.68,7.48,.9]} c="#e2543e"/>
    <Wire a={[-.9,7.58,1.28]} b={[-.9,7.2,1.28]} c="#f4c542"/><Wire a={[-.9,7.2,1.28]} b={[-2.5,7.2,1.28]} c="#f4c542"/>
    <Wire a={[-2.5,7.2,1.28]} b={[-2.5,4.15,1.28]} c="#f4c542"/><Wire a={[-2.5,4.15,1.28]} b={[-1.66,4.15,1.28]} c="#f4c542"/>
    {gWheels>0&&<><Wire a={[1.5,8.6,.85]} b={[2.55,8.6,.9]} c="#3e9be2"/><Wire a={[2.55,8.6,.9]} b={[2.55,6.52,.9]} c="#3e9be2"/></>}
    {gSensor>0&&<Wire a={[1.0,7.58,.85]} b={[1.0,7.42,.85]} c="#e2543e"/>}
    {[[-2.68,7.48,.9],[-1.66,4.15,1.28],[2.55,6.52,.9],[1.0,7.42,.85]].map((q,i)=>
      <Box key={'plug'+i} p={q as [number,number,number]} s={[.2,.2,.2]} c="#22262c"/>)}
  </>}
  {/* ===== CASH PATH: picker + vertical chute + belt/rollers + presenter ===== */}
  <group scale={gWheels} position={[0,5.78,.55]}>
    <Box p={[.1,-.22,0]} s={[5.4,.16,1.3]} c="#39434e"/>                     {/* belt bed */}
    <Box p={[.1,-.11,.07]} s={[5.4,.07,1.05]} c="#23272c"/>                  {/* belt surface note rides on */}
    <Box p={[.1,-.1,-.68]} s={[5.4,.5,.12]} c="#5b6672" m={.5}/>             {/* back rail */}
    <Box p={[.1,-.24,.72]} s={[5.4,.2,.1]} c="#5b6672" m={.5}/>              {/* low front guide: note stays visible */}
    {[-2.2,-1.2,-.2,.8,1.8].map(x=><group key={x} position={[x,.27,0]}>
       <Cyl p={[0,0,0]} r={[Math.PI/2,0,0]} rad={.28} h={1.15} c="#3a4149"/>
       <Cyl p={[0,0,0]} r={[Math.PI/2,0,0]} rad={.09} h={1.5} c="#9aa5ae"/>  {/* axle into both rails */}
       <group rotation={[0,0,-wheelSpin]}>{[0,1,2,3].map(k=>{const a=k*Math.PI/2;
         return <Box key={k} p={[Math.cos(a)*.21,Math.sin(a)*.21,.72]} s={[.07,.07,.06]} c="#c8d2da"/>;})}</group>
     </group>)}
    {[-2.4,2.4].map(x=>[-.55,.55].map(z=><Box key={'leg'+x+z} p={[x,-.47,z]} s={[.18,.5,.18]} c="#5b6672" m={.5}/>))} {/* legs bed -> safe roof */}
    <Box p={[2.55,-.35,0]} s={[1.0,.16,1.3]} c="#46525e" m={.5}/>            {/* motor mount plate */}
    <Cyl p={[2.55,.27,0]} r={[Math.PI/2,0,0]} rad={.42} h={.8} c="#b3543e"/> {/* transport motor */}
    <Cyl p={[2.55,.27,.68]} r={[Math.PI/2,0,0]} rad={.3} h={.1} c="#39434e"/>
    <Cyl p={[1.8,.27,.68]} r={[Math.PI/2,0,0]} rad={.3} h={.1} c="#39434e"/>
    <Wire a={[2.55,.57,.68]} b={[1.8,.57,.68]} c="#22262c" rad={.05}/>       {/* drive belt top run */}
    <Wire a={[2.55,-.03,.68]} b={[1.8,-.03,.68]} c="#22262c" rad={.05}/>     {/* drive belt bottom run */}
    <Box p={[1.95,.75,0]} s={[1.15,.14,1.3]} c="#46525e" m={.5}/>               {/* presenter hood to slot */}
    {[1.45,2.45].map(x=>[-.55,.55].map(z=><Box key={'hood'+x+z} p={[x,.35,z]} s={[.14,.75,.14]} c="#5b6672" m={.5}/>))} {/* hood support posts to rails */}
  </group>
  {/* vertical chute from cassette to belt (guide rails + clear panels) */}
  <group scale={gWheels}>
    {[-2.28,-.42].map(x=><Box key={x} p={[x,4.75,.55]} s={[.12,2.2,1.15]} c="#5b6672" m={.5}/>)}
    <Box p={[-1.35,4.75,1.16]} s={[1.95,2.2,.05]} c="#bfe0f0" o={.28}/>
    <Box p={[-1.35,4.75,-.06]} s={[1.95,2.2,.05]} c="#bfe0f0" o={.28}/>
    {[-2.28,-.42].map(x=><Box key={'br'+x} p={[x,4.72,1.28]} s={[.3,.3,.3]} c="#39434e" m={.5}/>)} {/* chute brackets */}
    {[-1.75,-.95].map(x=><group key={'pick'+x} position={[x,3.72,.55]}>
       <Cyl p={[0,0,0]} r={[Math.PI/2,0,0]} rad={.3} h={.7} c="#23272c"/>     {/* picker wheels on cassette top */}
       <Cyl p={[0,0,0]} r={[Math.PI/2,0,0]} rad={.08} h={1.3} c="#9aa5ae"/>
     </group>)}
  </group>
  {gWheels>0&&<group>
    <Box p={[-1.35,4.75,1.22]} s={[.1,2.1,.05]} c="#ffd23e" e={1.2}/>
    <Box p={[.1,5.68,1.28]} s={[4.9,.07,.05]} c="#ffd23e" e={1.2}/>
    <Box p={[1.85,6.25,1.28]} s={[.14,1.0,.06]} c="#ffd23e" e={1.2} r={[0,0,-.5]}/>
    {[-1.35,-.2,.8].map(x=><Box key={'arr'+x} p={[x,5.68,1.34]} s={[.18,.18,.05]} c="#ff9f1c" e={1.4} r={[0,0,Math.PI/4]}/>)}
  </group>}
  {/* travelling notes on the connected path */}
  {n1>0&&n1<1&&<Note p={pathPos(n1)} den="500" c="#9fd49a"/>}
  {n3>0&&n3<1&&<Note p={pathPos(n3)} den="500" c="#9fd49a"/>}
  {n2>0&&n2<1&&<><Note p={rejectPos(n2)} den="500" c="#9fd49a"/>
                 <Note p={[rejectPos(n2)[0]+.06,rejectPos(n2)[1]-.07,rejectPos(n2)[2]]} den="500" c="#8fc48a"/></>}

  {/* ===== SENSOR + REJECT (revealed at sensor beat) ===== */}
  <group scale={gSensor}>
    <Box p={[1.0,6.35,-.12]} s={[.24,1.55,.24]} c="#5b6672" m={.5}/>
    <Box p={[1.0,6.35,1.22]} s={[.24,1.55,.24]} c="#5b6672" m={.5}/>
    <Box p={[1.0,5.62,-.12]} s={[.5,.14,.5]} c="#39434e" m={.5}/>             {/* post base plates on belt rails */}
    <Box p={[1.0,5.62,1.22]} s={[.5,.14,.5]} c="#39434e" m={.5}/>
    <Box p={[1.0,7.18,.55]} s={[.55,.42,1.6]} c="#39434e" m={.5}/>            {/* sensor housing */}
    <Cyl p={[1.0,6.92,.55]} rad={.16} h={.2} c="#ff3b30" e={sensorOn?1.6:.25}/>
    {sensorOn&&<><mesh position={[1.0,6.32,.6]}><coneGeometry args={[.68,1.18,20,1,true]}/>
      <meshBasicMaterial color="#ff3524" transparent opacity={.68} side={THREE.DoubleSide}/></mesh><Cyl p={[1.0,6.35,.6]} rad={.09} h={1.15} c="#ff3524" e={1.6}/></>}
    {/* diverter: hinge post bolted to rail, flap end AT hinge, guide chute to bin */}
    <Box p={[1.62,5.62,1.22]} s={[.44,.14,.44]} c="#39434e" m={.5}/>
    <Cyl p={[1.62,5.95,1.22]} rad={.09} h={.8} c="#39434e"/>
    <Cyl p={[1.62,6.18,.95]} r={[Math.PI/2,0,0]} rad={.11} h={.95} c="#8a94a0"/>
    <Box p={[2.02,5.92,.95]} s={[.95,.09,.5]} c="#c47a1e" r={[0,0,-.38]}/>
    <Box p={[2.0,4.58,.9]} s={[1.35,.14,1.15]} c="#5b6672" m={.5}/>           {/* bin shelf */}
    {[-.5,.5].map(dx=><Box key={'shb'+dx} p={[2.0+dx,4.32,.9]} s={[.14,.4,.9]} c="#5b6672" m={.5}/>)} {/* shelf brackets to safe roof */}
    <Box p={[2.0,4.72,.9]} s={[1.25,.14,1.05]} c="#8a4b2a"/>                 {/* reject bin inside machine */}
    <Box p={[1.42,5.16,.9]} s={[.12,1.0,1.05]} c="#a85f36"/>
    <Box p={[2.58,5.16,.9]} s={[.12,1.0,1.05]} c="#a85f36"/>
    <Box p={[2.0,5.16,.4]} s={[1.25,1.0,.12]} c="#a85f36"/>
    <Box p={[2.0,5.16,1.4]} s={[1.25,1.0,.12]} c="#a85f36"/>
    {t>38.8&&<Plaque p={[2.0,5.16,1.47]} s={[1.1,.55]} text="REJECT" bg="#7a2d12" fg="#ffffff"/>}
    {t>42&&t<47.5&&<group>
              <Note p={[1.0,5.76,.95]} den="500" c="#9fd49a"/>
              <Note p={[1.06,5.68,.95]} den="500" c="#8fc48a"/>
              <Note p={[2.0,5.34,.9]} den="500" c="#9fd49a" r={[0,.2,-.18]}/></group>}
    {n2>=1&&<group>
              <Note p={[2.0,4.92,.9]} den="500" c="#9fd49a" r={[0,.25,0]}/>
              <Note p={[2.04,4.84,.88]} den="500" c="#8fc48a" r={[0,-.18,0]}/></group>}
  </group>

  {/* ===== STEEL SAFE ===== */}
  <Box p={[-2.72,2.55,0]} s={[.42,4.5,3.4]} c="#6b7682" m={.65}/>
  <Box p={[2.72,2.55,0]} s={[.42,4.5,3.4]} c="#6b7682" m={.65}/>
  <Box p={[1.15,4.85,0]} s={[3.55,.42,3.4]} c="#79838f" m={.65}/><Box p={[-2.62,4.85,0]} s={[.62,.42,3.4]} c="#79838f" m={.65}/>
  <Box p={[0,.52,0]} s={[5.85,.42,3.4]} c="#5d6672" m={.65}/>
  <Box p={[0,2.55,-1.62]} s={[5.85,4.5,.35]} c="#525c66" m={.65}/>
  {/* safe door: hinges + wheel + label; x-ray transparent during ink beat so lock+ink both read */}
  <group position={[-2.75,0,1.45]} rotation={[0,-safeDoor*2.72,0]}>
    <Box p={[2.75,2.55,0]} s={[5.5,4.3,.34]} c="#87919c" m={.7}/>
    {[1.2,2.55,3.9].map(y=><Cyl key={y} p={[0,y,0]} rad={.16} h={.7} c="#39434e"/>)}
    {<><Cyl p={[4.65,2.55,.27]} r={[Math.PI/2,0,0]} rad={.62} h={.22} c="#39434e"/>
    {[0,1,2,3,4,5].map(k=>{const a=k*Math.PI/3;
      return <Cyl key={k} p={[4.65+Math.cos(a)*.85,2.55+Math.sin(a)*.85,.27]} r={[Math.PI/2,0,0]} rad={.09} h={.2} c="#39434e"/>;})}
    <Plaque p={[1.45,3.7,.19]} s={[2.2,.95]} text="STEEL SAFE" bg="#39434e" fg="#ffd23e"/></>}
    {[1.3,2.55,3.8].map(y=><Box key={'recv'+y} p={[5.42,y,0]} s={[.22,.5,.5]} c="#39434e" m={.6}/>)}
  </group>
  {lock>0&&<group>
    {/* lock bar slides in across BOTH cash boxes, ends bolt into safe side walls */}
    <Box p={[-2.6+2.6*lock,1.95,1.42]} s={[5.2,.34,.2]} c="#ffd23e" e={.55} m={.6}/>
    <Box p={[-2.6+2.6*lock,1.95,1.42]} s={[5.2,.12,.26]} c="#39434e" m={.6}/>
    {[-1.35,1.35].map(x=><Box key={'clamp'+x} p={[x-2.6+2.6*lock,1.95,1.42]} s={[.5,.62,.3]} c="#39434e" m={.6}/>)}
    {[-2.72,2.72].map(x=><Box key={'recv2'+x} p={[x,1.95,1.42]} s={[.36,.6,.5]} c="#39434e" m={.6}/>)}
  </group>}
  {/* alarm beacon mounted on safe roof front */}
  {t>53.8&&t<62&&<><Box p={[-2.42,5.18,1.5]} s={[.5,.16,.5]} c="#39434e" m={.5}/>
  <mesh position={[-2.42,5.48,1.5]}><sphereGeometry args={[.26,16,12]}/>
    <meshStandardMaterial color="#ff3b30" emissive="#ff3b30" emissiveIntensity={alarm}/></mesh></>}

  {/* ===== CASSETTES: closed frames, spring plate, consistent colours ===== */}
  {[{x:-1.35,den:'500',c:'#9fd49a',hot:(t>15.5&&t<19)||(t>24&&t<31)},
    {x:1.35,den:'200',c:'#f2c879',hot:t>17.5&&t<21}].map(({x,den,c,hot})=>(
   <group key={den} position={[x,0,.55]}>
    <Box p={[0,.95,0]} s={[2.25,.18,1.5]} c="#2f3a44" m={.5}/>
    {[-.8,.8].map(dx=><Box key={'rail'+dx} p={[dx,.8,0]} s={[.16,.14,1.7]} c="#8a94a0" m={.6}/>)} {/* cassette slide rails on safe floor */}
    <Box p={[-1.06,2.15,0]} s={[.14,2.55,1.5]} c="#46525e" m={.5}/>
    <Box p={[1.06,2.15,0]} s={[.14,2.55,1.5]} c="#46525e" m={.5}/>
    <Box p={[0,2.15,-.72]} s={[2.25,2.55,.12]} c="#39434e" m={.5}/>
    <Box p={[0,3.48,-.25]} s={[2.25,.14,.95]} c="#2f3a44" m={.5}/>            {/* lid (front open for picker) */}
    <Box p={[0,1.22,0]} s={[1.95,.12,1.25]} c="#8a94a0" m={.6}/>             {/* spring plate */}
    {Array.from({length:18},(_,i)=><Note key={i} p={[0,1.42+i*.072,.02]} den={den} c={c} stain={i>=7?stain:0}/>)}
    <Box p={[0,2.82,.02]} s={[1.9,.09,1.2]} c="#5b6672" m={.6}/>              {/* follower plate pressing stack */}
    {[-.75,.75].map(dx=><Cyl key={'spr'+dx} p={[dx,3.14,.02]} rad={.07} h={.55} c="#9aa5ae"/>)}
    {stain>0&&<Box p={[0,2.9,.02]} s={[1.85,.08,1.15]} c="#101c66" o={stain*.95}/>}
    {stain>0&&<Box p={[0,2.35,.76]} s={[1.75,1.15,.05]} c="#101c66" o={stain*.92}/>} {/* ink pool: notes destroyed */}
    <Box p={[0,3.18,.72]} s={[2.25,.62,.09]} c="#2f3a44" m={.5}/>             {/* label plate bolted across cassette front */}
    <Plaque p={[0,3.18,.78]} s={[1.5,.52]} text={'₹'+den} bg="#17351f" fg="#ffffff"/>
    {hot&&<Box p={[0,3.18,.7]} s={[2.32,.7,.04]} c="#ffd23e" e={.9} o={.28}/>}
   </group>))}

  {/* ===== INK SYSTEM (revealed at attack beat): tank + pipes + nozzles ===== */}
  <group scale={gInk}>
    <Cyl p={[0,4.5,.55]} r={[0,0,Math.PI/2]} rad={.3} h={3.6} c="#14206e" e={stain*.5}/>
    {[-1.5,0,1.5].map(x=><Box key={'strap'+x} p={[x,4.72,.55]} s={[.16,.5,.72]} c="#39434e" m={.5}/>)} {/* tank straps to safe roof */}
    {t>53.8&&<><Box p={[.95,4.5,.84]} s={[1.05,.44,.06]} c="#0d1548"/><Plaque p={[.95,4.5,.89]} s={[1.0,.4]} text="INK" bg="#14206e" fg="#ffffff"/></>}
    {[-1.35,1.35].map(x=><group key={'ink'+x}>
      <Wire a={[x,4.42,.55]} b={[x,4.42,1.0]} c="#14206e" rad={.07}/>
      <Wire a={[x,4.42,1.0]} b={[x,4.08,1.0]} c="#14206e" rad={.07}/>
      <Cyl p={[x,3.98,1.0]} rad={.16} h={.28} c="#0d1548"/>
      {t>57.44&&t<61.7&&<mesh position={[x,3.45,.55]}><coneGeometry args={[.85,1.1,18,1,true]}/>
        <meshBasicMaterial color="#1b2a8f" transparent opacity={.55} side={THREE.DoubleSide}/></mesh>}
    </group>)}
    {t>57.44&&t<61.7&&Array.from({length:34},(_,i)=>{const side=i%2?-1.35:1.35,a=((i*137)%100)/100-.5,sp=seg(t,57.44,58.3);
      return <mesh key={i} position={[side+a*1.3,3.85-sp*.85,.85+(((i*53)%40)/100-.2)]}>
       <sphereGeometry args={[.12,10,8]}/><meshStandardMaterial color="#1b2a8f" emissive="#1b2a8f" emissiveIntensity={.7}/></mesh>;})}
  </group>
 </>;
};

export const AtmFull:React.FC=()=>(
 <AbsoluteFill style={{background:'linear-gradient(#e9dfc9,#f6efdd)'}}>
  <ThreeCanvas width={720} height={1280} shadows gl={{antialias:false}} camera={{fov:52,near:.1,far:200,position:[-6.5,4.6,15.5]}} onCreated={({gl})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.12}}>
   <Scene/>
  </ThreeCanvas>
  <Audio src={staticFile('atm-narration.mp3')}/>
  <Audio src={staticFile('lift-music.wav')} volume={0.3} loop/>
 </AbsoluteFill>);
