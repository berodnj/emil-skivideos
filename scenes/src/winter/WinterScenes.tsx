// Winterlandschaft: fuenf Einstellungen, komplett prozedural in three.js. Eigene Figur, eigene Geschichte.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import ton from '../../timing-winter-ton.json';
import {V3, Licht, clamp, mix, ss, rnd, hoehe, normale, pisteX, gelaende, lichtAn, schneeMat, himmelMat, wolkenMat, wolkenGeo, LAMPEN, dingMat, punktMat} from './Gelaende';

type Zeit = {id: string; s: number; e: number};
const SZ = ton.szenen as Zeit[];
export const TAG: Licht = {sonne: [0.72, 0.27, 0.5], farbe: [3.1, 1.95, 1.12], himmel: [0.3, 0.43, 0.72], zenit: [0.07, 0.19, 0.46], horizont: [1.0, 0.56, 0.34], dunst: [0.36, 0.46, 0.72], dichte: 0.0004, bodennebel: 0.12, sterne: 0, wolken: 1};
const NACHT: Licht = {sonne: [-0.55, 0.5, 0.45], farbe: [0.26, 0.36, 0.62], himmel: [0.1, 0.17, 0.36], zenit: [0.012, 0.03, 0.1], horizont: [0.3, 0.24, 0.38], dunst: [0.09, 0.13, 0.27], dichte: 0.0007, bodennebel: 0.3, sterne: 1, wolken: 0.5, laternen: 1.25};
const T_AB = -318; // z am Start der Abfahrt

const Mesh: React.FC<{g: THREE.BufferGeometry; m: THREE.Material; p?: V3; r?: V3; s?: V3 | number}> = ({g, m, p = [0, 0, 0], r = [0, 0, 0], s = 1}) =>
  <mesh geometry={g} material={m} position={p} rotation={r} scale={s as never} frustumCulled={false} />;
const KUGEL = new THREE.SphereGeometry(1, 28, 20), BOX = new THREE.BoxGeometry(1, 1, 1), ZYL = new THREE.CylinderGeometry(1, 1, 1, 16);
const kaps = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 6, 14);

// ---------- Welt ----------
const baumGeo = () => { // Fichte aus gezackten Schichten
  const pos: number[] = [], idx: number[] = [], S = 9, R = 14;
  for (let l = 0; l < S; l++) {
    const k = l / S, y = 1.1 + k * 8.2, r = (1 - k) * 2.25 + 0.25, o = pos.length / 3; pos.push(0, y + 1.75, 0);
    for (let i = 0; i < R; i++) { const a = (i / R) * Math.PI * 2 + l * 0.7, q = r * (i % 2 ? 0.62 : 1) * (0.86 + 0.28 * rnd(l * 31 + i)); pos.push(Math.cos(a) * q, y - (i % 2 ? 0 : 0.5), Math.sin(a) * q); }
    for (let i = 0; i < R; i++) idx.push(o, o + 1 + ((i + 1) % R), o + 1 + i);
  }
  const o = pos.length / 3; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; pos.push(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, Math.cos(a) * 0.16, 2, Math.sin(a) * 0.16); }
  for (let i = 0; i < 6; i++) { const a = o + i * 2, b = o + ((i + 1) % 6) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const n = g.toNonIndexed(); n.computeVertexNormals(); return n;
};
export const DORF_Z = 330;
const Baeume: React.FC<{l: Licht}> = ({l}) => {
  const mesh = useMemo(() => {
    const orte: [number, number, number, number][] = [];
    for (let i = 0; orte.length < 5200 && i < 42000; i++) {
      const x = mix(-430, 430, rnd(i * 3.1 + 0.2)), z = mix(-360, 760, rnd(i * 5.7 + 0.9)), y = hoehe(x, z);
      if (y > 235 + 40 * rnd(i) || Math.abs(x - pisteX(z)) < (z < 236 ? 31 + 9 * rnd(i * 1.7) : 0)) continue;
      if (z > 225 && Math.abs(x) < 78 + 14 * rnd(i * 2.3)) continue;
      if (Math.abs(x + 58) < 7 && z < 236) continue;                 // Schneise der Gondelbahn
      if (normale(x, z, 3).y < 0.72 || Math.sin(x * 0.031 + 2) * Math.cos(z * 0.027) < -0.35 + 0.4 * rnd(i * 9.1)) continue;
      orte.push([x, y, z, i]);
    }
    const m = new THREE.InstancedMesh(baumGeo(), dingMat(l, {farbe: '#16302a', schnee: 0.95}), orte.length), o = new THREE.Object3D(), li = new Float32Array(orte.length), c = new THREE.Color();
    orte.forEach(([x, y, z, i], k) => {
      const s = 0.75 + 0.85 * rnd(i * 4.4); o.position.set(x, y - 0.4, z); o.rotation.set(0.05 * (rnd(i * 2) - 0.5), rnd(i) * 6.3, 0.05 * (rnd(i * 3) - 0.5)); o.scale.set(s, s * (0.9 + 0.5 * rnd(i * 6)), s); o.updateMatrix();
      m.setMatrixAt(k, o.matrix); li[k] = lichtAn(x, z, l.sonne); m.setColorAt(k, c.setScalar(0.7 + 0.7 * rnd(i * 8.8)));
    });
    m.geometry.setAttribute('licht', new THREE.InstancedBufferAttribute(li, 1)); m.frustumCulled = false; return m;
  }, [l]);
  return <primitive object={mesh} />;
};
export const Welt: React.FC<{l: Licht; t: number; wolken: boolean}> = ({l, t, wolken}) => {
  const g = gelaende(l.sonne);
  const [sm, hm, wm] = useMemo(() => [schneeMat(l), himmelMat(l), wolkenMat(l)], [l]);
  const ebene = useMemo(() => wolkenGeo(), []), kugel = useMemo(() => new THREE.SphereGeometry(4000, 48, 32), []);
  hm.uniforms.uT.value = t; wm.uniforms.uT.value = t;
  return <>
    <mesh geometry={kugel} material={hm} frustumCulled={false} renderOrder={-10} />
    <mesh geometry={g.gross} material={sm} frustumCulled={false} /><mesh geometry={g.nah} material={sm} frustumCulled={false} />
    <Baeume l={l} />
    {wolken && <mesh geometry={ebene} material={wm} renderOrder={5} frustumCulled={false} />}
  </>;
};

