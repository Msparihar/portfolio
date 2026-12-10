'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const BG_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BG_FRAG = /* glsl */ `
  precision highp float;

  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform float uHasTexA;
  uniform float uHasTexB;
  uniform float uMix;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uTexAspect; // x = texA aspect, y = texB aspect
  uniform vec2 uMouse;     // -1..1 smoothed
  uniform int uMode;       // 0=ghibli, 1=elden, 2=north, 3=kl, 4=watch, 5=dragonstone
  uniform float uReduced;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }

  vec2 coverUv(vec2 uv, float texAspect, float viewAspect) {
    vec2 outUv = uv - 0.5;
    if (viewAspect > texAspect) {
      outUv.y *= texAspect / viewAspect;
    } else {
      outUv.x *= viewAspect / texAspect;
    }
    return outUv + 0.5;
  }

  void main() {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    float motion = 1.0 - uReduced;

    // Gentle cursor depth parallax (zoom slightly by 1.045 so edges never reveal)
    vec2 parallax = uMouse * vec2(0.014, 0.009) * motion;
    vec2 baseUv = (vUv - 0.5) / 1.045 + 0.5 + parallax;

    // Ghibli live meadow wind ripple on lower greenery
    vec2 warpedUv = baseUv;
    if (uMode == 0 && motion > 0.01) {
      float grassMask = smoothstep(0.58, 0.12, vUv.y);
      float gust = sin(vUv.x * 5.2 - uTime * 1.35 + vUv.y * 3.0) * 0.5 + 0.5;
      float ripple = (noise(vec2(vUv.x * 8.0 - uTime * 0.75, vUv.y * 10.0)) - 0.5) * 0.0055;
      warpedUv.x += (ripple + gust * 0.0022) * grassMask * motion;
      warpedUv.y += sin(vUv.x * 9.0 - uTime * 1.8) * 0.0012 * grassMask * motion;
    } else if (uMode == 1 && motion > 0.01) {
      // Subtle Elden Ring mist heat-shimmer near horizon
      float horizon = smoothstep(0.0, 0.45, vUv.y) * smoothstep(0.85, 0.45, vUv.y);
      warpedUv.x += (noise(vec2(vUv.x * 7.0, vUv.y * 6.0 - uTime * 0.25)) - 0.5) * 0.0025 * horizon;
    }

    vec2 uvA = clamp(coverUv(warpedUv, uTexAspect.x, viewAspect), 0.001, 0.999);
    vec2 uvB = clamp(coverUv(warpedUv, uTexAspect.y, viewAspect), 0.001, 0.999);

    vec3 colA = uHasTexA > 0.5 ? texture2D(uTexA, uvA).rgb : vec3(0.04, 0.06, 0.05);
    vec3 colB = uHasTexB > 0.5 ? texture2D(uTexB, uvB).rgb : colA;
    vec3 col = mix(colA, colB, clamp(uMix, 0.0, 1.0));

    // Mode-specific living atmospheric shaders
    if (uMode == 0 && motion > 0.01) {
      // Drifting translucent summer cloud wisps across upper sky
      float skyMask = smoothstep(0.42, 0.85, vUv.y);
      float cloud = fbm(vec2(vUv.x * 3.2 - uTime * 0.022, vUv.y * 2.8 + 1.4));
      float cloudWisp = smoothstep(0.56, 0.82, cloud) * skyMask * 0.16;
      col = mix(col, vec3(0.99, 0.98, 0.94), cloudWisp);

      // Diagonal warm sunlit godrays breathing gently
      float rayCoord = (vUv.x * 0.85 + vUv.y * 0.55) * 7.0 - uTime * 0.12;
      float rays = pow(sin(rayCoord) * 0.5 + 0.5, 3.0) * smoothstep(0.15, 0.95, vUv.y) * smoothstep(1.0, 0.1, vUv.x);
      col += vec3(1.0, 0.94, 0.74) * rays * 0.065;

      // Sweeping sunlit grass-wind sheen gliding over the meadow
      float meadowMask = smoothstep(0.55, 0.05, vUv.y);
      float windBand = smoothstep(0.62, 0.92, sin(vUv.x * 3.5 - uTime * 0.95 + fbm(vUv * 4.0) * 1.8) * 0.5 + 0.5);
      col += vec3(0.85, 0.98, 0.65) * windBand * meadowMask * 0.055;
    } else if (uMode == 1) {
      // Obsidian Elden Ring: subtle pale-gold Erdtree pulse + drifting silver mist
      float mist = fbm(vec2(vUv.x * 2.6 + uTime * 0.018 * motion, vUv.y * 2.2 - uTime * 0.012 * motion));
      float lowMist = smoothstep(0.55, 0.0, vUv.y) * smoothstep(0.45, 0.85, mist);
      col = mix(col, vec3(0.10, 0.11, 0.14), lowMist * 0.28);
      float pulse = 0.85 + 0.15 * sin(uTime * 0.6 * motion);
      float graceGlow = exp(-length((vUv - vec2(0.52, 0.62)) * vec2(1.4, 1.8)) * 2.6) * pulse;
      col += vec3(0.84, 0.74, 0.45) * graceGlow * 0.09;
    } else if (uMode == 2 || uMode == 4) {
      // GoT North / Night's Watch: drifting cold mist
      float frost = fbm(vec2(vUv.x * 3.0 - uTime * 0.04 * motion, vUv.y * 2.0));
      col = mix(col, vec3(0.42, 0.58, 0.74), smoothstep(0.52, 0.88, frost) * smoothstep(0.65, 0.0, vUv.y) * 0.14);
    } else if (uMode == 5) {
      // GoT Dragonstone: pulsing volcanic underglow
      float emberPulse = 0.75 + 0.25 * sin(uTime * 1.1 * motion);
      float lowGlow = smoothstep(0.48, 0.0, vUv.y) * fbm(vec2(vUv.x * 4.0, vUv.y * 3.0 - uTime * 0.08 * motion));
      col += vec3(0.85, 0.24, 0.10) * lowGlow * 0.16 * emberPulse;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const PARTICLE_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute vec3 aColor;

  uniform float uTime;
  uniform vec2 uMouse;
  uniform int uMode;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    float t = uTime * aSpeed + aPhase;

    if (uMode == 0) {
      // Ghibli: breezy horizontal wind drift + gentle floating wave
      p.x = mod(p.x + uTime * aSpeed * 0.18 + 1.15, 2.3) - 1.15;
      p.y += sin(t * 1.4 + p.x * 2.5) * 0.045;
    } else if (uMode == 1 || uMode == 5) {
      // Elden Ring / Dragonstone: rising embers drifting gently upward
      p.y = mod(p.y + uTime * aSpeed * 0.16 + 1.1, 2.2) - 1.1;
      p.x += sin(t * 1.1) * 0.05;
    } else if (uMode == 2 || uMode == 4) {
      // GoT North / Night's Watch: diagonal winter snow
      float wind = uMode == 4 ? 0.28 : 0.12;
      p.y = mod(p.y - uTime * aSpeed * 0.24 + 1.1, 2.2) - 1.1;
      p.x = mod(p.x + uTime * aSpeed * wind + 1.15, 2.3) - 1.15 + sin(t * 1.6) * 0.025;
    } else {
      // King's Landing: drifting warm petals
      p.y = mod(p.y - uTime * aSpeed * 0.08 + 1.1, 2.2) - 1.1;
      p.x = mod(p.x + uTime * aSpeed * 0.10 + 1.15, 2.3) - 1.15 + sin(t * 1.8) * 0.04;
    }

    // Gentle cursor repulsion so particles feel interactive without distraction
    vec2 diff = p.xy - uMouse;
    float dist = length(diff);
    if (dist < 0.28 && dist > 0.001) {
      float push = (1.0 - dist / 0.28) * 0.09;
      p.xy += normalize(diff) * push;
    }

    vColor = aColor;
    float twinkle = 0.65 + 0.35 * sin(t * 2.6);
    float edgeFade = smoothstep(1.15, 0.85, abs(p.x)) * smoothstep(1.1, 0.82, abs(p.y));
    vAlpha = twinkle * edgeFade;

    gl_Position = vec4(p.xy, 0.0, 1.0);
    gl_PointSize = aSize * uPixelRatio * (0.75 + 0.25 * twinkle);
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  precision mediump float;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.08, d);
    gl_FragColor = vec4(vColor, glow * vAlpha * 0.85);
  }
