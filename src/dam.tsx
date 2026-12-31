import React, {useEffect, useMemo, useState} from 'react';
import {useThree} from '@react-three/fiber';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {EffectComposer, Bloom, Vignette, SMAA} from '@react-three/postprocessing';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig, interpolate, Easing} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';

const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
const seg = (t: number, a: number, b: number, f: number, to: number) =>
  interpolate(t, [a, b], [f, to], {...clamp, easing: Easing.inOut(Easing.quad)});
const lerp = THREE.MathUtils.lerp;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const sstep = (a: number, b: number, v: number) => { const u = clamp01((v - a) / (b - a)); return u * u * (3 - 2 * u); };

// ---------- terrain: one gorge, mountains both ends, reservoir behind, dry valley in front ----------
const noise2 = (x: number, z: number) =>
  0.5 + 0.5 * Math.sin(x * 1.7 + Math.sin(z * 1.3) * 2.1) * Math.cos(z * 1.9 + Math.sin(x * 0.9) * 1.7);
export function terrainH(x: number, z: number): number {
  const widen = z > 0 ? Math.min(z * 0.38, 19) : Math.min(-z * 0.13, 7);
  const ax = Math.max(0, Math.abs(x) - widen);
  // gorge walls: steep rise either side of the valley so the dam ends embed in the mountains
  const wall = Math.pow(clamp01((ax - 7.5) / 11), 1.7) * 22;
  const ridge = 0.78 + 0.34 * noise2(x * 0.07, z * 0.07);
  let h = wall * ridge;
  h += clamp01((ax - 9) / 8) * (noise2(x * 0.35, z * 0.35) - 0.5) * 3.2; // rocky detail on slopes
  // mountains close the reservoir far behind the dam
  h += Math.pow(clamp01((-z - 36) / 24), 1.5) * 16 * (0.35 + 0.65 * clamp01(ax / 22)) * ridge;
  // downstream valley sides keep rising away from camera
  h += Math.pow(clamp01((z - 38) / 26), 1.6) * 10 * clamp01(ax / 18);
  // valley floor: reservoir basin behind (below water), dry rocky floor in front — NO front water
  const basin = 2.4 + clamp01(-z / 55) * 2.2;
  const floor = z < -1 ? basin : -0.25 + noise2(x * 0.5, z * 0.5) * 0.35;
  const floorBlend = sstep(7, 12.5, ax);
  h = lerp(floor, Math.max(h, floor), floorBlend);
  // flatten only a narrow bench at the dam toe (a broad bench read as a straight valley stripe)
  const bench = (1 - sstep(8, 12, ax)) * (1 - sstep(2.5, 5.5, Math.abs(z - 1)));
  return lerp(h, 0, bench * 0.92);
}
function terrainGeo(side: -1 | 1): THREE.BufferGeometry {
  const W = 72, D = 128, SX = 96, SZ = 150;
  const g = new THREE.PlaneGeometry(W, D, SX, SZ);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cGrass = new THREE.Color('#6fae4e'), cForest = new THREE.Color('#386f31'),
    cRock = new THREE.Color('#8d7c64'), cScree = new THREE.Color('#a8946f'),
    cSnow = new THREE.Color('#c9d9e2'), cShore = new THREE.Color('#6e7355'), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + side * W / 2, z = pos.getZ(i) - 6;
    const h = terrainH(x, z);
    pos.setX(i, x); pos.setZ(i, z); pos.setY(i, h);
    const slope = Math.abs(terrainH(x + 1.2, z) - h) + Math.abs(terrainH(x, z + 1.2) - h);
    tmp.copy(cGrass).lerp(cForest, noise2(x * 0.22, z * 0.22));
    if (z > 0 && h < 1.2) {
      // winding dry riverbed + patchy scree — no straight centre stripe
      const bed = sstep(4.6, 1.1, Math.abs(x - 2.3 * Math.sin(z * 0.16 + 0.7)));
      tmp.lerp(cScree, bed * 0.38 + noise2(x * 0.3 + 4, z * 0.3) * 0.16);
      tmp.lerp(cForest, noise2(x * 0.55, z * 0.55 + 8) * 0.28);
    }
    if (z < -1 && h < 8.7) tmp.copy(cShore).lerp(cRock, 0.35);      // reservoir shore under waterline
    tmp.lerp(cRock, sstep(1.7, 3.4, slope) * (0.4 + 0.6 * noise2(x * 0.07 + 9, z * 0.07)));                        // steep = bare rock
    tmp.lerp(cRock, sstep(17, 22, h) * 0.8);
    tmp.lerp(cSnow, sstep(26, 31, h) * 0.85);
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  // analytic normals from the height function so the two terrain halves share
  // identical shading at the centre seam (no seam stripe down the valley)
  const nrm = g.attributes.normal as THREE.BufferAttribute, e = 0.55;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const dx = (terrainH(x + e, z) - terrainH(x - e, z)) / (2 * e);
    const dz = (terrainH(x, z + e) - terrainH(x, z - e)) / (2 * e);
    const inv = 1 / Math.hypot(dx, 1, dz);
    nrm.setXYZ(i, -dx * inv, inv, -dz * inv);
  }
  return g;
}

