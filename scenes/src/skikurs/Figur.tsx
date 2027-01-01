// Filmfiguren als Distanzfelder: Koerper, Kleidung und Gesicht werden in jedem Bild aus der Pose neu vernetzt.
// Dadurch weiche Uebergaenge an Gelenken, Falten, eigene Verschattung und ein echter Schlagschatten.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {ATMO, Licht, V3, clamp, mix, noise, rnd, ss, uniforms} from '../winter/Gelaende';

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const len = (a: V3) => Math.hypot(...a), nrm = (a: V3): V3 => mul(a, 1 / (len(a) || 1)), lerp = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
type F = (x: number, y: number, z: number) => number;
// Kegelkapsel; rippe = Steppung (Anzahl pro Meter)
const kaps = (a: V3, b: V3, ra: number, rb: number, rippe = 0, tief = 0): F => {
  const d = sub(b, a), l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-6, l = Math.sqrt(l2);
  return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * d[0] + py * d[1] + pz * d[2]) / l2); let r = mix(ra, rb, h); if (rippe) r += tief * (Math.abs(Math.sin(h * l * rippe * Math.PI)) - 0.75); return Math.hypot(px - d[0] * h, py - d[1] * h, pz - d[2] * h) - r; };
};
const ell = (c: V3, r: V3): F => (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], e = (z - c[2]) / r[2], k0 = Math.hypot(a, b, e), k1 = Math.hypot(a / r[0], b / r[1], e / r[2]); return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1; };
const verbund = (fs: F[], k: number): F => (x, y, z) => { let d = 9; for (const f of fs) d = smin(d, f(x, y, z), k); return d; };

export type Netz = {pos: number[]; nor: number[]; col: number[]; mat: number[]; idx: number[]};
const leer = (): Netz => ({pos: [], nor: [], col: [], mat: [], idx: []});
type Farbe = (x: number, y: number, z: number) => V3;
// Surface Nets
const vernetze = (N: Netz, f: F, lo: V3, hi: V3, h: number, farbe: Farbe, mat: number) => {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, W = new Float32Array(nx * ny * nz), I = new Int32Array(nx * ny * nz).fill(-1), at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const S = 4; // grobe Vorpruefung in Bloecken
  for (let K = 0; K < nz; K += S) for (let J = 0; J < ny; J += S) for (let A = 0; A < nx; A += S) {
    const d = f(lo[0] + (A + S / 2) * h, lo[1] + (J + S / 2) * h, lo[2] + (K + S / 2) * h), weit = Math.abs(d) > S * h * 1.9 + 0.012;
    for (let k = K; k < Math.min(nz, K + S); k++) for (let j = J; j < Math.min(ny, J + S); j++) for (let i = A; i < Math.min(nx, A + S); i++) W[at(i, j, k)] = weit ? d : f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  }
  const e = h * 0.35;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, x = 0, y = 0, z = 0, m = 0; const v: number[] = [];
    for (let c = 0; c < 8; c++) { const q = W[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; v.push(q); if (q < 0) m++; }
    if (m === 0 || m === 8) continue;
    for (let c = 0; c < 8; c++) for (const b of [1, 2, 4]) if (!(c & b) && v[c] < 0 !== v[c | b] < 0) { const t = v[c] / (v[c] - v[c | b]); x += (c & 1) + (b === 1 ? t : 0); y += ((c >> 1) & 1) + (b === 2 ? t : 0); z += (c >> 2) + (b === 4 ? t : 0); n++; }
    let X = lo[0] + (i + x / n) * h, Y = lo[1] + (j + y / n) * h, Z = lo[2] + (k + z / n) * h, g: V3 = [0, 1, 0];
    for (let r = 0; r < 2; r++) { const d = f(X, Y, Z); g = nrm([f(X + e, Y, Z) - f(X - e, Y, Z), f(X, Y + e, Z) - f(X, Y - e, Z), f(X, Y, Z + e) - f(X, Y, Z - e)]); const s = clamp(d, -h * 0.5, h * 0.5) * 0.8; X -= g[0] * s; Y -= g[1] * s; Z -= g[2] * s; }
    I[at(i, j, k)] = N.pos.length / 3; N.pos.push(X, Y, Z); N.nor.push(...g); N.col.push(...farbe(X, Y, Z)); N.mat.push(mat);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = W[at(i, j, k)] < 0;
    if (a !== W[at(i + 1, j, k)] < 0) quad(N, I[at(i, j, k)], I[at(i, j - 1, k)], I[at(i, j - 1, k - 1)], I[at(i, j, k - 1)], a);
    if (a !== W[at(i, j + 1, k)] < 0) quad(N, I[at(i, j, k)], I[at(i, j, k - 1)], I[at(i - 1, j, k - 1)], I[at(i - 1, j, k)], a);
    if (a !== W[at(i, j, k + 1)] < 0) quad(N, I[at(i, j, k)], I[at(i - 1, j, k)], I[at(i - 1, j - 1, k)], I[at(i, j - 1, k)], a);
  }
};
const quad = (N: Netz, a: number, b: number, c: number, d: number, um: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (um) N.idx.push(a, d, c, a, c, b); else N.idx.push(a, b, c, a, c, d); };

