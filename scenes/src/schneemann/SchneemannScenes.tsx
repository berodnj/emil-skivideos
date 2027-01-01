// Der Schneemann: eigene Geschichte. Er kommt nur naeher, wenn keiner hinsieht, und will seine Nase zurueck.
// Aufgebaut wie ein Schnittplan: jede Einstellung ist ein Eintrag in PLAN, Schnitte liegen auf Bewegung, Wort oder Aufprall.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import ton from '../../timing-schneemann-ton.json';
import {Licht, V3, clamp, dingMat, hoehe, mix, pisteX, ss} from '../winter/Gelaende';
import {Kam, Kamera, P, Punkte, Welt, flocken} from '../winter/WinterScenes';
import {Figur, Mimik, Pose, kugelMitte} from '../skikurs/Figur';
import {Film} from '../skikurs/Film';
import {Lauf, MORGEN, Q, amBoden, auf, breit, dist, flach, stand, staub} from '../skikurs/SkikursScenes';
import {BROCKEN, F, FB, Fetzen, Fleck, KLUMPEN, Key, Kl, STEH, kurve, nah, puff, rennt, ruck, spiel} from '../schlacht/SchlachtScenes';

type Zeile = {s: number; d: number; env: number[]; w: number[]};
const Z = ton.zeilen as unknown as Record<string, Zeile>, MK = ton.marken, ENDE = ton.szenen[ton.szenen.length - 1].e;
const mund = (id: string, t: number) => { const z = Z[id], f = (t - z.s) * 30, i = Math.floor(f); if (f < -1 || i > z.env.length) return 0; const e = (j: number) => z.env[j] ?? 0; return clamp(mix((e(i - 1) + e(i) * 2 + e(i + 1)) / 4, (e(i) + e(i + 1) * 2 + e(i + 2)) / 4, f - i)); };
const red = (t: number, ...ids: string[]) => Math.max(0, ...ids.map((i) => mund(i, t)));
const ab = (id: string) => Z[id].s, bis = (id: string) => Z[id].s + Z[id].d, wort = (id: string, i: number) => Z[id].w[i];
const l: Licht = MORGEN, X = 2, ZK = 262, px = pisteX, BOD = hoehe(X, ZK);
const PV = amBoden(X - 0.82, ZK), PE = amBoden(X + 0.82, ZK);

// ---------- Schneemann ----------
const KRATER = new THREE.TorusGeometry(0.052, 0.017, 14, 44), SCHEIBE = new THREE.CircleGeometry(0.05, 40), KOHLE = new THREE.DodecahedronGeometry(1, 2), EIMER = new THREE.CylinderGeometry(0.165, 0.235, 0.3, 40, 1, false), RAND = new THREE.TorusGeometry(0.236, 0.016, 10, 48).rotateX(Math.PI / 2), BUEGEL = new THREE.TorusGeometry(0.2, 0.008, 8, 40, Math.PI), AST = new THREE.CylinderGeometry(0.55, 1, 1, 9).translate(0, 0.5, 0), SCHAL = new THREE.TorusGeometry(0.235, 0.062, 14, 56).rotateX(Math.PI / 2);
const RUEBE = (() => { const g = new THREE.CylinderGeometry(0.006, 0.036, 1, 24, 40).translate(0, 0.5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), f = 1 + 0.05 * Math.sin(y * 70 + Math.atan2(p.getZ(i), p.getX(i)) * 2); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } g.computeVertexNormals(); return g; })();
const useM = () => useMemo(() => ({kohle: dingMat(l, {farbe: '#101115', glanz: 0.14, sonne: 0.35}), eimer: dingMat(l, {farbe: '#5b7fa6', glanz: 0.7, schnee: 0.25}), rand: dingMat(l, {farbe: '#3f5d80', glanz: 0.8}), holz: dingMat(l, {farbe: '#5a3a22', schnee: 0.15}), schal: dingMat(l, {farbe: '#c2281f'}), fransen: dingMat(l, {farbe: '#f0c04a'}), ruebe: dingMat(l, {farbe: '#f0761a', glanz: 0.12}), gruen: dingMat(l, {farbe: '#4f8a2c'}), biss: dingMat(l, {farbe: '#ffb45e'}), loch: dingMat(l, {farbe: '#0b0f1a', sonne: 0.1}), rand2: dingMat(l, {farbe: '#dfe9fb', schnee: 0.4})}), []);
const zeig = (a: V3, b: V3) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize());
const Stab: React.FC<{m: THREE.Material; a: V3; b: V3; r: number}> = ({m, a, b, r}) => <mesh geometry={AST} material={m} position={a} quaternion={zeig(a, b)} scale={[r, dist(a, b), r]} frustumCulled={false} />;
// Karotte: dickes Ende im Ursprung, Spitze nach +y; rest = Anteil, der noch da ist
const Ruebe: React.FC<{rest: number; kraut?: boolean}> = ({rest, kraut}) => { const m = useM(), L = 0.34, g = useMemo(() => { if (rest >= 1) return RUEBE; const q = RUEBE.clone(), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > rest) { const k = 0.036 * (1 - rest * 0.83) / Math.max(0.006, 0.036 * (1 - y * 0.83)); p.setXYZ(i, p.getX(i) * k * 0.96, rest + 0.012 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 5), p.getZ(i) * k * 0.96); } } q.computeVertexNormals(); return q; }, [rest]);
  return <group scale={[1.25, 1, 1.25]}><Q g={g} m={m.ruebe} s={[1, L, 1]} />{rest < 1 && <Q g={KOHLE} m={m.biss} p={[0, L * rest, 0]} s={[0.036 * (1 - rest * 0.83), 0.007, 0.036 * (1 - rest * 0.83)]} />}{kraut && [0, 1, 2, 3, 4].map((i) => <Stab key={i} m={m.gruen} a={[0, 0, 0]} b={[0.05 * Math.sin(i * 1.3), -0.11 - 0.02 * (i % 2), 0.05 * Math.cos(i * 1.3)]} r={0.007} />)}</group>; };