// ---------- smooth arch dam solid ----------
const SPAN = 13, CREST = 10.2;
const centerZ = (x: number, curve: number, bulge: number) =>
  (-4.2 * curve + 1.9 * bulge) * (1 - Math.pow(x / 13.6, 2));
const thickAt = (y: number) => lerp(3.9, 1.15, Math.pow(clamp01((y + 0.5) / (CREST + 0.5)), 0.8));
function damGeo(curve: number, bulge: number): THREE.BufferGeometry {
  const NX = 56, NY = 20, verts: number[] = [], uvs: number[] = [], idx: number[] = [];
  const grid = (face: (x: number, y: number) => [number, number, number]) => {
    const base = verts.length / 3;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const x = -SPAN + (2 * SPAN * i) / NX, y = -0.5 + ((CREST + 0.5) * j) / NY;
      const p = face(x, y); verts.push(...p); uvs.push((x + SPAN) / 1.15, y / 1.15);
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const a = base + j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  };
  grid((x, y) => [x, y, centerZ(x, curve, bulge) + thickAt(y) / 2]);   // downstream face
  grid((x, y) => [x, y, centerZ(x, curve, bulge) - thickAt(y) / 2]);   // upstream face
  // crest top strip
  const base = verts.length / 3;
  for (let i = 0; i <= NX; i++) {
    const x = -SPAN + (2 * SPAN * i) / NX, zc = centerZ(x, curve, bulge), th = thickAt(CREST);
    verts.push(x, CREST, zc - th / 2, x, CREST, zc + th / 2);
    uvs.push((x + SPAN) / 1.15, 0, (x + SPAN) / 1.15, 0.4);
  }
  for (let i = 0; i < NX; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// ribbon following the arch (crest road / parapets)
function ribbonGeo(curve: number, bulge: number, y: number, off: number, w: number, vert = 0): THREE.BufferGeometry {
  const NX = 56, verts: number[] = [], uvs: number[] = [], idx: number[] = [];
  for (let i = 0; i <= NX; i++) {
    const x = -12.3 + (24.6 * i) / NX, zc = centerZ(x, curve, bulge) + off;
    if (vert > 0) verts.push(x, y, zc, x, y + vert, zc);
    else verts.push(x, y, zc - w / 2, x, y, zc + w / 2);
    uvs.push(i / 4, 0, i / 4, 1);
  }
  for (let i = 0; i < NX; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const tube = (pts: THREE.Vector3[], r: number, c: string, e = 0) => (
  <mesh castShadow={false}><tubeGeometry args={[new THREE.CatmullRomCurve3(pts), 40, r, 6]} />
    <meshStandardMaterial color={c} roughness={0.9} emissive={c} emissiveIntensity={e} /></mesh>
);

// camera keys [t, pos, look, fov] — wide enough to keep BOTH mountains + reservoir in frame
const KEYS: [number, [number, number, number], [number, number, number], number][] = [
  [0, [-15.9, 13.6, 49.3], [0, 6.2, -5], 50], [5.4, [-13.6, 14.8, 45.7], [0, 6.2, -5], 49],
  [8, [18.6, 13.1, -24.4], [-2, 5.8, -2], 50], [10.6, [16.3, 11.3, -22.1], [-2, 5.8, -2], 50],
  [13.5, [14.8, 10.3, 42.8], [0, 5.2, -2], 49], [16.4, [13, 12, 41.7], [0, 5.2, -2], 49],
  [18, [0, 49.6, 14.8], [0, 0, -10], 52], [20.1, [3.5, 46, 18.3], [0, 0, -10], 52],
  [23, [17.1, 14.9, 46.7], [0, 5.8, -4], 50], [25.9, [14.8, 13.1, 47.9], [0, 5.8, -4], 50],
  [28, [0, 12.5, 51.6], [0, 6, -5], 50], [30.5, [0, 13.7, 49.3], [0, 6, -5], 50],
  [33.5, [13, 10.3, 44.3], [0, 5, 3], 50], [36.3, [11.2, 10.9, 41.9], [0, 5, 3], 50],
  [39, [-31.9, 8, 4.3], [0, 4.8, -4], 48], [42.3, [-29.5, 9.8, 7.8], [0, 4.8, -4], 48],
  [45, [-15.9, 14.3, 46.7], [0, 5.8, -4], 50], [48.2, [-13.6, 13.1, 47.9], [0, 5.8, -4], 50],
  [50.5, [15.9, 11.9, 45.6], [0, 5.8, -4], 50], [52.7, [17.7, 13.1, 46.7], [0, 5.8, -4], 50],
  [55, [0, 17.2, 51.8], [0, 5.8, -6], 52], [57.4, [0, 20.2, 55.4], [0, 5.8, -6], 52]];
function camAt(t: number) {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], u = seg(t, a[0], b[0], 0, 1), L = (x: number, y: number) => x + (y - x) * u;
  return {
    pos: [L(a[1][0], b[1][0]), L(a[1][1], b[1][1]), L(a[1][2], b[1][2])] as [number, number, number],
    look: [L(a[2][0], b[2][0]), L(a[2][1], b[2][1]), L(a[2][2], b[2][2])] as [number, number, number],
    fov: L(a[3], b[3]),
  };
}

const Arrow: React.FC<{p: [number, number, number]; yaw?: number; c?: string; s?: number; pitch?: number}> =
  ({p, yaw = 0, c = '#f06400', s = 1, pitch = 0}) => (
    <group position={p} rotation={[pitch, yaw, 0]} scale={s}>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.75]} castShadow>
        <cylinderGeometry args={[0.17, 0.17, 1.7, 12]} />
        <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.32} roughness={0.45} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.6]} castShadow>
        <coneGeometry args={[0.48, 1.0, 14]} />
        <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.32} roughness={0.45} /></mesh>
    </group>);
