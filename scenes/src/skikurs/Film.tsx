// Kamera-Nachbearbeitung: HDR-Bild, Tiefenschaerfe, Lichthof, Filmkorn, Tonwertkurve.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useFrame} from '@react-three/fiber';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const Film: React.FC<{fokus: number; blende: number; t: number; belichtung?: number}> = ({fokus, blende, t, belichtung = 1}) => {
  const S = useMemo(() => {
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene(); quad.frustumCulled = false; sc.add(quad);
    const hell = new THREE.ShaderMaterial({uniforms: {a: {value: null}, p: {value: new THREE.Vector2()}}, depthTest: false, vertexShader: VS, fragmentShader: 'varying vec2 u;uniform sampler2D a;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec3 q=min(texture2D(a,u+vec2(float(i),float(j))*p*2.).rgb,vec3(6.));c+=q*smoothstep(1.5,3.2,max(q.r,max(q.g,q.b)));}gl_FragColor=vec4(c/9.,1.);}'});
    const ende = new THREE.ShaderMaterial({uniforms: {a: {value: null}, d: {value: null}, b: {value: null}, p: {value: new THREE.Vector2()}, q: {value: new THREE.Vector2()}, n: {value: 0.25}, f: {value: 5000}, fo: {value: 5}, bl: {value: 1}, t: {value: 0}, ev: {value: 1}}, depthTest: false, vertexShader: VS, fragmentShader: `varying vec2 u;uniform sampler2D a,d,b;uniform vec2 p,q;uniform float n,f,fo,bl,t,ev;
      float dist(vec2 x){float z=texture2D(d,x).r*2.-1.;return 2.*n*f/(f+n-z*(f-n));} float coc(float z){return clamp(bl*abs(z-fo)/z*(1.+fo*.0),0.,1.)*15.;}
      void main(){float z=dist(u),c0=coc(z);vec3 c=texture2D(a,u).rgb;float w=1.;
        for(int i=1;i<34;i++){float k=float(i),r=sqrt(k/34.)*15.,an=k*2.39996;vec2 x=u+vec2(cos(an),sin(an))*r*p/(p.y*1920.);float zz=dist(x),cc=coc(zz);if(zz>z)cc=min(cc,c0*1.6);float g=smoothstep(r-1.2,r+1.2,cc);vec3 e=min(texture2D(a,x).rgb,vec3(9.));c+=e*g;w+=g;}
        c/=w;vec3 h=vec3(0.);float hw=0.,ro=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283;for(int i=0;i<40;i++){float k=float(i)+.5,r=sqrt(k/40.),an=k*2.39996+ro,g=exp(-r*r*3.);h+=texture2D(b,u+vec2(cos(an),sin(an))*r*q*26.).rgb*g;hw+=g;}c+=h/hw*.36;
        float vi=smoothstep(1.25,.35,length((u-.5)*vec2(.9,1.15)));c*=mix(.62,1.,vi)*ev;
        float g=fract(sin(dot(gl_FragCoord.xy+t*61.7,vec2(12.9898,78.233)))*43758.5453)-.5;c*=1.+g*.045;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
    return {cam, quad, sc, hell, ende, rt: null as THREE.WebGLRenderTarget | null, k: null as THREE.WebGLRenderTarget | null};
  }, []);
  useFrame(({gl, scene, camera}) => {
    const g = gl.getDrawingBufferSize(new THREE.Vector2());
    if (!S.rt || S.rt.width !== g.x) { S.rt?.dispose(); S.k?.dispose(); S.rt = new THREE.WebGLRenderTarget(g.x, g.y, {type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(g.x, g.y, THREE.UnsignedIntType)}); S.k = new THREE.WebGLRenderTarget(Math.round(g.x / 6), Math.round(g.y / 6), {type: THREE.HalfFloatType}); }
    gl.setRenderTarget(S.rt); gl.clear(); gl.render(scene, camera);
    S.hell.uniforms.a.value = S.rt.texture; S.hell.uniforms.p.value.set(1 / g.x, 1 / g.y); S.quad.material = S.hell; gl.setRenderTarget(S.k); gl.render(S.sc, S.cam);
    const e = S.ende.uniforms, c = camera as THREE.PerspectiveCamera; e.a.value = S.rt.texture; e.d.value = S.rt.depthTexture; e.b.value = S.k!.texture; e.p.value.set(1 / g.x, 1 / g.y); e.q.value.set(6 / g.x, 6 / g.y).multiplyScalar(g.y / 1920); e.n.value = c.near; e.f.value = c.far; e.fo.value = fokus; e.bl.value = blende; e.t.value = Math.round(t * 30) % 97; e.ev.value = belichtung;
    S.quad.material = S.ende; gl.setRenderTarget(null); gl.render(S.sc, S.cam);
  }, 1);
  return null;
};
