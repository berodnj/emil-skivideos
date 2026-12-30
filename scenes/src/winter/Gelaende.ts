// Gelaende, gebackenes Licht und gemeinsamer Shader fuer die Winterlandschaft. Alles prozedural und deterministisch.
import * as THREE from 'three';

export type V3 = [number, number, number];
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const ss = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
export const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const hash = (x: number, y: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export const noise = (x: number, y: number, per = 0) => {
  const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi;
  const u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10);
  const w = (i: number) => (per ? ((i % per) + per) % per : i);
  return mix(mix(hash(w(xi), w(yi)), hash(w(xi + 1), w(yi)), u), mix(hash(w(xi), w(yi + 1)), hash(w(xi + 1), w(yi + 1)), u), v);
};
const ridged = (x: number, y: number) => {
  let s = 0, a = 0.55, w = 1;
  for (let i = 0; i < 7; i++) {
    let n = 1 - Math.abs(noise(x, y) * 2 - 1);
    n = n * n * w; w = clamp(n * 1.9); s += n * a; a *= 0.48;
    const nx = x * 1.62 + y * 1.21 + 11.3; y = -x * 1.21 + y * 1.62 + 4.7; x = nx;
  }
  return s;
};
const fbm = (x: number, y: number, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 7.1; y = y * 2.03 + 3.3; a *= 0.5; } return s; };

// 1 Einheit = rund 1 m. Tal bei z > 220, Piste steigt nach -z an, Hauptgipfel bei z = -720.
export const pisteX = (z: number) => 26 * Math.sin(z * 0.011);
const hoeheRoh = (x: number, z: number) => {
  const dz = Math.min(0, z - 230) * 0.62, dv = Math.max(0, z - 520) * 0.95;
  const d = Math.hypot(x, dz, dv), m = ss(85, 640, d);
  const g = ridged(x * 0.0031 + 5.2, z * 0.0031 + 1.4);
  let h = m * (60 + 350 * g) + ss(60, 260, d) * 26 * fbm(x * 0.013, z * 0.013) * 2;
  h += 300 * Math.exp(-Math.hypot((x - 60) / 250, (z + 800) / 270) * 1.25) * (0.75 + 0.45 * g);
  h *= (1 - ss(960, 1190, Math.abs(x))) * (1 - ss(930, 1140, z)) * ss(-1245, -1050, z);
  const hang = z < 230 ? 0.4 * (230 - z) : 0;
  const k = Math.exp(-(((x - pisteX(z)) / 62) ** 4)) * ss(-470, -330, z);
  return mix(h, hang + 5 * fbm(x * 0.02, z * 0.02, 3), k);
};
const N = 640, W = 2400, X0 = -W / 2, Z0 = -1250; // Raster fuer das grosse Gelaende
const DX = W / N;
let raster: Float32Array | null = null;
const grid = () => {
  if (raster) return raster;
  raster = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) raster[j * (N + 1) + i] = hoeheRoh(X0 + i * DX, Z0 + j * DX);
  return raster;
};
const ausRaster = (x: number, z: number) => {
  const g = grid(), a = clamp((x - X0) / DX, 0, N - 0.001), b = clamp((z - Z0) / DX, 0, N - 0.001), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, q = N + 1;
  return mix(mix(g[j * q + i], g[j * q + i + 1], u), mix(g[(j + 1) * q + i], g[(j + 1) * q + i + 1], u), v);
};
export const hoehe = hoeheRoh;
export const normale = (x: number, z: number, e = 1.5) => new THREE.Vector3(hoeheRoh(x - e, z) - hoeheRoh(x + e, z), 2 * e, hoeheRoh(x, z - e) - hoeheRoh(x, z + e)).normalize();