type MannP = {p: V3; dir: number; st?: number; kippt?: number; roll?: number; kopf?: V3; blick?: [number, number]; wut?: number; froh?: number; lid?: number; nase?: number; naseVor?: number; hl?: V3; hr?: V3; amArm?: React.ReactNode; schatten?: number};
const Mann: React.FC<MannP> = ({p, dir, st = 1, kippt = 0, roll = 0, kopf = [0, 0, 0], blick = [0, 0], wut = 0, froh = 0.6, lid = 0, nase = 0, naseVor = 0, hl = [0.85, 1.45, 0.12], hr = [-0.85, 1.45, 0.12], amArm, schatten = 1}) => {
  const m = useM(), b = hoehe(p[0], p[2]), h = Math.max(0, p[1] - b), br = 1 / Math.sqrt(st), sx = -1.48, sz = -1.31;
  const arm = (a: V3, e: V3, s: number) => { const d: V3 = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], w: V3 = [a[0] + d[0] * 0.55, a[1] + d[1] * 0.55 - 0.05, a[2] + d[2] * 0.55]; return <><Stab m={m.holz} a={a} b={w} r={0.024} /><Stab m={m.holz} a={w} b={e} r={0.018} />{[-0.5, 0.05, 0.6].map((q, i) => <Stab key={i} m={m.holz} a={e} b={[e[0] + d[0] * 0.16 + s * 0.02, e[1] + d[1] * 0.16 + 0.1 * q + 0.03, e[2] + d[2] * 0.16 + 0.09 * q]} r={0.011} />)}</>; };
  return <>{schatten > 0 && [[0.2, 0.62], [0.95, 0.5], [1.5, 0.38], [1.85, 0.3]].map(([y, r], i) => { const q = y * st + h; return <Fleck key={i} x={p[0] + sx * q * (i ? 1 : 0.4)} z={p[2] + sz * q * (i ? 1 : 0.4)} r={r * (1.25 + 0.3 * q)} st={schatten * (i ? 0.34 : 0.62) / (1 + h * 1.2)} />; })}
    <group position={p} rotation={[0, dir, 0]}><group rotation={[kippt, 0, roll]} scale={[br, st, br]}>
      <Kl l={l} g={KLUMPEN} p={[0, 0.44, 0]} r={[0, -1.3, 0]} s={[0.55, 0.5, 0.54]} /><Kl l={l} g={KLUMPEN} p={[0, 1.05, 0]} r={[0, -1.7, 0]} s={[0.41, 0.38, 0.4]} />
      {[0.92, 1.06, 1.2].map((y, i) => <Q key={i} g={KOHLE} m={m.kohle} p={[0.006 * i, y, 0.405 - Math.abs(y - 1.06) * 0.17]} s={[0.034, 0.034, 0.02]} />)}
      {arm([0.34, 1.14, 0.04], hl, 1)}{arm([-0.34, 1.14, 0.04], hr, -1)}{amArm}
      <Q g={SCHAL} m={m.schal} p={[0, 1.36, 0.01]} r={[0.08, 0, 0]} /><Q m={m.schal} p={[0.2, 1.16, 0.36]} r={[0.12 + kippt * 0.7, 0.45, 0.1]} s={[0.12, 0.34, 0.035]} />{[-1, 0, 1].map((i) => <Q key={i} m={m.fransen} p={[0.2 + i * 0.038 + 0.014, 0.965, 0.383]} r={[0.12, 0.45, 0.1]} s={[0.024, 0.07, 0.024]} />)}
      <group position={[0, 1.62, 0]} rotation={[kopf[0], kopf[1], kopf[2], 'YXZ']}>
        <Kl l={l} g={KLUMPEN} p={[0, 0, 0]} r={[0, -1.5, 0]} s={[0.305, 0.285, 0.3]} />
        {[-1, 1].map((s) => <group key={s} position={[s * 0.108 + blick[0] * 0.03, 0.062 + blick[1] * 0.03, 0.278]}><Q g={KOHLE} m={m.kohle} s={[0.043, 0.05 * (1 - 0.88 * lid), 0.03]} r={[0, s * 0.3, 0]} /></group>)}
        {[-1, 1].map((s) => <Stab key={s} m={m.holz} a={[s * 0.165, 0.148 + 0.035 * wut, 0.268]} b={[s * 0.052, 0.152 - 0.05 * wut + 0.02 * froh, 0.3]} r={0.0125} />)}
        {[-3, -2, -1, 0, 1, 2, 3].map((i) => <Q key={i} g={KOHLE} m={m.kohle} p={[i * 0.041, -0.135 + froh * 0.0065 * i * i - 0.02 * froh, 0.285 - i * i * 0.0058]} s={[0.019, 0.019, 0.014]} />)}
        {nase > 0 ? <group position={[0, -0.02, 0.28 + naseVor]} rotation={[Math.PI / 2, 0, 0]}><Ruebe rest={nase} /></group> : <group position={[0, -0.024, 0.306]} rotation={[0.04, 0, 0]}><Q g={KRATER} m={m.rand2} /><Q g={SCHEIBE} m={m.loch} p={[0, 0, 0.012]} /></group>}
        <group position={[0, 0.33, -0.02]} rotation={[-0.06, 0, 0.1]}><Q g={EIMER} m={m.eimer} /><Q g={RAND} m={m.rand} p={[0, -0.15, 0]} /><Q g={BUEGEL} m={m.rand} p={[0, -0.14, 0.02]} r={[1.15, 0, 0]} s={[1.2, 1.2, 1.2]} /></group>
      </group></group></group></>;
};
// Huepfen: tief ducken, strecken, landen, nachfedern. liste: [Absprung, x, z]
const FLUG = 0.36;
const spring = (t: number, x0: number, z0: number, liste: [number, number, number][], hoch = 0.62) => {
  let x = x0, z = z0, y = 0, st = 1, kippt = 0, land = -9;
  for (const [a, X1, Z1] of liste) { if (t < a) { st -= 0.24 * ss(a - 0.17, a - 0.04, t); break; } const k = clamp((t - a) / FLUG); x = mix(x, X1, k); z = mix(z, Z1, k); if (k < 1) { y = hoch * 4 * k * (1 - k); st = 1 + 0.17 * Math.sin(Math.PI * k); kippt = 0.2 * Math.cos(Math.PI * k); } else land = a + FLUG; }
  const q = t - land; if (q > 0 && y === 0) st -= 0.27 * Math.exp(-q * 8) * Math.cos(q * 21); return {p: [x, hoehe(x, z) + y, z] as V3, st, kippt, land: q};
};
const wolke = (p: V3, a: number, n = 260): P[] => puff([p[0], hoehe(p[0], p[2]) + 0.12, p[2]], a, n, 2.6, [0, 0.9, 0], 0.8, 0.5, 0.5);

// ---------- Einstellungen ----------
type Bild = {kam: Kam; fokus: number; blende: number; wolken?: boolean; dunkel?: number; weiss?: number; wisch?: number; inhalt: React.ReactNode};
type Shot = {ab: number; id: string; bild: (t: number, u: number, d: number) => Bild};
// Handkamera: kleine ruhige Bewegung, damit kein Bild steht
const hand = (k: Kam, t: number, a = 1): Kam => ({...k, pos: [k.pos[0] + 0.012 * a * Math.sin(t * 1.9), k.pos[1] + 0.01 * a * Math.sin(t * 2.6 + 1), k.pos[2]], roll: (k.roll ?? 0) + 0.004 * a * Math.sin(t * 1.4)});
const zwei = (r: number, h = 1.55, zh = 1.2, fov = 48, dx = 0, roll = 0): Kam => ({pos: [X + dx, hoehe(X, ZK + r) + h, ZK + r], ziel: [X + dx * 0.5, BOD + zh, ZK], fov, roll});
// Figur im Drittel, freie Seite zeigt, was hinter ihr passiert
const drittel = (p: V3, r: number, sx: number, fov = 47): Kam => ({pos: [p[0] + sx, hoehe(p[0] + sx, p[2] + r) + 1.5, p[2] + r], ziel: [p[0] + sx, p[1] + 1.48, p[2]], fov});
const schnei = (t: number) => <Punkte liste={flocken(t, [X, BOD + 1.5, ZK + 1.5], 240, 6, 0.5)} />;
const kopfV = (p: V3, h = 1.5): V3 => [p[0], p[1] + h, p[2]];
const Vroni: React.FC<{t: number; p?: V3; dir?: number; keys: Key[]; mimik: Mimik}> = ({t, p = PV, dir = 0.2, keys, mimik}) => <F typ="vroni" l={l} t={t} p={p} dir={dir} pose={spiel(t, keys)} mimik={mimik} />;
const Emil: React.FC<{t: number; p?: V3; dir?: number; keys: Key[]; mimik: Mimik; rest?: number; kaut?: boolean}> = ({t, p = PE, dir = -0.2, keys, mimik, rest, kaut}) => <F typ="emil" l={l} t={t} p={p} dir={dir} pose={spiel(t, keys)} mimik={mimik} hand={rest ? <InHand rest={rest} r={kaut ? [-0.5, 0, -0.82] : undefined} /> : undefined} />;
const InHand: React.FC<{rest: number; r?: V3}> = ({rest, r = [0.35, 0, -0.25]}) => <group rotation={r}><group position={[0, -0.07, 0]}><Ruebe rest={rest} kraut /></group></group>;
// Haltungen
const KAUT = (t: number, a = 1): Key[] => [[0, {handR: [0.25, 0.45 + 0.015 * a * Math.sin(t * 9), 0.38], handL: [0.22, 0.14, 0.24]}]];
const HUEFTE = {handL: [0.34, 0.06, 0.06] as V3, handR: [0.34, 0.06, 0.06] as V3}, AUGENZU = {handL: [0.08, 0.72, 0.3] as V3, handR: [0.08, 0.72, 0.3] as V3};
// Emil als Schneekugel
const KugelEmil: React.FC<{t: number; p: V3; dir: number; mimik: Mimik; kopf?: V3; neig?: number}> = ({t, p, dir, mimik, kopf = [0, 0, 0], neig = 0}) => { const R = 0.72, m = useM(), w = (i: number, f: number) => 0.1 * Math.sin(t * f + i), M = new THREE.Matrix4().makeRotationY(dir).multiply(new THREE.Matrix4().makeRotationX(neig)), o = new THREE.Vector3(...kugelMitte(R)).applyMatrix4(M), c: V3 = [p[0], p[1] + R * 0.95, p[2]], pose: Pose = {pizza: 0, hocke: 0, neig: 0, kugel: R, stock: 0, handL: [1, 0.3 + w(0, 9), 0.26 + w(1, 7)], handR: [1, 0.3 + w(2, 8), 0.26 + w(4, 10)], kopf};
  return <><Fleck x={p[0] - 0.5} z={p[2] - 0.45} r={1.25} st={0.45 / (1 + (p[1] - hoehe(p[0], p[2])) * 1.3)} /><Figur typ="emil" l={l} t={t} p={[c[0] - o.x, c[1] - o.y, c[2] - o.z]} matrix={M} pose={pose} mimik={{breit: breit(t), ...mimik}} ski={false} boden={hoehe} amKopf={<group position={[0, 0.3, -0.03]} rotation={[-0.08, 0, -0.1]}><Q g={EIMER} m={m.eimer} s={[1.02, 1, 1.02]} /><Q g={RAND} m={m.rand} p={[0, -0.15, 0]} /></group>} /></>; };