// ---------- Gondelbahn ----------
const BX = -58, STUETZEN = [210, 95, -20, -135, -250, -365];
const spitze = (i: number): V3 => [BX, hoehe(BX, STUETZEN[i]) + 24, STUETZEN[i]];
export const seil = (z: number): number => {
  let i = 0; while (i < STUETZEN.length - 2 && z < STUETZEN[i + 1]) i++;
  const a = spitze(i), b = spitze(i + 1), k = clamp((a[2] - z) / (a[2] - b[2])); return mix(a[1], b[1], k) - 14 * k * (1 - k);
};
const useMat = (l: Licht) => useMemo(() => ({
  stahl: dingMat(l, {farbe: '#59616e', schnee: 0.7, glanz: 0.4}), rot: dingMat(l, {farbe: '#c2281f', schnee: 0.5, glanz: 0.8}), glas: dingMat(l, {farbe: '#1c2b3c', glanz: 1.6}), seil: dingMat(l, {farbe: '#20242c'}),
  jacke: dingMat(l, {farbe: '#0f8a86', glanz: 0.15}), hose: dingMat(l, {farbe: '#20263a', glanz: 0.1}), helm: dingMat(l, {farbe: '#f2b51d', glanz: 0.9}), haut: dingMat(l, {farbe: '#d99a78'}), schal: dingMat(l, {farbe: '#d8432f'}), dunkel: dingMat(l, {farbe: '#0c0e13', glanz: 0.6}), ski: dingMat(l, {farbe: '#e4572e', glanz: 0.9}),
  brille: dingMat(l, {farbe: '#4a2a6a', glanz: 2.6}), holz: dingMat(l, {farbe: '#5a3622', schnee: 0.25}), putz: dingMat(l, {farbe: '#cbbda6', schnee: 0.15}), schnee: dingMat(l, {farbe: '#eef4ff'}), rille: dingMat(l, {farbe: '#9db2dc', sonne: 0.35}), licht: dingMat(l, {farbe: '#ff9a35', glut: 1.7}), stein: dingMat(l, {farbe: '#6b6e76', schnee: 0.6}),
}), [l]);
type M = ReturnType<typeof useMat>;
const Kabine: React.FC<{z: number; m: M; t: number; emil?: boolean}> = ({z, m, t, emil}) => (
  <group position={[BX, seil(z), z]} rotation={[0.035 * Math.sin(t * 1.1 + z), 0, 0.03 * Math.sin(t * 0.9 + z * 2)]}>
    <Mesh g={BOX} m={m.stahl} p={[0, -1.3, 0]} s={[0.14, 2.7, 0.14]} /><Mesh g={BOX} m={m.stahl} p={[0, 0, 0]} s={[0.3, 0.35, 1.5]} />
    <Mesh g={BOX} m={m.rot} p={[0, -5.0, 0]} s={[2.3, 1.1, 2.7]} /><Mesh g={BOX} m={m.rot} p={[0, -2.72, 0]} s={[2.35, 0.32, 2.75]} />
    <Mesh g={BOX} m={m.schnee} p={[0, -2.5, 0]} s={[2.1, 0.16, 2.5]} />
    {[-1, 1].map((a) => [-1, 1].map((b) => <Mesh key={`${a}${b}`} g={BOX} m={m.rot} p={[a * 1.07, -3.7, b * 1.27]} s={[0.14, 1.7, 0.14]} />))}
    <Mesh g={BOX} m={m.glas} p={[0, -3.7, 0]} s={emil ? [0.02, 0.02, 0.02] : [2.12, 1.6, 2.52]} />
    {emil && <group position={[0.35, -5.45, 0]} rotation={[0, Math.PI / 2 - 0.35, 0]}><Emil m={m} t={t} art="staunt" /></group>}
    {[0, 1, 2].map((i) => <Mesh key={i} g={BOX} m={i === 1 ? m.ski : m.dunkel} p={[1.22, -4.5, -0.7 + i * 0.22]} r={[0.05, 0, 0]} s={[0.05, 1.9, 0.1]} />)}
  </group>
);
const Bahn: React.FC<{m: M; t: number}> = ({m, t}) => {
  const kabel = useMemo(() => [-0.02].map(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length: 116}, (_, i) => { const z = 210 - i * 5; return new THREE.Vector3(BX, seil(z), z); })), 460, 0.055, 6)), []);
  return <>
    {kabel.map((g, i) => <Mesh key={i} g={g} m={m.seil} />)}{kabel.map((g, i) => <Mesh key={`b${i}`} g={g} m={m.seil} p={[-6, 0, 0]} />)}
    {STUETZEN.map((_, i) => { const [x, y, z] = spitze(i); return <group key={i} position={[x - 3, y, z]}><Mesh g={ZYL} m={m.stahl} p={[0, -14, 0]} s={[0.55, 29, 0.55]} /><Mesh g={BOX} m={m.stahl} p={[0, 0.45, 0]} s={[8, 0.5, 0.9]} /><Mesh g={BOX} m={m.schnee} p={[0, 0.76, 0]} s={[7.8, 0.14, 0.8]} /></group>; })}
    {[-3, -2, -1, 1, 2].map((i) => <Kabine key={i} z={gondelZ(t) + i * 62} m={m} t={t} />)}
  </>;
};
export const gondelZ = (t: number) => -128 - t * 7;

