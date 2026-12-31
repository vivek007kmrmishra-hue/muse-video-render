import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {EffectComposer, Bloom, Vignette} from '@react-three/postprocessing';

const FILES = ['building-type-a.glb','building-type-b.glb','building-type-c.glb','building-type-d.glb','building-type-e.glb','building-type-f.glb','building-type-g.glb','building-type-h.glb','fence-low.glb','path-short.glb','tree-large.glb','tree-small.glb','planter.glb','road-straight.glb','light-curved.glb','tree_default.glb','tree_pineDefaultA.glb','grass_large.glb','rock_largeA.glb','sedan.glb'];

function prep(obj: THREE.Object3D, targetH: number) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const g = new THREE.Group();
  obj.position.set(-center.x, -box.min.y, -center.z);
  g.add(obj);
  const s = targetH / size.y;
  g.scale.setScalar(s);
  g.traverse((o: any) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

const Scene: React.FC<{models: Record<string, THREE.Object3D>; grass: THREE.Texture; hero: THREE.Object3D; heroAnims: THREE.AnimationClip[]}> = ({models, grass, hero, heroAnims}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const {camera} = useThree();
  const mixer = useRef<THREE.AnimationMixer | null>(null);

  // Vivek walks along sidewalk toward his home (home at x=10.5, z=7)
  const walkZ = -9 + t * 2.6; // ends z=4, near home path
  const heroObj = useMemo(() => prep(hero, 1.78), [hero]);

  useEffect(() => {
    if (!mixer.current) {
      mixer.current = new THREE.AnimationMixer(hero);
      const walk = heroAnims.find((a) => a.name === 'walk');
      if (walk) mixer.current.clipAction(walk).play();
    }
    mixer.current.setTime(t * 1.15);
  }, [t, hero, heroAnims]);

  useEffect(() => {
    const p = t / 5;
    const ease = p * p * (3 - 2 * p);
    // start front 3/4 on Vivek, arc + pull back to reveal home
    const ang = THREE.MathUtils.lerp(-0.55, -1.05, ease);
    const dist = THREE.MathUtils.lerp(7.5, 15, ease);
    const h = THREE.MathUtils.lerp(2.2, 5.2, ease);
    const focusZ = THREE.MathUtils.lerp(walkZ, 4.5, ease * 0.8);
    camera.position.set(3.4 + Math.sin(ang) * dist, h, focusZ + Math.cos(ang) * dist);
    (camera as THREE.PerspectiveCamera).fov = 50;
    camera.lookAt(4.2, 1.4, focusZ + 1.5);
    camera.updateProjectionMatrix();
  }, [t, walkZ]);

  const houses = useMemo(() => ['a','b','c','d','e','f','g','h'].map((k) => prep(models[`building-type-${k}.glb`].clone(true), 6.4)), [models]);
  const road = useMemo(() => prep(models['road-straight.glb'].clone(true), 0.18), [models]);
  const treeL = useMemo(() => prep(models['tree-large.glb'].clone(true), 4.6), [models]);
  const treeS = useMemo(() => prep(models['tree-small.glb'].clone(true), 3.2), [models]);
  const pine = useMemo(() => prep(models['tree_pineDefaultA.glb'].clone(true), 5.5), [models]);
  const lamp = useMemo(() => prep(models['light-curved.glb'].clone(true), 5.2), [models]);
  const fence = useMemo(() => prep(models['fence-low.glb'].clone(true), 0.85), [models]);
  const planter = useMemo(() => prep(models['planter.glb'].clone(true), 0.7), [models]);
  const car = useMemo(() => prep(models['sedan.glb'].clone(true), 1.5), [models]);
  const tuft = useMemo(() => prep(models['grass_large.glb'].clone(true), 0.8), [models]);

  const street = useMemo(() => {
    const arr: {o: THREE.Object3D; p: [number, number, number]; r: number}[] = [];
    // houses both sides; Vivek's home = type-c at right side z=7 (index handled separately)
    const zs = [-24, -13, -2, 18, 29];
    zs.forEach((z, i) => arr.push({o: houses[i % 8].clone(true), p: [10.5, 0, z], r: -Math.PI / 2}));
    [-19, -8, 3, 14, 25].forEach((z, i) => arr.push({o: houses[(i + 3) % 8].clone(true), p: [-10.5, 0, z], r: Math.PI / 2}));
    for (let i = 0; i < 10; i++) {
      const z = -27 + i * 6.5;
      arr.push({o: (i % 2 ? treeL : treeS).clone(true), p: [6.4, 0, z + 2], r: i * 1.3});
      arr.push({o: (i % 2 ? pine : treeL).clone(true), p: [-6.4, 0, z], r: i * 2.1});
      if (i % 2 === 0) arr.push({o: lamp.clone(true), p: [4.6, 0, z], r: Math.PI});
      if (i % 2 === 1) arr.push({o: lamp.clone(true), p: [-4.6, 0, z], r: 0});
    }
    // home yard fence + planters
    for (let i = 0; i < 5; i++) arr.push({o: fence.clone(true), p: [6.2, 0, 2.6 + i * 2.2], r: Math.PI / 2});
    arr.push({o: planter.clone(true), p: [6.8, 0, 4.6], r: 0});
    arr.push({o: planter.clone(true), p: [6.8, 0, 9.4], r: 0});
    arr.push({o: car.clone(true), p: [-2.6, 0.05, -6], r: 0});
    let seed = 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 40; i++) arr.push({o: tuft.clone(true), p: [(rnd() > 0.5 ? 1 : -1) * (5.6 + rnd() * 3), 0, -28 + rnd() * 58], r: rnd() * 6.28});
    return arr;
  }, [houses, treeL, treeS, pine, lamp, fence, planter, car, tuft]);

  return (
    <>
      <fog attach="fog" args={['#c4e2f2', 45, 110]} />
      <hemisphereLight args={['#d6ecff', '#6a8a55', 0.6]} />
      <directionalLight position={[16, 24, 8]} intensity={2.7} color="#fff1d6" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-26} shadow-camera-right={26} shadow-camera-top={26} shadow-camera-bottom={-26} shadow-bias={-0.0004} />
      <directionalLight position={[-12, 10, -14]} intensity={0.5} color="#bcd6ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]} receiveShadow>
        <planeGeometry args={[90, 110]} />
        <meshStandardMaterial map={grass} roughness={1} color="#b9dd8e" />
      </mesh>
      {/* road tiles down the middle */}
      {Array.from({length: 16}).map((_, i) => (
        <primitive key={i} object={road.clone(true)} position={[0, 0, -34 + i * 4.55]} scale={[1.55, 1, 1]} />
      ))}
      {/* sidewalks */}
      {[3.9, -3.9].map((x) => (
        <mesh key={x} position={[x, 0.05, 0]} receiveShadow>
          <boxGeometry args={[1.7, 0.1, 78]} />
          <meshStandardMaterial color="#cfc9bd" roughness={1} />
        </mesh>
      ))}
      {/* path from sidewalk to Vivek's home door */}
      <mesh position={[7.6, 0.04, 7]} receiveShadow>
        <boxGeometry args={[5.6, 0.08, 1.5]} />
        <meshStandardMaterial color="#ddd5c4" roughness={1} />
      </mesh>
      {/* Vivek's home */}
      <primitive object={houses[2].clone(true)} position={[10.5, 0, 7]} rotation={[0, -Math.PI / 2, 0]} />
      {street.map((pr, i) => <primitive key={i} object={pr.o} position={pr.p} rotation={[0, pr.r, 0]} />)}
      {/* football + dumbbell in yard: his habits */}
      <mesh position={[6.9, 0.24, 11.2]} castShadow>
        <sphereGeometry args={[0.24, 24, 18]} />
        <meshStandardMaterial color="#ffffff" roughness={0.6} />
      </mesh>
      <group position={[7.1, 0.16, 3.1]} rotation={[0, 0.6, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.035, 0.035, 0.7, 10]} /><meshStandardMaterial color="#444" roughness={0.5} metalness={0.6} /></mesh>
        {[-0.3, 0.3].map((x) => <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.16, 0.16, 0.12, 18]} /><meshStandardMaterial color="#22262b" roughness={0.7} /></mesh>)}
      </group>
      {/* Vivek walking home */}
      <primitive object={heroObj} position={[3.9, 0.1, walkZ]} />
      {/* distant hills */}
      {[-30, 0, 30].map((x, i) => (
        <mesh key={i} position={[x, 0, 62]}><coneGeometry args={[26, 15, 7]} /><meshStandardMaterial color="#77a87c" roughness={1} flatShading /></mesh>
      ))}
      <EffectComposer multisampling={0}>
        <Bloom intensity={0.1} luminanceThreshold={0.78} mipmapBlur />
        <Vignette darkness={0.3} offset={0.25} />
      </EffectComposer>
    </>
  );
};

