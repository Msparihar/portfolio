'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    float t = uTime * 0.45 + aPhase;
    p.y = mod(p.y + uTime * 0.045 + 1.1, 2.2) - 1.1;
    p.x += sin(t * 0.9) * 0.04;

    vec2 d = p.xy - uMouse;
    float dist = length(d);
    if (dist < 0.35 && dist > 0.001) {
      p.xy += normalize(d) * (1.0 - dist / 0.35) * 0.11;
    }

    vColor = aColor;
    float twinkle = 0.55 + 0.45 * sin(t * 2.2);
    float edge = smoothstep(1.15, 0.75, abs(p.x)) * smoothstep(1.1, 0.75, abs(p.y));
    vAlpha = twinkle * edge * 0.75;

    gl_Position = vec4(p.xy, 0.0, 1.0);
    gl_PointSize = aSize * uPixelRatio;
  }
`;

const FRAG = /* glsl */ `
  precision mediump float;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float r = length(gl_PointCoord - vec2(0.5));
    if (r > 0.5) discard;
    float soft = smoothstep(0.5, 0.05, r);
    gl_FragColor = vec4(vColor, soft * vAlpha);
  }
`;

export default function WebsiteHeroCanvas() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' });
    } catch {
      return undefined;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);

    const N = 95;
    const pos = new Float32Array(N * 3);
    const size = new Float32Array(N);
    const phase = new Float32Array(N);
    const color = new Float32Array(N * 3);
    const palette = [
      [0.84, 0.74, 0.45], // pale gold
      [0.54, 0.78, 0.62], // ghibli sage
      [0.72, 0.78, 0.90], // cool silver
    ];
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 2.1;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 2.1;
      size[i] = 2.5 + Math.random() * 4.5;
      phase[i] = Math.random() * Math.PI * 2;
      const c = palette[i % palette.length];
      color[i * 3] = c[0];
      color[i * 3 + 1] = c[1];
      color[i * 3 + 2] = c[2];
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3));

    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uPixelRatio: { value: dpr },
      },
    });
    scene.add(new THREE.Points(geo, mat));

    const target = new THREE.Vector2(0, 0);
    const smooth = new THREE.Vector2(0, 0);
    const onMove = (e) => {
      const rect = el.getBoundingClientRect();
      target.x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      target.y = -(((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1);
    };
    const onResize = () => {
      renderer.setSize(el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    let raf = 0;
    const t0 = performance.now();
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      smooth.lerp(target, 0.06);
      mat.uniforms.uTime.value = (now - t0) / 1000;
      mat.uniforms.uMouse.value.copy(smooth);
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', onResize);
      geo.dispose();
      mat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={ref} aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden" />;
}