// ---------- Emil ----------
type Art = 'staunt' | 'steht' | 'faehrt' | 'jubelt';
const G = {bein: kaps(0.115, 0.32), arm: kaps(0.082, 0.24), rumpf: kaps(0.235, 0.36), hals: new THREE.TorusGeometry(0.15, 0.075, 10, 20), stock: new THREE.CylinderGeometry(0.014, 0.012, 1.15, 8), ski: (() => { const s = new THREE.BoxGeometry(0.105, 0.03, 1.75, 1, 1, 18), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z > 0.6) p.setY(i, p.getY(i) + (z - 0.6) ** 2 * 2.2); } s.computeVertexNormals(); return s; })()};
const Emil: React.FC<{m: M; t: number; art: Art; lage?: number; schrei?: number}> = ({m, t, art, lage = 0, schrei = 0}) => {
  const f = art === 'faehrt', hock = f ? 0.55 : art === 'steht' ? 0.18 : 0.04, z = art === 'steht' ? Math.sin(t * 31) * 0.012 : 0, h = 0.98 - hock * 0.3;
  const arm = (s: number): V3 => art === 'jubelt' ? [0, 0, s * (2.6 + 0.2 * Math.sin(t * 9 + s))] : f ? [-0.5 + 0.3 * Math.sin(t * 7 + s), 0, s * (1.25 + 0.35 * Math.sin(t * 8.3 + s * 2) + lage * s * 0.4)] : art === 'steht' ? [-0.6, 0, s * 0.35] : [-0.25, 0, s * 0.12];
  return (
    <group rotation={[0, 0, -lage]} position={[z, 0.3 * Math.sin(Math.abs(lage)), 0]}>
      {[-1, 1].map((s) => <group key={s} position={[s * (f ? 0.23 : 0.14), 0, 0]} rotation={[0, art === 'steht' ? -s * 0.16 : f ? -s * 0.05 : 0, 0]}>
        {(f || art === 'steht') && <Mesh g={G.ski} m={m.ski} p={[0, 0.03, 0.15]} />}
        <Mesh g={BOX} m={m.dunkel} p={[0, 0.17, 0.02]} s={[0.17, 0.27, 0.32]} />
        <Mesh g={G.bein} m={m.hose} p={[0, 0.42, 0.06 + hock * 0.1]} r={[hock * 0.75, 0, 0]} s={0.95} /><Mesh g={G.bein} m={m.hose} p={[0, 0.72 - hock * 0.22, 0.03 - hock * 0.1]} r={[-hock * 1.3, 0, 0]} s={0.95} />
      </group>)}
      <group position={[0, h - 0.02, -hock * 0.22]} rotation={[f ? 0.42 : art === 'steht' ? -0.2 : 0, 0, lage * 0.45]}>
        <Mesh g={G.rumpf} m={m.jacke} p={[0, 0.27, 0]} /><Mesh g={BOX} m={m.dunkel} p={[0, 0.3, -0.24]} s={[0.32, 0.42, 0.16]} />
        <Mesh g={G.hals} m={m.schal} p={[0, 0.62, 0]} r={[Math.PI / 2, 0, 0]} />
        <Mesh g={BOX} m={m.schal} p={[0.1, f ? 0.62 : 0.46, f ? -0.46 : -0.36]} r={[f ? 0.15 + 0.25 * Math.sin(t * 17) : -1.35, 0.1, 0]} s={[0.13, 0.03, f ? 0.6 : 0.4]} />
        {[-1, 1].map((s) => <group key={s} position={[s * 0.27, 0.5, 0]} rotation={arm(s)}>
          <Mesh g={G.arm} m={m.jacke} p={[0, -0.16, 0]} />
          <group position={[0, -0.32, 0]} rotation={[-0.7, 0, 0]}><Mesh g={G.arm} m={m.jacke} p={[0, -0.13, 0]} s={0.92} /><Mesh g={KUGEL} m={m.dunkel} p={[0, -0.34, 0]} s={0.1} />
            {(f || art === 'steht') && <Mesh g={G.stock} m={m.dunkel} p={[0, -0.62, f ? -0.3 : 0.12]} r={[f ? 0.9 : 0.55 - 0.35, 0, 0]} />}</group>
        </group>)}
        <group position={[0, 0.88, 0.03]} rotation={[f ? -0.4 : art === 'steht' ? 0.3 : -0.1, art === 'staunt' ? 0.15 * Math.sin(t) : 0, 0]}>
          <Mesh g={KUGEL} m={m.haut} s={[0.19, 0.215, 0.195]} /><Mesh g={KUGEL} m={m.helm} p={[0, 0.06, -0.02]} s={[0.225, 0.215, 0.235]} />
          <Mesh g={KUGEL} m={m.brille} p={[0, 0.02, 0.115]} s={[0.178, 0.085, 0.115]} /><Mesh g={KUGEL} m={m.haut} p={[0, -0.05, 0.205]} s={0.032} />
          <Mesh g={KUGEL} m={m.dunkel} p={[0, -0.12, 0.165]} s={[0.05 + 0.02 * schrei, 0.012 + 0.055 * schrei, 0.03]} />
        </group>
      </group>
    </group>
  );
};

