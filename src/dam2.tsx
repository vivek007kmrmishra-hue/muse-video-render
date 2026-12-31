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
function damGeo(curve: number, bulge: number, thick = 1): THREE.BufferGeometry {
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
  grid((x, y) => [x, y, centerZ(x, curve, bulge) + (thickAt(y) * thick) / 2]);   // downstream face
  grid((x, y) => [x, y, centerZ(x, curve, bulge) - (thickAt(y) * thick) / 2]);   // upstream face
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

// ===== REDO: animation-first. Every narration line = one visible action,
// camera close on that action, cut to a new shot per beat (reference grammar). =====
// shots: [start, end, posFrom, posTo, lookFrom, lookTo, fov]
type V3 = [number, number, number];
const SHOTS: [number, number, V3, V3, V3, V3, number][] = [
  [0, 5.5, [-23, 18, 47], [-16, 14, 39], [0, 6, -4], [0, 6.5, -4], 50],
  [5.5, 10.7, [29, 14, -21], [25, 12, -17], [-2, 6, -5], [-2, 6, -5], 50],
  [10.7, 16.6, [19, 8.5, 27], [15, 7, 23], [0, 5.2, 0], [0, 5.2, 0], 48],
  [16.6, 20.3, [0, 43, 23], [0, 39, 19], [0, 0, -4], [0, 0, -4], 52],
  [20.3, 26.2, [21, 13, 44], [17, 11, 39], [0, 6, -3], [0, 6, -3], 50],
  [26.2, 30.8, [23, 9, 20], [15, 12, 38], [11, 5.5, -2], [0, 6, -4], 50],
  [30.8, 36.6, [-8, 44, 20], [6, 40, 16], [0, 0, -4], [0, 0, -4], 52],
  [36.6, 42.6, [-1, 6.2, 28], [-1, 5.6, 24.5], [-1, 5, 0], [-1, 5, 0], 48],
  [42.6, 48.6, [-19, 11, 39], [-15, 10, 34], [0, 5.8, -3], [0, 5.8, -3], 50],
  [48.6, 52.7, [17, 6.5, 33], [20, 9, 29], [0, 6.5, -4], [0, 6.5, -4], 50],
  [52.7, 57.4, [0, 14, 40], [0, 19, 52], [0, 6, -5], [0, 6, -5], 52],
];
function camAt(t: number) {
  const s = SHOTS.find((x) => t >= x[0] && t < x[1]) || SHOTS[SHOTS.length - 1];
  const u = seg(t, s[0], s[1], 0, 1);
  const L = (a: V3, b: V3): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
  return {pos: L(s[2], s[3]), look: L(s[4], s[5]), fov: s[6]};
}

const Arrow: React.FC<{p: V3; yaw?: number; c?: string; s?: number; pitch?: number; op?: number}> =
  ({p, yaw = 0, c = '#f06400', s = 1, pitch = 0, op = 1}) => (
    <group position={p} rotation={[pitch, yaw, 0]} scale={s}>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.75]} castShadow>
        <cylinderGeometry args={[0.17, 0.17, 1.7, 12]} />
        <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.4} roughness={0.45} transparent opacity={op} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.6]} castShadow>
        <coneGeometry args={[0.48, 1.0, 14]} />
        <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.4} roughness={0.45} transparent opacity={op} /></mesh>
    </group>);
// arrow that repeatedly drives forward along +z (rotated by yaw) and resets
const DriveArrow: React.FC<{p: V3; yaw?: number; c?: string; s?: number; t: number; speed?: number; travel?: number; phase?: number}> =
  ({p, yaw = 0, c, s = 1, t, speed = 0.9, travel = 3.2, phase = 0}) => {
    const u = ((t * speed + phase) % 1 + 1) % 1;
    const d = u * travel;
    const dx = Math.sin(yaw) * d, dz = Math.cos(yaw) * d;
    return <Arrow p={[p[0] + dx, p[1], p[2] + dz]} yaw={yaw} c={c} s={s} op={u > 0.88 ? (1 - u) / 0.12 : 1} />;
  };
