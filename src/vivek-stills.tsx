import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {clone as skeletonClone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {EffectComposer, Bloom, Vignette} from '@react-three/postprocessing';

const FILES=['building-type-n.glb','building-type-a.glb','building-type-b.glb','building-type-d.glb','building-type-e.glb','building-type-q.glb','building-type-t.glb','road-straight.glb','road-crossing.glb','light-curved.glb','tree-large.glb','tree-small.glb','tree_oak.glb','tree_pineDefaultA.glb','grass_large.glb','flower_redA.glb','flower_yellowA.glb','fence.glb','planter.glb','sedan.glb','character-male-a.glb','loungeSofa.glb','rugRectangle.glb','cabinetTelevision.glb','televisionModern.glb','desk.glb','laptop.glb','chairDesk.glb','bookcaseOpen.glb','books.glb','bedSingle.glb','bedDouble.glb','sideTableDrawers.glb','lampRoundTable.glb','lampRoundFloor.glb','pottedPlant.glb','kitchenFridge.glb','kitchenCabinet.glb','kitchenSink.glb','loungeChair.glb','tableCoffee.glb','bathtub.glb','bathroomSink.glb','doorwayOpen.glb','building-skyscraper-a.glb','building-a.glb','detail-awning-wide.glb','van.glb','taxi.glb','suv.glb','train-tram-modern.glb','track.glb'];
type Assets={models:Record<string,THREE.Object3D>;grass:THREE.Texture;env:THREE.Texture;heroAnims:THREE.AnimationClip[]};
type View='home'|'street'|'character'|'homeInterior'|'hotel'|'vehicle';

function prep(src:THREE.Object3D,target:number,mode:'height'|'footprint'='height'){
 const o=skeletonClone(src);const b=new THREE.Box3().setFromObject(o);const s=b.getSize(new THREE.Vector3());const c=b.getCenter(new THREE.Vector3());
 o.position.set(-c.x,-b.min.y,-c.z);const g=new THREE.Group();g.add(o);
 g.scale.setScalar(target/(mode==='height'?s.y:Math.max(s.x,s.z)));
 g.traverse((x:any)=>{if(x.isMesh){x.castShadow=true;x.receiveShadow=true}});
 const outer=new THREE.Group();outer.add(g);return outer;
}
const P:React.FC<{o:THREE.Object3D;p:[number,number,number];r?:number;s?:number|[number,number,number]}>=({o,p,r=0,s=1})=><primitive object={o} position={p} rotation={[0,r,0]} scale={s}/>;

const Football:React.FC<{p:[number,number,number]}>=({p})=><group position={p}>
 <mesh castShadow><sphereGeometry args={[.24,28,20]}/><meshStandardMaterial color="#ffffff" roughness={.55}/></mesh>
 {[0,1.25,2.5,3.75,5].map((a,i)=><mesh key={i} position={[Math.sin(a)*.19,Math.cos(a*1.7)*.12,Math.cos(a)*.19]}><sphereGeometry args={[.065,12,8]}/><meshStandardMaterial color="#20242a" roughness={.6}/></mesh>)}
</group>;
const Volleyball:React.FC<{p:[number,number,number]}>=({p})=><group position={p}>
 <mesh castShadow><sphereGeometry args={[.23,28,20]}/><meshStandardMaterial color="#ffffff" roughness={.5}/></mesh>
 <mesh rotation={[0,0,.7]}><torusGeometry args={[.225,.035,10,36]}/><meshStandardMaterial color="#2477c9" roughness={.5}/></mesh>
 <mesh rotation={[1.1,.4,0]}><torusGeometry args={[.225,.035,10,36]}/><meshStandardMaterial color="#f2b705" roughness={.5}/></mesh>
</group>;
const Dumbbell:React.FC<{p:[number,number,number];r?:number}>=({p,r=0})=><group position={p} rotation={[0,r,0]}>
 <mesh rotation={[0,0,Math.PI/2]} castShadow><cylinderGeometry args={[.035,.035,.78,12]}/><meshStandardMaterial color="#555" metalness={.65} roughness={.35}/></mesh>
 {[-.32,.32].map(x=><mesh key={x} position={[x,0,0]} rotation={[0,0,Math.PI/2]} castShadow><cylinderGeometry args={[.17,.17,.13,20]}/><meshStandardMaterial color="#20242a" roughness={.65}/></mesh>)}
</group>;


const Bike:React.FC<{p:[number,number,number];r?:number}>=({p,r=0})=>{
 const tube=(a:[number,number,number],b:[number,number,number],rad=.035,color='#d63b32')=>{
  const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),len=d.length(),mid=A.clone().add(B).multiplyScalar(.5);
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  return <mesh position={mid} quaternion={q} castShadow><cylinderGeometry args={[rad,rad,len,10]}/><meshStandardMaterial color={color} roughness={.4} metalness={.35}/></mesh>;
 };
 return <group position={p} rotation={[0,r,0]}>
  {[-.62,.62].map(z=><group key={z} position={[0,.36,z]}>
    <mesh rotation={[0,Math.PI/2,0]} castShadow><torusGeometry args={[.36,.035,12,36]}/><meshStandardMaterial color="#20242a" roughness={.65}/></mesh>
    {[0,Math.PI/3,2*Math.PI/3].map(a=><mesh key={a} rotation={[a,0,0]}><boxGeometry args={[.018,.68,.018]}/><meshStandardMaterial color="#cfd6dd" metalness={.7} roughness={.3}/></mesh>)}
  </group>)}
  {tube([0,.36,-.62],[0,.82,-.18])}{tube([0,.82,-.18],[0,.48,.08])}{tube([0,.48,.08],[0,.36,-.62])}
  {tube([0,.48,.08],[0,.92,.48])}{tube([0,.92,.48],[0,.36,.62])}{tube([0,.82,-.18],[0,.92,.48])}
  <mesh position={[0,.88,-.2]} castShadow><boxGeometry args={[.24,.07,.34]}/><meshStandardMaterial color="#20242a" roughness={.7}/></mesh>
  <mesh position={[0,.98,.5]} rotation={[0,0,Math.PI/2]} castShadow><cylinderGeometry args={[.03,.03,.58,10]}/><meshStandardMaterial color="#333" metalness={.6} roughness={.35}/></mesh>
 </group>;
};
const RoomShell:React.FC<{w?:number;d?:number;wall?:string;floor?:string;back?:boolean}>=({w=11,d=9,wall='#f2e4cf',floor='#b98555',back=true})=><>
 <mesh position={[0,-.04,0]} receiveShadow><boxGeometry args={[w,.08,d]}/><meshStandardMaterial color={floor} roughness={.85}/></mesh>
 {back&&<mesh position={[0,2.25,d/2]} receiveShadow><boxGeometry args={[w,4.5,.18]}/><meshStandardMaterial color={wall} roughness={.95}/></mesh>}
 <mesh position={[-w/2,2.25,0]} receiveShadow><boxGeometry args={[.18,4.5,d]}/><meshStandardMaterial color={wall} roughness={.95}/></mesh>
 <mesh position={[w/2,2.25,0]} receiveShadow><boxGeometry args={[.18,4.5,d]}/><meshStandardMaterial color={wall} roughness={.95}/></mesh>
 {[-3.2,0,3.2].map(x=><mesh key={x} position={[x,2.75,d/2-.12]}><boxGeometry args={[1.35,1.25,.06]}/><meshStandardMaterial color="#a9d8ef" roughness={.25} metalness={.1}/></mesh>)}
