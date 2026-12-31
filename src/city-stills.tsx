import React,{useEffect,useMemo,useState} from 'react';
import {AbsoluteFill,continueRender,delayRender,staticFile} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {clone as skeletonClone} from 'three/examples/jsm/utils/SkeletonUtils.js';
const FILES=['two_storey_house_1.glb','house_with_yard_1.glb','house_with_yard_2.glb','street_shop_1.glb','street_shop_2.glb','low_rise_building.glb','downtown_highrise_building.glb','seafront_apartment_building.glb','parked_car.glb','parked_car_light.glb','support_pickup_truck.glb','street_light.glb','street_palm_tree.glb','casa_sobrado.glb','predio_apartamentos.glb','hotel.glb','loja_esquina.glb','carro.glb','taxi.glb','onibus.glb','bicicleta.glb','character-male-a.glb','character-vivek-white.glb','character-vivek-white2.glb','character-vivek-orange.glb'];
type View='street'|'home'|'aerial'|'white'|'white2'|'orange';
function prep(src:THREE.Object3D,target:number,mode:'height'|'footprint'='height'){
 const o=skeletonClone(src);const b=new THREE.Box3().setFromObject(o);const s=b.getSize(new THREE.Vector3());const c=b.getCenter(new THREE.Vector3());
 o.position.set(-c.x,-b.min.y,-c.z);const g=new THREE.Group();g.add(o);
 g.scale.setScalar(target/(mode==='height'?s.y:Math.max(s.x,s.z)));
 g.traverse((x:any)=>{if(x.isMesh){x.castShadow=true;x.receiveShadow=true}});
 const outer=new THREE.Group();outer.add(g);return outer;
}
const P:React.FC<{o:THREE.Object3D;p:[number,number,number];r?:number}>=({o,p,r=0})=><primitive object={o} position={p} rotation={[0,r,0]}/>;
const clone=(o:THREE.Object3D)=>skeletonClone(o);
const Scene:React.FC<{m:Record<string,THREE.Object3D>;view:View}>=({m,view})=>{
 const {camera}=useThree();
 useEffect(()=>{
  const cfg=view==='street'?{p:[0,4.5,-30],l:[0,3.5,12]}:view==='home'?{p:[-8,4.5,-19],l:[0,2.8,1]}:(view==='white'||view==='white2'||view==='orange')?{p:[-1.2,2.5,-12.5],l:[0,1.9,-1]}:{p:[24,30,-42],l:[0,2,14]};
  camera.position.set(...cfg.p as [number,number,number]);(camera as THREE.PerspectiveCamera).fov=50;camera.lookAt(...cfg.l as [number,number,number]);camera.updateProjectionMatrix();
 },[camera,view]);
 const M=useMemo(()=>({
  home:prep(m['two_storey_house_1.glb'],7),yard1:prep(m['house_with_yard_1.glb'],6.5),yard2:prep(m['house_with_yard_2.glb'],6.5),
  shop1:prep(m['street_shop_1.glb'],6),shop2:prep(m['street_shop_2.glb'],6),low:prep(m['low_rise_building.glb'],10),
  high:prep(m['downtown_highrise_building.glb'],18),apt:prep(m['seafront_apartment_building.glb'],13),
  car:prep(m['parked_car.glb'],1.5),carL:prep(m['parked_car_light.glb'],1.5),pickup:prep(m['support_pickup_truck.glb'],2),
  lamp:prep(m['street_light.glb'],5.5),palm:prep(m['street_palm_tree.glb'],6),
  casa:prep(m['casa_sobrado.glb'],7),predio:prep(m['predio_apartamentos.glb'],14),hotel:prep(m['hotel.glb'],11),loja:prep(m['loja_esquina.glb'],6),
  carro:prep(m['carro.glb'],1.5),taxi:prep(m['taxi.glb'],1.5),bus:prep(m['onibus.glb'],3),bike:prep(m['bicicleta.glb'],1.1),
  hero:prep(m['character-male-a.glb'],1.75),heroWhite:prep(m['character-vivek-white.glb'],1.9),heroWhite2:prep(m['character-vivek-white2.glb'],1.9),heroOrange:prep(m['character-vivek-orange.glb'],1.9),
 }),[m]);
 return <>
  <ambientLight intensity={.55}/>{(view==='white2'||view==='orange')&&<pointLight position={[0,2.2,-9]} intensity={28} distance={16} decay={1.6} color="#ffffff"/>}<directionalLight position={[-14,24,-12]} intensity={2.4} castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-35} shadow-camera-right={35} shadow-camera-top={35} shadow-camera-bottom={-35}/>
  <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.02,10]} receiveShadow><planeGeometry args={[90,110]}/><meshStandardMaterial color="#7fae6d" roughness={1}/></mesh>
  {/* road along z */}
  <mesh position={[0,.01,10]} receiveShadow><boxGeometry args={[7,.04,90]}/><meshStandardMaterial color="#33383f" roughness={.95}/></mesh>
  {Array.from({length:14}).map((_,i)=><mesh key={i} position={[0,.045,-28+i*6]}><boxGeometry args={[.22,.02,2.6]}/><meshStandardMaterial color="#f5f5f5"/></mesh>)}
  {[-4.4,4.4].map(x=><mesh key={x} position={[x,.06,10]} receiveShadow><boxGeometry args={[1.8,.12,90]}/><meshStandardMaterial color="#cfc8ba" roughness={1}/></mesh>)}
  {view!=='home'&&view!=='white'&&view!=='white2'&&view!=='orange'&&<>
   <P o={clone(M.home)} p={[-11,0,-8]} r={Math.PI/2}/><P o={clone(M.shop1)} p={[11,0,-10]} r={-Math.PI/2}/>
   <P o={clone(M.yard1)} p={[-11,0,4]} r={Math.PI/2}/><P o={clone(M.loja)} p={[11,0,2]} r={-Math.PI/2}/>
   <P o={clone(M.casa)} p={[-11,0,16]} r={Math.PI/2}/><P o={clone(M.hotel)} p={[13,0,16]} r={-Math.PI/2}/>
   <P o={clone(M.low)} p={[-13,0,30]} r={Math.PI/2}/><P o={clone(M.apt)} p={[14,0,32]} r={-Math.PI/2}/>
   <P o={clone(M.high)} p={[-16,0,48]} r={Math.PI/2}/><P o={clone(M.predio)} p={[16,0,50]} r={-Math.PI/2}/>
   {view==='street'&&<><P o={clone(M.yard2)} p={[-11,0,-20]} r={Math.PI/2}/><P o={clone(M.shop2)} p={[11,0,-22]} r={-Math.PI/2}/></>}
   <P o={clone(M.carro)} p={[-1.8,0,-14]} r={0}/><P o={clone(M.taxi)} p={[1.8,0,-4]} r={Math.PI}/>
   <P o={clone(M.bus)} p={[-1.7,0,10]} r={0}/><P o={clone(M.car)} p={[1.9,0,20]} r={Math.PI}/>
   <P o={clone(M.pickup)} p={[-2,0,26]} r={0}/><P o={clone(M.carL)} p={[2,0,-20]} r={Math.PI}/>
   <P o={clone(M.bike)} p={[4.4,.12,-9]} r={0}/><P o={clone(M.hero)} p={[4.4,.12,-6.5]} r={Math.PI}/>
   {[-18,-6,6,18,30].map(z=><React.Fragment key={z}><P o={clone(M.lamp)} p={[-4.6,0,z]} r={Math.PI/2}/><P o={clone(M.palm)} p={[6.2,0,z+3]}/></React.Fragment>)}
  </>}
  {(view==='home'||view==='white'||view==='white2'||view==='orange')&&<>
   <mesh position={[0,.03,0]} receiveShadow><boxGeometry args={[26,.06,20]}/><meshStandardMaterial color="#8fbc79" roughness={1}/></mesh>
   <P o={clone(M.home)} p={[0,0,2]} r={Math.PI}/>
   <P o={clone(M.yard1)} p={[-13,0,3]} r={.2}/><P o={clone(M.casa)} p={[13,0,3]} r={-.2}/>
   <P o={clone(view==='orange'?M.heroOrange:view==='white2'?M.heroWhite2:view==='white'?M.heroWhite:M.hero)} p={(view==='white'||view==='white2'||view==='orange')?[0,0,-4.2]:[-2.5,0,-4.5]} r={Math.PI}/><P o={clone(M.bike)} p={[3,.05,-4.8]} r={.4}/>
   <P o={clone(M.carro)} p={[6.5,0,-7]} r={Math.PI/2}/>
   <P o={clone(M.palm)} p={[-7,0,-3]}/><P o={clone(M.palm)} p={[8,0,0]}/><P o={clone(M.lamp)} p={[-5.5,0,-6.5]}/>
   <mesh position={[0,.05,-4]} receiveShadow><boxGeometry args={[2,.06,9]}/><meshStandardMaterial color="#d8cfbc"/></mesh>
  </>}
 </>;
};
const Still:React.FC<{view:View;title:string}>=({view,title})=>{
 const [m,setM]=useState<Record<string,THREE.Object3D>|null>(null);const [env,setEnv]=useState<THREE.Texture|null>(null);const [handle]=useState(()=>delayRender('loading city still'));
 useEffect(()=>{(async()=>{
  const loader=new GLTFLoader();const models:Record<string,THREE.Object3D>={};
  for(const f of FILES){const g=await loader.loadAsync(staticFile(`city/${f}`));models[f]=g.scene;}
  const e=await new RGBELoader().loadAsync(staticFile('city/sky.hdr'));e.mapping=THREE.EquirectangularReflectionMapping;
  setM(models);setEnv(e);continueRender(handle);
 })()},[handle]);
 if(!m)return <AbsoluteFill style={{background:'#bcd9ea'}}/>;
 return <AbsoluteFill style={{background:'linear-gradient(#8ec9ee,#dff2fb)'}}>
  <ThreeCanvas width={1080} height={1920} shadows gl={{antialias:true}} camera={{fov:50,near:.1,far:300,position:[0,5,-24]}} onCreated={({scene,gl})=>{if(env){scene.environment=env;scene.environmentIntensity=.4;}gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.12}}>
   <Scene m={m} view={view}/>
  </ThreeCanvas>
  <div style={{position:'absolute',top:42,width:'100%',textAlign:'center',fontFamily:'Arial Black, Arial',fontSize:42,color:'#fff',textShadow:'0 3px 12px rgba(0,0,0,.5)'}}>{title}</div>
 </AbsoluteFill>;
};
export const CityStreetStill=()=><Still view="street" title="VIVEK'S CITY STREET"/>;
export const CityHomeStill=()=><Still view="home" title="VIVEK'S HOME"/>;
export const CityAerialStill=()=><Still view="aerial" title="VIVEK'S CITY"/>;
export const VivekCharacterWhite=()=><Still view="white" title="VIVEK"/>;
export const VivekCharacterWhite2=()=><Still view="white2" title="VIVEK"/>;
export const VivekCharacterOrange=()=><Still view="orange" title="VIVEK"/>;