const Box: React.FC<{p: V3; s: V3; c: string; r?: V3; rough?: number; op?: number}> =
  ({p, s, c, r, rough = 0.85, op = 1}) => (
    <mesh position={p} rotation={r} castShadow receiveShadow><boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={rough} envMapIntensity={0.06} transparent={op < 1} opacity={op} /></mesh>);
const GlowBall: React.FC<{p: V3; r?: number; c?: string}> = ({p, r = 0.42, c = '#ffb300'}) => (
  <mesh position={p}><sphereGeometry args={[r, 16, 12]} />
    <meshStandardMaterial color={c} emissive={c} emissiveIntensity={1.6} roughness={0.3} /></mesh>);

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

  // ---- animation state, locked to narration word times ----
  const flatBeat = t >= 10.7 && t < 16.6;
  // curve: 1 normally; flat during bend/crack; morphs 0->1 on "curve the dam towards the water" (17.9-20.0)
  const curve = flatBeat ? 0 : t < 16.6 ? 1 : seg(t, 17.6, 20.0, 0, 1);
  // bulge grows exactly on "bend" (14.9) and keeps growing through "crack" (16.0)
  const bulge = flatBeat ? seg(t, 13.9, 16.4, 0, 1) : 0;
  // crack growth 0->1 on "crack"
  const crackU = flatBeat ? seg(t, 15.7, 16.6, 0, 1) : 0;
  // straight ghost wall: appears on "straight wall" (2.1), shakes + dies on "not" (5.0)
  const ghostIn = seg(t, 2.0, 2.7, 0, 1), ghostOut = seg(t, 4.9, 5.5, 1, 0);
  const ghost = 0.42 * ghostIn * ghostOut;
  const ghostShake = t > 4.9 && t < 5.5 ? Math.sin(t * 55) * 0.09 : 0;
  // dam thickness: extra concrete dissolves on "can be thinner" (45.4-46.8)
  const thick = t < 42.6 ? 1 : seg(t, 44.8, 47.2, 1.55, 1);
  const cutaway = t >= 36.6 && t < 42.6;
  const archBeat = t >= 30.8 && t < 36.6;
  const forceBeat = (t >= 20.3 && t < 30.8) || t >= 48.6;
  const pushBeat = (t >= 5.5 && t < 10.7) || t >= 52.7;
  // wall vibration while water pushes hard
  const vib = pushBeat ? Math.sin(t * 40) * 0.02 : 0;

  const dam = useMemo(() => damGeo(curve, bulge, thick), [curve, bulge, thick]);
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
    const out: {o: THREE.Object3D; p: V3; r: number; s: number}[] = [];
    let guard = 0;
    while (out.length < 520 && guard++ < 9000) {
      const x = -36 + rnd() * 72, z = -54 + rnd() * 98, h = terrainH(x, z);
      const slope = Math.abs(terrainH(x + 1.4, z) - h) + Math.abs(terrainH(x, z + 1.4) - h);
      const isRock = rnd() < 0.3;
      if (Math.abs(z) < 5.5 && Math.abs(x) < 16) continue;
      if (z > 30) continue;
      if (z > 5 && Math.abs(x) < 12.5 && !isRock && z < 18) continue;
      if (z > 5 && Math.abs(x) < 12.5 && rnd() < 0.4) continue;
      if (z > 17 && Math.abs(x) < 17 && rnd() < 0.55) continue;
      if (z < -1 && h < 9.1) continue;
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
    for (let y = 0.2; y <= CREST; y += 1.2) pts.push(new THREE.Vector3(x, y, centerZ(x, curve, bulge) + (thickAt(y) * thick) / 2 + 0.04));
    return pts;
  }), [curve, bulge, thick]);

  // glowing curve line that DRAWS itself along the crest on the hook
  const curveLine = useMemo(() => {
    const u = t < 5.5 ? seg(t, 0.3, 2.0, 0, 1) : 1;
    const n = Math.max(2, Math.floor(41 * u)), pts: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      const x = -12.4 + (24.8 * i) / 40;
      pts.push(new THREE.Vector3(x, CREST + 0.85, centerZ(x, curve, bulge)));
    }
    return pts;
  }, [t, curve, bulge]);
  // force pulses travelling along the arch from centre to both mountains
  const pulses: V3[] = [];
  if (forceBeat || archBeat) {
    for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
      const u = ((t * 0.55 + k / 3) % 1 + 1) % 1;
      const x = side * u * 12.6;
      const y = archBeat ? 9.6 : 6.6;
      pulses.push([x, y, centerZ(x, curve, bulge) + (thickAt(y) * thick) / 2 + 0.75]);
    }
  }
  // crack lines that GROW down the flat wall
  const crackLines = useMemo(() => {
    if (crackU <= 0) return [];
    const lines: [number, number][][] = [
      [[0.2, 8.8], [-0.6, 7.0], [0.5, 5.2], [-0.4, 3.4], [0.4, 1.2]],
      [[-2.8, 7.8], [-3.6, 6.0], [-2.9, 4.0], [-3.5, 2.2]],
      [[3.2, 7.4], [4.0, 5.6], [3.3, 3.6]],
      [[-0.6, 7.0], [-2.2, 6.4]], [[0.5, 5.2], [2.3, 4.6]],
    ];
    return lines.map((line) => {
      const pts: THREE.Vector3[] = [], total = line.length - 1;
      for (let i = 0; i <= 14; i++) {
        const d = (i / 14) * total * crackU, j = Math.min(Math.floor(d), total - 1), u = d - j;
        const x = lerp(line[j][0], line[j + 1][0], u), y = lerp(line[j][1], line[j + 1][1], u);
        pts.push(new THREE.Vector3(x, y, centerZ(x, 0, bulge) + thickAt(y) / 2 + 0.1));
      }
      return pts;
    });
  }, [crackU, bulge]);
  // concrete chunks falling from the crack + water jet through it
  const chunks = crackU > 0.25 ? Array.from({length: 9}, (_, i) => {
    const fall = ((t * 0.7 + i * 0.37) % 1);
    return {p: [Math.sin(i * 7.3) * 2.6, 7.6 - fall * 7.2, centerZ(0, 0, bulge) + 2.2 + fall * 1.6] as V3,
      r: [t * (2 + i), t * 3, i] as V3, s: 0.16 + (i % 3) * 0.1};
  }) : [];
  // dissolving extra-concrete particles on "less concrete"
  const dissolve = t >= 44.8 && t < 48.6 ? Array.from({length: 26}, (_, i) => {
    const u = ((t * 0.45 + i * 0.29) % 1);
    const x = -10 + (i * 37 % 20);
    return {p: [x, 9.4 - u * 8.6, centerZ(x, curve, bulge) + 2.6 + u * 1.2] as V3, s: 0.14 + (i % 4) * 0.07};
  }) : [];
  // ripple rings racing across reservoir toward the wall
  const ripples = pushBeat ? Array.from({length: 5}, (_, i) => {
    const u = ((t * 0.5 + i / 5) % 1);
    return {z: -24 + u * 16, r: 1.4 + u * 3.2, op: 0.4 * (1 - u)};
  }) : [];

  return <>
    <color attach="background" args={['#6fb0dc']} />
    <fog attach="fog" args={['#a9cfe4', 95, 210]} />
    <hemisphereLight args={['#d7ecf8', '#5d7a45', 0.78]} />
    <ambientLight intensity={0.06} />
    <directionalLight position={[30, 42, 36]} intensity={2.6} color="#ffedd0" castShadow
      shadow-mapSize={[2048, 2048]} shadow-radius={4} shadow-bias={-0.0004} shadow-normalBias={0.04}
      shadow-camera-left={-46} shadow-camera-right={46} shadow-camera-top={46} shadow-camera-bottom={-30}
      shadow-camera-near={5} shadow-camera-far={150} />
    <directionalLight position={[26, 20, 24]} intensity={0.32} color="#cfe4f5" />

    {!cutaway && <><mesh geometry={terrL} receiveShadow castShadow>
      <meshStandardMaterial map={assets.tex.rock} normalMap={assets.tex.rockN} normalScale={new THREE.Vector2(0.35, 0.35)} vertexColors color={new THREE.Color(2.0, 1.95, 1.8)} roughness={1} envMapIntensity={0.25} /></mesh>
    <mesh geometry={terrR} receiveShadow castShadow>
      <meshStandardMaterial map={assets.tex.rock} normalMap={assets.tex.rockN} normalScale={new THREE.Vector2(0.35, 0.35)} vertexColors color={new THREE.Color(2.0, 1.95, 1.8)} roughness={1} envMapIntensity={0.25} /></mesh>

    {/* reservoir BEHIND only; surface surges toward wall on push beat */}
    <mesh geometry={water} position={[0, pushBeat ? Math.sin(t * 6) * 0.06 : 0, 0]} receiveShadow>
      <meshStandardMaterial color="#0a6496" roughness={0.07} metalness={0.08} transparent opacity={0.98} envMapIntensity={1.25} side={THREE.DoubleSide} />
    </mesh>
    {ripples.map((r, i) => (
      <mesh key={'rip' + i} position={[0, 8.58, r.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[r.r, r.r + 0.28, 40]} />
        <meshBasicMaterial color="#bfe6ff" transparent opacity={r.op} side={THREE.DoubleSide} />
      </mesh>))}

    {/* matte concrete arch dam (vibrates under push) */}
    <group position={[vib, 0, 0]}>
      <mesh geometry={dam} castShadow receiveShadow>
        <meshStandardMaterial map={conc} normalMap={concN}
          normalScale={new THREE.Vector2(0.45, 0.45)} color={new THREE.Color(1.7, 1.62, 1.48)} roughness={1} metalness={0} envMapIntensity={0} side={THREE.DoubleSide} />
      </mesh>
      {joints.map((p, i) => <React.Fragment key={'j' + i}>{tube(p, 0.03, '#5f594f')}</React.Fragment>)}
      <mesh geometry={road} receiveShadow>
        <meshStandardMaterial map={assets.tex.asphalt} color="#8b939c" roughness={1} metalness={0} envMapIntensity={0} side={THREE.DoubleSide} /></mesh>
      {[parD, parU].map((g, i) => (
        <mesh key={i} geometry={g} castShadow>
          <meshStandardMaterial color="#a9a294" roughness={1} metalness={0} envMapIntensity={0} side={THREE.DoubleSide} /></mesh>))}
      {[-10.4, -6.2, -2.1, 2.1, 6.2, 10.4].map((x) => {
        const z = centerZ(x, curve, bulge);
        return <group key={x} position={[x, CREST, z + 0.8]}>
          <mesh position={[0, 0.85, 0]} castShadow><cylinderGeometry args={[0.05, 0.06, 1.7, 8]} />
            <meshStandardMaterial color="#4c565f" roughness={0.5} metalness={0.6} /></mesh>
          <mesh position={[0, 1.86, -0.42]}><sphereGeometry args={[0.13, 12, 10]} />
            <meshStandardMaterial color="#e8e2cc" roughness={0.4} /></mesh>
        </group>;
      })}
      <mesh geometry={ribbonGeo(curve, bulge, CREST + 0.1, 0, 0.16)}><meshStandardMaterial color="#f2c230" roughness={0.7} side={THREE.DoubleSide} /></mesh>
      {!cutaway && [-1, 1].map((s) => (
        <Box key={s} p={[s * 13.4, 4.4, centerZ(s * 13.4, curve, bulge) + 0.2]} s={[2.7, 9.2, 4.3]}
          c={forceBeat || archBeat ? '#c9a45c' : '#98938a'} rough={1} r={[0, s * -0.38, 0]} />))}
    </group>

    {/* foundation plinth: dam toe sits ON ground, never floating */}
    {!cutaway && <Box p={[0, -0.9, -0.6]} s={[27.5, 2.4, 8.5]} c="#8d8578" rough={1} />}
    {/* straight ghost wall: rises, shakes, rejected */}
    {ghost > 0.01 && <group position={[ghostShake, 0, 0]}>
      <mesh position={[0, 5.1 * ghostIn, 1.6]} scale={[1, Math.max(ghostIn, 0.01), 1]}>
        <boxGeometry args={[24, 10.2, 0.45]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={ghost} roughness={0.6} depthWrite={false} /></mesh>
      {t > 4.9 && <>
        <Box p={[0, 6.4, 2.1]} s={[7.5, 0.55, 0.3]} c="#e83c00" r={[0, 0, 0.62]} />
        <Box p={[0, 6.4, 2.1]} s={[7.5, 0.55, 0.3]} c="#e83c00" r={[0, 0, -0.62]} />
      </>}
    </group>}
    {/* glowing curve line draws along crest (hook + strength + final) */}
    {(t < 5.5 || t >= 48.6) && tube(curveLine, 0.14, '#ffb300', 0.9)}

    {scatter.map((s, i) => (
      <group key={i} position={s.p} rotation={[0, s.r, 0]} scale={s.s}><primitive object={s.o} /></group>))}</>}

    {/* WATER PUSH: big arrows DRIVE into the wall, again and again */}
    {pushBeat && [-6.5, -3.2, 0, 3.2, 6.5].map((x, i) => (
      <DriveArrow key={'push' + i} t={t} phase={i * 0.19} speed={0.85} travel={4.6}
        p={[x, 9.35 + (i % 2) * 0.55, centerZ(x, curve, bulge) - 9.2]} s={1.75} c="#e83c00" />))}
    {/* flat wall: ALL push lands in the middle */}
    {flatBeat && [-1.6, 0, 1.6].map((x, i) => (
      <DriveArrow key={'mid' + i} t={t} phase={i * 0.3} speed={1.0} travel={3.6}
        p={[x, 6.6 - i * 1.5, -6.4]} s={1.55} c="#e83c00" />))}
    {/* growing cracks + falling chunks + water jet through crack */}
    {crackLines.map((p, i) => <React.Fragment key={'cr' + i}>{tube(p, 0.11, '#241c10')}</React.Fragment>)}
    {chunks.map((c, i) => <Box key={'ch' + i} p={c.p} s={[c.s, c.s, c.s]} c="#8d8578" r={c.r} rough={1} />)}
    {crackU > 0.6 && <mesh position={[0, 4.6, centerZ(0, 0, bulge) + 3.4]} rotation={[Math.PI / 2.25, 0, 0]}>
      <cylinderGeometry args={[0.16, 0.42, 4.6, 10]} />
      <meshStandardMaterial color="#57b6e8" transparent opacity={0.75} roughness={0.15} /></mesh>}

    {/* FORCE TRAVELS: pulses run along arch into mountains + sideways drive arrows */}
    {pulses.map((p, i) => <GlowBall key={'pulse' + i} p={p} />)}
    {forceBeat && [-1, 1].map((s) => (
      <DriveArrow key={'side' + s} t={t} phase={s > 0 ? 0.5 : 0} speed={0.7} travel={4.4}
        p={[s * 3.4, 6.6, centerZ(s * 3.4, curve, bulge) + 3.1]} yaw={s * Math.PI / 2.15} s={1.6} c="#e8a100" />))}
    {/* mountain impact glow rings where force lands */}
    {(forceBeat || archBeat) && [-1, 1].map((s) => {
      const u = ((t * 0.55) % 1);
      return <mesh key={'ring' + s} position={[s * 13.6, 6.6, centerZ(s * 13, curve, bulge) + 2.4]}>
        <ringGeometry args={[0.7 + u * 1.7, 0.95 + u * 1.7, 32]} />
        <meshBasicMaterial color="#ffb300" transparent opacity={0.8 * (1 - u)} side={THREE.DoubleSide} />
      </mesh>;
    })}

    {/* ARCH: weight arrow presses centre, load splits to ends */}
    {archBeat && <>
      <DriveArrow t={t} speed={0.8} travel={1.6} p={[0, 14.6, centerZ(0, curve, bulge) + 1.4]} s={1.5} c="#e83c00" />
      {tube(Array.from({length: 25}, (_, i) => {
        const x = -11.5 + (23 * i) / 24;
        return new THREE.Vector3(x, 9.6, centerZ(x, curve, bulge) + thickAt(9.6) / 2 + 0.75);
      }), 0.09, '#f06400', 0.5)}
    </>}

    {/* DEPTH PROFILE DIAGRAM: water column vs stepped dam profile, arrows grow with depth */}
    {cutaway && <group>
      <Box p={[0, -2.2, 0]} s={[32, 4.4, 7]} c="#7a6a50" rough={1} />
      <mesh position={[-6.8, 4.25, 0]}><boxGeometry args={[11.5, 8.5, 3.2]} />
        <meshStandardMaterial color="#0d6d9e" transparent opacity={0.72} roughness={0.15} /></mesh>
      <mesh position={[-6.8, 8.56, 0]}><boxGeometry args={[11.5, 0.14, 3.2]} />
        <meshStandardMaterial color="#57b6e8" roughness={0.1} /></mesh>
      {Array.from({length: 11}, (_, i) => {
        const y = i * 0.95, w = thickAt(y + 0.5) * 1.7;
        return <Box key={'slab' + i} p={[1.2 + w / 2 - thickAt(0.5) * 0.85, y + 0.47, 0]} s={[w, 0.97, 3.2]} c={i < 3 ? '#a89a80' : '#b8ab90'} rough={1} />;
      })}
      {[8, 6.2, 4.4, 2.6, 1.0].map((y, i) => (
        <DriveArrow key={'dep' + i} t={t} phase={i * 0.16} speed={0.9} travel={1.7 + i * 0.8}
          p={[-8.4, y, 2.1]} yaw={Math.PI / 2} s={0.75 + i * 0.38} c={i > 2 ? '#e83c00' : '#f06400'} />))}
      <Box p={[1.2 - thickAt(0.5) * 0.85 + (thickAt(CREST) * 1.7) / 2, CREST + 0.85, 0]}
        s={[thickAt(CREST) * 1.7 * seg(t, 40.9, 41.7, 0, 1), 0.55, 0.6]} c="#57b6e8" />
      <Box p={[1.2, -0.15, 2.2]}
        s={[thickAt(0.5) * 1.7 * seg(t, 41.2, 42.2, 0, 1), 0.8, 0.6]} c="#e8a100" />
    </group>}

    {/* THINNER: ghost extra concrete + dissolving particles */}
    {t >= 42.6 && t < 48.6 && <group>
      <mesh position={[0, 5.1, 3.6]} scale={[1, 1, seg(t, 44.8, 47.2, 1, 0.12)]}>
        <boxGeometry args={[23.5, 10.2, 3.4]} />
        <meshStandardMaterial color="#f0a832" transparent opacity={0.2} roughness={0.7} depthWrite={false} /></mesh>
      {dissolve.map((d, i) => <Box key={'dis' + i} p={d.p} s={[d.s, d.s, d.s]} c="#c9b896" rough={1} />)}
    </group>}
  </>;
};

export const Dam2: React.FC = () => {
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
        asphalt: await load('pbr/asphalt_03_diff_1k.jpg', 10, 1),
        rock: await load('pbr/rock_face_diff.jpg', 42, 42),
        rockN: await load('pbr/rock_face_nor.jpg', 42, 42, false),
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
        camera={{fov: 50, near: 0.1, far: 340, position: [-17, 16, 34]}}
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