const schatten = (x: number, y: number, z: number, s: THREE.Vector3) => {
  let l = 1, d = 7;
  for (let i = 0; i < 46; i++) {
    const h = ausRaster(x + s.x * d, z + s.z * d), f = y + 1.2 + s.y * d - h;
    if (f < 0) return 0;
    l = Math.min(l, (f / d) * 26); d += 5 + d * 0.085;
    if (y + s.y * d > 900) break;
  }
  return l;
};
const bauen = (x0: number, z0: number, w: number, t: number, nx: number, nz: number, s: THREE.Vector3, senke: (x: number, z: number) => number, dy = 0) => {
  const g = new THREE.PlaneGeometry(1, 1, nx, nz), p = g.attributes.position as THREE.BufferAttribute, sh = new Float32Array(p.count), ao = new Float32Array(p.count);
  const H = new Float32Array(p.count), q = nx + 1, ex = w / nx, ez = t / nz;
  for (let j = 0, i = 0; j <= nz; j++) for (let k = 0; k <= nx; k++, i++) H[i] = hoeheRoh(x0 + k * ex, z0 + j * ez);
  const nor = g.attributes.normal as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let j = 0, i = 0; j <= nz; j++) for (let k = 0; k <= nx; k++, i++) {
    const x = x0 + k * ex, z = z0 + j * ez, h = H[i];
    p.setXYZ(i, x, h - senke(x, z) + dy, z);
    const l = H[j * q + Math.max(0, k - 1)], r = H[j * q + Math.min(nx, k + 1)], u = H[Math.max(0, j - 1) * q + k], d = H[Math.min(nz, j + 1) * q + k];
    v.set((l - r) / (2 * ex), 1, (u - d) / (2 * ez)).normalize(); nor.setXYZ(i, v.x, v.y, v.z);
    sh[i] = schatten(x, h, z, s);
    let o = 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, -0.7]]) o += clamp((ausRaster(x + a * 26, z + b * 26) - h) / 26, 0, 1.2) + clamp((ausRaster(x + a * 90, z + b * 90) - h) / 90, 0, 1.2);
    ao[i] = clamp(1 - o / 9, 0.25, 1);
  }
  g.setAttribute('schatten', new THREE.BufferAttribute(sh, 1)); g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  // PlaneGeometry zeigt nach +z; durch die Belegung (x, h, z) muss die Umlaufrichtung stimmen -> DoubleSide im Material
  return g;
};
const speicher = new Map<string, {gross: THREE.BufferGeometry; nah: THREE.BufferGeometry}>();
export const gelaende = (s: V3) => {
  const key = s.join();
  if (!speicher.has(key)) {
    const v = new THREE.Vector3(...s).normalize(), innen = (x: number, z: number) => (Math.abs(x) < 62 && z > -238 && z < 236 ? 5 : 0);
    speicher.set(key, {gross: bauen(X0, Z0, W, W, N, N, v, innen), nah: bauen(-66, -242, 132, 482, 132, 400, v, () => 0)});
  }
  return speicher.get(key)!;
};
export const lichtAn = (x: number, z: number, s: V3) => schatten(x, hoeheRoh(x, z) + 3, z, new THREE.Vector3(...s).normalize());

let ntex: THREE.DataTexture | null = null;
export const rauschTextur = () => { // R: fbm, G: feines Rauschen, B: grobe Schwaden; kachelbar
  if (ntex) return ntex;
  const n = 512, d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let a = 0, w = 0.5, p = 8, b = 0;
    for (let o = 0; o < 6; o++) { a += w * noise((i / n) * p, (j / n) * p, p); p *= 2; w *= 0.5; }
    b = noise((i / n) * 128, (j / n) * 128, 128) * 0.6 + noise((i / n) * 256, (j / n) * 256, 256) * 0.4;
    const c = noise((i / n) * 5 + 0.3, (j / n) * 5, 5) * 0.65 + noise((i / n) * 16, (j / n) * 16, 16) * 0.35, k = (j * n + i) * 4;
    d[k] = clamp((a - 0.18) * 1.6) * 255; d[k + 1] = b * 255; d[k + 2] = c * 255; d[k + 3] = 255;
  }
  ntex = new THREE.DataTexture(d, n, n); ntex.wrapS = ntex.wrapT = THREE.RepeatWrapping; ntex.magFilter = THREE.LinearFilter; ntex.minFilter = THREE.LinearMipmapLinearFilter;
  ntex.generateMipmaps = true; ntex.anisotropy = 8; ntex.needsUpdate = true;
  return ntex;
};