const Box: React.FC<{p: [number, number, number]; s: [number, number, number]; c: string; r?: [number, number, number]; rough?: number}> =
  ({p, s, c, r, rough = 0.85}) => (
    <mesh position={p} rotation={r} castShadow receiveShadow><boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={rough} envMapIntensity={0.06} /></mesh>);

function prep(obj: THREE.Object3D, targetH: number) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const inner = new THREE.Group(); obj.position.sub(center); inner.add(obj);
  const outer = new THREE.Group(); outer.add(inner);
  const s = targetH / Math.max(size.y, 0.001); outer.scale.setScalar(s);
  const b2 = new THREE.Box3().setFromObject(outer); inner.position.y -= b2.min.y / s;
  outer.traverse((o: any) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return outer;
}

type Assets = {models: Record<string, THREE.Object3D>; tex: Record<string, THREE.Texture>};
const FILES = ['tree_pineTallA_detailed.glb', 'tree_detailed.glb', 'tree_oak.glb', 'tree_pineDefaultA.glb',
  'tree_default.glb', 'rock_largeA.glb', 'rock_largeB.glb', 'rock_largeC.glb', 'rock_largeD.glb', 'rock_largeE.glb', 'rock_largeF.glb'];

const Scene: React.FC<{assets: Assets}> = ({assets}) => {
  const frame = useCurrentFrame(); const {fps} = useVideoConfig(); const t = frame / fps;
  const {camera} = useThree();
  useEffect(() => {
    const c = camAt(t); camera.position.set(...c.pos);
    (camera as THREE.PerspectiveCamera).fov = c.fov; camera.lookAt(...c.look); camera.updateProjectionMatrix();
  });
  const flat = t >= 10.6 && t < 16.4;
  const curve = flat ? 0 : t < 10.6 ? 1 : seg(t, 16.4, 19.5, 0, 1);
  const bulge = flat ? seg(t, 11.5, 15.2, 0, 1) : 0;
  const ghost = t < 5.4 ? seg(t, 1.2, 4.6, 0.4, 0) : 0;
  const compare = t >= 42.3 && t < 48.2, cutaway = t >= 36.3 && t < 42.3, archBeat = t >= 30.5 && t < 36.3;
  const glowEnds = t >= 25.9 && t < 30.5;

  const dam = useMemo(() => damGeo(curve, bulge), [curve, bulge]);
  const road = useMemo(() => ribbonGeo(curve, bulge, CREST + 0.06, 0, 2.1), [curve, bulge]);
  const parD = useMemo(() => ribbonGeo(curve, bulge, CREST + 0.06, 0.98, 0, 0.55), [curve, bulge]);
  const parU = useMemo(() => ribbonGeo(curve, bulge, CREST + 0.06, -0.98, 0, 0.55), [curve, bulge]);
  const terrL = useMemo(() => terrainGeo(-1), []), terrR = useMemo(() => terrainGeo(1), []);
  const water = useMemo(() => {
    const NX = 40, NZ = 24, verts: number[] = [], idx: number[] = [];
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const x = -24 + (48 * i) / NX;
      const edge = Math.abs(x) <= 13 ? centerZ(x, curve, bulge) - 0.75 : -1.2 - (Math.abs(x) - 13) * 0.25;
      verts.push(x, 8.45, lerp(edge, -62, Math.pow(j / NZ, 1.25)));
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i; idx.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }, [curve, bulge]);

  const scatter = useMemo(() => {
    const trees = FILES.slice(0, 5).map((f) => { const tr = prep(assets.models[f].clone(true), 4.4);
      tr.traverse((o: any) => { if (o.isMesh) { const n = (o.material?.name || '').toLowerCase();
        o.material = new THREE.MeshStandardMaterial({color: n.includes('leaf') ? (n.includes('dark') ? '#245c38' : '#2e6b34') : '#6b4a2f', roughness: 1, flatShading: true}); } });
      return tr; });
    const rocks = FILES.slice(5).map((f) => { const r = prep(assets.models[f].clone(true), 1.7);
      r.traverse((o: any) => { if (o.isMesh) o.material = new THREE.MeshStandardMaterial({color: '#7d7466', roughness: 1, flatShading: true}); });
      return r; });
    let seed = 1234567; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const out: {o: THREE.Object3D; p: [number, number, number]; r: number; s: number}[] = [];
    let guard = 0;
    while (out.length < 520 && guard++ < 9000) {
      const x = -36 + rnd() * 72, z = -54 + rnd() * 98, h = terrainH(x, z);
      const slope = Math.abs(terrainH(x + 1.4, z) - h) + Math.abs(terrainH(x, z + 1.4) - h);
      const isRock = rnd() < 0.3;
      if (Math.abs(z) < 5.5 && Math.abs(x) < 16) continue;
      if (z > 30) continue;
      // valley floor gets rocks + foreground trees (house removed) so no empty corridor stripe;
      // trees stay out of the mid-valley sightline to the dam face
      if (z > 5 && Math.abs(x) < 12.5 && !isRock && z < 18) continue;
      if (z > 5 && Math.abs(x) < 12.5 && rnd() < 0.4) continue;
      if (z > 17 && Math.abs(x) < 17 && rnd() < 0.55) continue;
      if (z < -1 && h < 9.1) continue;                                  // never in the reservoir
      if (h > 15.5 || slope > (isRock ? 2.8 : 2.45)) continue;
      if (!isRock && h < 0.3) continue;
      const base = isRock ? rocks[Math.floor(rnd() * rocks.length)] : trees[Math.floor(rnd() * trees.length)];
      out.push({o: base.clone(true), p: [x, h - 0.18, z], r: rnd() * 6.28, s: isRock ? 0.15 + rnd() * 0.32 : 0.5 + rnd() * 0.55});
    }
    return out;
  }, [assets]);

  const conc = assets.tex.concrete, concN = assets.tex.concreteN;
  const joints = useMemo(() => [-9, -6, -3, 0, 3, 6, 9].map((x) => {
    const pts: THREE.Vector3[] = [];
    for (let y = 0.2; y <= CREST; y += 1.2) pts.push(new THREE.Vector3(x, y, centerZ(x, curve, bulge) + thickAt(y) / 2 + 0.04));
    return pts;
  }), [curve, bulge]);
  const galleries = useMemo(() => [3.2, 6.6].map((y) => {
    const pts: THREE.Vector3[] = [];
    for (let x = -12.4; x <= 12.4; x += 1.6) pts.push(new THREE.Vector3(x, y, centerZ(x, curve, bulge) + thickAt(y) / 2 + 0.04));
    return pts;
  }), [curve, bulge]);

  return <>
    <color attach="background" args={['#6fb0dc']} />
    <fog attach="fog" args={['#a9cfe4', 95, 210]} />
    {/* lighting lowered: no blow-out, colours stay detailed */}
    <hemisphereLight args={['#d7ecf8', '#5d7a45', 0.78]} />
    <ambientLight intensity={0.06} />
    <directionalLight position={[30, 42, 36]} intensity={2.6} color="#ffedd0" castShadow
      shadow-mapSize={[2048, 2048]} shadow-radius={4} shadow-bias={-0.0004} shadow-normalBias={0.04}
      shadow-camera-left={-46} shadow-camera-right={46} shadow-camera-top={46} shadow-camera-bottom={-30}
      shadow-camera-near={5} shadow-camera-far={150} />
    <directionalLight position={[26, 20, 24]} intensity={0.32} color="#cfe4f5" />

    {/* mountains both ends + valley (left half hidden only for the side cutaway beat) */}
    {!cutaway && <mesh geometry={terrL} receiveShadow castShadow>
      <meshStandardMaterial map={assets.tex.rock} normalMap={assets.tex.rockN} normalScale={new THREE.Vector2(0.35, 0.35)} vertexColors color={new THREE.Color(2.0, 1.95, 1.8)} roughness={1} envMapIntensity={0.25} /></mesh>}
    <mesh geometry={terrR} receiveShadow castShadow>
      <meshStandardMaterial map={assets.tex.rock} normalMap={assets.tex.rockN} normalScale={new THREE.Vector2(0.35, 0.35)} vertexColors color={new THREE.Color(2.0, 1.95, 1.8)} roughness={1} envMapIntensity={0.25} /></mesh>

    {/* complete reservoir BEHIND the dam only, shore to shore, below crest */}
    <mesh geometry={water} receiveShadow>
      <meshStandardMaterial color="#0a6496" roughness={0.07} metalness={0.08} transparent opacity={0.98} envMapIntensity={1.25} side={THREE.DoubleSide} />
    </mesh>

    {/* the arch dam — matte concrete: no roughness map (it lowered roughness = steel shine),
        roughness 1, metalness 0, zero environment reflection */}
    <mesh geometry={dam} castShadow receiveShadow>
      <meshStandardMaterial map={conc} normalMap={concN}
        normalScale={new THREE.Vector2(0.45, 0.45)} color={new THREE.Color(1.7, 1.62, 1.48)} roughness={1} metalness={0} envMapIntensity={0} side={THREE.DoubleSide} />
    </mesh>
    {joints.map((p, i) => <React.Fragment key={'j' + i}>{tube(p, 0.03, '#5f594f')}</React.Fragment>)}
    {galleries.map((p, i) => <React.Fragment key={'g' + i}>{tube(p, 0.035, '#5f594f')}</React.Fragment>)}
    <mesh geometry={road} receiveShadow>
      <meshStandardMaterial map={assets.tex.asphalt} color="#8b939c" roughness={1} metalness={0} envMapIntensity={0} side={THREE.DoubleSide} /></mesh>
    {[parD, parU].map((g, i) => (
      <mesh key={i} geometry={g} castShadow>
        <meshStandardMaterial color="#a9a294" roughness={1} metalness={0} envMapIntensity={0} side={THREE.DoubleSide} /></mesh>))}
    {/* crest lamp posts + spillway piers/gates */}
    {[-10.4, -6.2, -2.1, 2.1, 6.2, 10.4].map((x) => {
      const z = centerZ(x, curve, bulge);
      return <group key={x} position={[x, CREST, z + 0.8]}>
        <mesh position={[0, 0.85, 0]} castShadow><cylinderGeometry args={[0.05, 0.06, 1.7, 8]} />
          <meshStandardMaterial color="#4c565f" roughness={0.5} metalness={0.6} /></mesh>
        <mesh position={[0, 1.75, -0.22]} rotation={[Math.PI / 2.4, 0, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 0.55, 8]} />
          <meshStandardMaterial color="#4c565f" roughness={0.5} metalness={0.6} /></mesh>
        <mesh position={[0, 1.86, -0.42]}><sphereGeometry args={[0.13, 12, 10]} />
          <meshStandardMaterial color="#e8e2cc" roughness={0.4} /></mesh>
      </group>;
    })}
    {[-3.1, 0, 3.1].map((x) => {
      const z = centerZ(x, curve, bulge);
      return <group key={'pier' + x}>
        <Box p={[x, CREST + 0.55, z - 0.55]} s={[0.55, 1.1, 0.8]} c="#9d988c" rough={1} />
      </group>;
    })}
    {/* crest road centre line + steel spillway gates between piers */}
    <mesh geometry={ribbonGeo(curve, bulge, CREST + 0.1, 0, 0.16)}><meshStandardMaterial color="#f2c230" roughness={0.7} side={THREE.DoubleSide} /></mesh>
    {[-1.55, 1.55].map((x) => { const z = centerZ(x, curve, bulge);
      return <group key={'gate' + x} position={[x, CREST - 0.15, z - 0.62]}>
        <Box p={[0, 0, 0]} s={[2.4, 1.5, 0.18]} c="#2e5f7a" rough={0.6} />
        {[-0.8, 0, 0.8].map((gx) => <Box key={gx} p={[gx, 0, 0.12]} s={[0.14, 1.5, 0.08]} c="#1d4257" rough={0.65} />)}
      </group>; })}
    {/* abutment thrust blocks into both mountains */}
    {[-1, 1].map((s) => (
      <Box key={s} p={[s * 13.4, 4.4, centerZ(s * 13.4, curve, bulge) + 0.2]} s={[2.7, 9.2, 4.3]}
        c={glowEnds ? '#9a8a68' : '#98938a'} rough={1} r={[0, s * -0.38, 0]} />))}
    {ghost > 0 && <mesh position={[0, 5.1, 0.4]}>
      <boxGeometry args={[24, 10.2, 0.4]} />
      <meshStandardMaterial color="#ffffff" transparent opacity={ghost} roughness={0.6} depthWrite={false} /></mesh>}

    {/* real tree + rock models on the slopes and shores */}
    {scatter.filter((s) => !(cutaway && s.p[0] < -2)).map((s, i) => (
      <group key={i} position={s.p} rotation={[0, s.r, 0]} scale={s.s}><primitive object={s.o} /></group>))}

    {/* scene 2: pressure arrows inside the reservoir, pointing at the wall */}
    {t >= 5.4 && t < 10.6 && [-7, -3.5, 0, 3.5, 7].map((x, i) => (
      <Arrow key={i} p={[x, 8.95 + (i % 2) * 0.5, -9.5]} s={1.45} c="#e83c00" />))}
    {/* scene 3: cracks on the bulging flat wall */}
    {flat && t > 12.3 && [
      [[0.2, 8.6], [-0.5, 6.8], [0.4, 5.0], [-0.3, 3.2], [0.3, 1.4]],
      [[-2.6, 7.6], [-3.3, 5.9], [-2.7, 4.1]],
      [[3.0, 7.2], [3.7, 5.5], [3.1, 3.8]],
    ].map((line, i) => (
      <React.Fragment key={i}>{tube(line.map(([x, y]) =>
        new THREE.Vector3(x, y, centerZ(x, 0, bulge) + thickAt(y) / 2 + 0.09)), 0.09, '#2b2419')}</React.Fragment>))}
    {/* scene 5/11: force travels sideways into both mountains */}
    {((t >= 20.1 && t < 25.9) || t >= 52.7) && <group>
      <Arrow p={[-4.6, 6.4, centerZ(-4.6, curve, bulge) + 2.6]} yaw={-Math.PI / 2.25} s={1.7} />
      <Arrow p={[-9.6, 6.4, centerZ(-9.6, curve, bulge) + 2.6]} yaw={-Math.PI / 2} s={1.7} c="#e8a100" />
      <Arrow p={[4.6, 6.4, centerZ(4.6, curve, bulge) + 2.6]} yaw={Math.PI / 2.25} s={1.7} />
      <Arrow p={[9.6, 6.4, centerZ(9.6, curve, bulge) + 2.6]} yaw={Math.PI / 2} s={1.7} c="#e8a100" />
      <Arrow p={[0, 8.9, -9]} s={1.6} />
    </group>}
    {/* scene 7: arch action shown ON the dam itself (no bridge object):
        push enters at the centre and travels along the curve into both mountains */}
    {archBeat && <group>
      {tube(Array.from({length: 25}, (_, i) => {
        const x = -11.5 + (23 * i) / 24;
        return new THREE.Vector3(x, 7.4, centerZ(x, curve, bulge) + thickAt(7.4) / 2 + 0.28);
      }), 0.09, '#f06400', 0.35)}
      <Arrow p={[0, 11.6, centerZ(0, curve, bulge) + 2.2]} pitch={Math.PI / 2} s={1.3} />
      <Arrow p={[-5.4, 7.4, centerZ(-5.4, curve, bulge) + thickAt(7.4) / 2 + 0.85]} yaw={-Math.PI / 2.15} s={1.35} c="#e8a100" />
      <Arrow p={[5.4, 7.4, centerZ(5.4, curve, bulge) + thickAt(7.4) / 2 + 0.85]} yaw={Math.PI / 2.15} s={1.35} c="#e8a100" />
      <Arrow p={[-10.6, 7.4, centerZ(-10.6, curve, bulge) + thickAt(7.4) / 2 + 0.85]} yaw={-Math.PI / 2} s={1.35} />
      <Arrow p={[10.6, 7.4, centerZ(10.6, curve, bulge) + thickAt(7.4) / 2 + 0.85]} yaw={Math.PI / 2} s={1.35} />
    </group>}
    {/* scene 8: side profile, depth arrows grow with depth */}
    {cutaway && <group>
      <directionalLight position={[-30, 22, 14]} intensity={1.1} color="#ffe8c8" />
      <Box p={[-3, -1.6, 1]} s={[38, 3.2, 34]} c="#7a6a50" />
      <mesh position={[0, 4.22, -11.6]}><boxGeometry args={[2.6, 8.45, 13.2]} />
        <meshStandardMaterial color="#0d6d9e" transparent opacity={0.62} roughness={0.2} /></mesh>
      {[8, 6.2, 4.4, 2.6, 1.0].map((y, i) => (
        <Arrow key={i} p={[0, y, -9.5]} s={0.85 + i * 0.34} />))}
      <Box p={[0, 5.1, centerZ(0, curve, bulge) + thickAt(5.1) / 2 + 0.55]} s={[0.22, 10.2, 0.22]} c="#e8a100" />
    </group>}
    {/* scene 9: thin arch vs the thick flat volume it replaces (ghost) */}
    {compare && <group position={[0, 5.1, 3.3]}>
      <mesh><boxGeometry args={[23.5, 10.2, 5.8]} />
        <meshStandardMaterial color="#f0a832" transparent opacity={0.2} roughness={0.7} depthWrite={false} /></mesh>
      <mesh><boxGeometry args={[23.5, 10.2, 5.8]} />
        <meshBasicMaterial color="#c47a00" wireframe transparent opacity={0.55} /></mesh>
    </group>}
  </>;
};

