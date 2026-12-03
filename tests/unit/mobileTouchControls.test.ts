import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { FPVController } from '../../src/client/scene/camera/FPVController';
import { CameraController } from '../../src/client/scene/camera/CameraController';
import { AvatarManager } from '../../src/client/scene/avatars/AvatarManager';
import { SpaceEngine } from '../../src/client/scene/SpaceEngine';
import {
  detectDefaultQualityTier,
  isMobileOrTabletDevice,
} from '../../src/client/scene/framework/QualityPreset';
import { AudioManager } from '../../src/client/scene/audio/AudioManager';
import { computeJoystickVector } from '../../src/client/components/viewer/MobileTouchControls';
import type { ISpace } from '../../src/client/scene/ISpace';
import type { RoomStateSnapshot } from '../../src/shared/types/multiplayer';

function createMockSpace(groundHeight = 0): ISpace {
  const scene = new THREE.Scene();
  return {
    id: 'test-space',
    slug: 'test-space',
    name: 'Test Space',
    init: vi.fn().mockResolvedValue(undefined),
    update: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
    getSpawnPoint: () => ({
      position: new THREE.Vector3(0, groundHeight + 1.7, 0),
      lookAt: new THREE.Vector3(0, groundHeight + 1.7, -10),
    }),
    getPointsOfInterest: () => [],
    getGroundHeight: () => groundHeight,
    getWanderBounds: () => ({ center: new THREE.Vector3(0, 0, 0), radius: 120 }),
    getScene: () => scene,
  } as unknown as ISpace;
}

class FakeEventTarget {
  private listeners = new Map<string, Set<EventListener>>();

  addEventListener(type: string, listener: EventListener): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(listener);
  }

  removeEventListener(type: string, listener: EventListener): void {
    this.listeners.get(type)?.delete(listener);
  }

  dispatch(type: string, event: any): void {
    const handlers = this.listeners.get(type);
    if (!handlers) return;
    for (const h of Array.from(handlers)) {
      h(event);
    }
  }

  getBoundingClientRect() {
    return { left: 0, top: 0, width: 400, height: 800 };
  }
}

