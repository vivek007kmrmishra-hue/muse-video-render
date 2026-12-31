import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {EffectComposer, Bloom, Vignette} from '@react-three/postprocessing';

const FILES = ['train-electric-city-a.glb','train-electric-city-b.glb','train-electric-city-c.glb','railroad-straight.glb','tree_default.glb','tree_pineDefaultA.glb','rock_largeA.glb','grass_large.glb','building-type-a.glb','building-type-e.glb','light-curved.glb','electricity-pole.glb'];

function prep(obj: THREE.Object3D, targetLen: number, axis: 'z'|'y' = 'z') {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const g = new THREE.Group();
  obj.position.sub(center);
  g.add(obj);
  // rotate so longest horizontal axis aligns with Z
  if (axis === 'z' && size.x > size.z) g.rotation.y = Math.PI / 2;
  const len = axis === 'y' ? size.y : Math.max(size.x, size.z);
  const s = targetLen / len;
  const outer = new THREE.Group();
  outer.add(g);
  outer.scale.setScalar(s);
  // lift so bottom sits at y=0
  const b2 = new THREE.Box3().setFromObject(outer);
  g.position.y -= b2.min.y / s;
  outer.traverse((o: any) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return outer;
}

const Scene: React.FC<{models: Record<string, THREE.Object3D>; grass: THREE.Texture}> = ({models, grass}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const {camera, scene} = useThree();
  const speed = 9; // units/s fast
  const trainZ = -14 + t * speed;

  useEffect(() => {
    const p = t / 5;
    const ease = p * p * (3 - 2 * p);
    // front 3/4 low, arc from right-front to left-side, push in then pull
    const ang = THREE.MathUtils.lerp(0.95, 0.28, ease);
    const dist = 36 - 9 * Math.sin(Math.min(p * 1.15, 1) * Math.PI * 0.72);
    const h = 3.2 + 3.4 * ease;
    camera.position.set(Math.sin(ang) * dist, h, trainZ + 7 + Math.cos(ang) * dist * 0.55);
    (camera as THREE.PerspectiveCamera).fov = 50;
    camera.lookAt(0, 2.2, trainZ + 2);
    camera.updateProjectionMatrix();
  }, [t, trainZ]);

  const cars = useMemo(() => [models['train-electric-city-a.glb'], models['train-electric-city-b.glb'], models['train-electric-city-c.glb']].map((m) => prep(m.clone(true), 6.0)), [models]);
  const track = useMemo(() => prep(models['railroad-straight.glb'].clone(true), 4), [models]);
  const tree = useMemo(() => prep(models['tree_default.glb'].clone(true), 4.5, 'y'), [models]);
  const pine = useMemo(() => prep(models['tree_pineDefaultA.glb'].clone(true), 6, 'y'), [models]);
  const rock = useMemo(() => prep(models['rock_largeA.glb'].clone(true), 1.6, 'y'), [models]);
  const tuft = useMemo(() => prep(models['grass_large.glb'].clone(true), 0.9, 'y'), [models]);
  const houseA = useMemo(() => prep(models['building-type-a.glb'].clone(true), 15, 'y'), [models]);
  const houseE = useMemo(() => prep(models['building-type-e.glb'].clone(true), 17, 'y'), [models]);
  const lamp = useMemo(() => prep(models['light-curved.glb'].clone(true), 11, 'y'), [models]);
  const pole = useMemo(() => prep(models['electricity-pole.glb'].clone(true), 14, 'y'), [models]);

  const props = useMemo(() => {
    const arr: {o: THREE.Object3D; p: [number, number, number]; r: number; s: number}[] = [];
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 90; i++) {
      const side = rnd() > 0.82 ? 1 : -1;
      const x = side > 0 ? 19 + rnd() * 8 : -(8 + rnd() * 14);
      const z = -45 + rnd() * 95;
      const kind = rnd();
      const base = kind < 0.45 ? tree : kind < 0.7 ? pine : kind < 0.85 ? rock : tuft;
      arr.push({o: base.clone(true), p: [x, 0, z], r: rnd() * 6.28, s: 1.3 + rnd() * 1.1});
    }
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      arr.push({o: (i % 3 ? houseA : houseE).clone(true), p: [-(16 + (i % 4) * 4), 0, -38 + i * 7.5], r: side > 0 ? -Math.PI / 2 : Math.PI / 2, s: 1});
    }
    return arr;
  }, [tree, pine, rock, tuft, houseA, houseE, lamp, pole]);

  return (
    <>
      <fog attach="fog" args={['#bcd9ea', 55, 130]} />
      <hemisphereLight args={['#cfe8ff', '#5d7a4a', 0.55]} />
      <directionalLight position={[18, 26, 10]} intensity={2.6} color="#fff1d6" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={30} shadow-camera-bottom={-30} shadow-bias={-0.0004} />
      <directionalLight position={[-14, 10, -18]} intensity={0.5} color="#bcd6ff" />
      {/* ground with Poly Haven grass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[160, 180]} />
        <meshStandardMaterial map={grass} roughness={1} color="#c4e39a" />
      </mesh>
      {/* ballast strip */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[4.6, 0.12, 150]} />
        <meshStandardMaterial color="#8a8378" roughness={1} />
      </mesh>
      {/* Kenney track pieces */}
      {Array.from({length: 34}).map((_, i) => (
        <primitive key={i} object={track.clone(true)} position={[0, 0.12, -66 + i * 4]} scale={[2.15, 1, 1]} />
      ))}
      {/* train: 4 cars, full consist */}
      <group position={[0, 0.32, trainZ]}>
        {cars.map((c, i) => <primitive key={i} object={c} position={[0, 0, -i * 6.15]} />)}
      </group>
      {props.map((pr, i) => <primitive key={i} object={pr.o} position={pr.p} rotation={[0, pr.r, 0]} scale={pr.s} />)}
      {/* distant hills */}
      {[-38, 0, 38].map((x, i) => (
        <mesh key={i} position={[x, 0, 78]}><coneGeometry args={[30, 17, 7]} /><meshStandardMaterial color="#6f9a72" roughness={1} flatShading /></mesh>
      ))}
      <EffectComposer multisampling={0}>
        <Bloom intensity={0.12} luminanceThreshold={0.75} mipmapBlur />
        <Vignette darkness={0.32} offset={0.25} />
      </EffectComposer>
    </>
  );
};