const LANG: Lauf = {z: (u) => 150 + 5.8 * u, x: (u) => px(150 + 5.8 * u) + 0.35 * Math.sin(u * 2.1)}; // Flucht bergab
const KREIS = (ph: number, r = 1.3): Lauf => ({x: (u) => X + r * Math.sin(ph + 2.7 * u), z: (u) => ZK + r * 1.2 * Math.cos(ph + 2.7 * u)});
const KARO = 0.62; // so viel Karotte ist beim Lauf noch uebrig
const huepfLauf = (L0: Lauf, u: number, lag: number) => { const T = 0.42, q = (u - lag) / T, i = Math.floor(q), k = q - i, e = auf(L0, u - lag), y = 0.5 * 4 * k * (1 - k); return {p: [e.p[0], e.p[1] + y, e.p[2]] as V3, st: 1 + 0.16 * Math.sin(Math.PI * k) - 0.26 * Math.exp(-k * 9), kippt: 0.22 * Math.cos(Math.PI * k) + 0.1, dir: e.dir}; };
const WINKEN = (t: number): Partial<MannP> => ({hl: [0.62, 1.75 + 0.16 * Math.sin(t * 15), 0.55], hr: [-0.62, 1.75 - 0.16 * Math.sin(t * 15), 0.55]});