export type Mimik = {mund?: number; breit?: number; froh?: number; angst?: number; wut?: number; blick?: [number, number]; lid?: number};
export type Pose = {pizza: number; hocke: number; neig: number; dreh?: number; vor?: number; handL?: V3; handR?: V3; kopf?: V3; sitzt?: number; stock?: number; sessel?: number; schwung?: number; kugel?: number; schritt?: [V3, V3]; hub?: number};
export type Typ = 'emil' | 'vroni';
const L: Record<Typ, {jacke: V3; jacke2: V3; hose: V3; haut: V3; haar: V3; helm: V3; iris: V3; schuh: V3; ski: V3; hs: V3; dick: number; gross: number}> = {
  emil: {jacke: [0.02, 0.27, 0.27], jacke2: [0.85, 0.42, 0.03], hose: [0.035, 0.045, 0.09], haut: [0.78, 0.45, 0.31], haar: [0.23, 0.09, 0.03], helm: [0.86, 0.44, 0.02], iris: [0.1, 0.32, 0.2], schuh: [0.75, 0.75, 0.72], ski: [0.8, 0.13, 0.04], hs: [0.03, 0.03, 0.04], dick: 0.94, gross: 1},
  vroni: {jacke: [0.24, 0.025, 0.14], jacke2: [0.82, 0.78, 0.7], hose: [0.07, 0.065, 0.075], haut: [0.72, 0.36, 0.23], haar: [0.62, 0.62, 0.64], helm: [0.8, 0.76, 0.68], iris: [0.09, 0.2, 0.42], schuh: [0.12, 0.12, 0.14], ski: [0.08, 0.2, 0.5], hs: [0.5, 0.05, 0.1], dick: 1.14, gross: 1.05},
};
const knick = (a: V3, b: V3, l1: number, l2: number, pol: V3): V3 => { // Zwei-Knochen-IK
  const d = sub(b, a), D = Math.min(len(d), (l1 + l2) * 0.999), n = nrm(d), c = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - c * c)), k = pol[0] * n[0] + pol[1] * n[1] + pol[2] * n[2];
  return add(add(a, mul(n, c)), mul(nrm(sub(pol, mul(n, k))), h));
};
const drehY = (p: V3, a: number): V3 => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)];
// Schneekugel: Mitte KM(R) ueber dem Figurenursprung, Kopf oben, Haende seitlich, Fuesse unten schraeg heraus
const FR = nrm([0.46, -0.6, 0.66]);
export const kugelMitte = (R: number): V3 => [0, R, 0];
export const fuss = (s: number, p: Pose): {pos: V3; yaw: number} => p.kugel ? {pos: [s * FR[0] * (p.kugel + 0.28), p.kugel + FR[1] * (p.kugel + 0.28), FR[2] * (p.kugel + 0.28)], yaw: s * 0.3} : p.schritt ? {pos: p.schritt[s < 0 ? 0 : 1], yaw: s * 0.18} : p.sessel ? {pos: [s * 0.13, 0.0, 0.38 + 0.1 * Math.sin((p.schwung ?? 0) + s)], yaw: s * 0.06} : p.sitzt ? {pos: [s * 0.24, 0.12, 0.62], yaw: s * 0.35} : {pos: [s * mix(0.125, 0.33, p.pizza), 0.05, mix(0, 0.02, p.pizza)], yaw: -s * mix(0, 0.35, p.pizza)};