export const VivekWorld: React.FC = () => {
  const [assets, setAssets] = useState<{models: Record<string, THREE.Object3D>; grass: THREE.Texture; env: THREE.Texture; hero: THREE.Object3D; heroAnims: THREE.AnimationClip[]} | null>(null);
  const [handle] = useState(() => delayRender('loading vivek world'));
  useEffect(() => {
    (async () => {
      const loader = new GLTFLoader();
      const models: Record<string, THREE.Object3D> = {};
      for (const f of FILES) models[f] = (await loader.loadAsync(staticFile(`vivek/${f}`))).scene;
      const heroGltf = await loader.loadAsync(staticFile('vivek/character-male-a.glb'));
      const grass = await new THREE.TextureLoader().loadAsync(staticFile('vivek/grass.jpg'));
      grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
      grass.repeat.set(16, 16);
      grass.colorSpace = THREE.SRGBColorSpace;
      const env = await new RGBELoader().loadAsync(staticFile('vivek/sky.hdr'));
      env.mapping = THREE.EquirectangularReflectionMapping;
      setAssets({models, grass, env, hero: heroGltf.scene, heroAnims: heroGltf.animations});
      continueRender(handle);
    })();
  }, [handle]);
  if (!assets) return <AbsoluteFill style={{background: '#bcd9ea'}} />;
  return (
    <AbsoluteFill style={{background: 'linear-gradient(#8ec9ee,#dff2fb)'}}>
      <ThreeCanvas width={540} height={960} shadows gl={{antialias: true}} camera={{fov: 50, near: 0.1, far: 260, position: [0, 3, -16]}} onCreated={({scene, gl}) => { scene.environment = assets.env; scene.environmentIntensity = 0.35; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; }}>
        <Scene models={assets.models} grass={assets.grass} hero={assets.hero} heroAnims={assets.heroAnims} />
      </ThreeCanvas>
      <div style={{position: 'absolute', top: 44, width: '100%', textAlign: 'center', fontFamily: 'Arial Black, Arial', fontSize: 34, color: '#fff', textShadow: '0 3px 10px rgba(0,0,0,.45)', letterSpacing: 1}}>VIVEK'S WORLD</div>
    </AbsoluteFill>
  );
};