export type Licht = {sonne: V3; farbe: V3; himmel: V3; zenit: V3; horizont: V3; dunst: V3; dichte: number; bodennebel: number; sterne: number; wolken: number; laternen?: number};
export const LAMPEN: V3[] = Array.from({length: 16}, (_, i) => { const x = i % 2 ? 6.2 : -6.2, z = 252 + (i >> 1) * 17 + (i % 2) * 8; return [x, hoeheRoh(x, z) + 4.1, z]; });
export const ATMO = /* glsl */ `
  uniform vec3 uSonne,uFarbe,uHimmel,uDunst,uHorizont; uniform float uDichte,uBoden,uLa; uniform vec3 uL[16]; uniform sampler2D uN;
  vec3 laternen(vec3 p,vec3 n){vec3 c=vec3(0.);if(uLa>0.)for(int i=0;i<16;i++){vec3 d=uL[i]-p;float q=dot(d,d);c+=vec3(1.,.5,.17)*(.25+.75*max(dot(n,normalize(d)),0.))/(1.+q*.09);}return c*uLa;}
  vec3 luft(vec3 c, vec3 p){
    vec3 r=p-cameraPosition; float d=length(r); r/=d; float s=max(dot(r,uSonne),0.);
    float hoch=exp(-max(p.y,0.)*.0042);
    float f=1.-exp(-d*uDichte*(.35+.95*hoch));
    float b=uBoden*exp(-max(p.y-6.,0.)*.03)*(1.-exp(-d*.0035));
    vec3 n=mix(uDunst,uHorizont,.45)+uFarbe*(pow(s,6.)*.16+pow(s,40.)*.22);
    return mix(c,n,clamp(f+b,0.,.985));
  }`;
