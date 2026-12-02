import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { CameraController } from '../../src/client/scene/camera/CameraController';
import { AvatarManager } from '../../src/client/scene/avatars/AvatarManager';
import type { ISpace } from '../../src/client/scene/ISpace';
import type { RoomStateSnapshot } from '../../src/shared/types/multiplayer';
import {
  DEFAULT_VIEWER_SETTINGS,
  loadViewerSettings,
  saveViewerSettings,
  VIEWER_SETTINGS_STORAGE_KEY,
} from '../../src/client/components/viewer/ViewerSettingsPopover';

function createMockSpace(): ISpace {
  return {
    id: 'mock',
    name: 'Mock',
    slug: 'mock',
    init: vi.fn().mockResolvedValue(undefined),
    update: vi.fn(),
    render: vi.fn(),
    updateConfig: vi.fn(),
    dispose: vi.fn(),
    getGroundHeight: () => 0,
    getSpawnPoint: () => ({
      position: new THREE.Vector3(0, 0, 0),
      lookAt: new THREE.Vector3(0, 0, -10),
    }),
    getWanderBounds: () => ({
      center: new THREE.Vector3(0, 0, 0),
      radius: 40,
    }),
    getPointsOfInterest: () => [
      { name: 'Scenic 1', position: new THREE.Vector3(16, 0, -12) },
      { name: 'Scenic 2', position: new THREE.Vector3(-18, 0, 14) },
    ],
  };
}

function createSnapshot(): RoomStateSnapshot {
  return {
    roomCode: 'PET01',
    spaceSlug: 'mock',
    isPublic: true,
    silentMode: false,
    roleSwapMode: false,
    magnifyEmotes: false,
    serverTime: Date.now(),
    votingZone: {
      active: false,
      center: [0, 0, 0],
      radius: 10,
      question: '',
      agreeLabel: '',
      disagreeLabel: '',
      agreeCount: 0,
      disagreeCount: 0,
      quickVoteAgree: 0,
      quickVoteDisagree: 0,
    },
    vibeMetrics: { vibeScore: 25, totalBoops: 0, totalCombos: 0 },
    players: [
      {
        id: 'local_1',
        name: 'Meo',
        role: 'member',
        characterId: 'meo-huh',
        locomotion: 'walk',
        accessories: { hat: 'none', glasses: 'none', held: 'none', statusSign: '' },
        pos: [0, 0, 0],
        vel: [0, 0],
        facing: 1,
        animState: 'idle',
        actionUntil: 0,
        boopCooldownUntil: 0,
        joinedAt: 1000,
      },
    ],
    stickers: [],
    microEvent: null,
    combineOffers: [],
    studyHub: null,
  };
}