export const Dam: React.FC = () => {
  const [assets, setAssets] = useState<Assets | null>(null);
  const [handle] = useState(() => delayRender('loading dam assets'));
  useEffect(() => {
    (async () => {
      const loader = new GLTFLoader(); const models: Record<string, THREE.Object3D> = {};
      for (const f of FILES) models[f] = (await loader.loadAsync(staticFile(`dam/${f}`))).scene;
      const tl = new THREE.TextureLoader();
      const load = async (p: string, rx: number, ry: number, srgb = true) => {
        const tx = await tl.loadAsync(staticFile(p));
        tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rx, ry); tx.anisotropy = 8;
        if (srgb) tx.colorSpace = THREE.SRGBColorSpace;
        return tx;
      };
      const tex = {
        concrete: await load('pbr/Concrete049_1K-JPG_Color.jpg', 1, 1),
        concreteN: await load('pbr/Concrete049_1K-JPG_NormalGL.jpg', 1, 1, false),
        concreteR: await load('pbr/Concrete049_1K-JPG_Roughness.jpg', 1, 1, false),
        grass: await load('pbr/grass_ground_diff_1k.jpg', 30, 30),
        asphalt: await load('pbr/asphalt_03_diff_1k.jpg', 10, 1),
        rock: await load('pbr/rock_face_diff.jpg', 42, 42),
        rockN: await load('pbr/rock_face_nor.jpg', 42, 42, false),
        brick: await load('pbr/dark_brick_wall_diff_1k.jpg', 3, 1.4),
        brickN: await load('pbr/dark_brick_wall_nor_gl_1k.jpg', 3, 1.4, false),
      };
      const env = await new RGBELoader().loadAsync(staticFile('pbr/sky.hdr'));
      env.mapping = THREE.EquirectangularReflectionMapping;
      (window as any).__damEnv = env;
      setAssets({models, tex}); continueRender(handle);
    })();
  }, [handle]);
  if (!assets) return <AbsoluteFill style={{background: '#7fb8dd'}} />;
  return (
    <AbsoluteFill style={{background: '#7fb8dd'}}>
      <ThreeCanvas width={720} height={1280} shadows gl={{antialias: false, powerPreference: 'high-performance'}}
        camera={{fov: 50, near: 0.1, far: 340, position: [-19, 19, 60]}}
        onCreated={({gl, scene}) => {
          scene.environment = (window as any).__damEnv; scene.environmentIntensity = 0.3;
          gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.06;
          gl.outputColorSpace = THREE.SRGBColorSpace; gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}>
        <Scene assets={assets} />
        <EffectComposer><Bloom intensity={0.14} luminanceThreshold={0.92} /><Vignette darkness={0.26} offset={0.3} /><SMAA /></EffectComposer>
      </ThreeCanvas>
    </AbsoluteFill>);
};
