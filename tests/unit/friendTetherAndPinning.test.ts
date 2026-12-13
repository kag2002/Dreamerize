import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { partitionCrowdByDistance } from '../../src/client/scene/avatars/InstancedCrowdRenderer';
import {
  FriendTetherSystem,
  TETHER_FAR_LABEL_DIST_M,
} from '../../src/client/scene/avatars/FriendTetherSystem';
import type { SpiritPlayerState } from '../../src/shared/types/multiplayer';

function makePlayer(id: string, name: string, x: number, z: number, studying = false): SpiritPlayerState {
  return {
    id,
    name,
    role: 'member',
    characterId: 'cat',
    isBot: false,
    pos: [x, 0, z],
    vel: [0, 0],
    facing: 1,
    animState: 'idle',
    locomotion: 'walk',
    studying,
    accessories: { hat: 'none', glasses: 'none', prop: 'none' },
    powerUp: null,
    activeEmote: null,
    activeChat: null,
    activeInteraction: null,
    pendingContagion: null,
    combineForm: null,
    combinePartnerId: null,
    lastBoopAt: 0,
    lastActiveAt: 1000,
  };
}

describe('Friend Hero Pinning & Squad Tether System', () => {
  it('pins friends/squadmates into full 3D Hero Tier even when 500m away in a 1,000-user room', () => {
    const players: SpiritPlayerState[] = [makePlayer('local', 'Me', 0, 0, true)];
    for (let i = 1; i <= 997; i++) {
      players.push(makePlayer(`stranger_${i}`, `Stranger_${i}`, i * 0.4, 0, true));
    }
    players.push(makePlayer('friend_1', 'Minh', 450, 120, true));
    players.push(makePlayer('friend_2', 'Linh', -500, 80, false));

    const pinned = new Set(['friend_1', 'Linh']);
    const { heroPlayers, crowdPlayers } = partitionCrowdByDistance(
      players,
      'local',
      0,
      0,
      32,
      pinned,
    );

    expect(heroPlayers.length).toBe(33); // local + 2 pinned friends + 30 closest strangers
    expect(heroPlayers.some((p) => p.id === 'friend_1')).toBe(true);
    expect(heroPlayers.some((p) => p.id === 'friend_2')).toBe(true);
    expect(heroPlayers.length + crowdPlayers.length).toBe(1000);
  });

  it('draws curved tethers for a whole squad and projects far-distance name labels (> 18m)', () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
    camera.position.set(0, 5, 10);
    camera.lookAt(0, 2, -50);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();

    const tether = new FriendTetherSystem(scene);
    const localPos = new THREE.Vector3(0, 0, 0);
    const squad = [
      makePlayer('f1', 'Minh', 0, -5, false), // 5m (near -> no far label)
      makePlayer('f2', 'Linh', 0, -64, true), // 64m (far -> shows label on thread!)
      makePlayer('f3', 'Nam', 15, -90, false), // ~91m (far -> shows label on thread!)
    ];

    // Disabled by default
    expect(tether.isEnabled()).toBe(false);
    expect(tether.update(localPos, squad, camera, 1280, 720, 1000)).toHaveLength(0);
    expect(tether.getActiveTetherCount()).toBe(0);

    // Enable squad tether
    tether.setEnabled(true);
    const labels = tether.update(localPos, squad, camera, 1280, 720, 1000);
    expect(tether.getActiveTetherCount()).toBe(3);
    expect(labels).toHaveLength(2);
    expect(labels[0].name).toBe('Linh');
    expect(labels[0].distanceMeters).toBeGreaterThanOrEqual(TETHER_FAR_LABEL_DIST_M);
    expect(labels[0].isStudying).toBe(true);
    expect(labels[1].name).toBe('Nam');

    tether.dispose();
    expect(scene.children.length).toBe(0);
  });
});