describe('Pet Auto-Wander & Viewer Settings', () => {
  it('applies runtime camera speed, look sensitivity, invertY, and 3rd-person distance', () => {
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 500);
    const space = createMockSpace();
    const ctrl = new CameraController(camera, null, { initialMode: 'first_person' });

    // 2x camera speed accelerates beyond default walk speed
    ctrl.setCameraSpeedMultiplier(2.0);
    expect(ctrl.getCameraSpeedMultiplier()).toBe(2.0);
    expect(ctrl.getWanderController().getSpeedScale()).toBe(2.0);

    ctrl.getFPVController().setInputs({ forward: true });
    for (let i = 0; i < 15; i++) {
      ctrl.update(0.05, space);
    }
    const speed = Math.hypot(
      ctrl.getFPVController().getVelocity().x,
      ctrl.getFPVController().getVelocity().z
    );
    expect(speed).toBeGreaterThan(26.0);

    // Look sensitivity scaling + Invert Y
    ctrl.setLookSensitivityMultiplier(2.0);
    ctrl.setInvertY(false);
    const pitchBefore = ctrl.getFPVController().getPitch();
    ctrl.onMouseMove({ movementX: 0, movementY: 100 });
    const pitchAfterNormal = ctrl.getFPVController().getPitch();
    expect(pitchAfterNormal).toBeLessThan(pitchBefore);

    ctrl.setInvertY(true);
    ctrl.onMouseMove({ movementX: 0, movementY: 100 });
    expect(ctrl.getFPVController().getPitch()).toBeCloseTo(pitchBefore, 4);

    // 3rd-person distance clamping
    ctrl.setThirdPersonDistance(14.5);
    expect(ctrl.getThirdPersonDistance()).toBe(14.5);
    ctrl.setThirdPersonDistance(999);
    expect(ctrl.getThirdPersonDistance()).toBe(20.0);

    ctrl.dispose();
  });

  it('soars smoothly like a bird (up & down, bounded turn rate, anti-dizziness camera follow)', () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 500);
    const space = createMockSpace();
    const ctrl = new CameraController(camera, null, { initialMode: 'third_person' });
    const mgr = new AvatarManager(scene, camera, space, ctrl, null);

    mgr.syncSnapshot(createSnapshot(), 'local_1');
    const toggleEvents: boolean[] = [];
    mgr.onPetAutoWanderChange = (v) => toggleEvents.push(v);

    mgr.setPetSpeedMultiplier(1.2);
    expect(mgr.getPetSpeedMultiplier()).toBe(1.2);
    expect(mgr.togglePetAutoWander()).toBe(true);
    expect(mgr.isFlyingNow()).toBe(true);
    expect(toggleEvents).toEqual([true]);

    let minY = Infinity;
    let maxY = -Infinity;
    let maxCamYawRate = 0;
    let prevCamYaw = ctrl.getThirdPersonYaw();

    const dt = 0.05;
    for (let i = 0; i < 160; i++) {
      mgr.update(dt, i * dt, { skipProjection: true });
      const p = mgr.getLocalPlayerPosition()!;
      ctrl.setFollowTarget(p);
      ctrl.update(dt, space);

      if (i > 20) {
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }

      const nextCamYaw = ctrl.getThirdPersonYaw();
      const yawRate = Math.abs(nextCamYaw - prevCamYaw) / dt;
      if (yawRate > maxCamYawRate) maxCamYawRate = yawRate;
      prevCamYaw = nextCamYaw;
    }

    const pos = mgr.getLocalPlayerPosition();
    expect(pos).not.toBeNull();
    const movedDist = Math.hypot(pos!.x, pos!.z);
    expect(movedDist).toBeGreaterThan(3.0);
    expect(movedDist).toBeLessThanOrEqual(40.0);
    // Smooth bird soaring altitude above ground (never clips floor, rises & glides gently)
    expect(minY).toBeGreaterThanOrEqual(2.0);
    expect(maxY).toBeGreaterThan(minY + 0.5);
    // Strict anti-dizziness camera yaw rate cap (<= 0.45 rad/s)
    expect(maxCamYawRate).toBeLessThanOrEqual(0.45);

    mgr.setPetAutoWander(false);
    expect(mgr.isPetAutoWander()).toBe(false);
    expect(toggleEvents).toEqual([true, false]);

    mgr.dispose();
    ctrl.dispose();
  });

  it('persists and clamps ViewerSettings safely in localStorage', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => storage.get(k) ?? null,
        setItem: (k: string, v: string) => storage.set(k, v),
      },
    });
    try {
      saveViewerSettings({
        ...DEFAULT_VIEWER_SETTINGS,
        cameraSpeed: 2.25,
        lookSensitivity: 1.75,
        petSpeed: 1.6,
        thirdPersonDistance: 12.5,
        autoPanSpeed: 2.0,
        invertY: true,
      });

      const loaded = loadViewerSettings();
      expect(loaded).toEqual({
        cameraSpeed: 2.25,
        lookSensitivity: 1.75,
        petSpeed: 1.6,
        thirdPersonDistance: 12.5,
        autoPanSpeed: 2.0,
        invertY: true,
      });

      // Clamps out-of-range corrupted values safely
      storage.set(
        VIEWER_SETTINGS_STORAGE_KEY,
        JSON.stringify({ cameraSpeed: 99, lookSensitivity: -5, petSpeed: 0.01, thirdPersonDistance: 1 })
      );
      const clamped = loadViewerSettings();
      expect(clamped.cameraSpeed).toBe(3.0);
      expect(clamped.lookSensitivity).toBe(0.25);
      expect(clamped.petSpeed).toBe(0.4);
      expect(clamped.thirdPersonDistance).toBe(4.5);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