// ---------- Abfahrt ----------
const TEMPO = 15.5;
export const spur = (t: number): V3 => { const z = T_AB + TEMPO * t + 1.2 * Math.max(0, t) ** 1.25, x = pisteX(z) + 5.2 * Math.sin(t * 2.15) * ss(0, 1.2, t); return [x, hoehe(x, z), z]; };
const lage = (t: number) => { const a = spur(t - 0.12), b = spur(t), c = spur(t + 0.12); return clamp(((c[0] - 2 * b[0] + a[0]) / 0.0144) * 0.024, -0.62, 0.62); };
const punkte = () => { const g = new THREE.BufferGeometry(), n = 2600; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('gr', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute('fa', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); return g; };
export type P = {p: V3; g: number; c: [number, number, number, number]};
export const Punkte: React.FC<{liste: P[]; hell?: boolean}> = ({liste, hell = false}) => {
  const g = useMemo(punkte, []), m = useMemo(() => punktMat(hell), [hell]);
  const n = Math.min(2600, liste.length), a = g.attributes.position as THREE.BufferAttribute, b = g.attributes.gr as THREE.BufferAttribute, c = g.attributes.fa as THREE.BufferAttribute;
  for (let i = 0; i < n; i++) { a.setXYZ(i, ...liste[i].p); b.setX(i, liste[i].g); c.setXYZW(i, ...liste[i].c); }
  a.needsUpdate = b.needsUpdate = c.needsUpdate = true; g.setDrawRange(0, n);
  return <points geometry={g} material={m} frustumCulled={false} renderOrder={30} />;
};
const staub = (t: number): P[] => {
  const o: P[] = [], R = 1300, L = 1.7;
  for (let i = Math.max(0, Math.ceil((t - L) * R)); i < t * R; i++) {
    const tb = i / R, a = t - tb, l = lage(tb), kr = Math.abs(l) / 0.62, q = spur(tb); if (rnd(i * 1.3) > 0.18 + kr) continue;
    const s = -Math.sign(l), v = (1.5 + 5.5 * rnd(i * 2.1)) * (0.3 + kr), h = (0.8 + 3.8 * rnd(i * 3.7)) * (0.25 + kr), br = 1 - Math.exp(-a * 1.8);
    const x = q[0] + s * (0.35 + (v * br) / 1.8), z = q[2] - 0.6 + (TEMPO * 0.3 * br) / 1.8 + (rnd(i * 5.1) - 0.5) * 1.6 * a, y = Math.max(q[1] + 0.08 + (h * br) / 1.1 - 2.1 * a * a, hoehe(x, z) + 0.05), k = a / L;
    o.push({p: [x, y, z], g: 0.12 + 1.5 * k * (0.4 + rnd(i * 7)), c: [1, 0.92, 0.84, 0.8 * (1 - k) ** 1.2]});
  }
  return o;
};
export const flocken = (t: number, c: V3, n: number, b: number, al: number): P[] => Array.from({length: n}, (_, i) => {
  const w = (v: number, m: number) => ((v % (2 * b)) + 2 * b) % (2 * b) - b + m;
  return {p: [w(rnd(i) * 99 + t * 1.6 + 0.4 * Math.sin(t + i), c[0]), w(rnd(i * 2.3) * 99 - t * (0.7 + rnd(i * 3)), c[1]), w(rnd(i * 4.1) * 99 + t * 0.7, c[2])] as V3, g: 0.03 + 0.05 * rnd(i * 6), c: [1, 0.95, 0.9, al] as [number, number, number, number]};
});
const fahne = (t: number): P[] => Array.from({length: 420}, (_, i) => { // Schneefahne am Gipfel
  const k = (rnd(i * 1.9) + t * 0.09) % 1, a = rnd(i * 3.3), x = 20 + 90 * a, z = -745 + 50 * (rnd(i * 4.7) - 0.5), y = hoehe(x, z);
  return {p: [x - k * 150, y + 3 + k * 26 * rnd(i * 5) + 6 * Math.sin(k * 7 + i), z + 14 * k], g: 14 + 40 * k, c: [1, 0.84, 0.7, 0.055 * Math.sin(Math.PI * k)]};
});
const Spuren: React.FC<{t: number; m: THREE.Material}> = ({t, m}) => {
  const n = 90, pos = new Float32Array(n * 2 * 2 * 3), idx: number[] = [], nor = new Float32Array(n * 12);
  for (const s of [0, 1]) for (let i = 0; i < n; i++) {
    const q = spur(t - i * 0.05), x = q[0] + (s ? 0.22 : -0.22); 
    for (const e of [0, 1]) { const k = (s * n * 2 + i * 2 + e) * 3, xx = x + (e ? 0.07 : -0.07); pos[k] = xx; pos[k + 1] = hoehe(xx, q[2]) + 0.03; pos[k + 2] = q[2]; nor[k + 1] = 0.6; nor[k] = 0.8; }
    if (i < n - 1) { const a = s * n * 2 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
  return <mesh geometry={g} material={m} frustumCulled={false} />;
};
const Schatten: React.FC<{p: V3; s: V3; m: THREE.Material}> = ({p, s, m}) => { // weicher Schlagschatten der Figur
  const l = new THREE.Vector3(...s).normalize(), w = Math.atan2(-l.x, -l.z), n = normale(p[0], p[2]), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), w));
  return <group position={[p[0], p[1] + 0.05, p[2]]} quaternion={q}><mesh geometry={PLATTE} material={m} position={[0, 0, 1.7]} scale={[0.95, 1, 4.2]} renderOrder={2} /></group>;
};
const PLATTE = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const schattenMat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float a=smoothstep(1.,.35,length(u*vec2(1.,.95)));gl_FragColor=vec4(.05,.09,.22,a*.55);}'});