describe('Mobile Touch Controls, Camera, Quality & Audio', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('FPVController touch controls', () => {
    let fakeWindow: FakeEventTarget & Record<string, any>;
    let fakeDocument: FakeEventTarget & Record<string, any>;
    let fakeDom: FakeEventTarget & Record<string, any>;
    let camera: THREE.PerspectiveCamera;
    let mockSpace: ISpace;

    beforeEach(() => {
      fakeWindow = Object.assign(new FakeEventTarget(), {
        innerWidth: 400,
        innerHeight: 800,
      });
      fakeDocument = Object.assign(new FakeEventTarget(), {
        pointerLockElement: null,
      });
      fakeDom = Object.assign(new FakeEventTarget(), {
        contains: () => true,
      });
      vi.stubGlobal('window', fakeWindow);
      vi.stubGlobal('document', fakeDocument);
      camera = new THREE.PerspectiveCamera(60, 400 / 800, 0.1, 1000);
      camera.position.set(0, 1.7, 0);
      mockSpace = createMockSpace(0);
    });

    it('supports simultaneous dual-thumb walk (left) + look (right) without triggering pinch-zoom', () => {
      const fpv = new FPVController(camera, fakeDom as unknown as HTMLElement);
      const initialFov = fpv.getTargetFov();
      const initialYaw = fpv.getYaw();

      // Finger 1 touches left half (move stick)
      const leftTouch = { identifier: 1, clientX: 80, clientY: 600 };
      fakeDom.dispatch('touchstart', {
        touches: [leftTouch],
        changedTouches: [leftTouch],
        cancelable: true,
        preventDefault: vi.fn(),
      });
      expect(fpv.isTouchMoving()).toBe(true);
      expect(fpv.isTouchLooking()).toBe(false);

      // Finger 2 touches right half (look swipe) while Finger 1 stays down
      const rightTouch = { identifier: 2, clientX: 300, clientY: 500 };
      fakeDom.dispatch('touchstart', {
        touches: [leftTouch, rightTouch],
        changedTouches: [rightTouch],
        cancelable: true,
        preventDefault: vi.fn(),
      });
      expect(fpv.isTouchMoving()).toBe(true);
      expect(fpv.isTouchLooking()).toBe(true);

      // Move both thumbs simultaneously
      const leftMoved = { identifier: 1, clientX: 80, clientY: 550 }; // forward
      const rightMoved = { identifier: 2, clientX: 350, clientY: 500 }; // turn right
      const preventDefault = vi.fn();
      fakeWindow.dispatch('touchmove', {
        touches: [leftMoved, rightMoved],
        changedTouches: [leftMoved, rightMoved],
        cancelable: true,
        preventDefault,
      });

      fpv.update(0.05, mockSpace);

      // Must have walked AND turned without pinch-zoom hijacking FOV
      expect(preventDefault).toHaveBeenCalled();
      expect(fpv.getTargetFov()).toBe(initialFov);
      expect(fpv.getYaw()).not.toBe(initialYaw);
      expect(Math.hypot(fpv.getVelocity().x, fpv.getVelocity().z)).toBeGreaterThan(0.5);

      fpv.dispose();
    });

    it('pinch-zooms when two fingers are in the look zone (or externalTouchMoveOnly=true)', () => {
      const fpv = new FPVController(camera, fakeDom as unknown as HTMLElement);
      fpv.setExternalTouchMoveOnly(true);
      const initialFov = fpv.getTargetFov();

      const t1 = { identifier: 1, clientX: 100, clientY: 400 };
      const t2 = { identifier: 2, clientX: 200, clientY: 400 };
      const startPrevent = vi.fn();
      fakeDom.dispatch('touchstart', {
        touches: [t1, t2],
        changedTouches: [t1, t2],
        cancelable: true,
        preventDefault: startPrevent,
      });
      expect(startPrevent).toHaveBeenCalled();
      expect(fpv.isTouchLooking()).toBe(true);

      // Spread fingers apart -> zoom in (FOV decreases)
      const t1Far = { identifier: 1, clientX: 60, clientY: 400 };
      const t2Far = { identifier: 2, clientX: 240, clientY: 400 };
      const movePrevent = vi.fn();
      fakeWindow.dispatch('touchmove', {
        touches: [t1Far, t2Far],
        changedTouches: [t1Far, t2Far],
        cancelable: true,
        preventDefault: movePrevent,
      });
      expect(movePrevent).toHaveBeenCalled();
      expect(fpv.getTargetFov()).toBeLessThan(initialFov);

      // Release one finger -> cleanly ends pinch and hands off remaining finger without jumping
      fakeWindow.dispatch('touchend', {
        touches: [t2Far],
        changedTouches: [t1Far],
      });
      expect(fpv.isTouchLooking()).toBe(true);

      // Release second finger -> no longer touching
      fakeWindow.dispatch('touchend', {
        touches: [],
        changedTouches: [t2Far],
      });
      expect(fpv.isTouchLooking()).toBe(false);

      fpv.dispose();
    });

    it('supports external setTouchMoveVector, setTouchSprint, and clearTouchState', () => {
      const fpv = new FPVController(camera, fakeDom as unknown as HTMLElement);

      fpv.setTouchMoveVector(0, 1);
      expect(fpv.isTouchMoving()).toBe(true);
      fpv.update(0.1, mockSpace);
      const walkSpeedSample = Math.hypot(fpv.getVelocity().x, fpv.getVelocity().z);
      expect(walkSpeedSample).toBeGreaterThan(0);

      fpv.setTouchSprint(true);
      for (let i = 0; i < 15; i++) {
        fpv.update(0.05, mockSpace);
      }
      const sprintSpeedSample = Math.hypot(fpv.getVelocity().x, fpv.getVelocity().z);
      expect(sprintSpeedSample).toBeGreaterThan(fpv.walkSpeed);

      fpv.clearTouchState();
      expect(fpv.isTouchMoving()).toBe(false);
      expect(fpv.isTouchLooking()).toBe(false);

      fpv.dispose();
    });

    it('ignores synthetic mousedown ghost events right after touchstart', () => {
      const fpv = new FPVController(camera, fakeDom as unknown as HTMLElement);
      const touch = { identifier: 1, clientX: 300, clientY: 400 };
      fakeDom.dispatch('touchstart', {
        touches: [touch],
        changedTouches: [touch],
        cancelable: true,
        preventDefault: vi.fn(),
      });

      // Mobile browser emits synthetic mousedown immediately after touch
      fakeDom.dispatch('mousedown', { button: 0, clientX: 300, clientY: 400 });
      expect(fpv.isDraggingLook()).toBe(false);

      fpv.dispose();
    });

    it('isolates external joystick touch in e.touches from canvas look/pinch via targetTouches', () => {
      const fpv = new FPVController(camera, fakeDom as unknown as HTMLElement);
      fpv.setExternalTouchMoveOnly(true);
      const initialFov = fpv.getTargetFov();
      const initialYaw = fpv.getYaw();

      // Finger 1 is on external <MobileTouchControls /> joystick (not in canvas targetTouches)
      const joystickTouch = { identifier: 10, clientX: 60, clientY: 700 };
      // Finger 2 touches canvas to look
      const lookTouch = { identifier: 11, clientX: 300, clientY: 400 };
      fakeDom.dispatch('touchstart', {
        touches: [joystickTouch, lookTouch],
        targetTouches: [lookTouch],
        changedTouches: [lookTouch],
        cancelable: true,
        preventDefault: vi.fn(),
      });

      expect(fpv.isTouchLooking()).toBe(true);
      const lookMoved = { identifier: 11, clientX: 340, clientY: 400 };
      fakeWindow.dispatch('touchmove', {
        touches: [joystickTouch, lookMoved],
        changedTouches: [lookMoved],
        cancelable: true,
        preventDefault: vi.fn(),
      });
      expect(fpv.getYaw()).not.toBe(initialYaw);
      expect(fpv.getTargetFov()).toBe(initialFov);

      // Finger 3 also touches canvas -> pinch tracks identifiers 11 & 12, ignoring joystickTouch 10
      const pinchTouch2 = { identifier: 12, clientX: 240, clientY: 400 };
      fakeDom.dispatch('touchstart', {
        touches: [joystickTouch, lookMoved, pinchTouch2],
        targetTouches: [lookMoved, pinchTouch2],
        changedTouches: [pinchTouch2],
        cancelable: true,
        preventDefault: vi.fn(),
      });

      const lookSpread = { identifier: 11, clientX: 380, clientY: 400 };
      const pinchSpread = { identifier: 12, clientX: 200, clientY: 400 };
      fakeWindow.dispatch('touchmove', {
        touches: [joystickTouch, lookSpread, pinchSpread],
        changedTouches: [lookSpread, pinchSpread],
        cancelable: true,
        preventDefault: vi.fn(),
      });
      expect(fpv.getTargetFov()).toBeLessThan(initialFov);

      fpv.dispose();
    });
  });

  describe('MobileTouchControls computeJoystickVector math', () => {
    it('enforces 12% deadzone, smooth rescaling, and >85% outer sprint ring', () => {
      // Inside 12% deadzone (5 / 50 = 0.10 <= 0.12)
      const dead = computeJoystickVector(3, -4, 50);
      expect(dead.right).toBe(0);
      expect(dead.forward).toBe(0);
      expect(dead.sprint).toBe(false);

      // Mid-ring walk (30 / 50 = 0.60, not sprinting)
      const walk = computeJoystickVector(0, -30, 50);
      expect(walk.right).toBeCloseTo(0, 5);
      expect(walk.forward).toBeGreaterThan(0.5);
      expect(walk.forward).toBeLessThan(0.7);
      expect(walk.sprint).toBe(false);

      // Outer >85% ring engages sprint and clamps knob to maxRadius
      const sprint = computeJoystickVector(60, 0, 50);
      expect(sprint.right).toBeCloseTo(1, 5);
      expect(sprint.forward).toBeCloseTo(0, 5);
      expect(sprint.knobX).toBeCloseTo(50, 5);
      expect(sprint.sprint).toBe(true);
    });
  });

  describe('AvatarManager touch movement in third-person Spirit Room', () => {
    it('moves, sprints, jumps, double-tap flies, cancels petAutoWander, and ascends/descends via touch API', () => {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
      const mockSpace = createMockSpace(0);
      const camCtrl = new CameraController(camera, null, { initialMode: 'third_person' });
      const avatarMgr = new AvatarManager(scene, camera, mockSpace, camCtrl, null);
      const snapshot: RoomStateSnapshot = {
        roomCode: 'MOB01',
        spaceSlug: 'test-space',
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
        vibeMetrics: { vibeScore: 10, totalBoops: 0, totalCombos: 0 },
        players: [
          {
            id: 'local_1',
            name: 'Spirit',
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
      avatarMgr.syncSnapshot(snapshot, 'local_1');
      avatarMgr.setPetAutoWander(true);
      expect(avatarMgr.isPetAutoWander()).toBe(true);

      const initialPos = avatarMgr.getLocalPlayerPosition()!.clone();
      avatarMgr.setTouchMoveVector(0, 1);
      avatarMgr.setTouchSprint(true);
      for (let i = 0; i < 10; i++) {
        avatarMgr.update(0.05, i * 0.05, { skipProjection: true });
      }

      expect(avatarMgr.isPetAutoWander()).toBe(false);
      const movedPos = avatarMgr.getLocalPlayerPosition()!;
      expect(movedPos.distanceTo(initialPos)).toBeGreaterThan(1.0);

      // Land first (petAutoWander auto-enables flight), then jump via single touch tap
      if (avatarMgr.isFlyingNow()) {
        avatarMgr.triggerTouchFlightToggle();
      }
      expect(avatarMgr.isFlyingNow()).toBe(false);
      // Settle to ground
      for (let i = 0; i < 30; i++) {
        avatarMgr.update(0.05, 0.5 + i * 0.05, { skipProjection: true });
      }
      avatarMgr.setTouchMoveVector(0, 0);
      avatarMgr.triggerTouchJump();
      avatarMgr.update(0.05, 2.5, { skipProjection: true });
      expect(avatarMgr.getLocalPlayerPosition()!.y).toBeGreaterThan(0.1);

      // Toggle flight and ascend via touch vertical hold
      avatarMgr.triggerTouchFlightToggle();
      expect(avatarMgr.isFlyingNow()).toBe(true);
      avatarMgr.setTouchVertical(1);
      const preAscendY = avatarMgr.getLocalPlayerPosition()!.y;
      for (let i = 0; i < 10; i++) {
        avatarMgr.update(0.05, 3.0 + i * 0.05, { skipProjection: true });
      }
      expect(avatarMgr.getLocalPlayerPosition()!.y).toBeGreaterThan(preAscendY + 1.0);

      avatarMgr.dispose();
      camCtrl.dispose();
    });
  });

  describe('QualityPreset mobile / iPadOS / deviceMemory detection', () => {
    it('detects iPadOS 13+ (Macintosh UA + maxTouchPoints > 1) as mobile/tablet', () => {
      vi.stubGlobal('navigator', {
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
        maxTouchPoints: 5,
        hardwareConcurrency: 8,
        deviceMemory: 8,
      });

      expect(isMobileOrTabletDevice()).toBe(true);
      expect(detectDefaultQualityTier()).toBe('medium');
    });

    it('detects low-memory mobile devices (deviceMemory <= 4) as low tier', () => {
      vi.stubGlobal('navigator', {
        userAgent:
          'Mozilla/5.0 (Linux; Android 13; Pixel 6a) AppleWebKit/537.36 Mobile Safari/537.36',
        maxTouchPoints: 5,
        hardwareConcurrency: 8,
        deviceMemory: 4,
      });

      expect(isMobileOrTabletDevice()).toBe(true);
      expect(detectDefaultQualityTier()).toBe('low');
    });

    it('returns high tier on capable desktop browsers', () => {
      vi.stubGlobal('navigator', {
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
        maxTouchPoints: 0,
        hardwareConcurrency: 12,
        deviceMemory: 16,
      });

      expect(isMobileOrTabletDevice()).toBe(false);
      expect(detectDefaultQualityTier()).toBe('high');
    });
  });

  describe('SpaceEngine mobile DPR cap & touch facade', () => {
    it('caps DPR to <= 1.5 on mobile devices with high Retina DPR', () => {
      vi.stubGlobal('navigator', {
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
        maxTouchPoints: 5,
        hardwareConcurrency: 6,
      });
      vi.stubGlobal('window', {
        devicePixelRatio: 3.0,
        innerWidth: 390,
        innerHeight: 844,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      });

      const mockRenderer = {
        domElement: { style: {}, addEventListener: vi.fn(), removeEventListener: vi.fn() },
        setSize: vi.fn(),
        setPixelRatio: vi.fn(),
        getPixelRatio: () => 1.5,
        render: vi.fn(),
        dispose: vi.fn(),
        renderLists: { dispose: vi.fn() },
        forceContextLoss: vi.fn(),
      } as unknown as THREE.WebGLRenderer;

      const mockContainer = {
        clientWidth: 390,
        clientHeight: 844,
        appendChild: vi.fn(),
      } as unknown as HTMLElement;

      const engine = new SpaceEngine(mockContainer, { renderer: mockRenderer });
      expect(engine.getQualityTier()).toBe('medium');
      expect(mockRenderer.setPixelRatio).toHaveBeenCalledWith(1.5);

      const camCtrl = new CameraController(engine.getCamera(), null);
      engine.cameraController = camCtrl;
      engine.setExternalTouchMoveOnly(true);
      engine.setTouchMoveVector(0.5, 0.8, true);
      expect(camCtrl.getFPVController().isTouchMoving()).toBe(true);

      engine.setTouchVertical(1);
      expect(camCtrl.getFPVController().getVerticalDirection()).toBe(1);

      engine.dispose();
      camCtrl.dispose();
    });
  });

  describe('AudioManager iOS Safari interrupted AudioContext recovery', () => {
    it('treats interrupted state as suspended and resumes on touchend + resume()', async () => {
      const fakeWin = new FakeEventTarget();
      const fakeDoc = Object.assign(new FakeEventTarget(), { hidden: false });
      vi.stubGlobal('window', fakeWin);
      vi.stubGlobal('document', fakeDoc);

      const mockCtx: any = {
        state: 'interrupted',
        currentTime: 0,
        destination: {},
        createGain: () => ({
          gain: { value: 1, setValueAtTime: vi.fn(), setTargetAtTime: vi.fn() },
          connect: vi.fn(),
          disconnect: vi.fn(),
        }),
        createAnalyser: () => ({
          fftSize: 64,
          smoothingTimeConstant: 0.8,
          frequencyBinCount: 32,
          connect: vi.fn(),
          disconnect: vi.fn(),
          getByteFrequencyData: vi.fn(),
        }),
        resume: vi.fn().mockImplementation(async () => {
          mockCtx.state = 'running';
        }),
        close: vi.fn().mockResolvedValue(undefined),
      };

      const mgr = new AudioManager(mockCtx as AudioContext);
      expect(mgr.isSuspended()).toBe(true);

      // Simulate touchend unlock on iOS Safari
      fakeWin.dispatch('touchend', {});
      await Promise.resolve();

      expect(mockCtx.resume).toHaveBeenCalledTimes(1);
      expect(mgr.isSuspended()).toBe(false);

      // Simulate iOS backgrounding -> interrupted -> returning to foreground
      mockCtx.state = 'interrupted';
      expect(mgr.isSuspended()).toBe(true);
      fakeDoc.hidden = false;
      fakeDoc.dispatch('visibilitychange', {});
      await Promise.resolve();

      expect(mockCtx.resume).toHaveBeenCalledTimes(2);
      expect(mgr.isSuspended()).toBe(false);

      mgr.dispose();
    });
  });
});
