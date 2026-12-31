import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone as skeletonClone} from 'three/examples/jsm/utils/SkeletonUtils.js';

const HOUSES='abcdefghijklmnopqrstu'.split('').map(c=>`building-type-${c}.glb`);
const MALES='abcdefg'.split('').map(c=>`character-male-${c}.glb`);
function prep(src:THREE.Object3D,h:number){const o=skeletonClone(src);const b=new THREE.Box3().setFromObject(o);const s=b.getSize(new THREE.Vector3());const c=b.getCenter(new THREE.Vector3());o.position.set(-c.x,-b.min.y,-c.z);const g=new THREE.Group();g.add(o);g.scale.setScalar(h/Math.max(s.y,s.x,s.z));g.traverse((x:any)=>{if(x.isMesh){x.castShadow=true;x.receiveShadow=true}});return g}
const View:React.FC<{kind:'houses'|'males'}>=({kind})=>{
 const files=kind==='houses'?HOUSES:MALES;const [objs,setObjs]=useState<THREE.Object3D[]|null>(null);const [handle]=useState(()=>delayRender('candidates'));
 useEffect(()=>{(async()=>{const l=new GLTFLoader();const a=[];for(const f of files)a.push((await l.loadAsync(staticFile(`vivek/${f}`))).scene);setObjs(a);continueRender(handle)})()},[handle]);
 const items=useMemo(()=>objs?.map(o=>prep(o,kind==='houses'?4.6:2.5)),[objs,kind]);
 if(!items)return <AbsoluteFill style={{background:'#bcd9ea'}}/>;
 return <AbsoluteFill style={{background:'linear-gradient(#8ec9ee,#e8f6df)'}}><ThreeCanvas width={1080} height={1920} shadows camera={{fov:42,near:.1,far:200,position:kind==='houses'?[0,24,-38]:[0,2.4,24]}} onCreated={({gl,camera})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;camera.lookAt(0,kind==='houses'?0:1.1,0)}}>
 <hemisphereLight args={['#dff2ff','#66804f',1.1]}/><directionalLight position={[12,20,-8]} intensity={2.6} castShadow shadow-mapSize={[2048,2048]}/>
 <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.02,0]} receiveShadow><planeGeometry args={[60,60]}/><meshStandardMaterial color="#91c66d"/></mesh>
 {items.map((o,i)=>{const p:[number,number,number]=kind==='houses'?[(i%3-1)*6.4,0,Math.floor(i/3)*6-18]:[(i-3)*1.65,0,0];return <primitive key={i} object={o} position={p} rotation={[0,0,0]}/>})}
 </ThreeCanvas><div style={{position:'absolute',top:28,width:'100%',textAlign:'center',fontFamily:'Arial Black',fontSize:42,color:'#fff',textShadow:'0 3px 8px #0008'}}>{kind==='houses'?'HOUSES A-U · left-to-right, top-to-bottom':'MALE A-G · left-to-right'}</div></AbsoluteFill>};
export const VivekHouseCandidates=()=><View kind="houses"/>;
export const VivekMaleCandidates=()=><View kind="males"/>;