const baue = (typ: Typ, p: Pose, m: Mimik, t: number) => {
  const l = L[typ], w = l.dick, N = leer(), alle: F[] = [], sitz = p.sitzt ?? 0;
  const kr = p.kugel ?? 0, KM = kugelMitte(kr), huefte: V3 = kr ? [0, kr * 2 - 0.56, -0.02] : p.sessel ? [0, 0.72, -0.06] : sitz ? [0, 0.24, -0.05] : [Math.sin(p.neig) * 0.3, mix(0.83, 0.55, p.hocke) + (p.hub ?? 0), -0.02 - p.hocke * 0.17], beug = kr ? 0 : p.sessel ? -0.08 : sitz ? -0.05 : (p.vor ?? 0) + 0.12 + p.hocke * 0.6;
  const B = (x: number, y: number, z: number): V3 => { const c = Math.cos(beug), s = Math.sin(beug), q = drehY([x, y, z], p.dreh ?? 0), r = -p.neig * 0.55, X = q[0] * Math.cos(r) - q[1] * Math.sin(r), Y = q[0] * Math.sin(r) + q[1] * Math.cos(r); return add(huefte, [X, Y * c - q[2] * s, Y * s + q[2] * c]); };
  // Beine
  const hosen: F[] = [], schuhe: F[] = [];
  for (const s of [-1, 1]) {
    const f = fuss(s, p), kn = add(f.pos, [0, 0.31, 0.02]), hf = add(huefte, [s * 0.095 * w, -0.02, 0]), knie = knick(hf, kn, 0.4, 0.4, p.sessel ? [s * 0.05, 0.7, 0.7] : sitz ? [s * 0.25, 1, 0.3] : [s * 0.12 * (1 - p.pizza * 1.6), 0.15, 1]);
    hosen.push(kaps(hf, knie, 0.118 * w, 0.088 * w, 7, 0.006), kaps(knie, add(kn, [0, -0.03, 0]), 0.086 * w, 0.099 * w, 13, 0.009));
    const ax = kr ? nrm(sub(f.pos, KM)) : [0, -1, 0] as V3, kq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...ax)), R = (q: V3) => { const e = drehY(q, f.yaw); if (!kr) return add(f.pos, e); const v = new THREE.Vector3(...e).applyQuaternion(kq); return add(f.pos, [v.x, v.y, v.z]); };
    schuhe.push(kaps(R([0, 0.1, -0.05]), R([0, 0.095, 0.14]), 0.07, 0.062), kaps(R([0, 0.12, -0.04]), R([0, 0.32, 0.0]), 0.078, 0.085), kaps(R([-0.05, 0.13, 0.09]), R([0.05, 0.13, 0.09]), 0.03, 0.03), kaps(R([-0.06, 0.24, 0.05]), R([0.06, 0.24, 0.05]), 0.036, 0.036));
  }
  hosen.push(ell(add(huefte, [0, 0.03, 0]), [0.175 * w, 0.14, 0.14 * w]));
  // Oberkoerper und Arme
  const hals = B(0, 0.56, 0), brust = B(0, 0.38, 0.01), jack: F[] = [(() => { const k = kaps(B(0, -0.08, 0), B(0, 0.2, 0.01), 0.186 * w, 0.168 * w, 11, 0.017), cb = Math.cos(beug), sb = Math.sin(beug); return ((x, y, z) => { const v = (y - huefte[1]) * cb + (z - huefte[2]) * sb; return -smin(-k(x, y, z), v + 0.07, 0.03); }) as F; })(), kaps(B(0, 0.2, 0.01), brust, 0.168 * w, 0.172 * w, 11, 0.017), kaps(B(-0.1 * w, 0.43, 0), B(0.1 * w, 0.43, 0), 0.105, 0.105), kaps(B(0, 0.46, 0), B(0, 0.59, 0.012), 0.112, 0.1)];
  const hand: V3[] = [], unter: V3[] = [], handF: F[] = [], rumpfF = verbund(jack.slice(), 0.055), arme: {f: F; g: F; a: V3; d: V3}[] = [];
  for (const s of [-1, 1]) {
    const z = (s < 0 ? p.handR : p.handL) ?? [0.42, 0.2, 0.3], kd = nrm([s, z[1], z[2]]), sch = kr ? add(KM, mul(kd, kr - 0.45)) : B(s * 0.172 * w, 0.44, 0), zi = B(s * z[0], z[1], z[2]), d = sub(zi, sch), h = kr ? add(KM, mul(kd, kr + 0.13)) : add(sch, mul(nrm(d), Math.min(len(d), 0.535))), el = kr ? add(KM, mul(kd, kr - 0.15)) : knick(sch, h, 0.28, 0.26, [s * 0.75, -0.65, -0.45]), n = nrm(sub(h, el));
    jack.push(kaps(sch, el, 0.088 * w, 0.075 * w, 11, 0.013), kaps(el, h, 0.075 * w, 0.062 * w, 12, 0.012)); hand.push(h); unter.push(n); arme.push({f: kaps(sch, el, 0.088 * w, 0.075 * w), g: kaps(el, h, 0.075 * w, 0.062 * w), a: sch, d: sub(el, sch)});
    const quer = nrm([n[2], 0.2, -n[0]]), o = add(h, mul(n, 0.075));
    handF.push(kaps(add(h, mul(n, -0.03)), add(h, mul(n, 0.02)), 0.062, 0.056, 22, 0.006), ell(o, [0.056, 0.053, 0.056]), ...[-1, 0, 1].map((i) => kaps(add(o, mul(quer, i * 0.026)), add(add(o, mul(quer, i * 0.025)), add(mul(n, 0.045), [0, -0.035, 0.012])), 0.024, 0.021)), kaps(o, add(o, add(mul(quer, -s * 0.05), mul(n, 0.022))), 0.024, 0.02));
  }
  const jackF = verbund(jack, 0.055), falten: F = (x, y, z) => jackF(x, y, z) + (noise(x * 15 + 40 + z * 6, y * 21 + 30) - 0.5) * 0.007, hoseF = verbund(hosen, 0.05), hoseN: F = (x, y, z) => hoseF(x, y, z) + (noise(x * 13 + 20 + z * 9, y * 17 + 9) - 0.5) * 0.011;
  const schF = verbund(schuhe, 0.025), haF = verbund(handF, 0.014); 
  const kugF: F = (x, y, z) => { const a = Math.hypot(x - KM[0], y - KM[1], z - KM[2]); if (Math.abs(a - kr) > 0.35) return a - kr; return a - kr - 0.1 * (noise(x * 2.6 + 30 + z * 1.3, y * 2.6 + 30 - z * 1.1) - 0.5) - 0.045 * (noise(x * 8 + 60 + z * 5, y * 8 + 60 - z * 4) - 0.5); };
  const kugV: F = (x, y, z) => { let d = kugF(x, y, z); if (d > -0.3 && d < 0.3) { const q = Math.min(jackF(x, y, z), schF(x, y, z)) - 0.012; d = smin(d, Math.max(q, d - 0.05), 0.07); d = -smin(-d, q + 0.008, 0.03); } return d; };
  // Rahmen fuer das Gitter
  const pk = [huefte, hals, brust, ...hand, B(0.3, 0.4, 0), B(-0.3, 0.4, 0), B(0, 0.1, -0.2)], lo = [0, 1, 2].map((i) => Math.min(...pk.map((q) => q[i])) - 0.24) as V3, hi = [0, 1, 2].map((i) => Math.max(...pk.map((q) => q[i])) + 0.24) as V3;
  const inv = (x: number, y: number, z: number) => { const c = Math.cos(beug), s = Math.sin(beug), Y = y - huefte[1], Z = z - huefte[2]; return Y * c + Z * s; };
  const jf: Farbe =  (x, y, z) => { const n = nrm(sub([x, y, z], brust)); let v = inv(x, y, z), dm = rumpfF(x, y, z) - 0.004; for (const a of arme) { const o = a.f(x, y, z), u = a.g(x, y, z); if (Math.min(o, u) < dm) { dm = Math.min(o, u); v = u < o ? 0.17 : 0.5 - 0.33 * clamp(((x - a.a[0]) * a.d[0] + (y - a.a[1]) * a.d[1] + (z - a.a[2]) * a.d[2]) / (a.d[0] ** 2 + a.d[1] ** 2 + a.d[2] ** 2)); } } return [v, n[2] > 0.2 ? n[0] : n[0] + (n[0] < 0 ? -1 : 1), typ === 'emil' ? 0 : 1]; };
  if (kr) { for (const c of [add(hals, [0, -0.02, 0]), ...hand]) vernetze(N, falten, sub(c, [0.27, 0.27, 0.27]), add(c, [0.27, 0.27, 0.27]), 0.0185, jf, 5); vernetze(N, kugV, sub(KM, [kr + 0.2, kr + 0.2, kr + 0.2]), add(KM, [kr + 0.2, kr + 0.2, kr + 0.2]), 0.036, () => [0.86, 0.9, 0.97], 6); }
  else vernetze(N, falten, lo, hi, 0.0185, jf, 5);
  const sr = p.schritt, rand = (i: number, o: number) => o < 0 ? Math.min(sr![0][i], sr![1][i]) : Math.max(sr![0][i], sr![1][i]);
  if (sr) vernetze(N, hoseN, [Math.min(huefte[0], rand(0, -1)) - 0.34, Math.min(huefte[1], rand(1, -1) + 0.2) - 0.1, Math.min(huefte[2], rand(2, -1)) - 0.5], [Math.max(huefte[0], rand(0, 1)) + 0.34, Math.max(huefte[1], rand(1, 1) + 0.35) + 0.3, Math.max(huefte[2], rand(2, 1)) + 0.5], 0.0195, () => l.hose, 0);
  else if (!kr) vernetze(N, hoseN, [huefte[0] - 0.62, sitz ? 0 : 0.22, Math.min(huefte[2], 0) - 0.34], [huefte[0] + 0.62, sitz ? 1 : huefte[1] + 0.2, p.sessel ? 0.75 : sitz ? 0.95 : 0.55], 0.0195, () => l.hose, 0);
  if (kr) for (const s of [-1, 1]) { const f = fuss(s, p).pos, a = nrm(sub(f, KM)); vernetze(N, schF, sub(f, [0.36, 0.36, 0.36]), add(f, [0.36, 0.36, 0.36]), 0.0145, (x, y, z) => ((x - f[0]) * a[0] + (y - f[1]) * a[1] + (z - f[2]) * a[2] > -0.075 ? [0.03, 0.03, 0.035] : [0.8, 0.13, 0.04]), 2); }
  else if (sr) for (const q of sr) vernetze(N, schF, [q[0] - 0.2, q[1] - 0.07, q[2] - 0.26], [q[0] + 0.2, q[1] + 0.47, q[2] + 0.3], 0.0145, (_, y) => (y < q[1] + 0.04 ? [0.03, 0.03, 0.035] : l.schuh), 2);
  else vernetze(N, schF, [-0.62, -0.02, sitz ? 0.35 : p.sessel ? 0.1 : -0.26], [0.62, 0.52, sitz ? 1.0 : p.sessel ? 0.8 : 0.38], 0.0145, (_, y) => (y < 0.09 ? [0.03, 0.03, 0.035] : l.schuh), 2);
  for (const i of [0, 1]) vernetze(N, haF, sub(hand[i], [0.17, 0.17, 0.17]), add(hand[i], [0.17, 0.17, 0.17]), 0.0095, () => l.hs, 0);

  // ----- Kopf: eigener Raum, Ursprung Kopfmitte -----
  const k = p.kopf ?? [0, 0, 0], eul = new THREE.Euler(k[0], k[1] + (p.dreh ?? 0) * 0.6, k[2], 'YXZ'), M = new THREE.Matrix4().makeRotationFromEuler(eul).setPosition(...add(hals, [0, 0.212, 0.035])), H = leer(), V = typ === 'vroni';
  const auf = m.mund ?? 0, froh = m.froh ?? 0, angst = m.angst ?? 0, wut = m.wut ?? 0, breit = 0.047 + (m.breit ?? 0) * 0.014 + froh * 0.012 - auf * 0.004, my = -0.088 - auf * 0.018, mz = 0.137, jaw = auf * 0.042;
  const winkel = froh * 0.02 - angst * 0.016 - wut * 0.012;
  const mund: F = ell([0, my, mz + 0.012], [breit * (0.72 + 0.28 * Math.min(1, auf * 3)), 0.002 + auf * 0.0385, 0.055]);
  const lippe = (o: number): F => { const q: F[] = []; for (let i = -5; i < 5; i++) { const g = (j: number): V3 => { const u = j / 5, a = Math.sqrt(Math.max(0, 1 - u * u)); return [u * breit * 1.06, my + o * (0.0045 + auf * 0.036) * a + winkel * u * u, mz + 0.0165 - u * u * 0.031 - (o < 0 ? auf * 0.006 : 0)]; }; q.push(kaps(g(i), g(i + 1), 0.0074, 0.0074)); } return (x, y, z) => { let d = 9; for (const f of q) d = Math.min(d, f(x, y, z)); return d; }; };
  const lo1 = lippe(1), lu1 = lippe(-1), gross = V ? 1.05 : 1;
  const haut: F[] = [ell([0, 0.03, 0], [0.148, 0.168, 0.158]), ell([0, -0.078 - jaw * 0.6, 0.042], [0.104 * gross, 0.078 + jaw * 0.35, 0.096]), ell([0.07, -0.045 + froh * 0.01, 0.088], [0.056 * gross, 0.05, 0.052]), ell([-0.07, -0.045 + froh * 0.01, 0.088], [0.056 * gross, 0.05, 0.052]), ell([0, -0.128 - jaw, 0.098], [0.042, 0.03, 0.036]), ell([0, 0.052, 0.112], [0.1, 0.03, 0.05])];
  const nase = verbund([kaps([0, 0.028, 0.148], [0, -0.022, V ? 0.192 : 0.2], 0.015, V ? 0.027 : 0.023), ell([0.019, -0.031, 0.168], [0.0165, 0.013, 0.018]), ell([-0.019, -0.031, 0.168], [0.0165, 0.013, 0.018])], 0.016);
  const basis = verbund(haut, 0.05), hoehle = (s: number): F => ell([s * 0.057, 0.016, 0.152], [0.041, 0.036, 0.04]), hl = hoehle(1), hr = hoehle(-1);
  const smax = (a: number, b: number, q: number) => -smin(-a, -b, q);
  const ohr = verbund([ell([0.153, -0.01, -0.012], [0.017, 0.036, 0.026]), ell([-0.153, -0.01, -0.012], [0.017, 0.036, 0.026])], 0.004), nz = new THREE.Vector3(...B(0, 0.47, 0.005)).applyMatrix4(M.clone().invert()), nacken = kaps([0, -0.09, -0.02], [nz.x, nz.y, nz.z], 0.074, 0.076);
  const falte = (x: number, y: number, z: number) => { if (!V || z < 0.05) return 0; const a = Math.abs(x); return 0.0022 * Math.exp(-(((y - 0.088 - 0.004 * Math.cos(x * 40)) / 0.004) ** 2)) * (a < 0.07 ? 1 : 0) + 0.0028 * Math.exp(-(((a - 0.062 - (0.0 - y) * 0.22) / 0.0045) ** 2)) * ss(-0.1, -0.07, y) * (1 - ss(-0.03, -0.01, y)); };
  const kopfF: F = (x, y, z) => { let d = smin(basis(x, y, z), nase(x, y, z), 0.022); d = smax(d, -hl(x, y, z), 0.018); d = smax(d, -hr(x, y, z), 0.018); d = smin(d, ohr(x, y, z), 0.012); d = smin(d, nacken(x, y, z), 0.03); d = smax(d, -mund(x, y, z), 0.008); d = smin(d, lo1(x, y, z), 0.009); d = smin(d, lu1(x, y, z), 0.009); return d + falte(x, y, z); };
  const hautF: Farbe = (x, y, z) => {
    if (mund(x, y, z) < 0.002 && z < mz + 0.012 && auf > 0.05) return [0.1, 0.012, 0.012];
    const li = 1 - ss(0.001, 0.007, Math.min(lo1(x, y, z), lu1(x, y, z))), wa = Math.exp(-(((Math.abs(x) - 0.078) / 0.032) ** 2 + ((y + 0.035) / 0.03) ** 2)) * ss(0.03, 0.08, z), na = Math.exp(-((x / 0.026) ** 2 + ((y + 0.018) / 0.026) ** 2)) * ss(0.13, 0.17, z);
    let c = lerp(l.haut, [0.8, 0.17, 0.12], clamp(wa * 0.55 + na * 0.5)); if (!V && wa > 0.15 && noise(x * 260 + 90, y * 260 + 90) > 0.8) c = mul(c, 0.8); return lerp(c, V ? [0.5, 0.07, 0.08] : [0.62, 0.2, 0.16], li * 0.85);
  };
  vernetze(H, kopfF, [-0.185, -0.34, -0.21], [0.185, 0.13, 0.24], 0.006, hautF, 1);
  // Haare
  const haare: F[] = [];
  if (V) { for (let i = 0; i < 11; i++) haare.push(ell([(i % 2 ? 0.013 : -0.013) + 0.135 + 0.012 * Math.sin(i * 0.6), -0.05 - i * 0.03, 0.03 + 0.012 * Math.sin(t * 5 + i * 0.4) + i * 0.007], [0.025 - i * 0.0007, 0.024, 0.025])); haare.push(kaps([0.137, 0.05, 0.05], [0.142, -0.05, 0.03], 0.024, 0.02), kaps([-0.13, 0.07, 0.06], [-0.148, -0.045, 0.0], 0.022, 0.016), kaps([0.02, 0.118, 0.142], [0.12, 0.068, 0.09], 0.02, 0.018), kaps([0.02, 0.118, 0.142], [-0.118, 0.074, 0.09], 0.02, 0.018)); }
  else for (let i = 0; i < 26; i++) { const a = -1.15 + (i / 25) * 2.3, r = rnd(i * 3), x = Math.sin(a) * 0.147, z = Math.cos(a) * 0.15, fr = Math.abs(a) < 0.95; haare.push(kaps([x, 0.108, z], [x * (1.04 + 0.1 * r) + (r - 0.5) * 0.035, fr ? 0.068 + 0.024 * rnd(i * 5) : 0.02 - 0.03 * r, z * (fr ? 1.08 : 0.95)], 0.017, 0.0055)); }
  for (let i = 0; i < 16; i++) { const a = 1.9 + (i / 15) * 2.5; haare.push(kaps([Math.sin(a) * 0.145, 0.05, Math.cos(a) * 0.145], [Math.sin(a) * 0.15, -0.07 - 0.025 * rnd(i), Math.cos(a) * 0.145], 0.026, 0.011)); }
  const haarF = verbund(haare, 0.009), haarN: F = (x, y, z) => haarF(x, y, z) + 0.0018 * Math.sin((x * 1.2 + z) * 420 + y * 60);
  vernetze(H, haarN, [-0.2, -0.42, -0.2], [0.2, 0.15, 0.21], 0.0072, (x, y, z) => mul(l.haar, 0.82 + 0.36 * noise(x * 60 + 50, z * 60 + y * 9 + 50)), 3);
  // Helm oder Muetze mit hochgeschobener Skibrille
  const schale: F = (x, y, z) => { const d = ell([0, 0.052, -0.012], [0.186, 0.176, 0.196])(x, y, z); return smax(d, 0.082 - y - (z < 0 ? -z * 0.75 : 0) + Math.abs(x) * 0.06, 0.022); };
  if (V) { const strick: F = (x, y, z) => smin(schale(x, y, z), 9, 0.01) + 0.0042 * Math.sin(Math.atan2(x, z + 0.012) * 46) * ss(0.27, 0.2, y); const bommel: F = (x, y, z) => ell([0, 0.262, -0.03], [0.056, 0.052, 0.056])(x, y, z) + 0.013 * (noise(x * 120 + 30, y * 120 + z * 90 + 30) - 0.5); const rand: F = (x, y, z) => { const q = Math.hypot(x / 0.178, (z + 0.012) / 0.186) - 1; return Math.hypot(q * 0.18, y - 0.098 + (z < 0 ? z * -0.75 * -1 : 0) * -1 * 0 - (z < 0 ? z * 0.75 : 0)) - 0.024 + 0.003 * Math.sin(Math.atan2(x, z) * 60); };
    vernetze(H, verbund([strick, bommel, rand], 0.01), [-0.23, -0.1, -0.24], [0.23, 0.335, 0.22], 0.0085, (x, y) => (y > 0.215 ? [0.5, 0.05, 0.1] : Math.abs(y - 0.165) < 0.014 ? [0.5, 0.05, 0.1] : l.helm), 0); }
  else vernetze(H, (x, y, z) => { let d = schale(x, y, z); for (const s of [-1, 0, 1]) d = smax(d, -kaps([s * 0.055, 0.22, 0.05], [s * 0.05, 0.225, -0.07], 0.013, 0.013)(x, y, z), 0.006); return d - 0.004; }, [-0.22, -0.13, -0.24], [0.22, 0.26, 0.22], 0.0085, (x) => (Math.abs(x) < 0.018 ? [0.75, 0.72, 0.66] : l.helm), 2);
  const by = 0.158, rk = (h: number, w: number, d: number, R: number, rd: number): F => (x, y, z) => { const Z0 = z + 0.012, rr = Math.hypot(x, Z0), a = Math.abs(Math.atan2(x, Z0)) * R - w, b = Math.abs(y - by - 0.012 * Math.cos(Math.atan2(x, Z0))) - h, c = Math.abs(rr - R) - d; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(0, Math.max(a, b, c)) - rd; };
  const rahmenF = rk(0.027, 0.104, 0.012, 0.174, 0.012), glasF = rk(0.022, 0.098, 0.006, 0.193, 0.008), bandF = rk(0.012, 9, 0.004, V ? 0.172 : 0.163, 0.003);
  vernetze(H, (x, y, z) => Math.min(rahmenF(x, y, z), bandF(x, y, z)), [-0.25, 0.09, -0.25], [0.25, 0.24, 0.26], 0.0075, () => [0.03, 0.03, 0.035], 2); vernetze(H, glasF, [-0.2, 0.1, 0.05], [0.2, 0.23, 0.26], 0.007, () => (V ? [0.03, 0.25, 0.42] : [0.7, 0.16, 0.03]), 4);
  // Zaehne, Zunge
  if (auf > 0.08) { vernetze(H, kaps([-breit * 0.6, my + 0.027 * auf + 0.004, mz - 0.006], [breit * 0.6, my + 0.027 * auf + 0.004, mz - 0.006], 0.0088, 0.0088), [-0.08, -0.14, 0.1], [0.08, -0.05, 0.16], 0.005, () => [0.86, 0.83, 0.76], 2); vernetze(H, ell([0, my - auf * 0.025, mz - 0.025], [breit * 0.62, 0.013, 0.03]), [-0.07, -0.17, 0.06], [0.07, -0.08, 0.16], 0.006, () => [0.6, 0.12, 0.12], 1); }
  // Brauen
  for (const s of [-1, 1]) { const b: F[] = [], hb = 0.078 + angst * 0.016 + froh * 0.006 - wut * 0.008; for (let i = 0; i < 9; i++) { const u = i / 8, x = s * (0.026 + u * 0.066), y = hb + 0.013 * Math.sin(u * 2.6) + (1 - u) * (angst * 0.014 - wut * 0.017) - u * angst * 0.012, z = 0.163 - u * u * 0.042; b.push(kaps([x, y - 0.005, z], [x + s * 0.013, y + 0.005, z - 0.003], V ? 0.0072 : 0.0082, 0.0035)); }
    vernetze(H, verbund(b, 0.004), [Math.min(s * 0.015, s * 0.125), 0.045, 0.09], [Math.max(s * 0.015, s * 0.125), 0.135, 0.19], 0.0046, () => mul(l.haar, V ? 0.6 : 0.7), 3); }
  // Kopf in Figurenraum uebertragen
  const o = N.pos.length / 3, v3 = new THREE.Vector3(), R3 = new THREE.Matrix3().setFromMatrix4(M);
  for (let i = 0; i < H.pos.length; i += 3) { v3.set(H.pos[i], H.pos[i + 1], H.pos[i + 2]).applyMatrix4(M); N.pos.push(v3.x, v3.y, v3.z); v3.set(H.nor[i], H.nor[i + 1], H.nor[i + 2]).applyMatrix3(R3); N.nor.push(v3.x, v3.y, v3.z); }
  for (const q of [H.col, H.mat] as const) (q === H.col ? N.col : N.mat).push(...[]); for (const q of H.col) N.col.push(q); for (const q of H.mat) N.mat.push(q); for (const q of H.idx) N.idx.push(q + o);
  const Mi = M.clone().invert().elements, kopfGrob = verbund([ell([0, 0.05, -0.01], [0.19, 0.18, 0.2]), ell([0, -0.07, 0.04], [0.11, 0.1, 0.1])], 0.04), kopfW: F = (x, y, z) => kopfGrob(Mi[0] * x + Mi[4] * y + Mi[8] * z + Mi[12], Mi[1] * x + Mi[5] * y + Mi[9] * z + Mi[13], Mi[2] * x + Mi[6] * y + Mi[10] * z + Mi[14]);
  const skis = [-1, 1].map((s) => { const f = fuss(s, p); return kaps(add(f.pos, drehY([0, -0.03, -0.75], f.yaw)), add(f.pos, drehY([0, -0.03, 0.95], f.yaw)), 0.045, 0.045); });
  const koerper = (x: number, y: number, z: number) => kr ? Math.min(kugF(x, y, z) + 0.02, jackF(x, y, z), schF(x, y, z), haF(x, y, z)) : Math.min(jackF(x, y, z), hoseF(x, y, z), schF(x, y, z), haF(x, y, z)), ganz: F = (x, y, z) => Math.min(koerper(x, y, z), kopfW(x, y, z), sitz || kr || sr ? 9 : Math.min(skis[0](x, y, z), skis[1](x, y, z)));
  return {N, M, ganz, koerper, kopfW, kopfVon: o, hand, unter};
};

