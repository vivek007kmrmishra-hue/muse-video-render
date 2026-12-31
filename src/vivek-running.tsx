import React,{useEffect,useMemo,useRef,useState} from 'react';
import {AbsoluteFill,continueRender,delayRender,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {clone as skeletonClone} from 'three/examples/jsm/utils/SkeletonUtils.js';
const FILES=['two_storey_house_1.glb','house_with_yard_1.glb','house_with_yard_2.glb','street_shop_1.glb','street_shop_2.glb','low_rise_building.glb','downtown_highrise_building.glb','seafront_apartment_building.glb','parked_car.glb','parked_car_light.glb','support_pickup_truck.glb','street_light.glb','street_palm_tree.glb','casa_sobrado.glb','predio_apartamentos.glb','hotel.glb','loja_esquina.glb','carro.glb','taxi.glb','onibus.glb','bicicleta.glb'];
function prep(src:THREE.Object3D,target:number){
 const o=skeletonClone(src);const b=new THREE.Box3().setFromObject(o);const s=b.getSize(new THREE.Vector3());const c=b.getCenter(new THREE.Vector3());
 o.position.set(-c.x,-b.min.y,-c.z);const g=new THREE.Group();g.add(o);g.scale.setScalar(target/s.y);
 g.traverse((x:any)=>{if(x.isMesh){x.castShadow=true;x.receiveShadow=true}});
 const outer=new THREE.Group();outer.add(g);return outer;
}
const P:React.FC<{o:THREE.Object3D;p:[number,number,number];r?:number}>=({o,p,r=0})=><primitive object={o} position={p} rotation={[0,r,0]}/>;
const clone=(o:THREE.Object3D)=>skeletonClone(o);
const smooth=(x:number)=>{x=THREE.MathUtils.clamp(x,0,1);return x*x*(3-2*x)};
const Scene:React.FC<{m:Record<string,THREE.Object3D>;heroSrc:THREE.Object3D;anims:THREE.AnimationClip[]}>=({m,heroSrc,anims})=>{
 const frame=useCurrentFrame();const {fps}=useVideoConfig();const t=frame/fps;const {camera}=useThree();
 const speed=5.6; const heroZ=-15+t*speed; const heroX=4.4;
 const hero=useMemo(()=>prep(heroSrc,1.9),[heroSrc]);
 const mixer=useRef<THREE.AnimationMixer|null>(null);
 useEffect(()=>{
  if(!mixer.current){mixer.current=new THREE.AnimationMixer(hero);const sprint=anims.find(a=>a.name==='sprint');if(sprint)mixer.current.clipAction(sprint).play();}
  mixer.current.setTime(t*1.25);
 },[t,hero,anims]);
 useEffect(()=>{
  // varied moving camera: front 3/4 low -> side tracking -> rear 3/4 pull, all from road side
  const keys:[number,number,number][]=[[-5.2,2.0,10.5],[-9.5,2.7,0.5],[-6.0,4.6,-11.5]];
  const p=t/5; let off:[number,number,number];
  if(p<0.5){const e=smooth(p*2);off=keys[0].map((v,i)=>THREE.MathUtils.lerp(v,keys[1][i],e)) as [number,number,number];}
  else{const e=smooth((p-0.5)*2);off=keys[1].map((v,i)=>THREE.MathUtils.lerp(v,keys[2][i],e)) as [number,number,number];}
  camera.position.set(heroX+off[0],off[1],heroZ+off[2]);
  (camera as THREE.PerspectiveCamera).fov=52;
  camera.lookAt(heroX,1.25,heroZ+0.8);
  camera.updateProjectionMatrix();
 },[t,heroZ,camera]);
 const M=useMemo(()=>({
  home:prep(m['two_storey_house_1.glb'],7),yard1:prep(m['house_with_yard_1.glb'],6.5),yard2:prep(m['house_with_yard_2.glb'],6.5),
  shop1:prep(m['street_shop_1.glb'],6),shop2:prep(m['street_shop_2.glb'],6),low:prep(m['low_rise_building.glb'],10),
  high:prep(m['downtown_highrise_building.glb'],18),apt:prep(m['seafront_apartment_building.glb'],13),
  car:prep(m['parked_car.glb'],1.5),carL:prep(m['parked_car_light.glb'],1.5),pickup:prep(m['support_pickup_truck.glb'],2),
  lamp:prep(m['street_light.glb'],5.5),palm:prep(m['street_palm_tree.glb'],6),
  casa:prep(m['casa_sobrado.glb'],7),predio:prep(m['predio_apartamentos.glb'],14),hotel:prep(m['hotel.glb'],11),loja:prep(m['loja_esquina.glb'],6),
  carro:prep(m['carro.glb'],1.5),taxi:prep(m['taxi.glb'],1.5),bus:prep(m['onibus.glb'],3),bike:prep(m['bicicleta.glb'],1.1),
 }),[m]);
 return <>
  <fog attach="fog" args={['#c7e5f4',50,120]}/>
  <ambientLight intensity={.55}/>
  <directionalLight position={[-14,24,-12]} intensity={2.4} castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-35} shadow-camera-right={35} shadow-camera-top={35} shadow-camera-bottom={-35}/>
  <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.02,10]} receiveShadow><planeGeometry args={[90,120]}/><meshStandardMaterial color="#7fae6d" roughness={1}/></mesh>
  <mesh position={[0,.01,10]} receiveShadow><boxGeometry args={[7,.04,100]}/><meshStandardMaterial color="#33383f" roughness={.95}/></mesh>
  {Array.from({length:16}).map((_,i)=><mesh key={i} position={[0,.045,-32+i*6]}><boxGeometry args={[.22,.02,2.6]}/><meshStandardMaterial color="#f5f5f5"/></mesh>)}
  {[-4.4,4.4].map(x=><mesh key={x} position={[x,.06,10]} receiveShadow><boxGeometry args={[1.8,.12,100]}/><meshStandardMaterial color="#cfc8ba" roughness={1}/></mesh>)}
  <P o={clone(M.yard2)} p={[-13.5,0,-20]} r={Math.PI/2}/><P o={clone(M.shop2)} p={[13.5,0,-22]} r={-Math.PI/2}/>
  <P o={clone(M.home)} p={[-13.5,0,-8]} r={Math.PI/2}/><P o={clone(M.shop1)} p={[13.5,0,-10]} r={-Math.PI/2}/>
  <P o={clone(M.yard1)} p={[-13.5,0,4]} r={Math.PI/2}/><P o={clone(M.loja)} p={[13.5,0,2]} r={-Math.PI/2}/>
  <P o={clone(M.casa)} p={[-13.5,0,16]} r={Math.PI/2}/><P o={clone(M.hotel)} p={[15,0,16]} r={-Math.PI/2}/>
  <P o={clone(M.low)} p={[-15,0,30]} r={Math.PI/2}/><P o={clone(M.apt)} p={[16,0,32]} r={-Math.PI/2}/>
  <P o={clone(M.high)} p={[-16,0,46]} r={Math.PI/2}/><P o={clone(M.predio)} p={[16,0,48]} r={-Math.PI/2}/>
  <P o={clone(M.carro)} p={[-1.9,0,-18]} r={0}/><P o={clone(M.taxi)} p={[2.2,0,14]} r={Math.PI}/>
  <P o={clone(M.bus)} p={[-1.8,0,38]} r={0}/><P o={clone(M.car)} p={[2.2,0,30]} r={Math.PI}/>
  <P o={clone(M.pickup)} p={[-2,0,-30]} r={0}/><P o={clone(M.carL)} p={[2,0,-24]} r={Math.PI}/>
  <P o={clone(M.bike)} p={[5.1,.12,-11]} r={.3}/>
  {[-24,-12,0,12,24,36].map(z=><React.Fragment key={z}><P o={clone(M.lamp)} p={[-4.9,0,z]} r={Math.PI/2}/><P o={clone(M.palm)} p={[6.3,0,z+3]}/></React.Fragment>)}
  {/* Vivek sprinting on right sidewalk toward +z */}
  <primitive object={hero} position={[heroX,.12,heroZ]} rotation={[0,0,0]}/>
 </>;
};
export const VivekRunning:React.FC=()=>{
 const [data,setData]=useState<{m:Record<string,THREE.Object3D>;hero:THREE.Object3D;anims:THREE.AnimationClip[];env:THREE.Texture}|null>(null);
 const [handle]=useState(()=>delayRender('loading running demo'));
 useEffect(()=>{(async()=>{
  const loader=new GLTFLoader();const m:Record<string,THREE.Object3D>={};
  for(const f of FILES){const g=await loader.loadAsync(staticFile(`city/${f}`));m[f]=g.scene;}
  const heroG=await loader.loadAsync(staticFile('city/character-vivek-white.glb'));
  const env=await new RGBELoader().loadAsync(staticFile('city/sky.hdr'));env.mapping=THREE.EquirectangularReflectionMapping;
  setData({m,hero:heroG.scene,anims:heroG.animations,env});continueRender(handle);
 })()},[handle]);
 if(!data)return <AbsoluteFill style={{background:'#bcd9ea'}}/>;
 return <AbsoluteFill style={{background:'linear-gradient(#8ec9ee,#dff2fb)'}}>
  <ThreeCanvas width={540} height={960} shadows gl={{antialias:true}} camera={{fov:52,near:.1,far:300,position:[0,3,-20]}} onCreated={({scene,gl})=>{scene.environment=data.env;scene.environmentIntensity=.4;gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.12}}>
   <Scene m={data.m} heroSrc={data.hero} anims={data.anims}/>
  </ThreeCanvas>
 </AbsoluteFill>;
};