`;

function resolveMode(worldId, regionId) {
  if (worldId === 'elden-ring') return 1;
  if (worldId === 'got') {
    if (regionId === 'kings-landing') return 3;
    if (regionId === 'nights-watch') return 4;
    if (regionId === 'dragonstone') return 5;
    return 2;
  }
  return 0; // ghibli
}

function getParticlePalette(mode) {
  switch (mode) {
    case 1: // Elden Ring obsidian: pale gold + cool silver ash
      return [[0.89, 0.78, 0.48], [1.0, 0.92, 0.68], [0.76, 0.81, 0.90]];
    case 2: // GoT North: crisp snow
      return [[0.92, 0.96, 1.0], [0.80, 0.90, 0.98], [1.0, 1.0, 1.0]];
    case 3: // GoT King's Landing: sunlit gold petals
      return [[0.96, 0.82, 0.48], [0.98, 0.90, 0.68], [0.92, 0.70, 0.45]];
    case 4: // GoT Night's Watch: blizzard snow
      return [[0.84, 0.91, 0.98], [0.96, 0.98, 1.0], [0.70, 0.82, 0.94]];
    case 5: // GoT Dragonstone: glowing embers
      return [[1.0, 0.44, 0.16], [0.98, 0.68, 0.22], [0.85, 0.22, 0.14]];
    default: // Ghibli: sunlit pollen + pale blossom petals
      return [[1.0, 0.96, 0.76], [1.0, 0.88, 0.90], [0.90, 0.99, 0.82]];
  }
}

export default function WorldBackdropCanvas({
  wallpaperSrc,
  worldId = 'ghibli',
  regionId = null,
  enabled = true,
  zIndex = 0,
}) {
  const containerRef = useRef(null);
  const stateRef = useRef(null);

  // Initialize single Three.js renderer + shader layers once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: 'low-power',
        depth: false,
        stencil: false,
      });
    } catch {
      return undefined;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);

    // 1. Living Wallpaper Quad
    const bgGeo = new THREE.PlaneGeometry(2, 2);
    const bgMat = new THREE.ShaderMaterial({
      vertexShader: BG_VERT,
      fragmentShader: BG_FRAG,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        uTexA: { value: null },
        uTexB: { value: null },
        uHasTexA: { value: 0 },
        uHasTexB: { value: 0 },
        uMix: { value: 1 },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(container.clientWidth || 1, container.clientHeight || 1) },
        uTexAspect: { value: new THREE.Vector2(16 / 9, 16 / 9) },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uMode: { value: resolveMode(worldId, regionId) },
        uReduced: { value: prefersReduced ? 1 : 0 },
      },
    });
    const bgMesh = new THREE.Mesh(bgGeo, bgMat);
    bgMesh.renderOrder = 0;
    scene.add(bgMesh);

    // 2. GPU Particle Layer (single draw call)
    const PARTICLE_COUNT = 110;
    const pPos = new Float32Array(PARTICLE_COUNT * 3);
    const pSize = new Float32Array(PARTICLE_COUNT);
    const pPhase = new Float32Array(PARTICLE_COUNT);
    const pSpeed = new Float32Array(PARTICLE_COUNT);
    const pColor = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 2.2;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 2.1;
      pPos[i * 3 + 2] = 0;
      pSize[i] = 2.8 + Math.random() * 5.2;
      pPhase[i] = Math.random() * Math.PI * 2;
      pSpeed[i] = 0.45 + Math.random() * 0.85;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
    pGeo.setAttribute('aPhase', new THREE.BufferAttribute(pPhase, 1));
    pGeo.setAttribute('aSpeed', new THREE.BufferAttribute(pSpeed, 1));
    pGeo.setAttribute('aColor', new THREE.BufferAttribute(pColor, 3));

    const pMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uMode: { value: resolveMode(worldId, regionId) },
        uPixelRatio: { value: dpr },
      },
    });
    const points = new THREE.Points(pGeo, pMat);
    points.renderOrder = 1;
    scene.add(points);

    // 3. Delicate Soaring Ghibli Birds (7 minimalist V-wing bird silhouettes gliding across upper sky)
    const birdGroup = new THREE.Group();
    birdGroup.renderOrder = 2;
    const birdMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#274352'),
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    });
    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array([
          0.0, 0.0, 0,
          0.015, 0.0055, 0,
          0.008, -0.0018, 0,
        ]),
        3
      )
    );
    const birds = [];
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Group();
      const leftW = new THREE.Mesh(wingGeo, birdMat);
      leftW.scale.x = -1;
      const rightW = new THREE.Mesh(wingGeo, birdMat);
      b.add(leftW, rightW);
      const scale = 0.55 + Math.random() * 0.65;
      b.scale.set(scale, scale, 1);
      birdGroup.add(b);
      birds.push({
        group: b,
        leftW,
        rightW,
        x: -1.1 + Math.random() * 2.2,
        y: 0.36 + Math.random() * 0.48,
        speed: 0.032 + Math.random() * 0.03,
        flapSpeed: 3.6 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
      });
    }
    scene.add(birdGroup);

    const texLoader = new THREE.TextureLoader();
    const targetMouse = new THREE.Vector2(0, 0);
    const smoothMouse = new THREE.Vector2(0, 0);

    const state = {
      renderer,
      scene,
      camera,
      bgMat,
      pMat,
      pGeo,
      points,
      birdGroup,
      birds,
      texLoader,
      currentSrc: null,
      texA: null,
      texB: null,
      mixStart: 0,
      enabled,
      mode: resolveMode(worldId, regionId),
      reduced: prefersReduced,
      disposed: false,
    };
    stateRef.current = state;

    const applyPalette = (mode) => {
      const pal = getParticlePalette(mode);
      const attr = pGeo.getAttribute('aColor');
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const c = pal[i % pal.length];
        attr.setXYZ(i, c[0], c[1], c[2]);
      }
      attr.needsUpdate = true;
      pMat.blending = mode === 1 || mode === 5 ? THREE.AdditiveBlending : THREE.NormalBlending;
      pMat.needsUpdate = true;
      birdGroup.visible = mode === 0 && !state.reduced && state.enabled;
    };
    state.applyPalette = applyPalette;
    applyPalette(state.mode);

    const onPointerMove = (e) => {
      targetMouse.x = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      targetMouse.y = -((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1);
    };
    const onResize = () => {
      if (!container || state.disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      bgMat.uniforms.uResolution.value.set(w, h);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    let rafId = 0;
    const startTs = performance.now();
    let prevTs = startTs;

    const animate = (now) => {
      if (state.disposed) return;
      rafId = requestAnimationFrame(animate);
      if (document.hidden) {
        prevTs = now;
        return;
      }
      const dt = Math.min((now - prevTs) / 1000, 0.1);
      prevTs = now;
      const elapsed = (now - startTs) / 1000;

      smoothMouse.lerp(targetMouse, Math.min(1, dt * 3.5));
      bgMat.uniforms.uTime.value = elapsed;
      bgMat.uniforms.uMouse.value.copy(smoothMouse);
      bgMat.uniforms.uReduced.value = state.reduced || !state.enabled ? 1 : 0;

      // Crossfade progress (0.7s smooth transition)
      if (bgMat.uniforms.uMix.value < 1) {
        const p = Math.min(1, (now - state.mixStart) / 700);
        bgMat.uniforms.uMix.value = p * p * (3 - 2 * p);
      }

      points.visible = state.enabled && !state.reduced;
      if (points.visible) {
        pMat.uniforms.uTime.value = elapsed;
        pMat.uniforms.uMouse.value.copy(smoothMouse);
      }

      birdGroup.visible = state.mode === 0 && state.enabled && !state.reduced;
      if (birdGroup.visible) {
        for (const b of birds) {
          b.x += b.speed * dt;
          if (b.x > 1.18) {
            b.x = -1.18;
            b.y = 0.34 + Math.random() * 0.5;
          }
          const bob = Math.sin(elapsed * 1.1 + b.phase) * 0.025;
          b.group.position.set(b.x + smoothMouse.x * 0.02, b.y + bob + smoothMouse.y * 0.012, 0);
          const flap = Math.sin(elapsed * b.flapSpeed + b.phase) * 0.55;
          b.leftW.rotation.z = -flap;
          b.rightW.rotation.z = flap;
        }
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      state.disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      state.texA?.dispose();
      state.texB?.dispose();
      bgGeo.dispose();
      bgMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      wingGeo.dispose();
      birdMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      stateRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Update world/region mode & enabled state
  useEffect(() => {
    const st = stateRef.current;
    if (!st) return;
    const nextMode = resolveMode(worldId, regionId);
    st.enabled = enabled;
    st.mode = nextMode;
    st.bgMat.uniforms.uMode.value = nextMode;
    st.pMat.uniforms.uMode.value = nextMode;
    st.applyPalette?.(nextMode);
  }, [worldId, regionId, enabled]);

  // Smoothly crossfade wallpaper texture when wallpaperSrc changes
  useEffect(() => {
    const st = stateRef.current;
    if (!st || !wallpaperSrc || st.currentSrc === wallpaperSrc) return;
    st.currentSrc = wallpaperSrc;

    st.texLoader.load(
      wallpaperSrc,
      (tex) => {
        if (st.disposed || st.currentSrc !== wallpaperSrc) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;

        const aspect = tex.image && tex.image.height ? tex.image.width / tex.image.height : 16 / 9;

        if (!st.texB) {
          // First load
          st.texB = tex;
          st.bgMat.uniforms.uTexB.value = tex;
          st.bgMat.uniforms.uHasTexB.value = 1;
          st.bgMat.uniforms.uTexAspect.value.set(aspect, aspect);
          st.bgMat.uniforms.uMix.value = 1;
        } else {
          // Promote previous B -> A, fade in new B
          if (st.texA && st.texA !== st.texB) st.texA.dispose();
          st.texA = st.texB;
          st.texB = tex;
          st.bgMat.uniforms.uTexA.value = st.texA;
          st.bgMat.uniforms.uHasTexA.value = 1;
          st.bgMat.uniforms.uTexB.value = st.texB;
          st.bgMat.uniforms.uHasTexB.value = 1;
          const prevAspect = st.bgMat.uniforms.uTexAspect.value.y;
          st.bgMat.uniforms.uTexAspect.value.set(prevAspect, aspect);
          st.bgMat.uniforms.uMix.value = 0;
          st.mixStart = performance.now();
        }
      },
      undefined,
      () => { /* fallback handled by CSS background */ }
    );
  }, [wallpaperSrc]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex,
        pointerEvents: 'none',
        overflow: 'hidden',
        backgroundImage: wallpaperSrc ? `url(${wallpaperSrc})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    />
  );
}