export const VisualDemo: React.FC = () => {
  const [assets, setAssets] = useState<{models: Record<string, THREE.Object3D>; grass: THREE.Texture; env: THREE.Texture} | null>(null);
  const [handle] = useState(() => delayRender('loading visual assets'));
  useEffect(() => {
    (async () => {
      const loader = new GLTFLoader();
      const models: Record<string, THREE.Object3D> = {};
      for (const f of FILES) {
        const g = await loader.loadAsync(staticFile(`visual/${f}`));
        models[f] = g.scene;
      }
      const grass = await new THREE.TextureLoader().loadAsync(staticFile('visual/grass.jpg'));
      grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
      grass.repeat.set(18, 18);
      grass.colorSpace = THREE.SRGBColorSpace;
      const env = await new RGBELoader().loadAsync(staticFile('visual/sky.hdr'));
      env.mapping = THREE.EquirectangularReflectionMapping;
      setAssets({models, grass, env});
      continueRender(handle);
    })();
  }, [handle]);
  if (!assets) return <AbsoluteFill style={{background: '#bcd9ea'}} />;
  return (
    <AbsoluteFill style={{background: 'linear-gradient(#8ec9ee,#dff2fb)'}}>
      <ThreeCanvas width={540} height={960} shadows gl={{antialias: true}} camera={{fov: 50, near: 0.1, far: 300, position: [16, 4, 18]}} onCreated={({scene, gl}) => { scene.environment = assets.env;  scene.environmentIntensity = 0.35; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; }}>
        <Scene models={assets.models} grass={assets.grass} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