export const uniforms = (l: Licht) => ({
  uSonne: {value: new THREE.Vector3(...l.sonne).normalize()}, uFarbe: {value: new THREE.Color(...l.farbe)}, uHimmel: {value: new THREE.Color(...l.himmel)},
  uZenit: {value: new THREE.Color(...l.zenit)}, uHorizont: {value: new THREE.Color(...l.horizont)}, uDunst: {value: new THREE.Color(...l.dunst)},
  uDichte: {value: l.dichte}, uBoden: {value: l.bodennebel}, uN: {value: rauschTextur()}, uSterne: {value: l.sterne}, uWolken: {value: l.wolken}, uLa: {value: l.laternen ?? 0}, uL: {value: Array.from({length: 16}, (_, i) => new THREE.Vector3(...LAMPEN[i]))}, uT: {value: 0},
});
export const schneeMat = (l: Licht) => new THREE.ShaderMaterial({
  uniforms: uniforms(l), side: THREE.DoubleSide,
  vertexShader: `attribute float schatten,ao; varying vec3 vP,vNo; varying float vS,vA; void main(){vP=position;vNo=normal;vS=schatten;vA=ao;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader: ATMO + /* glsl */ `varying vec3 vP,vNo; varying float vS,vA;
  void main(){
    float dist=distance(vP,cameraPosition); vec3 n=normalize(vNo);
    float nah=1.-smoothstep(40.,260.,dist), mittel=1.-smoothstep(300.,1500.,dist);
    vec2 e=vec2(.004,0.); vec2 q=vP.xz*.011, w=vP.xz*.09;
    float a=texture2D(uN,q).r; vec2 g=vec2(texture2D(uN,q+e.xy).r-a,texture2D(uN,q+e.yx).r-a);
    float b=texture2D(uN,w).r; vec2 k=vec2(texture2D(uN,w+e.xy).r-b,texture2D(uN,w+e.yx).r-b);
    float steil=1.-n.y;
    n=normalize(n-vec3(g.x,0.,g.y)*(1.2+5.*smoothstep(.2,.5,steil))*mittel-vec3(k.x,0.,k.y)*.85*nah);
    vec2 wi=vec2(vP.x*.035+vP.z*.012,vP.z*.16-vP.x*.05); float o=texture2D(uN,wi).r; n=normalize(n-vec3(.25,0.,1.)*(texture2D(uN,wi+vec2(0.,.012)).r-o)*1.5*(1.-smoothstep(12.,120.,dist)));
    float streif=texture2D(uN,vec2(vP.x*.009+vP.z*.007,vP.y*.017+vP.x*.004)).r;
    float fels=smoothstep(.4,.56,steil+(a-.5)*.5+(streif-.5)*.16);
    vec3 stein=mix(vec3(.075,.08,.1),vec3(.24,.22,.215),streif)*(.65+.7*b);
    vec3 schnee=vec3(.86,.9,.96);
    vec3 alb=mix(schnee,stein,fels);
    float l=max(dot(n,uSonne),0.), s=smoothstep(0.,1.,vS);
    vec3 v=normalize(cameraPosition-vP);
    float durch=pow(max(dot(-v,uSonne),0.),3.)*(1.-fels)*.22;           // Gegenlicht im Schnee
    vec3 c=alb*(uFarbe*(l+durch)*s*.92+uHimmel*(.55+.45*n.y)*vA+uFarbe*.05*vA+laternen(vP,n)*1.5);
    float gl=texture2D(uN,vP.xz*.83).g*texture2D(uN,vP.zx*1.37+v.xz*.35).g;
    c+=uFarbe*smoothstep(.5,.66,gl)*nah*(1.-fels)*s*1.3;                 // Glitzern
    vec3 hv=normalize(uSonne+v); c+=uFarbe*pow(max(dot(n,hv),0.),26.)*.22*s*(1.-fels);
    gl_FragColor=vec4(luft(c,vP),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
// Material fuer Gegenstaende (auch instanziert): Farbe, Schnee auf Oberseiten, Eigenleuchten
export const dingMat = (l: Licht, o: {farbe?: string; schnee?: number; glut?: number; sonne?: number; glanz?: number}) => new THREE.ShaderMaterial({
  uniforms: {...uniforms(l), uC: {value: new THREE.Color(o.farbe ?? '#ffffff')}, uSchnee: {value: o.schnee ?? 0}, uGlut: {value: o.glut ?? 0}, uS: {value: o.sonne ?? 1}, uGlanz: {value: o.glanz ?? 0}},
  side: THREE.DoubleSide,
  vertexShader: `varying vec3 vP,vN,vC; varying float vS; attribute float licht;
  void main(){ mat4 m=modelMatrix; vC=vec3(1.); vS=1.;
    #ifdef USE_INSTANCING
      m=modelMatrix*instanceMatrix; vS=licht;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vC=instanceColor;
    #endif
    vec4 p=m*vec4(position,1.); vP=p.xyz; vN=mat3(m)*normal; gl_Position=projectionMatrix*viewMatrix*p; }`,
  fragmentShader: ATMO + /* glsl */ `varying vec3 vP,vN,vC; varying float vS; uniform vec3 uC; uniform float uSchnee,uGlut,uS,uGlanz;
  void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing)n=-n; vec3 v=normalize(cameraPosition-vP);
    float r=texture2D(uN,vP.xz*.21+vP.y*.17).r; float sn=uSchnee*smoothstep(.25,.6,n.y+(r-.5)*.9);
    vec3 a=mix(uC*vC*(.75+.5*r*step(.01,uSchnee)+.25*step(uSchnee,.01)),vec3(.88,.92,.98),sn); float s=uS*vS;
    float l=max(dot(n,uSonne),0.), rand=pow(1.-max(dot(n,v),0.),3.)*max(dot(-v,uSonne),0.);
    vec3 c=a*(uFarbe*l*s*1.25+uHimmel*(.62+.38*n.y)+laternen(vP,n)*1.6)+a*uFarbe*rand*s*.9;
    c+=uFarbe*pow(max(dot(n,normalize(uSonne+v)),0.),60.)*uGlanz*s;
    c+=uHorizont*pow(1.-max(dot(n,v),0.),4.)*uGlanz*.5;
    c=mix(c,uC*uGlut,step(.001,uGlut));
    gl_FragColor=vec4(luft(c,vP),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
export const himmelMat = (l: Licht) => new THREE.ShaderMaterial({
  uniforms: uniforms(l), side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vD; void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
  fragmentShader: `uniform vec3 uSonne,uFarbe,uZenit,uHorizont,uDunst; uniform sampler2D uN; uniform float uSterne,uWolken,uT; varying vec3 vD;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), s=max(dot(d,uSonne),0.);
    vec3 c=mix(uHorizont,uZenit,pow(smoothstep(0.,.75,y),.62));
    c+=uFarbe*(pow(s,5.)*.14+pow(s,42.)*.35+pow(s,420.)*1.3+smoothstep(.99955,.9998,s)*9.);
    vec2 q=d.xz/(d.y+.16); 
    float w=texture2D(uN,q*vec2(.055,.13)+vec2(uT*.0012,.2)).r, w2=texture2D(uN,q*vec2(.02,.045)+vec2(.4+uT*.0006,.1)).b;
    float a=smoothstep(.5,.9,w*.62+w2*.5)*smoothstep(.02,.2,y)*uWolken;
    vec3 wc=mix(uZenit*1.4+.05,uFarbe*.42+uHorizont*.55,.45+.55*pow(s,2.));
    c=mix(c,wc,a*.8);
    if(uSterne>0.){vec2 g=floor(d.xz/(d.y+.4)*190.);float k=h(g);vec2 f=fract(d.xz/(d.y+.4)*190.)-.5;c+=vec3(.9,.95,1.)*step(.9965,k)*smoothstep(.4,.0,length(f))*uSterne*smoothstep(.15,.5,y)*(1.-a);}
    gl_FragColor=vec4(mix(c,uDunst,(1.-smoothstep(-.02,.09,d.y))*.6),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
export const WOLKE = 112;
const WH = /* glsl */ `float wh(vec2 p){ vec2 q=p*.00052+vec2(uT*.0011,uT*.0005); float a=texture2D(uN,q).b, b=texture2D(uN,q*2.7+vec2(-uT*.0016,.3)).b, c=texture2D(uN,q*7.3+vec2(uT*.002,.6)).r; b=1.-abs(b*2.-1.); return a*34.+b*20.+c*9.; }`;
export const wolkenGeo = () => {
  const n = 420, w = 2390, g = new THREE.PlaneGeometry(w, w, n, n).rotateX(-Math.PI / 2).translate(0, 0, Z0 + W / 2), p = g.attributes.position, b = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) b[i] = ausRaster(p.getX(i), p.getZ(i));
  g.setAttribute('boden', new THREE.BufferAttribute(b, 1)); return g;
};
export const wolkenMat = (l: Licht) => new THREE.ShaderMaterial({
  uniforms: uniforms(l), transparent: true, side: THREE.DoubleSide,
  vertexShader: `uniform sampler2D uN; uniform float uT; attribute float boden; varying vec3 vP; varying float vB; ${WH} void main(){vP=position;vP.y=${WOLKE.toFixed(1)}+wh(position.xz);vB=vP.y-boden;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragmentShader: ATMO + `uniform float uT; varying vec3 vP; varying float vB; ${WH}
  void main(){ float e=5., h=wh(vP.xz); vec3 n=normalize(vec3(h-wh(vP.xz+vec2(e,0.)),e*.8,h-wh(vP.xz+vec2(0.,e))));
    vec3 r=vP-cameraPosition; float d=length(r); r/=d; float l=smoothstep(-.35,1.,dot(n,uSonne)), s=max(dot(r,uSonne),0.), tal=smoothstep(12.,48.,h);
    vec3 c=mix(vec3(.62,.7,.86)*uHimmel*1.15,uFarbe*.42+uHimmel*.35,l*(.35+.65*tal))+uFarbe*pow(s,6.)*.22*tal;
    float a=smoothstep(0.,26.,vB)*smoothstep(6.,60.,d);
    gl_FragColor=vec4(luft(c,vP),a*.97);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
// Weiche Punkte (Schneestaub, Lichtschein, Rauch)
export const punktMat = (additiv: boolean) => new THREE.ShaderMaterial({
  uniforms: {uH: {value: 1920}}, transparent: true, depthWrite: false, blending: additiv ? THREE.AdditiveBlending : THREE.NormalBlending,
  vertexShader: `attribute float gr; attribute vec4 fa; varying vec4 vF; uniform float uH; void main(){vF=fa;vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(900.,gr*uH*projectionMatrix[1][1]*.5/max(.1,-p.z));vF.a*=smoothstep(.3,1.5,-p.z);}`,
  fragmentShader: `varying vec4 vF; void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),1.7);gl_FragColor=vec4(vF.rgb,vF.a*a);
    #include <colorspace_fragment>
  }`,
});