// ---------- Dorf ----------
const dach = (() => { const s = new THREE.Shape(); s.moveTo(-0.62, 0); s.lineTo(0, 0.55); s.lineTo(0.62, 0); s.lineTo(0.62, 0.1); s.lineTo(0, 0.68); s.lineTo(-0.62, 0.1); s.closePath(); return new THREE.ExtrudeGeometry(s, {depth: 1.16, bevelEnabled: false}).translate(0, 0, -0.58); })();
const giebel = (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 0.45); s.closePath(); return new THREE.ExtrudeGeometry(s, {depth: 1, bevelEnabled: false}).translate(0, 0, -0.5); })();
const HAEUSER = Array.from({length: 30}, (_, i) => { const r = i >> 1, s = i % 2 ? 1 : -1, z = 262 + r * 17 + 4 * rnd(i), x = s * (11.5 + 3 * rnd(i * 3) + (r % 3 === 1 ? 13 : 0)); return {x, z, y: hoehe(x, z), b: 7 + 2.5 * rnd(i * 5), h: 4.6 + 2 * rnd(i * 7), l: 8 + 3 * rnd(i * 9), d: s * -Math.PI / 2 * (rnd(i * 11) > 0.45 ? 1 : 0) + 0.12 * (rnd(i * 13) - 0.5)}; });
const Dorf: React.FC<{m: M}> = ({m}) => <>
  {HAEUSER.map((h, i) => <group key={i} position={[h.x, h.y - 0.5, h.z]} rotation={[0, h.d, 0]}>
    <Mesh g={BOX} m={m.putz} p={[0, h.h * 0.27, 0]} s={[h.b, h.h * 0.55, h.l]} /><Mesh g={BOX} m={m.holz} p={[0, h.h * 0.77, 0]} s={[h.b * 1.03, h.h * 0.46, h.l * 1.02]} />
    <Mesh g={giebel} m={m.holz} p={[0, h.h, 0]} s={[h.b * 1.03, h.b, h.l * 1.02]} /><Mesh g={dach} m={m.holz} p={[0, h.h - 0.25, 0]} s={[h.b * 1.18, h.b * 1.05, h.l * 1.12]} /><Mesh g={dach} m={m.schnee} p={[0, h.h + 0.12, 0]} s={[h.b * 1.2, h.b * 1.06, h.l * 1.14]} />
    <Mesh g={BOX} m={m.stein} p={[h.b * 0.22, h.h + h.b * 0.5, h.l * 0.2]} s={[0.9, 2.4, 0.9]} />
    {[-1, 1].map((v) => [0.3, 0.76].map((e) => [-0.27, 0.27].map((q) => rnd(i * 17 + v * 3 + e * 11 + q * 29) > 0.12 && <React.Fragment key={`${v}${e}${q}`}><Mesh g={BOX} m={m.licht} p={[q * h.b, h.h * e, v * h.l * 0.515]} s={[1.35, 1.35, 0.08]} /><Mesh g={BOX} m={m.holz} p={[q * h.b, h.h * e, v * h.l * 0.52]} s={[0.09, 1.2, 0.1]} /><Mesh g={BOX} m={m.licht} p={[v * h.b * 0.517, h.h * e, q * h.l]} s={[0.08, 1.35, 1.35]} /></React.Fragment>)))}
  </group>)}
  <group position={[-15, hoehe(-15, 372), 372]}><Mesh g={BOX} m={m.putz} p={[0, 8, 0]} s={[5, 17, 5]} /><Mesh g={new THREE.ConeGeometry(4, 13, 4, 1)} m={m.schnee} p={[0, 23, 0]} r={[0, Math.PI / 4, 0]} /><Mesh g={BOX} m={m.licht} p={[0, 13.5, -2.55]} s={[1, 2, 0.1]} /></group>
