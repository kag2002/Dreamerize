import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  createInteractionPoseDelta,
  evaluateInteractionChoreography,
  resetInteractionPoseDelta,
} from '../../src/client/scene/avatars/interactionChoreography';
import { PixelVfxSystem } from '../../src/client/scene/avatars/PixelVfxSystem';
import { emitSignatureVfx } from '../../src/client/scene/avatars/packs/signatureVfxDispatcher';
import type { VfxEmitterApi } from '../../src/client/scene/avatars/vfxTypes';
import { SPIRIT_INTERACTIONS } from '../../src/shared/data/spiritInteractions';
import { ACCESSORY_OPTIONS } from '../../src/shared/types/multiplayer';

describe('1:1 Signature VFX Dispatcher & Interaction Choreography', () => {
  it('emits particles or rings via emitSignatureVfx for all 58 VFX types', () => {
    let particleCount = 0;
    let ringCount = 0;

    const spyApi: VfxEmitterApi = {
      spawnParticleFlat: () => {
        particleCount += 1;
      },
      spawnRingFlat: () => {
        ringCount += 1;
      },
    };

    for (const vfxId of ACCESSORY_OPTIONS.vfx) {
      particleCount = 0;
      ringCount = 0;
      const handled = emitSignatureVfx(vfxId, 0, 1.2, 0, 0, 1, spyApi);
      expect(handled).toBe(true);
      expect(particleCount + ringCount).toBeGreaterThan(0);
    }
  });

  it('evaluates finite, distinct body choreography across all 50 interactions', () => {
    const out = createInteractionPoseDelta();
    const samples = [0, 0.25, 0.5, 0.75, 1.0];

    for (const spec of SPIRIT_INTERACTIONS) {
      for (const p of samples) {
        resetInteractionPoseDelta(out);
        evaluateInteractionChoreography(spec.id, p, p * (spec.durationMs / 1000), out);
        expect(Number.isFinite(out.offsetX)).toBe(true);
        expect(Number.isFinite(out.offsetY)).toBe(true);
        expect(Number.isFinite(out.squashX)).toBe(true);
        expect(Number.isFinite(out.stretchY)).toBe(true);
        expect(Number.isFinite(out.tiltZ)).toBe(true);
        expect(Number.isFinite(out.tiltX)).toBe(true);
        expect(out.squashX).toBeGreaterThan(0.1);
        expect(out.stretchY).toBeGreaterThan(0.4);
      }
    }

    // Backflip mid-air: center-pivoted, upside-down flip + high arc
    evaluateInteractionChoreography('backflip', 0.5, 0.9, out);
    expect(out.pivotCenter).toBe(true);
    expect(out.offsetY).toBeGreaterThan(0.9);
    expect(Math.abs(out.tiltZ)).toBeGreaterThan(2.5);

    // Sit & chill: squashed cozy pose, calm frame mode
    evaluateInteractionChoreography('sit-chill', 0.5, 1.2, out);
    expect(out.stretchY).toBeLessThan(0.85);
    expect(out.offsetY).toBeLessThan(0);
    expect(out.frameMode).toBe('calm');

    // Zen meditate: floating above ground gently in calm frame mode
    evaluateInteractionChoreography('zen-meditate', 0.5, 1.5, out);
    expect(out.offsetY).toBeGreaterThan(0.35);
    expect(out.frameMode).toBe('calm');

    // Corgi hip wiggle: distinct lateral sway
    evaluateInteractionChoreography('corgi-shake', 0.35, 0.1, out);
    expect(Math.abs(out.offsetX)).toBeGreaterThan(0.05);

    // Marmot scream: tall dramatic stretch
    evaluateInteractionChoreography('marmot-scream', 0.5, 1.0, out);
    expect(out.stretchY).toBeGreaterThan(1.15);

    // Royal crown bow: forward pitch bow
    evaluateInteractionChoreography('crown-bow', 0.5, 1.0, out);
    expect(out.tiltX).toBeGreaterThan(0.2);

    // Rocket launch: high leap arc
    evaluateInteractionChoreography('rocket-launch', 0.5, 1.0, out);
    expect(out.offsetY).toBeGreaterThan(1.1);
  });

  it('keeps vfxCorePack, signatureVfxDispatcher, and interactionChoreography free of Three/React imports', () => {
    const pureModules = [
      'src/client/scene/avatars/packs/vfxCorePack.ts',
      'src/client/scene/avatars/packs/signatureVfxDispatcher.ts',
      'src/client/scene/avatars/interactionChoreography.ts',
    ];
    for (const rel of pureModules) {
      const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(src).not.toMatch(/from\s+['"]three['"]/);
      expect(src).not.toMatch(/from\s+['"]react['"]/);
    }
  });

  it('enforces zero per-burst heap allocations across all VFX packs', () => {
    const packsDir = path.resolve(process.cwd(), 'src/client/scene/avatars/packs');
    const vfxFiles = fs
      .readdirSync(packsDir)
      .filter((f) => f.startsWith('vfx') && f.endsWith('.ts'));
    expect(vfxFiles.length).toBeGreaterThanOrEqual(10);

    for (const file of vfxFiles) {
      const src = fs.readFileSync(path.join(packsDir, file), 'utf8');
      expect(src).not.toMatch(/\bnew\s+(THREE|Array|Map|Set)\b/);
      expect(src).not.toMatch(/spawnParticle\s*\(/);
      // Inspect function body after `export function triggerVfx` for inline array allocations
      const fnIdx = src.indexOf('export function triggerVfx');
      if (fnIdx !== -1) {
        const body = src.slice(fnIdx);
        expect(body).not.toMatch(/=\s*\[/);
      }
    }
  });

  it('constructs, updates study domain & pooled VFX bursts safely without DOM document in Node', () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 200);
    const vfx = new PixelVfxSystem(scene);
    const center = new THREE.Vector3(0, 14, 0);

    for (const vfxId of ACCESSORY_OPTIONS.vfx) {
      vfx.triggerSignatureVfx(vfxId, center, 1);
    }
    vfx.syncStudyDomain(true, center, 5.5, 4, 65, 1.2, camera);
    vfx.update(0.016, 1.216, camera);
    vfx.syncStudyDomain(false, center, 3.0, 0, 0, 1.3, camera);
    vfx.dispose();
  });

  it('resets recycled pooled particle quaternion and applies linear non-billboard spin', () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 200);
    camera.rotation.set(0.4, 0.9, -0.3);
    camera.updateMatrixWorld();

    const vfx = new PixelVfxSystem(scene);
    const root = scene.getObjectByName('PixelVfxRoot')!;
    expect(root).toBeDefined();

    // 1. Spawn a billboard particle and update so slot 0 copies camera quaternion
    vfx.spawnParticleFlat(0, 1, 0, 0, 0, 0, 0xffffff, 'star', 0, 0, 0.05, 0.5, 0.5, 0, true);
    vfx.update(0.016, 0.016, camera);
    const particleMesh = root.children[0] as THREE.Mesh;
    expect(particleMesh.visible).toBe(true);
    expect(Math.abs(particleMesh.quaternion.x)).toBeGreaterThan(0.05);

    // Expire slot 0 cleanly
    vfx.update(0.05, 0.066, camera);
    expect(particleMesh.visible).toBe(false);

    // 2. Reuse slot 0 as non-billboard spinning particle and verify identity reset + linear Z spin
    vfx.spawnParticleFlat(0, 1, 0, 0, 0, 0, 0x38bdf8, 'slash', 0, 0, 1.0, 0.5, 0.5, 2.0, false);
    expect(Math.abs(particleMesh.quaternion.x)).toBeLessThan(1e-6);
    expect(Math.abs(particleMesh.quaternion.y)).toBeLessThan(1e-6);

    vfx.update(0.1, 0.166, camera);
    vfx.update(0.1, 0.266, camera);
    // Two ticks of dt=0.1 at spin=2.0 rad/s => exact linear rotation 0.4 rad (not quadratic 0.6 rad)
    expect(particleMesh.rotation.z).toBeCloseTo(0.4, 5);
    expect(Math.abs(particleMesh.rotation.x)).toBeLessThan(1e-6);

    vfx.dispose();
  });

  it('recycles circular particle/ring pools under saturation and returns cleanly to idle after TTL', () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 200);
    const vfx = new PixelVfxSystem(scene);
    const root = scene.getObjectByName('PixelVfxRoot')!;
    const initialChildCount = root.children.length;

    // Saturate past PARTICLE_POOL_SIZE (384) and RING_POOL_SIZE (40)
    for (let i = 0; i < 420; i++) {
      vfx.spawnParticleFlat(i * 0.01, 1, 0, 0, 0.5, 0, 0xfbbf24, 'spark', 0, 0, 0.12, 0.3, 0.1, 0, true);
    }
    for (let i = 0; i < 55; i++) {
      vfx.spawnRingFlat(0, 0, 0, 0x38bdf8, 0.12, 0.4, 2.0, 0.8);
    }
    expect(root.children.length).toBe(initialChildCount);

    // First 384 children are particle meshes, next 40 are ring meshes
    const visibleParticlesDuringBurst = root.children
      .slice(0, 384)
      .filter((child) => child.visible).length;
    const visibleRingsDuringBurst = root.children
      .slice(384, 384 + 40)
      .filter((child) => child.visible).length;
    expect(visibleParticlesDuringBurst).toBe(384);
    expect(visibleRingsDuringBurst).toBe(40);

    // Step past 0.12s TTL in two 0.08s ticks (within dt <= 0.1 clamp)
    vfx.update(0.08, 0.08, camera);
    vfx.update(0.08, 0.16, camera);
    expect(root.children.slice(0, 384 + 40).some((child) => child.visible)).toBe(false);

    // Spawning again after full idle still works via circular cursor
    vfx.spawnParticleFlat(0, 2, 0, 0, 0, 0, 0xffffff, 'star', 0, 0, 0.5, 0.4, 0.4, 0, true);
    vfx.spawnRingFlat(0, 0, 0, 0xffffff, 0.5, 0.5, 2.0, 0.9);
    vfx.update(0.016, 0.176, camera);
    expect(root.children.slice(0, 384).filter((c) => c.visible).length).toBe(1);
    expect(root.children.slice(384, 384 + 40).filter((c) => c.visible).length).toBe(1);

    vfx.dispose();
  });
});
