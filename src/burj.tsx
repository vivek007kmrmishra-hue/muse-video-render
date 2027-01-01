import React, {useEffect, useMemo, useState} from 'react';
import {useThree} from '@react-three/fiber';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {clone as skeletonClone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {EffectComposer, Bloom, Vignette, SMAA} from '@react-three/postprocessing';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig, interpolate, Easing} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';

// Burj Khalifa — true proportions in metres: 828 m top, triple-lobed Y footprint,
// spiral setbacks, 192 foundation piles (115 m deep, exaggerated for visibility
// on Vivek's order). Character = "you" standing on the flat top of the final
// straight cylinder section — no cone/taper at the top.
const H = 828;
const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
const seg = (t: number, a: number, b: number, f: number, to: number) =>
  interpolate(t, [a, b], [f, to], {...clamp, easing: Easing.inOut(Easing.quad)});
const lerp = THREE.MathUtils.lerp;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

// camera keys [t, pos, look, fov] synced to narration word timings
const KEYS: [number, [number, number, number], [number, number, number], number][] = [
  [0, [6.8, 829.4, 5.8], [0, 829.5, 0], 40], [3.6, [6.0, 829.7, 5.1], [0, 829.5, 0], 40],
  [4.3, [9.2, 826.9, 7.8], [0, 828.8, 0], 42], [7.2, [8.0, 827.5, 6.8], [0, 828.9, 0], 42],
  [7.5, [430, 470, 640], [0, 380, 40], 48], [13, [395, 455, 590], [0, 385, 40], 48],
  [13.3, [11, 824.5, 9.5], [0, 828.9, 0], 44], [15.8, [9, 825.5, 7.8], [0, 829.0, 0], 44],
  [16.1, [390, 300, 590], [0, 380, 30], 48], [19, [360, 310, 545], [0, 380, 30], 48],
  [19.4, [40, 1080, 340], [0, 300, 0], 48], [23.8, [25, 1010, 315], [0, 300, 0], 48],
  [24.8, [400, 430, 520], [0, 340, 0], 48], [31.5, [370, 420, 485], [0, 340, 0], 48],
  [32, [235, 520, 340], [0, 460, 0], 46], [37, [210, 505, 310], [0, 455, 0], 46],
  [37.5, [300, 560, 400], [0, 500, 0], 48], [43.5, [275, 545, 370], [0, 495, 0], 48],
  [44.2, [70, -2, 275], [0, -62, 0], 48], [50, [60, -8, 255], [0, -64, 0], 48],
  [50.7, [6.8, 829.4, 5.8], [0, 829.5, 0], 40], [54.8, [6.0, 829.7, 5.1], [0, 829.5, 0], 40],
  [55.4, [420, 460, 630], [0, 380, 40], 48], [60.3, [385, 475, 585], [0, 385, 40], 48],
];
function camAt(t: number) {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], u = seg(t, a[0], b[0], 0, 1), L = (x: number, y: number) => x + (y - x) * u;
  return {
    pos: [L(a[1][0], b[1][0]), L(a[1][1], b[1][1]), L(a[1][2], b[1][2])] as [number, number, number],
    look: [L(a[2][0], b[2][0]), L(a[2][1], b[2][1]), L(a[2][2], b[2][2])] as [number, number, number],
    fov: L(a[3], b[3]),
  };
}

const Box: React.FC<{p: [number, number, number]; s: [number, number, number]; c: string; r?: [number, number, number]; rough?: number; metal?: number; op?: number; map?: THREE.Texture}> =
  ({p, s, c, r, rough = 0.85, metal = 0, op = 1, map}) => (
    <mesh position={p} rotation={r} castShadow receiveShadow><boxGeometry args={s} />
      <meshStandardMaterial color={c} map={map} roughness={rough} metalness={metal} transparent={op < 1} opacity={op} envMapIntensity={0.85} /></mesh>);
const tube = (pts: THREE.Vector3[], r: number, c: string, e = 0, op = 1) => (
  <mesh castShadow={false}><tubeGeometry args={[new THREE.CatmullRomCurve3(pts), 48, r, 6]} />
    <meshStandardMaterial color={c} roughness={0.7} emissive={c} emissiveIntensity={e} transparent={op < 1} opacity={op} /></mesh>);

function prep(src: THREE.Object3D, targetH: number) {
  const o = skeletonClone(src);
  const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  o.position.set(-c.x, -b.min.y, -c.z);
  const g = new THREE.Group(); g.add(o); g.scale.setScalar(targetH / Math.max(s.y, 0.001));
  g.traverse((x: any) => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } });
  return g;
}

// glass curtain-wall texture drawn in code: blue panes + silver mullions
function glassTexture(): THREE.Texture {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
  const g = cv.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#e6eef3'); grad.addColorStop(0.5, '#a9c2d2'); grad.addColorStop(1, '#eef4f7');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) {
    g.fillStyle = `rgba(${40 + ((x * 37 + y * 53) % 60)},${95 + ((x * 29 + y * 41) % 55)},${130 + ((x * 17 + y * 23) % 60)},0.55)`;
    g.fillRect(x * 16 + 1, y * 64 + 2, 14, 60);
  }
  g.strokeStyle = '#eef5f8'; g.lineWidth = 3;
  for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, 256); g.stroke(); }
  g.lineWidth = 1.5; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); }
  const tx = new THREE.CanvasTexture(cv);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;

  return tx;
}