</>;
const Scene:React.FC<{a:Assets;view:View}>=({a,view})=>{
 const {camera}=useThree();
 useEffect(()=>{
  const cfg=view==='home'?{p:[-11,6.2,-24],l:[.4,2.5,-1]}:view==='street'?{p:[6.5,8,-33],l:[-1,2,3]}:view==='character'?{p:[0,2.1,-14.8],l:[0,1.35,-5.2]}:view==='homeInterior'?{p:[0,6.2,-14.5],l:[0,1.1,1]}:view==='hotel'?{p:[0,9.5,-18],l:[0,1.2,2.5]}:{p:[-12,7.5,-26],l:[1,1.6,1]};
  camera.position.set(...cfg.p as [number,number,number]);(camera as THREE.PerspectiveCamera).fov=view==='character'?46:50;camera.lookAt(...cfg.l as [number,number,number]);camera.updateProjectionMatrix();
 },[camera,view]);
 const M=a.models;
 const home=useMemo(()=>prep(M['building-type-n.glb'],6.7),[M]);
 const neighbors=useMemo(()=>['a','b','d','e','q','t'].map(k=>prep(M[`building-type-${k}.glb`],6.1)),[M]);
 const road=useMemo(()=>prep(M['road-straight.glb'],6.4,'footprint'),[M]);
 const crossing=useMemo(()=>prep(M['road-crossing.glb'],6.4,'footprint'),[M]);
 const lamp=useMemo(()=>prep(M['light-curved.glb'],5.4),[M]);
 const treeL=useMemo(()=>prep(M['tree-large.glb'],5.2),[M]);
 const treeS=useMemo(()=>prep(M['tree-small.glb'],3.6),[M]);
 const oak=useMemo(()=>prep(M['tree_oak.glb'],5.8),[M]);
 const pine=useMemo(()=>prep(M['tree_pineDefaultA.glb'],6.2),[M]);
 const tuft=useMemo(()=>prep(M['grass_large.glb'],.75),[M]);
 const flowerR=useMemo(()=>prep(M['flower_redA.glb'],.55),[M]);
 const flowerY=useMemo(()=>prep(M['flower_yellowA.glb'],.55),[M]);
 const fence=useMemo(()=>prep(M['fence.glb'],1.05),[M]);
 const planter=useMemo(()=>prep(M['planter.glb'],.72),[M]);
 const car=useMemo(()=>prep(M['sedan.glb'],1.55),[M]);
 const sofa=useMemo(()=>prep(M['loungeSofa.glb'],1.05),[M]);
 const rug=useMemo(()=>prep(M['rugRectangle.glb'],.06),[M]);
 const tvCab=useMemo(()=>prep(M['cabinetTelevision.glb'],.75),[M]);
 const tv=useMemo(()=>prep(M['televisionModern.glb'],1.05),[M]);
 const desk=useMemo(()=>prep(M['desk.glb'],1.05),[M]);
 const laptop=useMemo(()=>prep(M['laptop.glb'],.42),[M]);
 const chairDesk=useMemo(()=>prep(M['chairDesk.glb'],1.05),[M]);
 const bookcase=useMemo(()=>prep(M['bookcaseOpen.glb'],2.15),[M]);
 const books=useMemo(()=>prep(M['books.glb'],.42),[M]);
 const bedSingle=useMemo(()=>prep(M['bedSingle.glb'],.95),[M]);
 const bedDouble=useMemo(()=>prep(M['bedDouble.glb'],1.0),[M]);
 const sideTable=useMemo(()=>prep(M['sideTableDrawers.glb'],.72),[M]);
 const lampTable=useMemo(()=>prep(M['lampRoundTable.glb'],.62),[M]);
 const lampFloor=useMemo(()=>prep(M['lampRoundFloor.glb'],1.75),[M]);
 const plant=useMemo(()=>prep(M['pottedPlant.glb'],1.05),[M]);
 const fridge=useMemo(()=>prep(M['kitchenFridge.glb'],2.0),[M]);
 const kitchenCab=useMemo(()=>prep(M['kitchenCabinet.glb'],1.05),[M]);
 const kitchenSink=useMemo(()=>prep(M['kitchenSink.glb'],1.05),[M]);
 const loungeChair=useMemo(()=>prep(M['loungeChair.glb'],1.05),[M]);
 const coffeeTable=useMemo(()=>prep(M['tableCoffee.glb'],.58),[M]);
 const tub=useMemo(()=>prep(M['bathtub.glb'],.78),[M]);
 const bathSink=useMemo(()=>prep(M['bathroomSink.glb'],1.0),[M]);
 const hotelTower=useMemo(()=>prep(M['building-skyscraper-a.glb'],17),[M]);
 const officeBlock=useMemo(()=>prep(M['building-a.glb'],10),[M]);
 const awning=useMemo(()=>prep(M['detail-awning-wide.glb'],1.1),[M]);
 const van=useMemo(()=>prep(M['van.glb'],2.15),[M]);
 const taxi=useMemo(()=>prep(M['taxi.glb'],1.55),[M]);
 const suv=useMemo(()=>prep(M['suv.glb'],1.85),[M]);
 const tram=useMemo(()=>prep(M['train-tram-modern.glb'],3.5),[M]);
 const tramTrack=useMemo(()=>prep(M['track.glb'],3.2,'footprint'),[M]);
 const hero=useMemo(()=>{
   const h=prep(M['character-male-a.glb'],2.05,'footprint');
   
   const mixer=new THREE.AnimationMixer(h);const idle=a.heroAnims.find(x=>x.name==='idle');if(idle){mixer.clipAction(idle).play();mixer.setTime(.45);}return h;
 },[M,a.heroAnims]);
 const clone=(o:THREE.Object3D)=>skeletonClone(o);
 const tufts=useMemo(()=>{let seed=19;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};return Array.from({length:55},(_,i)=>({x:(rnd()>.5?1:-1)*(5.8+rnd()*5),z:-27+rnd()*56,r:rnd()*6.28,k:i%5}))},[]);
 return <>
  <fog attach="fog" args={['#c7e5f4',48,115]}/>
  <hemisphereLight args={['#d9efff','#66804f',.65]}/>
  <directionalLight position={[16,25,-10]} intensity={2.75} color="#fff0d2" castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={30} shadow-camera-bottom={-30} shadow-bias={-.00035}/>
  <directionalLight position={[-14,11,14]} intensity={.45} color="#bcd6ff"/>
  {view!=='homeInterior'&&view!=='hotel'&&<mesh rotation={[-Math.PI/2,0,0]} position={[0,-.03,0]} receiveShadow><planeGeometry args={[95,120]}/><meshStandardMaterial map={a.grass} color="#b7dc8d" roughness={1}/></mesh>}

  {(view==='home'||view==='character')&&<>
    <P o={clone(home)} p={[0,0,0]}/>
    <P o={clone(neighbors[1])} p={[-11.5,0,2.5]} r={.12}/>
    <P o={clone(neighbors[4])} p={[11.5,0,2]} r={-.1}/>
    {/* front path: house door to gate, top at y=.08 */}
    <mesh position={[0,.04,-6.2]} receiveShadow><boxGeometry args={[1.7,.08,7.4]}/><meshStandardMaterial color="#ded4c2" roughness={1}/></mesh>
    {/* driveway beside home */}
    <mesh position={[5.1,.025,-5.8]} receiveShadow><boxGeometry args={[3.2,.05,8]}/><meshStandardMaterial color="#a9a49b" roughness={1}/></mesh>
    {/* front fence with gate gap at path */}
    {[-6.4,-4.8,-3.2,3.2,4.8,6.4].map(x=><P key={x} o={clone(fence)} p={[x,0,-9.6]}/>)}
    <P o={clone(oak)} p={[-7.6,0,-4.2]}/><P o={clone(treeL)} p={[7.3,0,-7.6]}/><P o={clone(pine)} p={[-8.6,0,-1]}/><P o={clone(treeS)} p={[4.2,0,-3.2]}/>
    <P o={clone(planter)} p={[-2.2,0,-4.7]}/><P o={clone(planter)} p={[2.2,0,-4.7]}/>
    {[-3.4,-2.7,2.7,3.4].map((x,i)=><P key={x} o={clone(i%2?flowerY:flowerR)} p={[x,0,-8.8]}/>)}
    <Football p={view==='character'?[-.82,.24,-5.15]:[-2.8,.24,-7.2]}/>
    <Volleyball p={view==='character'?[.88,.23,-5.0]:[3.1,.23,-7.5]}/>
    <Dumbbell p={view==='character'?[1.05,.17,-6.15]:[4.5,.17,-6.2]} r={.55}/>
    {/* study book on path-side step */}
    <group position={view==='character'?[-1.05,.1,-6.2]:[-4.2,.1,-6.1]} rotation={[0,.35,0]}>
      <mesh castShadow><boxGeometry args={[.52,.09,.38]}/><meshStandardMaterial color="#2456a6" roughness={.7}/></mesh>
      <mesh position={[0,.055,0]}><boxGeometry args={[.46,.025,.32]}/><meshStandardMaterial color="#fff8e8" roughness={.9}/></mesh>
    </group>
    <P o={hero} p={view==='character'?[0,.08,-5.55]:[1.55,.08,-7.4]} r={Math.PI}/>
  </>}

  {view==='street'&&<>
    {Array.from({length:11}).map((_,i)=><P key={i} o={clone(i===5?crossing:road)} p={[0,0,-32+i*6.4]}/>)}
    {[4.15,-4.15].map(x=><mesh key={x} position={[x,.055,0]} receiveShadow><boxGeometry args={[1.8,.11,72]}/><meshStandardMaterial color="#d2cabd" roughness={1}/></mesh>)}
    {/* hero home right, front faces road (-x) */}
    <P o={clone(home)} p={[11.2,0,7]} r={Math.PI/2}/>
    {[-20,-8,19].map((z,i)=><P key={z} o={clone(neighbors[i])} p={[11.2,0,z]} r={Math.PI/2}/>)}
    {[-14,-2,12,24].map((z,i)=><P key={z} o={clone(neighbors[i+2])} p={[-11.2,0,z]} r={-Math.PI/2}/>)}
    <mesh position={[7.2,.04,7]} receiveShadow><boxGeometry args={[5.8,.08,1.6]}/><meshStandardMaterial color="#ded4c2" roughness={1}/></mesh>
    {[-24,-12,0,12,24].map((z,i)=><React.Fragment key={z}>
      <P o={clone(lamp)} p={[5.35,0,z]} r={Math.PI/2}/>
      <P o={clone(lamp)} p={[-5.35,0,z+6]} r={-Math.PI/2}/>
      <P o={clone(i%2?oak:treeL)} p={[6.5,0,z+3]} r={i}/>
      <P o={clone(i%2?pine:treeS)} p={[-6.5,0,z-2]} r={i*1.7}/>
    </React.Fragment>)}
    <P o={clone(car)} p={[-1.75,.02,-7]} r={0}/>
    <P o={clone(planter)} p={[6.2,0,4.8]}/><P o={clone(planter)} p={[6.2,0,9.2]}/>
    <Football p={[6.7,.24,10.6]}/>
    <P o={hero} p={[4.15,.11,-8]} r={Math.PI}/>
    {tufts.map((t,i)=><P key={i} o={clone(t.k===0?flowerR:t.k===1?flowerY:tuft)} p={[t.x,0,t.z]} r={t.r}/>)}
  </>}
  
  {view==='homeInterior'&&<>
    <RoomShell/>
    <P o={clone(rug)} p={[-2.3,.015,-.7]} s={[.82,1,.82]}/>
    <P o={clone(sofa)} p={[-2.3,0,.55]} r={Math.PI}/>
    <P o={clone(coffeeTable)} p={[-2.3,0,-.75]}/>
    <P o={clone(tvCab)} p={[-2.3,0,-2.55]}/><P o={clone(tv)} p={[-2.3,.72,-2.55]}/>
    <P o={clone(lampFloor)} p={[-4.65,0,.55]}/><P o={clone(plant)} p={[-.15,0,-2.5]}/>
    <P o={clone(desk)} p={[2.55,0,3.55]}/><P o={clone(laptop)} p={[2.55,1.02,3.45]} r={Math.PI}/>
    <P o={clone(chairDesk)} p={[2.55,0,2.55]} r={0}/><P o={clone(bookcase)} p={[4.65,0,3.65]}/><P o={clone(books)} p={[1.75,1.02,3.55]}/>
    <P o={clone(bedSingle)} p={[-4.05,0,3.35]} r={Math.PI/2}/><P o={clone(sideTable)} p={[-2.75,0,4.0]}/><P o={clone(lampTable)} p={[-2.75,.7,4.0]}/>
    <P o={clone(fridge)} p={[4.75,0,-2.9]}/><P o={clone(kitchenCab)} p={[3.55,0,-3.25]}/><P o={clone(kitchenSink)} p={[2.35,0,-3.25]}/>
    <Football p={[-.55,.24,-1.65]}/><Dumbbell p={[.75,.17,-1.8]} r={.5}/>
    <P o={hero} p={[.55,0,-.35]} r={Math.PI}/>
  </>}
  {view==='hotel'&&<>
    <P o={clone(hotelTower)} p={[-10.5,0,16]}/><P o={clone(officeBlock)} p={[10.5,0,16]}/>
    <RoomShell w={12} d={9.5} wall="#e9ddc8" floor="#8f6b4a" back={false}/><mesh position={[0,.7,4.75]} receiveShadow><boxGeometry args={[12,1.4,.18]}/><meshStandardMaterial color="#e9ddc8" roughness={.95}/></mesh>
    {/* reception counter + back wall panels/elevator doors */}
    <mesh position={[0,.62,3.55]} castShadow receiveShadow><boxGeometry args={[4.6,1.24,1.0]}/><meshStandardMaterial color="#5b3a29" roughness={.65}/></mesh>
    <mesh position={[0,1.3,3.55]}><boxGeometry args={[4.85,.12,1.18]}/><meshStandardMaterial color="#d9b878" roughness={.35} metalness={.25}/></mesh>
    {[-4.15,4.15].map(x=><group key={x} position={[x,1.35,4.58]}><mesh><boxGeometry args={[1.55,2.7,.1]}/><meshStandardMaterial color="#9aa7b1" metalness={.65} roughness={.3}/></mesh><mesh position={[0,0,-.07]}><boxGeometry args={[.045,2.55,.04]}/><meshStandardMaterial color="#4c565f"/></mesh></group>)}
    <P o={clone(rug)} p={[0,.015,-.55]} s={[1.7,1,1.45]}/>
    <P o={clone(sofa)} p={[-3.15,0,-.35]} r={Math.PI/2}/><P o={clone(sofa)} p={[3.15,0,-.35]} r={-Math.PI/2}/>
    <P o={clone(coffeeTable)} p={[0,0,-.55]}/>
    <P o={clone(loungeChair)} p={[-2.15,0,-2.45]} r={2.65}/><P o={clone(loungeChair)} p={[2.15,0,-2.45]} r={-2.65}/>
    <P o={clone(plant)} p={[-5.15,0,3.6]}/><P o={clone(plant)} p={[5.15,0,3.6]}/>
    <P o={clone(lampFloor)} p={[-5.15,0,-2.7]}/><P o={clone(lampFloor)} p={[5.15,0,-2.7]}/>
    <P o={hero} p={[0,0,1.55]} r={Math.PI}/>
    {/* hotel room set visible as raised rear suite */}
    <group position={[0,0,8.7]}>
      <mesh position={[0,-.04,0]} receiveShadow><boxGeometry args={[10,.08,6]}/><meshStandardMaterial color="#a87c58" roughness={.9}/></mesh>
      <P o={clone(bedDouble)} p={[-2.5,0,1.15]} r={0}/><P o={clone(sideTable)} p={[-4.15,0,2.15]}/><P o={clone(lampTable)} p={[-4.15,.7,2.15]}/>
      <P o={clone(desk)} p={[2.7,0,2.25]}/><P o={clone(laptop)} p={[2.7,1.02,2.15]} r={Math.PI}/><P o={clone(chairDesk)} p={[2.7,0,1.3]}/>
      <P o={clone(tvCab)} p={[2.9,0,-1.9]}/><P o={clone(tv)} p={[2.9,.72,-1.9]}/>
      <P o={clone(tub)} p={[-3.7,0,-1.75]}/><P o={clone(bathSink)} p={[-1.75,0,-2.15]}/>
    </group>
  </>}
  {view==='vehicle'&&<>
    {Array.from({length:10}).map((_,i)=><P key={i} o={clone(road)} p={[-2.2,0,-29+i*6.4]}/>)}
    {[1.95,-6.35].map(x=><mesh key={x} position={[x,.055,0]} receiveShadow><boxGeometry args={[1.8,.11,66]}/><meshStandardMaterial color="#d2cabd" roughness={1}/></mesh>)}
    {Array.from({length:10}).map((_,i)=><P key={i} o={clone(tramTrack)} p={[5.4,.02,-29+i*3.2]}/>)}
    <P o={clone(home)} p={[-12,0,10]} r={-Math.PI/2}/><P o={clone(hotelTower)} p={[13,0,18]}/>
    <P o={clone(neighbors[0])} p={[-12,0,-6]} r={-Math.PI/2}/><P o={clone(neighbors[3])} p={[12.5,0,-8]} r={Math.PI/2}/>
    <P o={clone(car)} p={[-3.75,.02,-5]} r={0}/>
    <P o={clone(taxi)} p={[-.75,.02,3.5]} r={Math.PI}/>
    <P o={clone(van)} p={[-3.65,.02,7]} r={0}/>
    <P o={clone(suv)} p={[-.65,.02,-14]} r={Math.PI}/>
    <P o={clone(tram)} p={[5.4,.12,1]} r={0}/>
    {[-18,-6,6,18].map((z,i)=><React.Fragment key={z}><P o={clone(lamp)} p={[2.9,0,z]} r={Math.PI/2}/><P o={clone(i%2?oak:treeL)} p={[-7.4,0,z+2]}/><P o={clone(pine)} p={[8.4,0,z-2]}/></React.Fragment>)}
    <group scale={1.25}><Bike p={[1.56,0,-5.6]} r={0}/></group>
    <P o={hero} p={[.95,.11,-4.6]} r={Math.PI}/>
    <Football p={[2.75,.24,-6.2]}/>
  </>}
  {(view==='home'||view==='street'||view==='character'||view==='vehicle')&&[-34,0,34].map((x,i)=><mesh key={i} position={[x,0,66]}><coneGeometry args={[28,16,7]}/><meshStandardMaterial color="#76a87b" roughness={1} flatShading/></mesh>)}
  <EffectComposer multisampling={0}><Bloom intensity={.09} luminanceThreshold={.8} mipmapBlur/><Vignette darkness={.28} offset={.25}/></EffectComposer>
 </>;
};