const G_AUGE = new THREE.SphereGeometry(0.0365, 48, 32), G_LID = new THREE.SphereGeometry(0.0388, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2);
const G_SKI = (() => { const g = new THREE.BoxGeometry(0.098, 0.022, 1.74, 2, 1, 40).translate(0, 0, 0.1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), v = Math.max(0, z - 0.68), h = Math.max(0, -0.66 - z); p.setY(i, p.getY(i) + v * v * 1.9 + h * h * 0.9); p.setX(i, p.getX(i) * (0.8 + 0.42 * Math.min(1, ((z - 0.1) / 0.8) ** 2)) * (z > 0.9 ? 1 - (z - 0.9) * 8 : 1)); } g.computeVertexNormals(); return g; })();
const G_STAB = new THREE.CylinderGeometry(0.0085, 0.006, 1.1, 10).translate(0, -0.5, 0), G_TELLER = new THREE.CylinderGeometry(0.045, 0.045, 0.008, 18).translate(0, -0.97, 0), G_GRIFF = new THREE.CapsuleGeometry(0.018, 0.09, 4, 10), G_BIND = new THREE.BoxGeometry(0.08, 0.045, 0.11);
export const figurMat = (l: Licht, j: [V3, V3]) => new THREE.ShaderMaterial({
  uniforms: {...uniforms(l), uSchnee: {value: 0}, uJ: {value: new THREE.Color(...j[0])}, uK: {value: new THREE.Color(...j[1])}}, side: THREE.DoubleSide,
  vertexShader: `attribute vec3 fa; attribute vec3 wert; varying vec3 vP,vN,vF,vW,vO; void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vO=position;vN=mat3(modelMatrix)*normal;vF=fa;vW=wert;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader: ATMO + /* glsl */ `uniform vec3 uZenit,uJ,uK; uniform float uSchnee; varying vec3 vP,vN,vF,vW,vO;
  vec3 himmel(vec3 r){vec3 c=mix(uHorizont,uZenit,pow(clamp(r.y,0.,1.),.5));c=mix(uHimmel*1.5+uFarbe*.18,c,smoothstep(-.12,.06,r.y));return c+uFarbe*(pow(max(dot(r,uSonne),0.),300.)*5.+pow(max(dot(r,uSonne),0.),12.)*.25);}
  void main(){ vec3 n=normalize(vN), v=normalize(cameraPosition-vP); float m=vW.x, ao=vW.y, s=vW.z; if(dot(n,v)<0.&&m!=1.)n=normalize(n-1.02*dot(n,v)*v);
    float nah=1.-smoothstep(2.,9.,distance(vP,cameraPosition)); vec3 c, a=vF; if(m>4.5&&m<5.5){float q=vF.z<.5?smoothstep(.333,.338,vF.x):smoothstep(.265,.27,vF.x)*(1.-smoothstep(.352,.357,vF.x)); a=mix(uJ,uK,q); a*=mix(.3,1.,smoothstep(.03,.045,abs(vF.y))); m=0.;}
    float tx=texture2D(uN,vO.xy*9.+vO.zz*5.).g, ty=texture2D(uN,vO.zy*9.+vO.xx*5.+.4).g, gr=texture2D(uN,vO.xy*1.7+vO.z).r;
    if(m<.5) n=normalize(n+(vec3(tx,ty,tx*ty)-vec3(.5,.5,.25))*.26*nah);
    else if(m<1.5) n=normalize(n+(vec3(tx,ty,.5)-.5)*.07*nah);
    float nl=dot(n,uSonne), fr=pow(1.-max(dot(n,v),0.),4.); vec3 h=normalize(uSonne+v); float nh=max(dot(n,h),0.);
    vec3 amb=(uHimmel*(.6+.4*n.y)+uHimmel*vec3(1.05,.95,.85)*.45*max(-n.y,0.)+uFarbe*.075)*ao;
    if(m>5.5){ n=normalize(n+(vec3(tx,ty,gr)-.5)*.35*nah); float l=max(dot(n,uSonne),0.), du=pow(max(dot(-v,uSonne),0.),3.)*.2; c=a*(uFarbe*(l+du)*s*.92+uHimmel*(.6+.4*n.y)*ao+uFarbe*.05*ao); c+=uFarbe*smoothstep(.5,.66,tx*ty*1.25)*nah*s*1.1; }
    else if(m>.5&&m<1.5){ // Haut mit Streulicht
      vec3 w=vec3(.42,.2,.12), d=clamp((vec3(nl)+w)/(1.+w),0.,1.); d*=mix(vec3(.3,.08,.05)*step(.001,nl+.4),vec3(1.),s);
      float g=pow(max(dot(-v,uSonne),0.),3.)*fr; c=a*(uFarbe*d*1.05+amb*1.15)+uFarbe*vec3(.9,.25,.12)*g*.5; c+=uFarbe*(pow(nh,18.)*.05+pow(nh,70.)*.09)*s+himmel(reflect(-v,n))*fr*.18*ao; c+=laternen(vP,n)*a*1.6;
    } else {
      c=a*(uFarbe*max(nl,0.)*s*1.12+amb+laternen(vP,n)*1.6);
      if(m<.5){ float puder=smoothstep(.5,.78,gr+n.y*.25-.12+uSchnee)*uSchnee; c=mix(c,vec3(.88,.92,.98)*(uFarbe*max(nl,0.)*s*.9+amb),puder); c+=(a*.6+.05)*(uFarbe*s*.28+uHimmel*.35)*fr*1.5+uFarbe*pow(nh,14.)*.035*s; }
      else if(m>2.5&&m<3.5){ float f=pow(max(1.-abs(dot(n,normalize(h+vec3(0.,.4,0.)))),0.),3.); c+=a*uFarbe*s*(pow(nh,24.)*.55)+a*uFarbe*fr*.8*s; }
      else { vec3 r=reflect(-v,n); float k=m>3.5?.42+.5*fr:.05+.55*fr; c+=himmel(r)*k*(m>3.5?vec3(1.)*.5+a*1.2:vec3(1.))*mix(.5,1.,ao); c+=uFarbe*pow(nh,160.)*1.4*s; }
    }
    c+=uFarbe*pow(max(dot(-v,uSonne),0.),2.)*fr*.35*s;
    gl_FragColor=vec4(luft(c,vP),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const augeMat = (l: Licht, iris: V3) => new THREE.ShaderMaterial({
  uniforms: {...uniforms(l), uI: {value: new THREE.Color(...iris)}, uPup: {value: 0.3}, uSh: {value: 1}},
  vertexShader: `varying vec3 vP,vN,vO; void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vO=normalize(position);vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader: ATMO + /* glsl */ `uniform vec3 uI,uZenit; uniform float uPup,uSh; varying vec3 vP,vN,vO;
  void main(){ vec3 n=normalize(vN), v=normalize(cameraPosition-vP); float r=acos(clamp(vO.z,-1.,1.)), w=atan(vO.y,vO.x);
    float st=texture2D(uN,vec2(w*.9,r*.35)).g; float ir=1.-smoothstep(.5,.54,r), pu=1.-smoothstep(uPup*.72,uPup*.72+.035,r);
    vec3 a=mix(vec3(.88,.86,.84)-vec3(.0,.12,.12)*smoothstep(.8,1.4,r),uI*(.65+st*1.5+smoothstep(.2,.5,r)*.5-.35*vO.y)*(1.-.75*smoothstep(.44,.53,r)),ir); a=mix(a,vec3(.004),pu*ir);
    float schatten=mix(.45,1.,smoothstep(.85,.1,vO.y)); vec3 c=a*(uFarbe*max(dot(n,uSonne)*.7+.3,0.)*.6*uSh+uHimmel*1.15+uFarbe*.1+laternen(vP,n))*schatten;
    vec3 re=reflect(-v,n); c+=mix(uHorizont,uZenit,.4)*pow(1.-max(dot(n,v),0.),3.)*.35; vec3 g=normalize(v+normalize(vec3(.0,1.1,0.)+uSonne*.8)); c+=vec3(1.,.96,.9)*smoothstep(.984,.992,dot(n,g))*2.6;
    gl_FragColor=vec4(luft(c,vP),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const konst = (g: THREE.BufferGeometry, c: V3, m: number) => { const q = g.clone(), n = q.attributes.position.count, a = new Float32Array(n * 3), b = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a.set(c, i * 3); b.set([m, 1, 1], i * 3); } q.setAttribute('fa', new THREE.BufferAttribute(a, 3)); q.setAttribute('wert', new THREE.BufferAttribute(b, 3)); return q; };
const schattenMat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.055,.1,.24,a);}'});

export const Figur: React.FC<{typ: Typ; l: Licht; t: number; p: V3; matrix: THREE.Matrix4; pose: Pose; mimik: Mimik; boden?: (x: number, z: number) => number; schnee?: number; ski?: boolean; schatten?: boolean; amKopf?: React.ReactNode; amKoerper?: React.ReactNode; inHand?: React.ReactNode; inHandR?: React.ReactNode}> = ({typ, l, t, p, matrix, pose, mimik, boden, schnee = 0, ski = true, schatten = true, amKopf, amKoerper, inHand, inHandR}) => {
  const mat = useMemo(() => figurMat(l, [L[typ].jacke, L[typ].jacke2]), [l, typ]), am = useMemo(() => augeMat(l, L[typ].iris), [l, typ]);
  const fest = useMemo(() => ({ski: konst(G_SKI, L[typ].ski, 2), stab: konst(G_STAB, [0.5, 0.5, 0.53], 2), teller: konst(G_TELLER, [0.03, 0.03, 0.03], 2), griff: konst(G_GRIFF, [0.02, 0.02, 0.02], 0), bind: konst(G_BIND, [0.05, 0.05, 0.06], 2), lid: konst(G_LID, mul(L[typ].haut, 0.93), 1), wimper: konst(new THREE.TorusGeometry(0.0386, 0.0021, 8, 40, Math.PI), [0.03, 0.02, 0.02], 0)}), [typ]);
  const b = baue(typ, pose, mimik, t), N = b.N, n = N.pos.length / 3, W = matrix.clone().setPosition(...p), Wi = W.clone().invert(), so = new THREE.Vector3(...l.sonne).normalize().transformDirection(Wi);
  const licht = (x: number, y: number, z: number, f: F, t0: number, sch = 13) => { let r = 1, d = t0; for (let i = 0; i < sch; i++) { const q = f(x + so.x * d, y + so.y * d, z + so.z * d); if (q < 0.001) return 0; r = Math.min(r, (q / d) * 11); d += clamp(q, 0.025, 0.2); if (d > 2.4) break; } return r; };
  const wert = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = N.pos[i * 3], y = N.pos[i * 3 + 1], z = N.pos[i * 3 + 2], a = N.nor[i * 3], c = N.nor[i * 3 + 1], e = N.nor[i * 3 + 2], kopf = i >= b.kopfVon, f = kopf ? b.koerper : b.ganz;
    let o = 1; for (const d of [0.03, 0.08, 0.17]) o -= clamp((d - Math.min(f(x + a * d, y + c * d, z + e * d), kopf || pose.kugel || pose.sessel ? 9 : y + c * d + 0.03)) / d) * 0.27;
    const nl = a * so.x + c * so.y + e * so.z; wert[i * 3] = N.mat[i]; wert[i * 3 + 1] = clamp(o, 0.18, 1);
    wert[i * 3 + 2] = nl < -0.45 ? 0 : kopf ? licht(x + a * 0.01, y + c * 0.01, z + e * 0.01, b.koerper, 0.03, 8) * (N.mat[i] === 1 && y > b.M.elements[13] + 0.045 ? 0.75 : 1) : licht(x + a * 0.02, y + c * 0.02, z + e * 0.02, b.ganz, 0.03);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(N.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N.nor, 3)); g.setAttribute('fa', new THREE.Float32BufferAttribute(N.col, 3)); g.setAttribute('wert', new THREE.BufferAttribute(wert, 3)); g.setIndex(N.idx);
  mat.uniforms.uSchnee.value = schnee;
  let sg: THREE.BufferGeometry | null = null;
  if (boden && schatten) { // Schlagschatten auf dem Schnee, aus dem Distanzfeld
    const u = Math.hypot(l.sonne[0], l.sonne[2]), rx = -l.sonne[0] / u, rz = -l.sonne[2] / u, kg = pose.kugel ?? 0, A = kg ? 150 : 190, B = 86, La = kg ? 8.5 : 5.4, Br = kg ? 2.9 * kg + 1.2 : 2.3, pos: number[] = [], al: number[] = [], id: number[] = [], q = new THREE.Vector3();
    for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) {
      const s = (i / A) * La - (kg ? kg + 0.6 : 0.95), r = (j / B - 0.5) * Br, x = p[0] + rx * s - rz * r, z = p[2] + rz * s + rx * r, y = boden(x, z); pos.push(x, y + 0.012, z); q.set(x, y + 0.02, z).applyMatrix4(Wi);
      let v = 1, d = 0.03; for (let k = 0; k < 26; k++) { const e = b.ganz(q.x + so.x * d, q.y + so.y * d, q.z + so.z * d); if (e < 0.004) { v = 0; break; } v = Math.min(v, (e / d) * 9); d += clamp(e, 0.03, 0.4); if (d > 5.2) break; }
      const nah = clamp(1 - b.ganz(q.x, q.y + 0.03, q.z) / 0.16) * 0.4; al.push(clamp((1 - v) * 0.6 + nah) * ss(0, 0.08, j / B) * ss(0, 0.08, 1 - j / B) * ss(0, 0.05, 1 - i / A)); if (i < A && j < B) { const a = i * (B + 1) + j; id.push(a, a + 1, a + B + 1, a + 1, a + B + 2, a + B + 1); }
    }
    sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('al', new THREE.Float32BufferAttribute(al, 1)); sg.setIndex(id);
  }
  const bl = mimik.blick ?? [0, 0], zw = (t * 0.43 + (typ === 'emil' ? 0.2 : 0.63)) % 1, lid = Math.max(mimik.lid ?? 0, zw < 0.035 ? 1 : 0), offen = mix(0.74 + (mimik.angst ?? 0) * 0.42 - (mimik.froh ?? 0) * 0.12 - (mimik.wut ?? 0) * 0.18, -0.35, lid);
  am.uniforms.uPup.value = 0.33 - (mimik.angst ?? 0) * 0.14;
  const hd = new THREE.Quaternion();
  return <>
    {sg && <mesh geometry={sg} material={schattenMat} frustumCulled={false} renderOrder={3} />}
    <group matrixAutoUpdate={false} matrix={W}>
      <mesh geometry={g} material={mat} frustumCulled={false} />
      <group matrixAutoUpdate={false} matrix={b.M}>{[-1, 1].map((s) => <group key={s} position={[s * 0.057, 0.014, 0.1185]} rotation={[0, s * 0.1, 0]}>
        <mesh geometry={G_AUGE} material={am} rotation={[-bl[1], bl[0] - s * 0.07, 0]} frustumCulled={false} />
        <group rotation={[Math.PI / 2 - offen - bl[1] * 0.4, 0, -s * ((mimik.angst ?? 0) * 0.16 - (mimik.wut ?? 0) * 0.3)]}><mesh geometry={fest.lid} material={mat} rotation={[-Math.PI / 2 + 0.0, 0, 0]} visible={false} /></group>
        <group rotation={[-offen, 0, -s * ((mimik.angst ?? 0) * 0.16 - (mimik.wut ?? 0) * 0.3)]}><mesh geometry={fest.lid} material={mat} frustumCulled={false} /><mesh geometry={fest.wimper} material={mat} rotation={[Math.PI / 2, 0, 0]} frustumCulled={false} /></group>
        <group rotation={[mix(0.72 - (mimik.froh ?? 0) * 0.24 + (mimik.angst ?? 0) * 0.1, 0.3, lid), 0, 0]}><mesh geometry={fest.lid} material={mat} rotation={[Math.PI, 0, 0]} frustumCulled={false} /></group>
      </group>)}{amKopf}</group>
      {amKoerper}{inHand && <group position={add(b.hand[1], mul(b.unter[1], 0.09))}>{inHand}</group>}{inHandR && <group position={add(b.hand[0], mul(b.unter[0], 0.13))}>{inHandR}</group>}
      {ski && !pose.kugel && [-1, 1].map((s) => { const f = fuss(s, pose); return <group key={s} position={[f.pos[0], pose.sitzt ? f.pos[1] - 0.05 + (s > 0 ? 0.03 : 0) : 0.012, f.pos[2]]} rotation={[pose.sitzt ? -0.35 : 0, f.yaw, 0]}><mesh geometry={fest.ski} material={mat} frustumCulled={false} /><mesh geometry={fest.bind} material={mat} position={[0, 0.03, 0.17]} frustumCulled={false} /><mesh geometry={fest.bind} material={mat} position={[0, 0.03, -0.15]} frustumCulled={false} /></group>; })}
      {(pose.stock ?? 1) > 0 && !pose.kugel && [0, 1].map((i) => { const h = add(b.hand[i], mul(b.unter[i], 0.08)); hd.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...nrm([(i ? 1 : -1) * 0.22 + b.unter[i][0] * 0.25, -0.86, -0.3 - pose.hocke * 0.55]))); return <group key={i} position={h} quaternion={hd.clone()}><mesh geometry={fest.griff} material={mat} frustumCulled={false} /><mesh geometry={fest.stab} material={mat} frustumCulled={false} /><mesh geometry={fest.teller} material={mat} frustumCulled={false} /></group>; })}
    </group>
  </>;
};