// Detailed curtain-wall facade: floor slabs, window grid, silver mullions,
// varied pane reflections (surroundings at Burj-model quality level)
function facadeTexture(seed: number, floors: number): THREE.Texture {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#c8d6df'; g.fillRect(0, 0, 512, 512);
  const cols = 14, fh = 512 / floors, cw = 512 / cols;
  for (let y = 0; y < floors; y++) for (let x = 0; x < cols; x++) {
    const v = ((x * 37 + y * 61 + seed * 97) % 100) / 100;
    const grad = g.createLinearGradient(x * cw, y * fh, (x + 1) * cw, (y + 1) * fh);
    grad.addColorStop(0, `rgb(${120 + v * 90},${165 + v * 55},${195 + v * 45})`);
    grad.addColorStop(0.55, `rgb(${55 + v * 55},${95 + v * 50},${130 + v * 50})`);
    grad.addColorStop(1, `rgb(${140 + v * 70},${180 + v * 40},${205 + v * 35})`);
    g.fillStyle = grad; g.fillRect(x * cw + 2, y * fh + 2, cw - 4, fh - 4);
  }
  g.fillStyle = 'rgba(240,246,250,0.95)';
  for (let x = 0; x <= cols; x++) g.fillRect(x * cw - 1.5, 0, 3, 512);
  for (let y = 0; y <= floors; y++) g.fillRect(0, y * fh - 1.5, 512, 3);
  const tx = new THREE.CanvasTexture(cv);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  return tx;
}
// Sandstone cladding with block joints + arched window rows (Mall / Souk / Old Town)
function stoneTexture(): THREE.Texture {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#d9c49c'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
    const v = ((x * 41 + y * 29) % 40) - 20;
    g.fillStyle = `rgb(${217 + v},${196 + v},${156 + v})`;
    g.fillRect(x * 64 + ((y % 2) * 32) - 32, y * 32 + 1, 62, 30);
  }
  for (let r = 0; r < 3; r++) for (let x = 0; x < 8; x++) {
    const wx = x * 64 + 18, wy = 60 + r * 160;
    g.fillStyle = '#4a3b28'; g.beginPath();
    g.moveTo(wx, wy + 72); g.lineTo(wx, wy + 18); g.arc(wx + 14, wy + 18, 14, Math.PI, 0);
    g.lineTo(wx + 28, wy + 72); g.closePath(); g.fill();
    g.fillStyle = 'rgba(150,195,220,0.75)'; g.fillRect(wx + 4, wy + 22, 20, 46);
  }
  const tx = new THREE.CanvasTexture(cv);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  return tx;
}
// Paving / plaza ground with tile joints and tonal variation
function groundTexture(base: string, joint: string, tiles: number): THREE.Texture {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512;
  const g = cv.getContext('2d')!;
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  const t = 512 / tiles;
  for (let y = 0; y < tiles; y++) for (let x = 0; x < tiles; x++) {
    const v = ((x * 53 + y * 37) % 36) - 18;
    g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 250 : 10},${v > 0 ? 235 : 5},${Math.abs(v) / 340})`;
    g.fillRect(x * t, y * t, t, t);
  }
  g.strokeStyle = joint; g.lineWidth = 1;
  for (let i = 0; i <= tiles; i++) {
    g.beginPath(); g.moveTo(i * t, 0); g.lineTo(i * t, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i * t); g.lineTo(512, i * t); g.stroke();
  }
  const tx = new THREE.CanvasTexture(cv);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  return tx;
}

// ---- Burj geometry: 26 stepped tiers to 585 m + spire to 828 m ----
// each wing steps back at a different height (spiral setbacks confuse the wind)
const WING_ANGLES = [Math.PI / 2, Math.PI / 2 + (2 * Math.PI) / 3, Math.PI / 2 + (4 * Math.PI) / 3];
// Reference silhouette (images.jpeg / images__1): slender silver needle,
// rounded triple lobes (NOT a pyramid), spiral setbacks: each lobe ends at a
// different height, long stepped spire above ~600 m to the 828 m tip.
const PROFILE: [number, number][] = [ // [height m, half-width m]
  [0, 47], [80, 44], [160, 40], [240, 35.5], [320, 31], [400, 26.5],
  [470, 22], [530, 18], [585, 14.5], [620, 11.5], [660, 9], [700, 7],
  [740, 5.2], [780, 3.6], [810, 2.2], [828, 0.4]];
function halfWidth(y: number) {
  for (let i = 1; i < PROFILE.length; i++) {
    if (y <= PROFILE[i][0]) {
      const [y0, w0] = PROFILE[i - 1], [y1, w1] = PROFILE[i];
      return w0 + (w1 - w0) * ((y - y0) / (y1 - y0));
    }
  }
  return 0.4;
}
const LOBE_END = [400, 495, 585]; // spiral: lobes step back one by one

const Burj: React.FC<{glass: THREE.Texture; sway: number; glowWings: boolean; highlightSetbacks: boolean}> =
  ({glass, sway, glowWings, highlightSetbacks}) => {
    const tiers = useMemo(() => {
      const out: React.ReactNode[] = [];
      const th = 15; // tier height; radius changes in steps = visible setbacks
      for (let y0 = 0; y0 < 600; y0 += th) {
        const y = y0 + th / 2;
        const stepY = Math.floor(y0 / (th * 3)) * th * 3; // plateau 45 m, then step in
        const hw = halfWidth(stepY + 20);
        const setbackTier = highlightSetbacks && (y0 % (th * 3) === 0) && y0 > 0;
        const mat = (
          <meshStandardMaterial map={glass} color={setbackTier ? '#f4ecd9' : '#f2f7fa'}
            roughness={0.18} metalness={0.5} envMapIntensity={1.25}
            emissive={setbackTier ? '#f06400' : '#000000'} emissiveIntensity={setbackTier ? 0.08 : 0} />);
        // central core (rounded)
        out.push(
          <mesh key={'c' + y0} position={[0, y, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[hw * 0.44, hw * 0.46, th + 0.5, 24]} />{mat}</mesh>);
        // three rounded lobes = Y footprint
        WING_ANGLES.forEach((a, k) => {
          const end = LOBE_END[k];
          if (y0 >= end) return;
          const fade = clamp01((end - y0) / 90); // lobe shrinks into core near its top
          const off = hw * 0.5 * (0.35 + 0.65 * fade);
          const r = hw * 0.5 * (0.45 + 0.55 * fade);
          const cx = Math.cos(a) * off, cz = Math.sin(a) * off;
          out.push(
            <mesh key={`l${y0}-${k}`} position={[cx, y, cz]} castShadow receiveShadow>
              <cylinderGeometry args={[r * 0.97, r, th + 0.5, 24]} />
              <meshStandardMaterial map={glass} color={glowWings ? '#f6efdd' : '#eaf2f7'}
                roughness={0.18} metalness={0.5} envMapIntensity={1.25}
                emissive={setbackTier ? '#f06400' : '#000000'}
                emissiveIntensity={setbackTier ? 0.08 : 0} /></mesh>);
          // bright silver nose fin on the lobe tip (reference vertical fin)
          const fx = Math.cos(a) * (off + r * 0.92), fz = Math.sin(a) * (off + r * 0.92);
          out.push(
            <mesh key={`f${y0}-${k}`} position={[fx, y, fz]} rotation={[0, -a, 0]} castShadow>
              <boxGeometry args={[2.2, th + 0.5, Math.max(2.4, r * 0.34)]} />
              <meshStandardMaterial color="#ffffff" roughness={0.22} metalness={0.75} envMapIntensity={1.35} /></mesh>);
        });
        // silver terrace ledge at each setback step
        if (y0 > 0 && y0 % (th * 3) === 0) out.push(
          <mesh key={'r' + y0} position={[0, y0, 0]} receiveShadow>
            <cylinderGeometry args={[hw * 0.8, hw * 0.8, 1.3, 36]} />
            <meshStandardMaterial color="#d7e4ec" roughness={0.35} metalness={0.65} envMapIntensity={1.15} /></mesh>);
      }
      // stepped needle spire 600 -> 828 m
      for (let y0 = 600; y0 < 824; y0 += 28) {
        const r = halfWidth(y0 + 14);
        out.push(
          <mesh key={'s' + y0} position={[0, y0 + 14, 0]} castShadow>
            <cylinderGeometry args={[Math.max(0.5, r * 0.9), r + 0.4, 28.5, 20]} />
            <meshStandardMaterial map={glass} color="#e8f1f7" roughness={0.18} metalness={0.55} envMapIntensity={1.3} /></mesh>);
        out.push(
          <mesh key={'sr' + y0} position={[0, y0, 0]}>
            <cylinderGeometry args={[r + 0.55, r + 0.55, 1.2, 20]} />
            <meshStandardMaterial color="#d7e4ec" roughness={0.35} metalness={0.65} /></mesh>);
      }
      out.push(
        <mesh key="tip" position={[0, (818 + H) / 2, 0]}>
          <cylinderGeometry args={[0.06, 1.15, H - 818, 10]} />
          <meshStandardMaterial color="#ffffff" roughness={0.22} metalness={0.8} /></mesh>);
      return out;
    }, [glass, glowWings, highlightSetbacks]);
    return <group rotation={[0, 0, sway]}>{tiers}</group>;
  };

// exactly 192 piles inside the Y footprint
function pilePositions(): [number, number][] {
  const pts: [number, number][] = [];
  const inY = (x: number, z: number) => {
    if (Math.hypot(x, z) < 15) return true;
    return WING_ANGLES.some((a) => {
      const dx = Math.cos(a), dz = Math.sin(a);
      const along = x * dx + z * dz, side = Math.abs(-x * dz + z * dx);
      return along > 0 && along < 46 && side < 10.5;
    });
  };
  for (let gx = -46; gx <= 46; gx += 3.8) for (let gz = -46; gz <= 46; gz += 3.8)
    if (inY(gx, gz)) pts.push([gx, gz]);
  // trim / pad deterministically to exactly 192
  pts.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  const out = pts.slice(0, 192);
  let k = 0;
  while (out.length < 192) { const a = (k * 2.39996) % (Math.PI * 2), r = 6 + (k % 9); out.push([Math.cos(a) * r, Math.sin(a) * r]); k++; }
  return out;
}


// ---- Real science through animation: flowing wind particles, no arrows ----
// Particles stream in from windward side, deflect around tower body,
// split around Y lobes, break into scattered vortices above setbacks.
const WindFlow: React.FC<{t: number; mode: 'hit'|'split'|'break'|'calm'; topY?: number}> = ({t, mode}) => {
  const N = 420;
  const geo = useMemo(() => {
    const pos = new Float32Array(N * 6);
    const col = new Float32Array(N * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }, []);
  useEffect(() => {
    const pos = (geo.attributes.position as THREE.BufferAttribute).array as Float32Array;
    const col = (geo.attributes.color as THREE.BufferAttribute).array as Float32Array;
    for (let i = 0; i < N; i++) {
      const seed = (i * 2654435761 % 10000) / 10000;
      const lane = (i % 28) / 27;              // vertical lanes
      const y0 = 90 + lane * 700;
      const speed = 0.055 + seed * 0.05;
      let u = (seed + t * speed) % 1;           // travel 0..1 windward -> leeward
      let x = -520 + u * 1040;
      let z = ((i * 37) % 100) / 100 * 360 - 180;
      let y = y0 + Math.sin(t * 2 + i) * 6;
      const hw = halfWidth(Math.min(y, 820)) + 26;
      const d = Math.hypot(x, z);
      // deflect around tower body
      if (d < hw + 90 && Math.abs(x) < hw + 90) {
        const push = (1 - Math.max(0, d - hw) / 90);
        z += Math.sign(z || 1) * push * push * 95;
        y += push * 14;
        x -= push * 18; // slow at face
      }
      if (mode === 'split') {
        // stream splits into three channels around Y lobes
        const ch = (i % 3) - 1;
        if (x > -140 && x < 260) z += ch * 55 * Math.sin(Math.min(1, Math.max(0, (x + 140) / 400)) * Math.PI);
      }
      if (mode === 'break' && x > -60) {
        // vortex shedding breaks: scatter + swirl, rhythm destroyed at setbacks
        const b = Math.min(1, (x + 60) / 260);
        const sw = t * (3 + seed * 4) + i * 1.7;
        y += Math.sin(sw) * 46 * b; z += Math.cos(sw * 0.9) * 52 * b;
        x += Math.sin(sw * 0.6) * 22 * b;
      }
      if (mode === 'calm') { y += Math.sin(t * 1.2 + i) * 10; }
      const trail = mode === 'break' && x > 0 ? 9 : 26;
      const j = i * 6;
      pos[j] = x - trail; pos[j + 1] = y; pos[j + 2] = z;
      pos[j + 3] = x; pos[j + 4] = y; pos[j + 5] = z;
      const warm = mode === 'hit' ? 1 : 0.85;
      col[j] = 0.75 * warm; col[j + 1] = 0.88; col[j + 2] = 1.0;
      col[j + 3] = 1.0; col[j + 4] = 0.97; col[j + 5] = 0.9;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  });
  return <lineSegments geometry={geo}>
    <lineBasicMaterial vertexColors transparent opacity={0.75} depthWrite={false} /></lineSegments>;
};
// Force pulses travelling through Y wings: windward wing -> core -> other wings
const YForce: React.FC<{t: number}> = ({t}) => (
  <group>{WING_ANGLES.map((a, k) => (
    <group key={k}>{Array.from({length: 7}, (_, i) => {
      const u = (i / 7 + t * 0.22) % 1;
      const r = k === 0 ? 46 - u * 38 : 8 + u * 38;
      const y = 330 + Math.sin(u * Math.PI) * 26;
      return <mesh key={i} position={[Math.cos(a) * r, y, Math.sin(a) * r]}>
        <sphereGeometry args={[8.5 - Math.abs(u - 0.5) * 5, 14, 12]} />
        <meshStandardMaterial color="#ffd27a" emissive="#ff9a1f" emissiveIntensity={1.6} roughness={0.3} transparent opacity={0.92} /></mesh>;
    })}</group>))}
    <mesh position={[0, 340, 0]}><sphereGeometry args={[15 + Math.sin(t * 5) * 3, 20, 16]} />
      <meshStandardMaterial color="#ffe2a8" emissive="#ff9a1f" emissiveIntensity={1.1} transparent opacity={0.75} roughness={0.3} /></mesh>
  </group>);
// Vortex rings shedding alternately at setback heights, breaking apart
const Vortices: React.FC<{t: number}> = ({t}) => (
  <group>{[400, 495, 585].map((y, k) => Array.from({length: 4}, (_, i) => {
    const u = (i / 4 + t * 0.16 + k * 0.23) % 1;
    const side = (i + k) % 2 === 0 ? 1 : -1;
    return <mesh key={k + '-' + i} position={[40 + u * 330, y + Math.sin(u * 9 + k) * 22, side * (55 + u * 95)]}
      rotation={[Math.PI / 2.4, 0, u * 6]} scale={1 + u * 2.4}>
      <torusGeometry args={[17, 2.6, 8, 36]} />
      <meshStandardMaterial color="#ffffff" transparent opacity={0.5 * (1 - u)} roughness={0.4} depthWrite={false} /></mesh>;
  }))}</group>);

type Assets = {hero: THREE.Object3D; heroAnims: THREE.AnimationClip[]; palm: THREE.Object3D; burj: THREE.Object3D};
const Scene: React.FC<{assets: Assets}> = ({assets}) => {
  const frame = useCurrentFrame(); const {fps} = useVideoConfig(); const t = frame / fps;
  const {camera} = useThree();
  useEffect(() => {
    const c = camAt(t); camera.position.set(...c.pos);
    (camera as THREE.PerspectiveCamera).fov = c.fov; camera.lookAt(...c.look); camera.updateProjectionMatrix();
  });
  const glass = useMemo(glassTexture, []);
  const facades = useMemo(() => [facadeTexture(1, 28), facadeTexture(2, 36), facadeTexture(3, 22), facadeTexture(4, 44)], []);
  const tipTex = useMemo(() => { const t = facadeTexture(5, 40); t.repeat.set(6, 2); return t; }, []);
  const stone = useMemo(() => { const t = stoneTexture(); t.repeat.set(3, 1); return t; }, []);
  const stoneSmall = useMemo(() => { const t = stoneTexture(); t.repeat.set(1.4, 0.8); return t; }, []);
  const plazaTex = useMemo(() => { const t = groundTexture('#d3c5a9', 'rgba(120,105,80,0.22)', 8); t.repeat.set(16, 16); return t; }, []);
  const cityTex = useMemo(() => { const t = groundTexture('#bcb096', 'rgba(105,95,75,0.16)', 6); t.repeat.set(30, 30); return t; }, []);
  const grassTex = useMemo(() => { const t = groundTexture('#74b364', 'rgba(50,110,45,0.14)', 10); t.repeat.set(8, 8); return t; }, []);
  const asphaltTex = useMemo(() => { const t = groundTexture('#3c424a', 'rgba(15,18,22,0.6)', 8); t.repeat.set(60, 3); return t; }, []);
  const hero = useMemo(() => prep(assets.hero, 1.78), [assets]);
  // Character body movements: idle clip + additive balance/wobble/look-down/nod poses per narration beat
  const heroRig = useMemo(() => {
    const mixer = new THREE.AnimationMixer(hero);
    const idle = assets.heroAnims.find((a) => a.name === 'idle');
    const yes = assets.heroAnims.find((a) => a.name === 'emote-yes');
    const idleA = idle ? mixer.clipAction(idle) : null;
    const yesA = yes ? mixer.clipAction(yes) : null;
    idleA?.play(); yesA?.play();
    const node = (n: string) => hero.getObjectByName(n) as THREE.Object3D | undefined;
    return {mixer, idleA, yesA, armL: node('arm-left'), armR: node('arm-right'),
      head: node('head'), torso: node('torso'), legL: node('leg-left'), legR: node('leg-right')};
  }, [assets, hero]);
  useEffect(() => {
    const env = (a: number, b: number, c: number, d: number) =>
      clamp01((t - a) / (b - a)) * (1 - clamp01((t - c) / (d - c)));
    const balance = Math.max(env(3.9, 4.6, 15.6, 16.4), env(50.2, 50.9, 53.2, 54.2) * 0.35);
    const wobble = env(13.1, 13.5, 15.2, 15.9);
    const calm = env(50.7, 51.4, 54.4, 55.2);
    const triumph = env(55.2, 56.2, 60.3, 61.5);
    if (heroRig.yesA) heroRig.yesA.setEffectiveWeight(calm * 0.85);
    if (heroRig.idleA) heroRig.idleA.setEffectiveWeight(1 - calm * 0.6);
    heroRig.mixer.setTime(t);
    const flap = Math.sin(t * 7.5) * 0.38 * wobble + Math.sin(t * 2.2) * 0.10 * balance;
    const armOut = balance * 1.25 + triumph * 2.55 + flap;
    if (heroRig.armL) heroRig.armL.rotation.x += armOut;
    if (heroRig.armR) heroRig.armR.rotation.x -= armOut * (1 - wobble * 0.25) + Math.sin(t * 8.6) * 0.3 * wobble;
    if (heroRig.torso) {
      heroRig.torso.rotation.z += Math.sin(t * 2.1) * (0.05 + balance * 0.10) + Math.sin(t * 6.4) * 0.16 * wobble;
      heroRig.torso.rotation.x += balance * 0.10 - triumph * 0.08;
    }
    if (heroRig.head) {
      // look down at bending feet, glance around hook, nod calmly at payoff (smile beat)
      heroRig.head.rotation.x += env(4.2, 4.9, 6.9, 7.6) * 0.55 + env(13.2, 13.6, 15.4, 16.0) * 0.3
        + Math.sin(t * 3.4) * 0.14 * calm - triumph * 0.18;
      heroRig.head.rotation.y += Math.sin(t * 0.9) * 0.28 * env(-0.1, 0.4, 3.4, 4.2)
        + Math.sin(t * 5.2) * 0.22 * wobble;
    }
    if (heroRig.legL) heroRig.legL.rotation.z += balance * 0.10;
    if (heroRig.legR) heroRig.legR.rotation.z -= balance * 0.10;
  });
  // Sketchfab model "( FREE ) Burj Khalifa Dubai" by SDC PERFORMANCE, CC-BY-4.0
  const burjModel = useMemo(() => {
    // scale so tip = exactly 828 m, base at y=0, and needle tip centred on x/z=0
    // (bbox centre is offset by the asymmetric lobes, so align by highest vertex)
    const o = skeletonClone(assets.burj);
    o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o);
    const size = b.getSize(new THREE.Vector3());
    const v = new THREE.Vector3(); let tip = new THREE.Vector3(0, -Infinity, 0);
    o.traverse((x: any) => {
      if (!x.isMesh) return;
      const pos = x.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(x.matrixWorld);
        if (v.y > tip.y) tip = v.clone();
      }
    });
    const s = (H - 14) / Math.max(size.y, 0.001); // model to 814 m, needle taper completes 828 m
    o.position.set(-tip.x, -b.min.y, -tip.z);
    const g = new THREE.Group(); g.add(o); g.scale.setScalar(s);
    g.traverse((x: any) => {
      if (x.isMesh) {
        x.castShadow = false; x.receiveShadow = true;
        const mats = Array.isArray(x.material) ? x.material : [x.material];
        mats.forEach((m: any) => {
          if (!m) return;
          m.envMapIntensity = 1.8;
          if (m.name === 'Vitres') { m.roughness = 0.12; m.metalness = 0.75; m.color?.set('#6f9db8'); }
          if (m.name === 'Rebord') { m.roughness = 0.18; m.metalness = 0.9; m.color?.set('#f4e8d8'); }
        });
      }
    });
    return g;
  }, [assets]);
  const palms = useMemo(() => {
    const base = prep(assets.palm, 15);
    const out: {o: THREE.Object3D; p: [number, number, number]; r: number}[] = [];
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2, rx = 215 + (i % 3) * 16, rz = 150 + (i % 3) * 13;
      out.push({o: skeletonClone(base), p: [Math.cos(a) * rx, 0, 95 + Math.sin(a) * rz], r: i * 1.7});
    }
    for (let i = 0; i < 18; i++) out.push({o: skeletonClone(base), p: [-320 + i * 38, 0, 330 + (i % 2) * 14], r: i * 2.3});
    for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2;
      out.push({o: skeletonClone(base), p: [-60 + Math.cos(a) * 305, 0, 210 + Math.sin(a) * 195], r: i * 2.1}); }
    return out;
  }, [assets]);
  const piles = useMemo(pilePositions, []);
  const towers = useMemo(() => {
    let seed = 987654; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const out: {p: [number, number, number]; s: [number, number, number]; c: string; r: number}[] = [];
    const cols = ['#8fb4c9', '#a9c3d4', '#7d9db4', '#c2b49a', '#93a8b8', '#b7c9d6'];
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2, rad = 330 + rnd() * 520;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad - 60;
      if (z > 40 && Math.abs(x) < 330) continue; // keep lake/mall foreground clear
      const h = 55 + rnd() * rnd() * 265, w = 26 + rnd() * 34;
      out.push({p: [x, h / 2, z], s: [w, h, w * (0.7 + rnd() * 0.6)], c: cols[i % cols.length], r: rnd() * 0.8});
    }
    return out;
  }, []);
  const clouds = useMemo(() => {
    let seed = 13579; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    return Array.from({length: 26}, () => ({
      p: [(rnd() - 0.5) * 1900, 480 + rnd() * 420, (rnd() - 0.5) * 1900] as [number, number, number],
      s: 55 + rnd() * 95,
    })).filter((c) => Math.hypot(c.p[0], c.p[2]) > 260);
  }, []);

  const swayBeat = t >= 4.3 && t < 15.8;
  const sway = swayBeat ? Math.sin(t * 2.1) * 0.0018 : Math.sin(t * 1.4) * 0.0007; // ≈1.5 m at the tip
  const topX = -Math.sin(sway) * 823;
  const yBeat = t >= 19.4 && t < 24.8, wingsBeat = t >= 24.8 && t < 32;
  const setbackBeat = t >= 32 && t < 37.5, confusedBeat = t >= 37.5 && t < 44.2;
  const pilesBeat = t >= 44.2 && t < 50.7, finalBeat = t >= 55.4;
  const windBeat = (t >= 7.5 && t < 13) || (t >= 13.3 && t < 15.8) || wingsBeat || confusedBeat || finalBeat;

  return <>
    <color attach="background" args={['#f2c184']} />
    {/* golden-hour sky dome: warm horizon -> soft blue zenith */}
    <mesh position={[0, 300, 0]} renderOrder={-10}>
      <sphereGeometry args={[2900, 32, 20]} />
      <shaderMaterial side={THREE.BackSide} depthWrite={false} fog={false}
        vertexShader={'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }'}
        fragmentShader={'varying vec3 vP; void main(){ float h=clamp(normalize(vP).y*0.5+0.5,0.0,1.0); vec3 hor=vec3(1.0,0.62,0.30); vec3 mid=vec3(0.93,0.72,0.50); vec3 top=vec3(0.30,0.52,0.78); vec3 c=h<0.50?mix(hor,mid,smoothstep(0.34,0.50,h)):mix(mid,top,smoothstep(0.50,0.78,h)); gl_FragColor=vec4(c,1.0); }'} />
    </mesh>
    {/* low warm sun disc + halo, same side as key light */}
    <mesh position={[-1500, 760, 560]}><sphereGeometry args={[95, 24, 18]} />
      <meshBasicMaterial color="#fff3cf" fog={false} /></mesh>
    <mesh position={[-1500, 760, 560]}><sphereGeometry args={[230, 24, 18]} />
      <meshBasicMaterial color="#ffb066" transparent opacity={0.28} depthWrite={false} fog={false} /></mesh>
    <fog attach="fog" args={['#f0c491', 650, 2800]} />
    <hemisphereLight args={['#ffcf9e', '#7a5c38', 0.95]} />
    <ambientLight intensity={0.08} />
    <directionalLight position={[-1100, 620, 420]} intensity={4.3} color="#ff8f3d" castShadow
      shadow-mapSize={[2048, 2048]} shadow-radius={4} shadow-bias={-0.0004} shadow-normalBias={0.6}
      shadow-camera-left={-520} shadow-camera-right={520} shadow-camera-top={900} shadow-camera-bottom={-120}
      shadow-camera-near={100} shadow-camera-far={3200} />
    <directionalLight position={[700, 500, 800]} intensity={0.45} color="#bcd8ee" />
    {/* clouds */}
    {clouds.map((c, i) => (
      <group key={'cl' + i} position={[c.p[0] + ((t * 9 + i * 140) % 500) - 250, c.p[1], c.p[2]]}>
        {/* layered soft puffs: wide flat base + smaller bright tops, low opacity */}
        {Array.from({length: 11}, (_, j) => {
          const fx = ((j * 37 + i * 13) % 100) / 100 - 0.5;
          const fz = ((j * 53 + i * 7) % 100) / 100 - 0.5;
          const lift = Math.max(0, 0.32 - Math.abs(fx) * 0.55) * c.s;
          const r = c.s * (0.34 - Math.abs(fx) * 0.22 + (j % 3) * 0.035);
          return (
            <mesh key={j} position={[fx * c.s * 2.1, lift + (j % 2) * c.s * 0.05, fz * c.s * 0.8]}
              scale={[1.35, 0.52, 0.9]}>
              <sphereGeometry args={[r, 20, 14]} />
              <meshStandardMaterial color={j % 3 === 0 ? '#fff6e6' : '#ffe3c2'} roughness={1} emissive="#ffcf9e" emissiveIntensity={0.10}
                transparent opacity={0.42} depthWrite={false} /></mesh>);
        })}
      </group>))}

    {/* ---- Downtown Dubai ground (hidden in piles cutaway so underground is visible) ---- */}
    {!pilesBeat && <>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.3, 0]} receiveShadow>
      <planeGeometry args={[3400, 3400]} />
      <meshStandardMaterial color="#cbbfa5" map={cityTex} roughness={1} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 40]} receiveShadow>
      <circleGeometry args={[300, 48]} />
      <meshStandardMaterial color="#e6dbc4" map={plazaTex} roughness={0.95} /></mesh>
    {[[-420,260,150],[430,300,180],[-520,-160,200],[520,-220,220],[0,-560,260]].map(([x,z,r],i)=>(
      <mesh key={'park'+i} rotation={[-Math.PI/2,0,0]} position={[x,0.12,z]} receiveShadow>
        <circleGeometry args={[r,36]} /><meshStandardMaterial color="#a8cf96" map={grassTex} roughness={1} /></mesh>))}
    {/* Burj Lake crescent wrapping the front + promenade ring */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-60, 0.3, 210]} scale={[1.65, 1.05, 1]} receiveShadow>
      <circleGeometry args={[175, 56]} />
      <meshStandardMaterial color="#13b9d4" roughness={0.08} metalness={0.1} envMapIntensity={1.4} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-60, 0.42, 210]} scale={[1.65, 1.05, 1]}>
      <circleGeometry args={[128, 56]} />
      <meshStandardMaterial color="#0a8fb5" roughness={0.05} metalness={0.15} envMapIntensity={1.6} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-60, 0.5, 210]} scale={[1.65, 1.05, 1]}>
      <ringGeometry args={[164, 174, 56]} />
      <meshStandardMaterial color="#dff6fb" roughness={0.35} transparent opacity={0.85} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-60, 0.55, 210]} scale={[1.65, 1.05, 1]}>
      <ringGeometry args={[172, 186, 56]} />
      <meshStandardMaterial color="#efe3c8" map={plazaTex} roughness={0.95} /></mesh>
    {/* Dubai Fountain: arc of jets + tall centre jets in the lake */}
    {Array.from({length: 19}, (_, i) => {
      const a = (i / 18 - 0.5) * 2.4, x0 = -60 + Math.sin(a) * 185, z0 = 210 + Math.cos(a) * 115;
      const hgt = 26 + (1 - Math.abs(i / 18 - 0.5) * 2) * 55;
      return <React.Fragment key={'fj' + i}>{tube([
        new THREE.Vector3(x0, 1, z0), new THREE.Vector3(-60 + (x0 + 60) * 0.8, hgt, 210 + (z0 - 210) * 0.8),
        new THREE.Vector3(-60 + (x0 + 60) * 0.58, 1, 210 + (z0 - 210) * 0.58)], 1.5, '#eaf7ff', 0.15, 0.85)}</React.Fragment>;
    })}
    {[0, 1, 2].map((i) => <React.Fragment key={'fc' + i}>{tube([
      new THREE.Vector3(-105 + i * 45, 1, 240), new THREE.Vector3(-105 + i * 45, 95 - i * 14, 240),
      new THREE.Vector3(-97 + i * 45, 1, 248)], 2.0, '#f2fbff', 0.18, 0.9)}</React.Fragment>)}
    {/* rippling fountain water: expanding rings */}
    {Array.from({length: 9}, (_, i) => { const u = (t * 0.22 + i / 9) % 1;
      return <mesh key={'ripple' + i} rotation={[-Math.PI / 2, 0, 0]} position={[-60, 0.9 + i * 0.02, 225]} scale={[1.65, 1.05, 1]}>
        <ringGeometry args={[18 + u * 135, 20 + u * 135, 48]} />
        <meshBasicMaterial color="#eafcff" transparent opacity={0.4 * (1 - u)} depthWrite={false} /></mesh>; })}
    {/* fountain dark rings in turquoise lake (reference circles) */}
    {[[-215,300,38],[-145,350,30],[-65,380,24],[25,390,18],[-255,235,27]].map(([x,z,r],i)=>(
      <mesh key={'fring'+i} rotation={[-Math.PI/2,0,0]} position={[x,0.8,z]}>
        <ringGeometry args={[r*0.72,r,36]} />
        <meshStandardMaterial color="#0b7d96" roughness={0.4} /></mesh>))}
    {/* Souk / Old Town dense low beige cluster foreground-left */}
    {Array.from({length:42},(_,i)=>{const gx=-395+(i%7)*34, gz=275+Math.floor(i/7)*30, hh=13+(i*7)%20; return (
      <group key={'oldtown'+i} position={[gx,0,gz]} rotation={[0,(i%5)*0.12,0]}>
        <Box p={[0,hh/2,0]} s={[28,hh,24]} c={['#e8d8b4','#dfc9a0','#f0e0bc','#d8bc90'][i%4]} map={stoneSmall} rough={0.9} />
        <Box p={[0,hh+1.2,0]} s={[30,2.4,26]} c="#a8845c" rough={0.9} />
        <Box p={[0,hh*0.55,12.4]} s={[22,3.2,0.8]} c="#5d4a30" rough={0.6} />
      </group>);})}
    {/* Dubai Mall round roof foreground-right */}
    <mesh position={[360,14,300]} castShadow receiveShadow>
      <cylinderGeometry args={[92,96,28,36]} />
      <meshStandardMaterial color="#e8dcc0" map={stone} roughness={0.85} /></mesh>
    <mesh position={[360,29,300]} castShadow>
      <cylinderGeometry args={[78,84,4,36]} />
      <meshStandardMaterial color="#c9c2b2" roughness={0.7} /></mesh>
    <mesh position={[360,20,300]} castShadow>
      <cylinderGeometry args={[93.5,95,7,36]} />
      <meshStandardMaterial color="#9fc2d4" map={facades[0]} roughness={0.18} metalness={0.55} envMapIntensity={1.2} /></mesh>
    <mesh position={[360,33,300]} castShadow>
      <cylinderGeometry args={[46,58,5,36]} />
      <meshStandardMaterial color="#8fb4c9" map={facades[2]} roughness={0.2} metalness={0.5} /></mesh>
    <mesh position={[300,10,390]} castShadow receiveShadow>
      <cylinderGeometry args={[58,62,20,32]} />
      <meshStandardMaterial color="#e2d2ae" map={stone} roughness={0.85} /></mesh>
    {/* green park ellipse behind lake */}
    <mesh rotation={[-Math.PI/2,0,0.4]} position={[-215,0.5,-95]} scale={[1.5,0.75,1]} receiveShadow>
      <circleGeometry args={[105,40]} />
      <meshStandardMaterial color="#9ccb8a" map={grassTex} roughness={1} /></mesh>
    {/* bridges over the lake */}
    <group position={[-185,0,235]} rotation={[0,0.65,0]}>
      <Box p={[0,4,0]} s={[120,3,13]} c="#e2d4b4" map={stoneSmall} />
      <Box p={[0,7,6]} s={[120,1.2,1]} c="#8a97a3" rough={0.35} metal={0.7} />
      <Box p={[0,7,-6]} s={[120,1.2,1]} c="#8a97a3" rough={0.35} metal={0.7} />
      {[-45,-15,15,45].map((x,i)=><Box key={i} p={[x,0,0]} s={[5,7,10]} c="#b8a888" />)}
    </group>
    <group position={[150,0,250]} rotation={[0,-0.55,0]}>
      <Box p={[0,4,0]} s={[110,3,13]} c="#e2d4b4" map={stoneSmall} />
      <Box p={[0,7,6]} s={[110,1.2,1]} c="#8a97a3" rough={0.35} metal={0.7} />
      <Box p={[0,7,-6]} s={[110,1.2,1]} c="#8a97a3" rough={0.35} metal={0.7} />
      {[-40,-13,13,40].map((x,i)=><Box key={i} p={[x,0,0]} s={[5,7,10]} c="#b8a888" />)}
    </group>
    {/* Dubai Mall: long low sandstone block east, glass roof + Fashion Avenue front */}
    <Box p={[315, 15, 150]} s={[250, 30, 130]} c="#e8d8b4" map={stone} r={[0, -0.32, 0]} />
    <Box p={[315, 32, 150]} s={[225, 5, 108]} c="#a9c8da" map={facades[2]} r={[0, -0.32, 0]} rough={0.18} metal={0.55} />
    <Box p={[235, 20, 215]} s={[90, 40, 16]} c="#c4dcea" map={facades[1]} r={[0, -0.32, 0]} rough={0.15} metal={0.55} />
    {/* Souk Al Bahar: low sandstone souk west across lake, arched windows, pitched roofs */}
    <Box p={[-300, 12, 215]} s={[125, 24, 68]} c="#e0c898" map={stone} r={[0, 0.38, 0]} />
    {Array.from({length: 8}, (_, i) => (
      <Box key={'souk' + i} p={[-300 + (i - 3.5) * 14 * Math.cos(0.38), 11, 215 + 35 - (i - 3.5) * 14 * Math.sin(0.38)]}
        s={[7, 15, 2]} c="#5d4a30" r={[0, 0.38, 0]} />))}
    {[-330, -300, -270].map((x, i) => (
      <mesh key={'soukr' + i} position={[x, 30, 215 - (x + 300) * 0.4]} rotation={[0, 0.38, 0]} castShadow>
        <coneGeometry args={[26, 13, 4]} />
        <meshStandardMaterial color="#a8845c" roughness={0.9} /></mesh>))}
    {/* Dubai Opera: dhow hull + sail east */}
    <mesh position={[345, 15, -95]} rotation={[0, -0.5, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[6, 58, 30, 4]} />
      <meshStandardMaterial color="#cfe0ea" map={facades[2]} roughness={0.25} metalness={0.55} envMapIntensity={1.1} /></mesh>
    <mesh position={[330, 48, -105]} rotation={[0, -0.5, 0.35]} castShadow>
      <coneGeometry args={[30, 62, 3]} />
      <meshStandardMaterial color="#e2eef5" map={facades[0]} roughness={0.3} metalness={0.5} /></mesh>
    {/* The Address Downtown: tall slender glass tower west across lake, stepped crown */}
    <Box p={[-335, 153, -35]} s={[44, 306, 44]} c="#c9dde9" map={facades[3]} rough={0.18} metal={0.55} />
    <Box p={[-335, 313, -35]} s={[32, 16, 32]} c="#d4e4ee" map={facades[1]} rough={0.2} metal={0.55} />
    <Box p={[-335, 326, -35]} s={[18, 12, 18]} c="#c3d6e2" rough={0.2} metal={0.6} />
    {/* surrounding Downtown towers */}
    {towers.map((tw, i) => { const [x, , z] = tw.p, [w, h, d] = tw.s, f = facades[i % 4];
      return <group key={'tw' + i} position={[x, 0, z]} rotation={[0, tw.r, 0]}>
        <Box p={[0, 5, 0]} s={[w * 1.35, 10, d * 1.35]} c="#d8c9a8" map={stoneSmall} rough={0.85} />
        <Box p={[0, h * 0.36, 0]} s={[w, h * 0.72, d]} c={tw.c} map={f} rough={0.2} metal={0.5} />
        <Box p={[0, h * 0.72 + 1.5, 0]} s={[w * 1.06, 3, d * 1.06]} c="#eef3f6" rough={0.35} metal={0.6} />
        <Box p={[0, h * 0.86, 0]} s={[w * 0.78, h * 0.28, d * 0.78]} c={tw.c} map={f} rough={0.2} metal={0.5} />
        <Box p={[0, h + 2, 0]} s={[w * 0.5, 4, d * 0.5]} c="#dfe8ee" rough={0.35} metal={0.6} />
        {i % 3 === 0 && <mesh position={[0, h + 16, 0]} castShadow>
          <cylinderGeometry args={[0.5, 1.6, 26, 8]} />
          <meshStandardMaterial color="#e8eef2" roughness={0.3} metalness={0.75} /></mesh>}
        <Box p={[w * 0.52, h * 0.45, 0]} s={[1.6, h * 0.9, d * 0.7]} c="#f2f6f9" rough={0.3} metal={0.65} />
      </group>; })}
    {/* Mohammed bin Rashid Boulevard: ring road + lane marks + cars */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.45, 30]}>
      <ringGeometry args={[408, 448, 72]} />
      <meshStandardMaterial color="#565e68" map={asphaltTex} roughness={0.95} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.38, 30]}>
      <ringGeometry args={[398, 408, 72]} />
      <meshStandardMaterial color="#e6dbc4" map={plazaTex} roughness={0.95} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.38, 30]}>
      <ringGeometry args={[448, 460, 72]} />
      <meshStandardMaterial color="#e6dbc4" map={plazaTex} roughness={0.95} /></mesh>
    {Array.from({length: 36}, (_, i) => { const a = i / 36 * Math.PI * 2; return (
      <group key={'lamp' + i} position={[Math.cos(a) * 403, 0, 30 + Math.sin(a) * 403]}>
        <mesh position={[0, 7, 0]} castShadow><cylinderGeometry args={[0.35, 0.45, 14, 8]} />
          <meshStandardMaterial color="#5a646e" roughness={0.4} metalness={0.7} /></mesh>
        <mesh position={[0, 14.6, 0]}><sphereGeometry args={[1.5, 12, 10]} />
          <meshStandardMaterial color="#fff3cf" emissive="#ffdf9e" emissiveIntensity={0.65} roughness={0.4} /></mesh>
      </group>); })}
    {Array.from({length: 40}, (_, i) => { const a = i / 40 * Math.PI * 2; return (
      <Box key={'lane' + i} p={[Math.cos(a) * 428, 0.7, 30 + Math.sin(a) * 428]} s={[16, 0.4, 2.2]} c="#f2f2f2" r={[0, -a, 0]} />); })}
    {Array.from({length: 30}, (_, i) => { const a = i / 30 * Math.PI * 2 + 0.1 + t * (i % 2 ? 0.045 : -0.038); return (
      <group key={'car' + i} position={[Math.cos(a) * (418 + (i % 2) * 20), 0, 30 + Math.sin(a) * (418 + (i % 2) * 20)]} rotation={[0, -a, 0]}>
        <Box p={[0, 1.7, 0]} s={[8.4, 2.2, 3.8]} c={['#f0f0f0', '#c23b2e', '#2e5f8a', '#22262c', '#d8b13a'][i % 5]} rough={0.3} metal={0.6} />
        <Box p={[-0.4, 3.4, 0]} s={[4.4, 1.8, 3.4]} c="#22303c" rough={0.15} metal={0.5} />
      </group>); })}
    {palms.map((p, i) => <primitive key={'pm' + i} object={p.o} position={p.p} rotation={[0, p.r, 0]} />)}
    </>}
    {/* podium + entrance */}
    <mesh position={[0, 5, 0]} rotation={[0, Math.PI / 6, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[74, 82, 10, 6]} />
      <meshStandardMaterial color="#cbb894" roughness={0.8} /></mesh>

    {/* ---- the Burj: real Sketchfab model, CC-BY-4.0, tip at 828 m ---- */}
    <group rotation={[0, 0, sway]}>
      <primitive object={burjModel} />
      {/* final section: straight cylinder only (no cone), flat top at exactly 828 m */}
      <mesh position={[0, 821, 0]} castShadow>
        <cylinderGeometry args={[0.62, 0.62, 14, 28]} />
        <meshStandardMaterial map={tipTex} color="#e8f1f7" roughness={0.14} metalness={0.7} envMapIntensity={1.6} />
      </mesh>
      <mesh position={[0, 827.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.62, 0.09, 10, 36]} />
        <meshStandardMaterial color="#eef5f9" roughness={0.25} metalness={0.75} envMapIntensity={1.3} />
      </mesh>
    </group>
    {/* setback rings glow on the real model during the setback beat */}
    {setbackBeat && [240, 320, 400, 470, 530, 585].map((y) => (
      <mesh key={'sbring' + y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[halfWidth(y) * 1.02, 1.6, 8, 48]} />
        <meshStandardMaterial color="#ffe9c4" emissive="#ffb066" emissiveIntensity={0.55} roughness={0.5} />
      </mesh>))}
    {/* YOU standing right on the needle tip (828 m) */}
    <group position={[topX, 828.02 + Math.abs(Math.sin(t * 2.2)) * 0.03, 0]} rotation={[0, Math.sin(t * 0.7) * 0.12, Math.sin(t * 2.1) * 0.035]} scale={[0.66, 1.3, 0.66]}>
      <primitive object={hero} position={[0, 0, 0]} rotation={[0, 0.35, 0]} />
      {/* shirt/scarf tail flapping in the wind */}
      {Array.from({length: 5}, (_, i) => (
        <mesh key={'flap' + i} position={[-0.28 - i * 0.16, 1.08 + Math.sin(t * 11 - i * 1.3) * 0.09 * (1 + i * 0.3), 0.05]}
          rotation={[0, 0, Math.sin(t * 11 - i * 1.3) * 0.45]}>
          <planeGeometry args={[0.2, 0.34 - i * 0.03]} />
          <meshStandardMaterial color="#f2c230" side={THREE.DoubleSide} roughness={0.85} /></mesh>))}
    </group>

    {/* Y footprint glow for the top-down beat */}
    {yBeat && <group position={[0, 12.6, 0]}>
      {WING_ANGLES.map((a, k) => (
        <mesh key={k} position={[Math.cos(a) * 42, 0, Math.sin(a) * 42]} rotation={[-Math.PI / 2, 0, -a]}>
          <planeGeometry args={[118, 34]} />
          <meshBasicMaterial color="#ffb066" transparent opacity={0.42} depthWrite={false} /></mesh>))}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[19, 6]} />
        <meshBasicMaterial color="#ffb066" transparent opacity={0.32} depthWrite={false} /></mesh>
    </group>}

    {/* science shown by flowing wind itself — no arrows */}
    {(windBeat || t < 7.5) && <WindFlow t={t} mode={confusedBeat ? 'break' : wingsBeat || yBeat ? 'split' : finalBeat ? 'calm' : 'hit'} />}
    {(yBeat || wingsBeat) && <YForce t={t} />}
    {(setbackBeat || confusedBeat) && <Vortices t={t} />}
    {/* sway ghost: faint tower silhouette at opposite sway extreme = visible 1.5 m movement */}
    {t >= 7.5 && t < 16.1 && <group rotation={[0, 0, -sway * 1.6]}>
      <mesh position={[0, 500, 0]}><cylinderGeometry args={[9, 34, 1000, 20]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.13} depthWrite={false} /></mesh></group>}

    {/* ---- underground cutaway: raft + exactly 192 piles like roots ---- */}
    {pilesBeat && <group>
      {/* earth back wall + layers (front open = cutaway) */}
      {[['#8a6b48', -9, 18], ['#75572f', -27, 18], ['#5f4526', -45, 18], ['#4a3820', -63, 18]].map(([c, y, h], i) => (
        <Box key={'earth' + i} p={[0, y as number, -58]} s={[360, h as number, 26]} c={c as string} rough={1} />))}
      <Box p={[-172, -36, 70]} s={[16, 72, 300]} c="#6b5233" rough={1} />
      <Box p={[172, -36, 70]} s={[16, 72, 300]} c="#6b5233" rough={1} />
      <Box p={[0, -108, -58]} s={[360, 74, 26]} c="#3d2c18" rough={1} />
      <Box p={[-172, -108, 70]} s={[16, 74, 300]} c="#4a3820" rough={1} />
      <Box p={[172, -108, 70]} s={[16, 74, 300]} c="#4a3820" rough={1} />
      <Box p={[0, -190, -58]} s={[360, 92, 26]} c="#332512" rough={1} />
      <Box p={[-172, -190, 70]} s={[16, 92, 300]} c="#3d2c18" rough={1} />
      <Box p={[172, -190, 70]} s={[16, 92, 300]} c="#3d2c18" rough={1} />
      {/* raft slab the tower sits on */}
      <mesh position={[0, -3.2, 0]} rotation={[0, Math.PI / 6, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[112, 112, 6.4, 6]} />
        <meshStandardMaterial color="#9aa4ab" roughness={0.9} /></mesh>
      {piles.map(([x, z], i) => (
        <mesh key={'pile' + i} position={[x, -63.9, z]} castShadow>
          <cylinderGeometry args={[1.85, 1.25, 115, 8]} />
          <meshStandardMaterial color={i % 5 === 0 ? '#d98a4a' : '#b08968'} roughness={0.95}
            emissive="#f06400" emissiveIntensity={0.07} /></mesh>))}
      {/* grip rings contracting around pile clusters = roots gripping earth */}
      {piles.filter((_, i) => i % 16 === 0).map(([x, z], i) => {
        const u = (t * 0.35 + i * 0.17) % 1;
        return <mesh key={'grip' + i} position={[x, -38 - (i % 4) * 22, z]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[13 - u * 7, 1.1, 8, 32]} />
          <meshStandardMaterial color="#ffd27a" emissive="#ff9a1f" emissiveIntensity={0.9} transparent opacity={0.85 * (1 - u * 0.5)} roughness={0.4} /></mesh>;
      })}
      {/* root-glow tips */}
      {piles.filter((_, i) => i % 4 === 0).map(([x, z], i) => (
        <mesh key={'tip' + i} position={[x, -121.8, z]}>
          <sphereGeometry args={[2.1, 10, 8]} />
          <meshStandardMaterial color="#ffb35c" emissive="#f06400" emissiveIntensity={0.55} roughness={0.6} /></mesh>))}
    </group>}
  </>;
};

export const BurjVideo: React.FC = () => {
  const frame = useCurrentFrame(); const {fps} = useVideoConfig(); const t = frame / fps;
  const [assets, setAssets] = useState<Assets | null>(null);
  const [handle] = useState(() => delayRender('loading burj assets'));
  useEffect(() => {
    (async () => {
      const loader = new GLTFLoader();
      const heroGltf = await loader.loadAsync(staticFile('city/character-vivek-white.glb')); const hero = heroGltf.scene; const heroAnims = heroGltf.animations;
      const palm = (await loader.loadAsync(staticFile('city/street_palm_tree.glb'))).scene;
      const burj = (await loader.loadAsync(staticFile('burj-model/scene.gltf'))).scene;
      const env = await new RGBELoader().loadAsync(staticFile('pbr/sky.hdr'));
      env.mapping = THREE.EquirectangularReflectionMapping;
      (window as any).__burjEnv = env;
      setAssets({hero, heroAnims, palm, burj}); continueRender(handle);
    })();
  }, [handle]);
  if (!assets) return <AbsoluteFill style={{background: '#f2c184'}} />;
  return (
    <AbsoluteFill style={{background: '#f2c184'}}>
      <ThreeCanvas width={720} height={1280} shadows gl={{antialias: false, powerPreference: 'high-performance'}}
        camera={{fov: 50, near: 0.5, far: 6000, position: [13, 833, 24]}}
        onCreated={({gl, scene}) => {
          scene.environment = (window as any).__burjEnv; scene.environmentIntensity = 0.65;
          gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.06;
          gl.outputColorSpace = THREE.SRGBColorSpace; gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}>
        <Scene assets={assets} />
        <EffectComposer><Bloom intensity={0.28} luminanceThreshold={0.9} /><Vignette darkness={0.22} offset={0.32} /><SMAA /></EffectComposer>
      </ThreeCanvas>
    </AbsoluteFill>);
};