const PLAN: Shot[] = [
  // --- Auftakt: er huepft nur, solange beide nach vorn schauen ---
  {ab: 0, id: 'auftakt', bild: (t) => {
    const fr = MK.frei, s = spring(Math.min(t, fr + 2), X, ZK - 15, [[-0.14, X + 0.1, ZK - 12.6], [0.52, X - 0.1, ZK - 10.2], [1.18, X + 0.05, ZK - 7.8], [fr - 0.42, X, ZK - 5.6]], 0.8), starr = t > fr, kam = hand(zwei(mix(5.4, 4.9, ss(0, MK.nah1, t)), 1.6, 1.22, 48), t);
    return {kam, fokus: mix(4.6, 9, ss(fr, fr + 0.3, t)), blende: 0.1, inhalt: <>
      <Vroni t={t} keys={[[0.3, {...HUEFTE}], [1.5, {kopf: [0, -0.1, 0.05]}], [fr - 0.3, {kopf: [0.02, 0.1, 0]}, 'rein'], [fr, {dreh: 0.75, kopf: [0, 1.2, 0], vor: 0.05}, 'ueber']]} mimik={{blick: starr ? [0.5, 0] : [0.3 * Math.sin(t * 1.7), 0], angst: starr ? 0.6 : 0.15}} />
      <Emil t={t} rest={1} kaut keys={[[0, KAUT(t)[0][1]], [fr + 0.05, {}, 'rein'], [fr + 0.3, {dreh: -0.6, kopf: [0, -1.1, 0]}, 'ueber']]} mimik={{mund: starr ? 0 : 0.22 + 0.2 * Math.sin(t * 13), froh: 0.5}} />
      <Mann {...s} dir={0} froh={starr ? 1 : 0.5} wut={starr ? 0 : 0.6} {...(starr ? {} : WINKEN(t))} /><Punkte liste={wolke(s.p, s.land)} />{schnei(t)}</>}; }},
  {ab: MK.nah1, id: 'erwischt', bild: (t, u, d) => { // Grossaufnahme: er tut unschuldig
    const p = amBoden(X, ZK - 5.6), kam = hand(nah(p, 0.12, mix(1.75, 1.5, u / d), 0.02, 1.5, 1.6, 46), t, 1.5), bl = ss(0.45, 0.55, u) - 2 * ss(0.95, 1.05, u) + ss(1.4, 1.5, u);
    return {kam, fokus: 1.35, blende: 0.35, inhalt: <><Mann p={p} dir={0} froh={1} blick={[bl, 0]} lid={u > 1.5 && u < 1.62 ? 1 : 0} /><Kl l={l} p={[p[0] + 0.1, p[1] + 2.05 - 4.9 * Math.max(0, u - 0.7) ** 2, p[2] + 0.28]} s={0.035} />{schnei(t)}<Punkte liste={flocken(t, [p[0], p[1] + 1.5, p[2] + 1], 120, 3, 0.5)} /></>}; }},
  // --- Zweifel: Schuss, Gegenschuss ---
  {ab: ab('v1') - 0.18, id: 'v1', bild: (t, u) => {
    const a = ab('v1'), w = wort('v1', 1), sm = amBoden(X + 0.35, ZK - 5.6), kam = hand(drittel(PV, 2.1 - 0.05 * u, 0.22), t);
    return {kam, fokus: dist(kam.pos, kopfV(PV)) - 0.1, blende: 0.3, inhalt: <><Mann p={sm} dir={0} froh={1} /><Vroni t={t} dir={0.1} keys={[[a, {...HUEFTE, kopf: [0, 0.5, 0], dreh: 0.2}], [w - 0.1, {}, 'weich'], [w + 0.25, {handR: [0.3, 0.1, 0.1], handL: [0.5, 0.52, -0.16], dreh: 0.45, kopf: [0, 0.65, 0.05]}, 'ueber'], [bis('v1') - 0.3, {kopf: [0, 0.2, 0.08]}]]} mimik={{mund: red(t, 'v1'), angst: 0.6, blick: [0.45, 0]}} />{schnei(t)}</>}; }},
  {ab: bis('v1') + 0.06, id: 'e1', bild: (t, u) => {
    const a = ab('e1'), sm = amBoden(X - 0.35, ZK - 5.6), kam = hand(drittel(PE, 2.1 - 0.05 * u, -0.22), t);
    return {kam, fokus: dist(kam.pos, kopfV(PE)) - 0.1, blende: 0.3, inhalt: <><Mann p={sm} dir={0} froh={1} blick={[0.6, 0]} /><Emil t={t} dir={-0.1} rest={0.86} keys={[[a - 0.15, {handR: [0.34, 0.3, 0.34], handL: [0.24, 0.1, 0.2], kopf: [0, -0.35, 0]}], [a + 0.1, {handR: [0.3, 0.42, 0.36], handL: [0.44, 0.4, 0.3], kopf: [-0.1, -0.2, 0.12], vor: -0.12}, 'ueber'], [wort('e1', 2), {handR: [0.36, 0.5, 0.34], vor: 0.02, kopf: [0, -0.3, -0.05]}, 'weich'], [wort('e1', 5), {handR: [0.28, 0.4, 0.4], vor: 0.08, kopf: [0.05, -0.3, 0.1]}]]} mimik={{mund: red(t, 'e1'), froh: 1, blick: [-0.4, 0]}} />{schnei(t)}</>}; }},
  {ab: MK.huepf1 - 0.12, id: 'landung', bild: (t) => { // er landet direkt vor der Linse
    const s = spring(t, X + 0.1, ZK - 5.6, [[MK.huepf1, X, ZK - 3.0]], 0.75), zc = ZK - 1.25, kam: Kam = {pos: [X + 0.3, hoehe(X, zc) + 0.62 + ruck(s.land, 0.09), zc], ziel: [X, BOD + 1.25, ZK - 3.2], fov: 62, roll: -0.07 + ruck(s.land, 0.05)};
    return {kam, fokus: mix(3.4, 1.55, ss(MK.huepf1, MK.huepf1 + FLUG, t)), blende: 0.2, wolken: true, inhalt: <><Mann {...s} dir={0.1} froh={0.9} wut={0.7} {...(s.land > 0 ? {hl: [0.8, 1.3, 0.2], hr: [-0.8, 1.3, 0.2]} : WINKEN(t))} /><Punkte liste={wolke(s.p, s.land, 420)} /></>}; }},
  {ab: ab('v2') - 0.16, id: 'v2', bild: (t, u) => {
    const a = ab('v2'), sm = amBoden(X + 0.12, ZK - 3), kam = hand(drittel(PV, 1.95 - 0.08 * u, 0.22), t, 1.4);
    return {kam, fokus: dist(kam.pos, kopfV(PV)) - 0.1, blende: 0.28, inhalt: <><Mann p={sm} dir={-0.1} froh={1} /><Vroni t={t} dir={0.1} keys={[[a - 0.1, {...HUEFTE, kopf: [0, 1.0, 0], dreh: 0.5}], [a + 0.2, {kopf: [0, 0.25, 0], dreh: 0.1, handR: [0.34, 0.56, 0.34], handL: [0.34, 0.56, 0.34], vor: 0.08}, 'ueber'], [wort('v2', 4), {handR: [0.4, 0.44, 0.36], handL: [0.4, 0.44, 0.36]}]]} mimik={{mund: red(t, 'v2'), angst: 1, blick: [0.4, 0]}} />{schnei(t)}</>}; }},
  {ab: bis('v2') + 0.04, id: 'e2', bild: (t, u) => {
    const a = ab('e2'), e = bis('e2'), sm = amBoden(X - 0.14, ZK - 3), kam = hand(drittel(PE, 2.0 - 0.05 * u, -0.24), t), n = ss(e + 0.28, e + 0.42, t);
    return {kam, fokus: mix(dist(kam.pos, kopfV(PE)) - 0.1, 4.8, ss(e + 0.05, e + 0.25, t)), blende: 0.28, inhalt: <><Mann p={sm} dir={0.12} froh={1} kopf={[0, 0.1, 0.32 * n]} blick={[0.7 * n, 0]} /><Emil t={t} dir={-0.1} rest={0.78} kaut={t > e + 0.1} keys={[[a, {handR: [0.3, 0.4, 0.36], handL: [0.24, 0.1, 0.2], kopf: [0, -0.35, 0]}], [a + 0.25, {handL: [0.46, 0.34, 0.34], kopf: [0, -0.1, 0.1], vor: -0.08}, 'ueber'], [e - 0.1, {}, 'weich'], [e + 0.2, {handR: [0.25, 0.45, 0.38], handL: [0.24, 0.1, 0.2], kopf: [0, 0.1, 0]}]]} mimik={{mund: t > e + 0.15 ? 0.25 + 0.2 * Math.sin(t * 14) : red(t, 'e2'), wut: 0.35, froh: 0.3, blick: [-0.35, 0]}} />{schnei(t)}</>}; }},
  // --- Der Test: auf jede Zahl ein Schnitt, jedes Mal naeher ---
  {ab: ab('v3') - 0.2, id: 'plan', bild: (t, u) => {
    const a = ab('v3'), w = wort('v3', 3), sm = amBoden(X, ZK - 4.6), kam = hand(zwei(5.4 - 0.06 * u, 1.55, 1.22, 48), t), dr = 1 - ss(w - 0.05, w + 0.5, t);
    return {kam, fokus: 5.2, blende: 0.08, inhalt: <><Mann p={sm} dir={0} froh={0.9} blick={[-0.5 * dr, 0]} />
      <Vroni t={t} dir={mix(0.15, 0.9, dr)} keys={[[a, {...HUEFTE, kopf: [0, -0.1, 0]}], [a + 0.15, {handR: [0.24, 0.62, 0.34], kopf: [-0.05, -0.1, 0.06]}, 'ueber'], [w - 0.1, {handR: [0.34, 0.3, 0.3]}], [wort('v3', 7), {handR: [0.28, 0.66, 0.32], kopf: [0, 0.2, 0]}, 'ueber']]} mimik={{mund: red(t, 'v3'), wut: 0.3, blick: [0.3, 0]}} />
      <Emil t={t} dir={mix(-0.15, -0.9, dr)} rest={0.72} kaut={t < w} keys={[[a, {handR: [0.25, 0.45, 0.38], kopf: [0, 0.1, 0]}], [w + 0.2, {}, 'weich'], [w + 0.6, {kopf: [-0.25, 0.1, 0.16], handR: [0.28, 0.3, 0.3]}]]} mimik={{mund: t < w ? 0.2 + 0.2 * Math.sin(t * 13) : 0, blick: [-0.2, t > w + 0.3 ? 0.35 : 0]}} />{schnei(t)}</>}; }},
  ...([0, 1, 2] as const).map((i): Shot => ({ab: [ab('v4a') - 0.14, MK.huepf2 + 0.2, MK.huepf3 + 0.2][i], id: 'zahl' + (i + 1), bild: (t, u) => {
    const s = spring(t, X, ZK - 4.6, [[MK.huepf2, X + 0.05, ZK - 2.9], [MK.huepf3, X, ZK - 1.12]], 0.7), r = [4.5, 4.1, 3.8][i], kam = hand(zwei(r - 0.07 * u, [1.55, 1.45, 1.2][i] + ruck(s.land, 0.07), [1.3, 1.38, 1.46][i], [48, 48, 52][i], 0, [0, 0.02, -0.03][i] + ruck(s.land, 0.03)), t), auge = ss(MK.augen, MK.augen + 0.07, t), f = (n: number): V3 => [0.26, 0.72 + 0.03 * n, 0.3];
    return {kam, fokus: r - 0.05, blende: 0.1, dunkel: i === 2 ? 0.45 * ss(0.15, 0.9, u) : 0, inhalt: <><Mann {...s} dir={0} froh={mix(0.9, 0.2, i / 2)} wut={i * 0.5} kopf={[i === 2 ? 0.3 * ss(0.5, 1, u) : 0, 0, 0]} {...(s.land > 0 && i < 2 ? {} : i === 2 && s.land > 0 ? {hl: [0.75, 1.7, 0.45], hr: [-0.75, 1.7, 0.45]} : WINKEN(t))} />
      <Vroni t={t} p={amBoden(X - 0.74, ZK)} dir={0.12} keys={[[ab('v4a') - 0.1, {handR: [0.3, 0.3, 0.3], handL: [0.3, 0.08, 0.14]}, 'rein'], [ab('v4a') + 0.05, {handR: f(0), kopf: [-0.06, 0, 0]}, 'ueber'], [ab('v4b') - 0.12, {handR: [0.28, 0.5, 0.3], kopf: [0.03, 0, 0]}, 'rein'], [ab('v4b') + 0.05, {handR: f(1), kopf: [-0.06, 0, 0]}, 'ueber'], [ab('v4c') - 0.12, {handR: [0.28, 0.5, 0.3], kopf: [0.03, 0, 0]}, 'rein'], [ab('v4c') + 0.05, {handR: f(2), kopf: [-0.06, 0, 0]}, 'ueber'], [MK.augen, {}, 'weich'], [MK.augen + 0.25, {handR: [0.2, 0.4, 0.3], handL: [0.2, 0.4, 0.3], kopf: [0, 0.15, 0]}]]} mimik={{mund: red(t, 'v4a', 'v4b', 'v4c'), lid: 1 - auge, angst: auge, blick: [0.5 * auge, 0]}} />
      <Emil t={t} p={amBoden(X + 0.74, ZK)} dir={-0.12} rest={0.72} keys={[[ab('v4a') - 0.2, {...AUGENZU, handR: [0.24, 0.3, 0.3]}], [MK.augen, {}, 'weich'], [MK.augen + 0.25, {handL: [0.3, 0.2, 0.3], kopf: [0, -0.15, 0]}]]} mimik={{lid: 1 - auge, angst: auge, blick: [-0.5 * auge, 0]}} /><Punkte liste={wolke(s.p, s.land, 420)} />{schnei(t)}</>}; }})),
  {ab: ab('e3') - 0.15, id: 'e3', bild: (t, u) => { // Frage, Tippen auf die Schulter, langsames Umdrehen
    const a = ab('e3'), ti = MK.tipp, d = MK.dreht, sm = amBoden(X + 0.55, ZK - 0.98), kam = hand(nah(PE, -0.05, 1.95 - 0.07 * u, 0, 1.45, 1.5, 47), t, 1.3), tap = ss(ti - 0.4, ti - 0.12, t), kl = 0.06 * (Math.exp(-((t - ti) ** 2) * 220) + Math.exp(-((t - ti - 0.3) ** 2) * 220)), hin: V3 = [mix(0.85, 0.1, tap), mix(1.3, 1.5 - kl, tap), mix(0.3, 1.02, tap)];
    return {kam, fokus: dist(kam.pos, kopfV(PE)) - 0.1, blende: 0.16, dunkel: 0.4, inhalt: <><Mann p={sm} dir={0.1} froh={0.3} wut={0.8} kopf={[0.25, 0.05, 0]} hr={[-0.9, 1.25, 0.1]} hl={hin} /><Emil t={t} dir={-0.1} rest={0.72} keys={[[a, {handR: [0.24, 0.1, 0.34], handL: [0.24, 0.3, 0.3], kopf: [0, -0.4, 0]}], [bis('e3'), {}, 'weich'], [ti + 0.02, {hub: 0.17}, 'raus'], [ti + 0.08, {hub: 0.2, kopf: [0.05, 0, 0]}, 'weich'], [ti + 0.45, {hub: 0.17, kopf: [0.16, 0.55, 0]}, 'weich'], [d, {}, 'rein'], [d + 0.4, {dreh: 0.9, kopf: [-0.3, 1.1, 0]}]]} mimik={{mund: red(t, 'e3'), angst: 1, blick: [t < ti ? -0.45 : 0.5, t > ti + 0.2 && t < d ? -0.3 : 0]}} /><Punkte liste={puff([PE[0] + 0.15, PE[1] + 1.5, PE[2]], t - ti, 60, 0.7, [0, 0.3, 0], 0.6, 0.2)} />{schnei(t)}</>}; }},
  {ab: MK.gesicht, id: 'gesicht', bild: (t, u, d) => { // Gegenschuss von unten
    const p = amBoden(X + 0.55, ZK - 0.98), kam: Kam = hand({pos: [p[0] + 0.1, p[1] + 1.38, p[2] + mix(1.35, 1.05, kurve('raus', u / d))], ziel: [p[0], p[1] + 1.66, p[2]], fov: 56, roll: 0.06}, t, 2);
    return {kam, fokus: 0.85, blende: 0.2, wolken: true, dunkel: 0.2, inhalt: <Mann p={p} dir={0} froh={-0.6} wut={ss(0.25, 0.4, u)} kopf={[0.14, 0, 0.2 * ss(0.2, 0.5, u)]} lid={u > 0.1 && u < 0.2 ? 1 : 0} hl={[0.8, 1.9, 0.4]} hr={[-0.8, 1.9, 0.4]} schatten={0} />}; }},
  // --- Jagd ---
  {ab: ab('e4') - 0.3, id: 'flucht', bild: (t, u) => {
    const e = auf(LANG, u), zc = e.p[2] + mix(3.3, 2.5, ss(0.3, 2, u)), xc = e.p[0] + mix(0.55, -0.2, ss(0, 2, u)), s = huepfLauf(LANG, u, mix(0.62, 0.42, ss(0, 2, u))), po = rennt(u), um = ss(1.0, 1.15, u) * (1 - ss(1.6, 1.75, u)), kam: Kam = {pos: [xc, hoehe(xc, zc) + 1.35 + 0.02 * Math.sin(u * 29), zc], ziel: [e.p[0] + 0.1, e.p[1] + 1.42, e.p[2] - 0.5], fov: 60, roll: 0.04 * Math.sin(u * 4.3)};
    return {kam, fokus: dist(kam.pos, kopfV(e.p)), blende: 0.1, wolken: true, inhalt: <><Mann {...s} p={[s.p[0] + 0.55, s.p[1], s.p[2]]} froh={-0.4} wut={1} {...WINKEN(t)} /><F typ="emil" l={l} t={t} p={e.p} dir={0} m={e.m} pose={{...po, kopf: [po.kopf![0], po.kopf![1] + 0.95 * um, po.kopf![2]]}} mimik={{mund: Math.max(red(t, 'e4'), 0.25), angst: 1, blick: [0.5 * um, 0]}} hand={<InHand rest={KARO} />} /><Punkte liste={staub(LANG, u, () => 0.45)} /></>}; }},
  {ab: bis('e4') + 0.08, id: 'kreis', bild: (t, u) => { // zwei Runden um Vroni
    const L0 = KREIS(-1.0), e = auf(L0, u), s = huepfLauf(L0, u, 0.5), kam = hand({pos: [X, hoehe(X, ZK + 6.9) + 2.4, ZK + 6.9], ziel: [X, BOD + 0.95, ZK], fov: 50}, t, 2), w = 2.7 * (u - 0.1) - 1.0;
    return {kam, fokus: 6.9, blende: 0.05, inhalt: <><Mann {...s} froh={-0.3} wut={1} {...WINKEN(t)} /><F typ="emil" l={l} t={t} p={e.p} dir={e.dir} pose={rennt(u)} mimik={{mund: 0.6 + 0.3 * Math.sin(u * 15), angst: 1}} hand={<InHand rest={KARO} />} /><Vroni t={t} p={amBoden(X, ZK)} dir={0.1} keys={[[t, {...HUEFTE, dreh: 0.5 * Math.sin(w), kopf: [0, 0.9 * Math.sin(w), 0]}]]} mimik={{blick: [0.5 * Math.sin(w), 0], wut: 0.3}} /><Punkte liste={staub(L0, u, () => 0.5)} /></>}; }},
  {ab: ab('v5') - 0.14, id: 'v5', bild: (t, u) => {
    const pv = amBoden(X, ZK), a = ab('v5'), L0 = KREIS(1.5, 1.5), e = auf(L0, u), s = huepfLauf(L0, u, 0.5), kam = hand(nah(pv, 0, 2.3, 0, 1.5, 1.45, 48), t, 1.4), vor = e.p[2] > ZK + 0.9, vs = s.p[2] > ZK + 0.9;
    return {kam, fokus: 2.2, blende: 0.25, inhalt: <>{!vs && <Mann {...s} froh={-0.3} wut={1} {...WINKEN(t)} />}{!vor && <F typ="emil" l={l} t={t} p={e.p} dir={e.dir} pose={rennt(u)} mimik={{mund: 0.8, angst: 1}} hand={<InHand rest={KARO} />} />}<Vroni t={t} p={pv} dir={0} keys={[[a - 0.15, {...HUEFTE}, 'rein'], [a + 0.08, {vor: 0.14, handR: [0.24, 0.5, 0.36], kopf: [-0.1, 0.1, 0]}, 'ueber'], [wort('v5', 1), {handR: [0.16, 0.46, 0.5], vor: 0.06, kopf: [0, 0.2, 0.05]}]]} mimik={{mund: red(t, 'v5'), wut: 0.6, blick: [0.2, 0]}} /></>}; }},
  {ab: wort('v5', 4) - 0.06, id: 'karotte', bild: (t, u) => { // Detail laeuft unter ihrem Satz weiter
    const q = u + 1, e = auf(LANG, q), c: V3 = [e.p[0] - 0.4, e.p[1] + 1.12, e.p[2] + 0.35], po = rennt(q), kam: Kam = {pos: [c[0] - 0.12, c[1] + 0.12, c[2] + 1.45], ziel: [c[0] + 0.06, c[1] + 0.02, c[2]], fov: 46, roll: 0.05 * Math.sin(u * 9)};
    return {kam, fokus: 1.3, blende: 0.3, wolken: true, inhalt: <><F typ="emil" l={l} t={t} p={e.p} dir={0} m={e.m} pose={{...po, handR: [0.34, 0.55 + 0.04 * Math.sin(q * 14), 0.36]}} mimik={{mund: 0.5, angst: 1, blick: [-0.5, 0]}} hand={<InHand rest={KARO} r={[0.1, 0, 0.12]} />} /></>}; }},
  {ab: MK.stopp - 0.1, id: 'e5', bild: (t) => { // Vollbremsung, der Schneemann bremst mit
    const st = MK.stopp, b = t - st, a = ab('e5'), br = 1 - kurve('raus', clamp((b + 0.1) / 0.42)), p = amBoden(X + 0.82 - 0.85 * br, ZK), s = spring(t, X - 1.6, ZK - 1.2, [[st - 0.02, X + 0.55, ZK - 1.15]], 0.5), kam = hand(nah(PE, -0.05, 2.45 - 0.14 * ss(st, bis('e5'), t), 0, 1.5, 1.42, 48), t, 1.3);
    return {kam: {...kam, roll: kam.roll! + ruck(s.land, 0.03)}, fokus: dist(kam.pos, kopfV(PE)) - 0.1, blende: 0.17, inhalt: <><Mann {...s} dir={0.1} froh={-0.2} wut={0.5} kopf={[0.12, 0.1, 0.12 * ss(a, a + 0.4, t)]} /><Emil t={t} p={p} dir={mix(-0.15, 0.6, br)} rest={KARO} keys={[[st, {vor: -0.34, hocke: 0.28, handR: [0.5, 0.5, 0.2], handL: [0.5, 0.5, 0.2], schritt: [[-0.18, FB, 0.34], [0.18, FB, 0.1]]}, 'ueber'], [st + 0.35, {...STEH, handR: [0.24, 0.1, -0.2], handL: [0.3, 0.1, 0.16], kopf: [0, -0.2, 0]}, 'weich'], [a, {}, 'weich'], [a + 0.3, {handR: [0.26, 0.5, 0.4], kopf: [0, -0.35, 0.08]}, 'ueber'], [wort('e5', 3) - 0.1, {}, 'weich'], [wort('e5', 3) + 0.2, {handR: [0.2, 0.34, 0.42], kopf: [0.05, -0.15, 0.1], handL: [0.44, 0.34, 0.3]}]]} mimik={{mund: red(t, 'e5'), froh: 0.35, angst: 0.4, blick: [-0.45, 0]}} /><Punkte liste={[...wolke(s.p, s.land), ...puff([p[0], p[1] + 0.1, p[2]], b, 300, 2.4, [1.6, 0.8, 0], 0.8, 0.45)]} />{schnei(t)}</>}; }},
  {ab: bis('e5') + 0.05, id: 'v6', bild: (t, u) => {
    const a = ab('v6'), kam = hand(nah(PV, 0.1, 1.85 - 0.06 * u, 0, 1.5, 1.52, 45), t);
    return {kam, fokus: dist(kam.pos, kopfV(PV)) - 0.1, blende: 0.4, inhalt: <><Vroni t={t} dir={0.25} keys={[[a, {...HUEFTE, kopf: [0.05, 0.1, 0]}], [a + 0.3, {vor: 0.1, kopf: [0.1, 0.1, 0.12]}, 'weich'], [wort('v6', 3), {vor: 0.16, kopf: [0.02, 0.15, 0.14]}]]} mimik={{mund: red(t, 'v6'), wut: 0.7, lid: 0.25, blick: [0.35, 0]}} />{schnei(t)}</>}; }},
  {ab: MK.loch, id: 'loch', bild: (t, u, d) => { // Stille: da fehlt etwas
    const p = amBoden(X + 0.55, ZK - 1.15), k = ss(0.1, d, u), kam = hand({pos: [p[0], p[1] + 1.64, p[2] + mix(1.75, 0.82, k)], ziel: [p[0], p[1] + mix(1.66, 1.61, k), p[2]], fov: 42}, t, 0.6);
    return {kam, fokus: mix(1.45, 0.5, k), blende: 0.25, inhalt: <><Mann p={p} dir={0} froh={-0.7} wut={-0.7} lid={(u > 0.5 && u < 0.6) || (u > 0.95 && u < 1.05) ? 1 : 0} />{schnei(t)}</>}; }},
  {ab: ab('e6') - 0.35, id: 'e6', bild: (t, u) => {
    const a = ab('e6'), kam = hand(nah(PE, 0, 1.6 - 0.05 * u, 0, 1.5, 1.5, 44), t, 0.7);
    return {kam, fokus: dist(kam.pos, kopfV(PE)) - 0.1, blende: 0.4, inhalt: <><Emil t={t} dir={-0.05} rest={KARO} keys={[[a - 0.35, {handR: [0.16, 0.42, 0.36], handL: [0.14, 0.34, 0.34], kopf: [0.16, 0, 0]}], [a, {kopf: [0.1, -0.1, 0]}, 'weich'], [bis('e6'), {}, 'weich'], [bis('e6') + 0.3, {kopf: [0.05, 0, 0.14]}]]} mimik={{mund: red(t, 'e6'), angst: 0.5, froh: ss(bis('e6') + 0.15, bis('e6') + 0.4, t), blick: [t < a + 0.3 || t > bis('e6') ? 0 : -0.5, t < a ? -0.3 : 0]}} />{schnei(t)}</>}; }},
  {ab: ab('v7') - 0.14, id: 'v7', bild: (t) => {
    const a = ab('v7'), w = wort('v7', 1), kam = hand(nah(PV, 0.1, 1.9, 0, 1.5, 1.5, 46), t);
    return {kam, fokus: dist(kam.pos, kopfV(PV)) - 0.1, blende: 0.35, inhalt: <><Vroni t={t} dir={0.25} keys={[[a - 0.14, {...HUEFTE}, 'rein'], [a + 0.08, {vor: 0.18, handL: [0.42, 0.55, 0.3], handR: [0.42, 0.55, 0.3], kopf: [-0.1, 0.1, 0]}, 'ueber'], [w, {}, 'weich'], [w + 0.25, {handL: [0.3, 0.44, 0.46], vor: 0.06, kopf: [0.02, 0.25, 0.05]}]]} mimik={{mund: red(t, 'v7'), wut: 0.8, angst: 0.2, blick: [0.35, 0]}} />{schnei(t)}</>}; }},
  {ab: wort('v7', 3) - 0.04, id: 'nicken', bild: (t, u) => {
    const p = amBoden(X + 0.55, ZK - 1.15), n = Math.sin(u * 11) * Math.exp(-u * 0.6), kam = hand(nah(p, 0.05, 1.75, 0, 1.55, 1.58, 46), t);
    return {kam, fokus: 1.45, blende: 0.3, inhalt: <><Mann p={p} dir={0} froh={-0.5} wut={0.3} kopf={[0.2 * n + 0.05, 0, 0]} hr={[-0.16, 1.6 + 0.02 * n, 0.46]} />{schnei(t)}</>}; }},
  // --- Rueckgabe ---
  {ab: ab('e7') - 0.22, id: 'e7', bild: (t) => {
    const a = ab('e7'), g = MK.nimmt, pe = amBoden(X - 0.62, ZK), pm = amBoden(X + 0.62, ZK), ka = kurve('ueber', clamp((t - a) / 0.3)), n = ss(g - 0.35, g, t), z = ss(g + 0.05, g + 0.4, t), kam = hand({pos: [X + 0.12, BOD + 1.5, ZK + mix(4.7, 4.2, ss(a, g, t))], ziel: [X + 0.12, BOD + 1.2, ZK], fov: 46}, t), hl: V3 = [mix(mix(0.8, 0.12, n), 0.1, z), mix(mix(1.3, 1.22, n), 1.52, z), mix(mix(0.2, 0.7, n), 0.5, z)];
    return {kam, fokus: 4.2, blende: 0.1, inhalt: <><Mann p={pm} dir={-Math.PI / 2 + 0.5} froh={mix(-0.3, 0.8, z)} wut={mix(0.5, -0.3, z)} kopf={[0.1, 0, 0]} hl={hl} hr={[-0.8, 1.3, 0.2]} amArm={t >= g ? <group position={[hl[0], hl[1] + 0.02, hl[2] + 0.08]} rotation={[0.9, 0, 0]}><Ruebe rest={0.4} kraut /></group> : undefined} />
      <Emil t={t} p={pe} dir={Math.PI / 2 - 0.5} rest={t < g ? 0.4 : undefined} keys={[[a - 0.15, {handR: [0.2, 0.3, 0.2], handL: [0.3, 0.1, 0.1], vor: -0.1}], [a + 0.25, {handR: [-0.02, 0.44, 0.56], vor: 0.16, kopf: [0, 0, 0.06]}, 'ueber'], [g, {}, 'weich'], [g + 0.35, {handR: [0.24, 0.3, 0.2], vor: -0.14, kopf: [0, 0.3, 0.1]}]]} mimik={{mund: red(t, 'e7'), froh: 0.6 + 0 * ka, angst: 0.5, blick: [0.3, 0]}} />{schnei(t)}</>}; }},
  {ab: MK.stummel - 0.3, id: 'stummel', bild: (t, u) => { // die Nase sitzt, leider winzig
    const p = amBoden(X + 0.62, ZK), b = t - MK.stummel, v = 0.3 * (1 - kurve('rein', clamp(u / 0.3))), bo = ss(MK.boese, MK.boese + 0.18, t), kam = hand(nah(p, 0.3, mix(1.5, 1.18, ss(0.3, MK.boese - MK.stummel, b)), 0, 1.52, 1.6, 44, ruck(b, 0.03)), t, 0.8);
    return {kam, fokus: 1.0, blende: 0.22, inhalt: <><Mann p={p} dir={0} nase={0.28} naseVor={v} froh={mix(1, -1, bo)} wut={mix(-0.2, 1, bo)} blick={[0, b > 0.35 && b < 1.1 ? -0.9 : 0]} lid={b > 0 && b < 0.12 ? 1 : 0} kopf={[0.1 * ss(0.4, 0.7, b) + ruck(b, 0.1), 0, 0]} />{schnei(t)}</>}; }},
  {ab: MK.boese + 0.42, id: 'ups', bild: (t, u) => {
    const pe = amBoden(X - 0.62, ZK), kam = hand(nah(pe, 0.3, 1.7, 0, 1.5, 1.48, 45), t);
    return {kam, fokus: 1.6, blende: 0.35, inhalt: <><Emil t={t} p={pe} dir={0.3} keys={[[t - u, {handR: [0.34, 0.5, 0.34], handL: [0.34, 0.5, 0.34], kopf: [0.05, 0.1, 0.1]}], [t - u + 0.5, {vor: -0.26, kopf: [-0.1, 0.1, 0.02], handR: [0.3, 0.56, 0.4], handL: [0.3, 0.56, 0.4]}]]} mimik={{froh: 1 - 0.8 * ss(0.3, 0.6, u), angst: ss(0.2, 0.6, u), blick: [0.25, 0.1 * u]}} />{schnei(t)}</>}; }},
  {ab: MK.paff - 0.52, id: 'sprung', bild: (t) => { // Sprung in die Linse, Weiss traegt den Schnitt
    const h = MK.paff, a = h - 0.3, k = clamp((t - a) / 0.3), zc = ZK + 2.9, z = mix(ZK, zc - 0.5, k * k), st = k > 0 ? 1.15 : 1 - 0.26 * ss(a - 0.22, a - 0.04, t), kam: Kam = {pos: [X, hoehe(X, zc) + 0.95, zc], ziel: [X, BOD + 1.25, ZK], fov: 58};
    return {kam, fokus: Math.max(0.5, zc - z - 0.3), blende: 0.12, wolken: true, weiss: ss(h - 0.07, h, t), inhalt: <><Mann p={[X, hoehe(X, z) + 0.9 * Math.sin(k * 1.9), z]} st={st} dir={0} kippt={0.4 * k} nase={0.28} froh={-1} wut={1} hl={[0.62, 1.95, 0.5]} hr={[-0.62, 1.95, 0.5]} /><Punkte liste={wolke([X, BOD, ZK], t - a, 300)} /></>}; }},
  // --- Schluss ---
  {ab: MK.paff, id: 'e8', bild: (t, u) => {
    const p = amBoden(X + 0.1, ZK), a = ab('e8'), fl = ruck(u, 0.06), kam = hand(nah(p, 0, mix(4.0, 3.2, ss(0, bis('e8') - MK.paff, u)), 0, 1.5, 1.1, 48), t);
    return {kam, fokus: 3.0, blende: 0.14, weiss: 1 - ss(0, 0.4, u), inhalt: <><KugelEmil t={t} p={[p[0], p[1] + fl, p[2]]} dir={0.05 + 0.05 * Math.sin(t * 2)} kopf={[0, 0.25 * Math.sin(t * 2.2) * (1 - ss(a - 0.2, a, t)), t > a ? 0.08 * Math.sin(t * 8) : 0]} mimik={{mund: red(t, 'e8'), wut: ss(a - 0.3, a, t), lid: u > 0.35 && u < 0.45 ? 1 : 0}} /><Fetzen l={l} c={[p[0], p[1] + 1, p[2]]} a={u + 0.12} n={34} v={3.6} g={0.1} r0={0.6} /><Punkte liste={puff([p[0], p[1] + 0.9, p[2]], u + 0.1, 900, 5, [0, 1, 0.5], 1.4, 1, 0.8)} />{schnei(t)}</>}; }},
  {ab: ab('v8') - 0.12, id: 'v8', bild: (t) => {
    const a = ab('v8'), la = Math.sin(t * 17) * ss(a + 0.3, a + 0.6, t), kam = hand(zwei(4.0, 1.5, 1.3, 46), t);
    return {kam, fokus: 3.9, blende: 0.14, inhalt: <><Mann p={amBoden(X + 0.55, ZK - 0.1)} dir={-0.2} nase={0.28} st={1 + 0.035 * la} froh={1.2} wut={-0.2} lid={0.7} kopf={[-0.1 + 0.05 * la, -0.2, 0.06 * la]} hr={[-0.3, 1.2, 0.46]} hl={[0.3, 1.15 + 0.03 * la, 0.46]} /><Vroni t={t} p={amBoden(X - 0.6, ZK)} keys={[[a - 0.1, {...HUEFTE}, 'weich'], [a + 0.15, {vor: -0.1, kopf: [-0.1, 0.15, 0.08], handR: [0.2, 0.3, 0.34]}, 'ueber'], [wort('v8', 2), {handR: [0.18, 0.62, 0.36], kopf: [0, 0.1, 0.14], vor: 0.04}]]} mimik={{mund: red(t, 'v8'), froh: 1, blick: [0.1, 0]}} />{schnei(t)}</>}; }},
  {ab: MK.still, id: 'spiegel', bild: (t, u, d) => { // dasselbe Bild wie am Anfang, nur mit Emil
    const fr = MK.frei2, los = MK.huepf6, hs: [number, number, number][] = [[MK.huepf4, X - 0.05, ZK - 6.6], [MK.huepf5, X + 0.05, ZK - 4.2], [los, X + 0.02, ZK + 2.1]], s = spring(t, X, ZK - 9, hs, t > los - 0.2 ? 1.75 : 0.8), starr = t > fr && t < bis('v9') + 0.25, kam = hand(zwei(mix(5.4, 4.9, u / d), 1.6, 1.22, 48, 0, ruck(t > los ? s.land : -1, 0.04)), t), wv = t > bis('v9') + 0.1;
    return {kam, fokus: mix(4.8, 2.4, ss(los + 0.1, los + FLUG, t)), blende: 0.09, inhalt: <><KugelEmil t={starr ? fr : t} p={s.p} dir={0} neig={s.kippt * 0.7} mimik={{froh: starr ? 1 : 0.2, wut: starr ? 0 : 0.8, mund: 0, blick: [starr ? 0.5 : 0, 0]}} />
      <Vroni t={t} keys={[[fr - 1.2, {...HUEFTE, kopf: [0, 0.1, 0.04]}], [fr - 0.26, {}, 'rein'], [fr, {dreh: 0.75, kopf: [0, 1.2, 0], vor: 0.05}, 'ueber'], [wort('v9', 1) - 0.1, {}, 'weich'], [wort('v9', 1) + 0.25, {dreh: 0.3, kopf: [0, 0.35, 0.06], handL: [0.5, 0.52, -0.1]}, 'weich'], [bis('v9'), {}, 'weich'], [bis('v9') + 0.3, {dreh: 0, kopf: [0, 0, 0], handL: [0.34, 0.06, 0.06]}]]} mimik={{mund: red(t, 'v9'), angst: t > fr && !wv ? 0.7 : 0, froh: t < fr ? 0.7 : 0, blick: [starr ? 0.4 : 0, 0]}} />
      <Mann p={amBoden(X + 0.9, ZK)} dir={-0.15} nase={0.28} hr={[-0.62, 0.82, 0.3]} froh={0.8} kopf={[0, t > fr + 0.1 && !wv ? -1.1 * kurve('ueber', clamp((t - fr - 0.1) / 0.25)) : t > wort('v9', 1) ? -0.2 : 0, 0]} /><Punkte liste={wolke(s.p, s.land, 320)} />{schnei(t)}</>}; }},
];
PLAN.forEach((s, i) => { if (i && s.ab <= PLAN[i - 1].ab) throw new Error(`Schnittplan: ${s.id} liegt nicht nach ${PLAN[i - 1].id}`); });
export const SCHNITTE = PLAN.map((s) => [s.id, Math.round(s.ab * 30)] as const);

