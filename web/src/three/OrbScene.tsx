import { useEffect, useRef } from 'react';
import * as THREE from 'three';

// 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT).
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const vertex = /* glsl */ `
uniform float uTime; uniform float uIntensity; uniform vec2 uMouse; uniform float uBreath;
varying vec3 vNormal; varying vec3 vView; varying float vNoise;
${NOISE}
void main(){
  vec3 p = position;
  float speed = 0.18 + uIntensity * 0.35;
  float amp = 0.07 + uIntensity * 0.22;
  float n = snoise(p * (1.1 + uIntensity * 0.9) + vec3(uTime * speed, uTime * speed * 0.7, 0.0));
  float n2 = snoise(p * 2.2 - uTime * 0.2) * 0.15;
  // The surface leans gently toward the pointer.
  float lean = dot(normalize(p), normalize(vec3(uMouse, 0.65))) * 0.06;
  float d = (n + n2) * amp + lean + uBreath * 0.08;
  vNoise = n;
  vec3 displaced = p + normal * d;
  vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
  vView = normalize(-mv.xyz);
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}`;

const fragment = /* glsl */ `
uniform vec3 uColor; uniform vec3 uDeep; uniform vec3 uGlow; uniform float uTime;
varying vec3 vNormal; varying vec3 vView; varying float vNoise;
void main(){
  vec3 n = normalize(vNormal);
  float fres = pow(1.0 - max(dot(n, vView), 0.0), 2.4);
  vec3 lightDir = normalize(vec3(-0.5, 0.8, 0.9));
  float diff = max(dot(n, lightDir), 0.0);
  float spec = pow(max(dot(reflect(-lightDir, n), vView), 0.0), 28.0);
  vec3 base = mix(uDeep, uColor, smoothstep(-0.6, 0.9, vNoise + diff * 0.8));
  // Soft "subsurface" warmth on the shadow side.
  base += uGlow * (1.0 - diff) * 0.18;
  vec3 col = base + spec * 0.45 + fres * uGlow * 0.9;
  gl_FragColor = vec4(col, 1.0);
}`;

export interface OrbHandle {
  color: string;
  intensity: number; // 0..1
}

interface Props {
  color: string;
  intensity: number;
  scrollProgress?: number;
  className?: string;
}

export default function OrbScene({ color, intensity, scrollProgress = 0, className }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const target = useRef({ color: new THREE.Color(color), intensity, scroll: scrollProgress });
  target.current.color.set(color);
  target.current.intensity = intensity;
  target.current.scroll = scrollProgress;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      el.classList.add('orb-fallback');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, 0, 6);

    const uniforms = {
      uTime: { value: 0 },
      uIntensity: { value: intensity },
      uMouse: { value: new THREE.Vector2() },
      uBreath: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uDeep: { value: new THREE.Color('#8A2E05') },
      uGlow: { value: new THREE.Color('#FFD2A1') }
    };
    const orb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.35, 96),
      new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms })
    );
    scene.add(orb);

    // Drifting motes of light orbiting the orb.
    const COUNT = 420;
    const positions = new Float32Array(COUNT * 3);
    const seeds = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      const r = 1.9 + Math.random() * 1.6;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      positions.set([r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th) * 0.6, r * Math.cos(ph)], i * 3);
      seeds[i] = Math.random();
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    const pMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: uniforms.uTime, uColor: uniforms.uGlow, uPixel: { value: renderer.getPixelRatio() } },
      vertexShader: /* glsl */ `
        attribute float aSeed; uniform float uTime; uniform float uPixel; varying float vA;
        void main(){
          vec3 p = position;
          float a = uTime * (0.04 + aSeed * 0.06);
          p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
          p.y += sin(uTime * 0.6 + aSeed * 12.0) * 0.08;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (2.0 + aSeed * 3.5) * uPixel * (5.0 / -mv.z);
          vA = 0.25 + 0.75 * (0.5 + 0.5 * sin(uTime * 1.3 + aSeed * 30.0));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * 0.7; gl_FragColor = vec4(uColor, a); }`
    });
    const motes = new THREE.Points(pGeo, pMat);
    scene.add(motes);

    const resize = () => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    const mouse = new THREE.Vector2();
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let visible = true;
    const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    io.observe(el);

    const clock = new THREE.Clock();
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = target.current;
      uniforms.uTime.value += dt;
      uniforms.uColor.value.lerp(t.color, 0.04);
      uniforms.uIntensity.value += (t.intensity - uniforms.uIntensity.value) * 0.04;
      uniforms.uMouse.value.lerp(mouse, 0.05);
      uniforms.uBreath.value = Math.sin(uniforms.uTime.value * 0.5) * 0.5;
      orb.rotation.y += dt * 0.12;
      orb.rotation.x = uniforms.uMouse.value.y * 0.25 + t.scroll * 1.2;
      orb.position.y = -t.scroll * 1.4;
      orb.scale.setScalar(1 - t.scroll * 0.25);
      motes.rotation.y = -t.scroll * 0.8;
      camera.position.x += (uniforms.uMouse.value.x * 0.35 - camera.position.x) * 0.05;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    };
    if (reduced) {
      uniforms.uTime.value = 4;
      renderer.render(scene, camera);
    } else {
      tick();
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      orb.geometry.dispose();
      (orb.material as THREE.Material).dispose();
      pGeo.dispose();
      pMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={mountRef} className={className} aria-hidden="true" />;
}