const Still:React.FC<{view:View;title:string}>=({view,title})=>{
 const [assets,setAssets]=useState<Assets|null>(null);const [handle]=useState(()=>delayRender('loading vivek still'));
 useEffect(()=>{(async()=>{
  const loader=new GLTFLoader();const models:Record<string,THREE.Object3D>={};let heroAnims:THREE.AnimationClip[]=[];
  for(const f of FILES){const g=await loader.loadAsync(staticFile(`vivek/${f}`));models[f]=g.scene;if(f==='character-male-a.glb')heroAnims=g.animations;}
  const grass=await new THREE.TextureLoader().loadAsync(staticFile('vivek/grass.jpg'));grass.wrapS=grass.wrapT=THREE.RepeatWrapping;grass.repeat.set(18,18);grass.colorSpace=THREE.SRGBColorSpace;
  const env=await new RGBELoader().loadAsync(staticFile('vivek/sky.hdr'));env.mapping=THREE.EquirectangularReflectionMapping;
  setAssets({models,grass,env,heroAnims});continueRender(handle);
 })()},[handle]);
 if(!assets)return <AbsoluteFill style={{background:'#bcd9ea'}}/>;
 return <AbsoluteFill style={{background:'linear-gradient(#8ec9ee,#dff2fb)'}}>
  <ThreeCanvas width={1080} height={1920} shadows gl={{antialias:true}} camera={{fov:50,near:.1,far:260,position:[0,4,-18]}} onCreated={({scene,gl})=>{scene.environment=assets.env;scene.environmentIntensity=.35;gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.1}}>
   <Scene a={assets} view={view}/>
  </ThreeCanvas>
  <div style={{position:'absolute',top:42,width:'100%',textAlign:'center',fontFamily:'Arial Black, Arial',fontSize:42,color:'#fff',textShadow:'0 3px 12px rgba(0,0,0,.5)',letterSpacing:1}}>{title}</div>
 </AbsoluteFill>;
};
export const VivekHomeStill=()=><Still view="home" title="VIVEK'S HOME"/>;
export const VivekStreetStill=()=><Still view="street" title="VIVEK'S STREET"/>;
export const VivekCharacterStill=()=><Still view="character" title="VIVEK"/>;
export const VivekHomeInteriorStill=()=><Still view="homeInterior" title="INSIDE VIVEK'S HOME"/>;
export const VivekHotelStill=()=><Still view="hotel" title="HOTEL LOBBY + ROOM"/>;
export const VivekVehicleStill=()=><Still view="vehicle" title="CAR · BUS · TRAM · BIKE"/>;