const Buehne: React.FC<{b: Bild; t: number}> = ({b, t}) => <><Kamera k={b.kam} /><Welt l={l} t={t} wolken={b.wolken ?? false} />{b.inhalt}<Film fokus={b.fokus} blende={b.blende} t={t} /></>;
const Untertitel: React.FC<{t: number}> = ({t}) => {
  const g = (ton.gruppen as {s: number; e: number; ruf?: boolean; w: {t: string; s: number}[]}[]).find((x) => t >= x.s && t < x.e); if (!g) return null;
  const akt = g.w.reduce((a, w, i) => (t >= w.s ? i : a), 0), pop = g.ruf ? 1 + 0.28 * Math.exp(-(t - g.s) * 14) : 1;
  return <div style={{position: 'absolute', top: g.ruf ? 1290 : 1330, left: 70, right: 160, textAlign: 'center', fontFamily: 'Arial, "Liberation Sans", sans-serif', fontWeight: 900, fontSize: g.ruf ? 138 : 72, lineHeight: 1.12, WebkitTextStroke: `${g.ruf ? 20 : 13}px rgba(10,14,28,.94)`, paintOrder: 'stroke fill', transform: `scale(${pop}) rotate(${g.ruf ? -3 : 0}deg)`}}>
    {g.w.map((w, i) => <span key={i} style={{color: g.ruf || i === akt ? '#ffd23c' : '#fff', display: 'inline-block', marginRight: 18}}>{w.t}</span>)}</div>;
};
const Schneemann: React.FC<{captions: string[]}> = () => {
  const f = useCurrentFrame(), {fps, width, height} = useVideoConfig(), t = f / fps, i = PLAN.reduce((a, s, j) => (f >= Math.round(s.ab * fps) ? j : a), 0), s = PLAN[i], d = (PLAN[i + 1]?.ab ?? ENDE) - s.ab, b = s.bild(t, Math.max(0, t - s.ab), d);
  return <AbsoluteFill style={{background: '#0b1020'}}><ThreeCanvas width={width} height={height} gl={{antialias: false, toneMappingExposure: 0.6}} camera={{fov: 50, near: 0.25, far: 5000}} style={{filter: `contrast(1.06) saturate(1.16) brightness(${1 - 0.5 * (b.dunkel ?? 0)})`}}><Buehne key={s.id} b={b} t={t} /></ThreeCanvas>{(b.weiss ?? 0) > 0 && <AbsoluteFill style={{background: '#f4f8ff', opacity: b.weiss}} />}<Untertitel t={t} /></AbsoluteFill>;
};
export const SCHNEEMANN_SCENES: Record<string, React.FC<{captions: string[]}>> = {schneemann: Schneemann};