</>;
const dorfLicht = (t: number): P[] => [
  ...LAMPEN.flatMap((p) => [{p, g: 5.5, c: [1, 0.58, 0.22, 0.4]}, {p, g: 0.9, c: [1, 0.86, 0.6, 1]}] as P[]),
];
const rauch = (t: number): P[] => HAEUSER.filter((_, i) => i % 3 === 0).flatMap((h, j) => Array.from({length: 26}, (_, i) => { const k = (i / 26 + t * 0.045 + rnd(j)) % 1; return {p: [h.x + 1 + k * 9 + Math.sin(k * 9 + j) * 0.8, h.y + h.h + h.b * 0.5 + 1.5 + k * 19, h.z + 1], g: 1.6 + k * 8, c: [0.34, 0.36, 0.5, 0.17 * (1 - k)]} as P; }));

// ---------- Einstellungen ----------
export type Kam = {pos: V3; ziel: V3; fov: number; roll?: number};
export const Kamera: React.FC<{k: Kam}> = ({k}) => { const {camera} = useThree(), c = camera as THREE.PerspectiveCamera; c.position.set(...k.pos); c.fov = k.fov; c.near = 0.25; c.far = 5000; c.up.set(Math.sin(k.roll ?? 0), Math.cos(k.roll ?? 0), 0); c.lookAt(...k.ziel); c.updateProjectionMatrix(); c.updateMatrixWorld(); return null; };
const v = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const HALT = spur(0);
const einstellung = (id: string, t: number, u: number, d: number, m: M): {kam: Kam; inhalt: React.ReactNode} => {
  const k = clamp(u / d);
  switch (id) {
    case 'gipfel': return {kam: {pos: v([-95, 214, 330], [-35, 238, 205], ss(-0.4, 1.3, k)), ziel: v([25, 215, -760], [40, 268, -780], ss(-0.3, 1.2, k)), fov: 46}, inhalt: <><Punkte liste={fahne(t)} /></>};
    case 'gondel': { const z = gondelZ(t), y = seil(z); return {kam: {pos: [BX + mix(10, 7.2, k), y - 2.6 + 1.2 * k, z + mix(9, 5.5, k)], ziel: [BX - mix(1, 0.4, k), y - 3.2, z - 1.2], fov: 52, roll: 0.02 * Math.sin(t)}, inhalt: <><Bahn m={m} t={t} /><Kabine z={z} m={m} t={t} emil /><Punkte liste={flocken(t, [BX + 4, y - 3, z], 260, 9, 0.5)} /></>}; }
    case 'oben': { const p = HALT, q = ss(0.1, 1, k); return {kam: {pos: [p[0] - mix(1.4, 4.6, q), p[1] + mix(2.0, 5.2, q), p[2] - mix(3.3, 10.5, q)], ziel: [p[0] + mix(0.35, 7, q), p[1] + mix(1.15, 0.2, q), p[2] + mix(2, 12, q)], fov: 50}, inhalt: <><Schatten p={p} s={TAG.sonne} m={schattenMat} /><group position={p} rotation={[0.38, 0.12, 0]}><Emil m={m} t={t} art="steht" /></group><Punkte liste={flocken(t, [p[0], p[1] + 2, p[2]], 320, 9, 0.5)} /></>}; }
    case 'abfahrt': {
      const p = spur(u), w = spur(u + 0.1), a = Math.atan2(w[0] - p[0], w[2] - p[2]), l = lage(u), vor = u < d * 0.52, g = spur(vor ? u + 0.42 : u - 0.36), y = hoehe(g[0], g[2]), wack = 0.05 * Math.sin(u * 19) + 0.04 * Math.sin(u * 27);
      const kam: Kam = vor ? {pos: [mix(pisteX(g[2]), g[0], 0.55) - 1.6, y + 1.15 + wack, g[2] + 1], ziel: [p[0], p[1] + 1.25, p[2]], fov: 50, roll: l * 0.12} : {pos: [mix(pisteX(g[2]), g[0], 0.6), y + 2.5 + wack, g[2] - 1.8], ziel: [mix(p[0], pisteX(p[2]), 0.35), p[1] - 0.6, p[2] + 5], fov: 58, roll: -l * 0.14};
      return {kam, inhalt: <><Bahn m={m} t={t} /><Spuren t={u} m={m.rille} /><Schatten p={p} s={TAG.sonne} m={schattenMat} /><group position={p} rotation={[0.38, a, 0]}><Emil m={m} t={t} art="faehrt" lage={l} schrei={0.55 + 0.45 * Math.sin(t * 21) ** 2} /></group><Punkte liste={staub(u)} /></>};
    }
    default: { const y = hoehe(0, 262), q = ss(0, 1, k); return {kam: {pos: [mix(-0.2, 0.2, q), hoehe(0, 240) + mix(1.7, 5.2, q), mix(247.5, 241, q)], ziel: [0, y + mix(5.5, 3.5, q), 330], fov: 54}, inhalt: <><Dorf m={m} />{LAMPEN.map((p, i) => <Mesh key={i} g={ZYL} m={m.dunkel} p={[p[0], p[1] - 2.1, p[2]]} s={[0.07, 4.2, 0.07]} />)}
      <group position={[0.7, hoehe(0.7, 253), 253]} rotation={[0, u > d * 0.45 ? Math.PI - 0.2 : 0.3, 0]}><Emil m={m} t={t} art={u > d * 0.45 ? 'jubelt' : 'staunt'} schrei={u > d * 0.45 ? 0.7 : 0} />{[-0.09, 0.09].map((x) => <Mesh key={x} g={G.ski} m={m.ski} p={[0.62 + x, 0.88, 0]} r={[-Math.PI / 2, 0, 0]} />)}</group>
      <Punkte liste={rauch(t)} /><Punkte hell liste={dorfLicht(t)} /><Punkte liste={flocken(t, [0, hoehe(0, 238) + 5, 250], 700, 13, 0.75)} /></>}; }
  }
};
const Buehne: React.FC<{id: string; t: number; u: number; d: number}> = ({id, t, u, d}) => {
  const l = id === 'dorf' ? NACHT : TAG, m = useMat(l), e = einstellung(id, t, u, d, m);
  return <><Kamera k={e.kam} /><Welt l={l} t={t} wolken={id !== 'dorf'} />{e.inhalt}</>;
};
const Untertitel: React.FC<{t: number}> = ({t}) => {
  const g = (ton.gruppen as {s: number; e: number; w: {t: string; s: number}[]}[]).find((x) => t >= x.s && t < x.e); if (!g) return null;
  const akt = g.w.reduce((a, w, i) => (t >= w.s ? i : a), 0);
  return <div style={{position: 'absolute', top: 1330, left: 90, right: 180, textAlign: 'center', fontFamily: 'Arial, "Liberation Sans", sans-serif', fontWeight: 800, fontSize: 70, lineHeight: 1.15, WebkitTextStroke: '12px rgba(10,14,28,.92)', paintOrder: 'stroke fill'}}>
    {g.w.map((w, i) => <span key={i} style={{color: i === akt ? '#ffd45a' : '#fff', display: 'inline-block', marginRight: 18}}>{w.t}</span>)}</div>;
};
const Winter: React.FC<{captions: string[]}> = () => {
  const f = useCurrentFrame(), {fps, width, height} = useVideoConfig(), t = f / fps, z = SZ.find((x) => t >= x.s && t < x.e) ?? SZ[SZ.length - 1], ende = SZ[SZ.length - 1].e - 1;
  const zu = Math.max(...SZ.slice(3).map((x) => 1 - clamp(Math.abs(t - x.s) / 0.22)).filter((_, i) => i === 1), 0); // kurze Weichblende Abfahrt -> Dorf
  return <AbsoluteFill style={{background: '#0b1020'}}>
    <ThreeCanvas width={width} height={height} gl={{antialias: true, toneMappingExposure: 0.92}} camera={{fov: 50, near: 0.25, far: 5000}} style={{filter: 'contrast(1.1) saturate(1.22)'}}><Buehne key={z.id} id={z.id} t={t} u={t - z.s} d={(z.id === 'dorf' ? ende : z.e) - z.s} /></ThreeCanvas>
    <AbsoluteFill style={{background: 'radial-gradient(ellipse 85% 75% at 50% 46%, transparent 25%, rgba(6,10,26,.22) 65%, rgba(6,10,26,.5) 100%)'}} />
    <AbsoluteFill style={{background: '#0a0f22', opacity: zu}} />
    <Untertitel t={t} />
  </AbsoluteFill>;
};
export const WINTER_SCENES: Record<string, React.FC<{captions: string[]}>> = {winter: Winter};
