import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export interface HeroSanctuaryCanvasProps {
  /** Hex accent color that gently tints the ambient floating firefly/starlight motes. */
  accentColor: string;
}

/**
 * Subtle, unobtrusive WebGL2 floating spirit-mote overlay for the Hero stage.
 * Keeps the Full-HD 3D world scenery crystal-clear (no clashing foreground polygons)
 * while adding gentle depth, drifting light motes, and smooth pointer parallax.
 */
export const HeroSanctuaryCanvas: React.FC<HeroSanctuaryCanvasProps> = ({ accentColor }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const targetColorRef = useRef<THREE.Color>(new THREE.Color(accentColor || '#fbbf24'));

  useEffect(() => {
    try {
      targetColorRef.current.set(accentColor || '#fbbf24');
    } catch {
      targetColorRef.current.set('#fbbf24');
    }
  }, [accentColor]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === 'undefined') return;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || 680);
    renderer.domElement.id = 'landing-hero-canvas';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || 680),
      0.1,
      80
    );
    camera.position.set(0, 0, 9);

    const currentAccent = targetColorRef.current.clone();

    // 720 delicate drifting bokeh light motes
    const moteCount = 720;
    const positions = new Float32Array(moteCount * 3);
    const scales = new Float32Array(moteCount);
    const phases = new Float32Array(moteCount);

    let seed = 20261219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < moteCount; i++) {
      positions[i * 3] = (rand() - 0.5) * 20.0;
      positions[i * 3 + 1] = (rand() - 0.5) * 11.0;
      positions[i * 3 + 2] = (rand() - 0.5) * 10.0 - 1.0;
      scales[i] = 0.4 + rand() * 1.25;
      phases[i] = rand() * Math.PI * 2;
    }

    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    moteGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const moteMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: dpr },
        uAccent: { value: currentAccent.clone() },
      },
      vertexShader: /* glsl */ `
        attribute float aScale;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;
        varying float vWarmth;

        void main() {
          vec3 pos = position;
          float t = uTime * 0.22 + aPhase;
          pos.y = mod(pos.y + uTime * (0.12 + aScale * 0.04) + 5.5, 11.0) - 5.5;
          pos.x += sin(t + pos.y * 0.4) * 0.25;
          pos.z += cos(t * 0.8 + pos.x * 0.3) * 0.18;

          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = clamp((20.0 * aScale * uPixelRatio) / max(1.5, -mvPos.z), 1.5, 16.0);

          float edgeFade = smoothstep(-5.5, -3.2, pos.y) * (1.0 - smoothstep(3.2, 5.5, pos.y));
          float twinkle = 0.45 + 0.55 * sin(uTime * 1.7 + aPhase * 3.0);
          vAlpha = edgeFade * twinkle * 0.52;
          vWarmth = fract(aPhase * 1.73);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uAccent;
        varying float vAlpha;
        varying float vWarmth;

        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float core = smoothstep(0.5, 0.06, d);
          vec3 softWhite = vec3(0.92, 0.96, 1.0);
          vec3 col = mix(softWhite, uAccent * 1.25, smoothstep(0.3, 0.85, vWarmth));
          gl_FragColor = vec4(col, core * core * vAlpha);
        }
      `,
    });

    const motePoints = new THREE.Points(moteGeo, moteMat);
    scene.add(motePoints);

    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };
    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      pointerTarget.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointerTarget.y = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || 680);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let isVisible = true;
    let isTabVisible = !document.hidden;
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((entry) => entry.isIntersecting);
        },
        { threshold: 0.02 }
      );
      observer.observe(container);
    }
    const handleVisibility = () => {
      isTabVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibility);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const renderFrame = (now: number) => {
      rafId = window.requestAnimationFrame(renderFrame);
      if (!isVisible || !isTabVisible) {
        lastTime = now;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!prefersReducedMotion) elapsed += dt;

      currentAccent.lerp(targetColorRef.current, Math.min(1, dt * 3.0));
      moteMat.uniforms.uTime.value = elapsed;
      moteMat.uniforms.uAccent.value.copy(currentAccent);

      pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * Math.min(1, dt * 3.0);
      pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * Math.min(1, dt * 3.0);
      camera.position.x = pointerCurrent.x * 0.4;
      camera.position.y = pointerCurrent.y * 0.25;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    };

    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
      observer?.disconnect();
      moteGeo.dispose();
      moteMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement) {
        renderer.domElement.parentElement.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        zIndex: 0,
      }}
    />
  );
};
