import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PIXEL_CHARACTERS } from '../../src/shared/data/pixelCharacters';
import { SPIRIT_INTERACTIONS } from '../../src/shared/data/spiritInteractions';
import { ROOM_DICTIONARY } from '../../src/shared/i18n/roomI18n';
import {
  MAX_ROOM_CODE_LEN,
  MAX_SPAWN_COORD,
  RoomManager,
  isValidSpaceSlug,
  normalizeRoomCode,
  stripDisguisingUnicode,
} from '../../src/server/realtime/RoomManager';
import { RoomClient } from '../../src/client/network/RoomClient';
import { formatWsDiagnostic, resolveClientIp } from '../../src/server/realtime/wsServer';
import {
  BOOP_COOLDOWN_MS,
  MICRO_EVENT_INTERVAL_MS,
  POWERUP_DURATION_MS,
  RoomSimulation,
  STICKER_TTL_MS,
  computeAudioProximityGain,
  computeProximityFactor,
} from '../../src/shared/simulation/RoomSimulation';
import { ACCESSORY_OPTIONS, LocomotionModeSchema, StickerIdSchema } from '../../src/shared/types/multiplayer';

describe('RoomSimulation', () => {
  it('computes proximity visual and audio falloff factors accurately', () => {
    expect(computeProximityFactor(0)).toBe(1.0);
    expect(computeProximityFactor(8)).toBe(1.0);
    const midVisual = computeProximityFactor(16);
    expect(midVisual).toBeGreaterThan(0.22);
    expect(midVisual).toBeLessThan(1.0);
    expect(computeProximityFactor(24)).toBeCloseTo(0.22, 5);
    expect(computeProximityFactor(30)).toBe(0.15);

    expect(computeAudioProximityGain(0)).toBe(1.0);
    expect(computeAudioProximityGain(4)).toBe(1.0);
    const midAudio = computeAudioProximityGain(14);
    expect(midAudio).toBeGreaterThan(0.0);
    expect(midAudio).toBeLessThan(1.0);
    expect(computeAudioProximityGain(24)).toBe(0.0);
    expect(computeAudioProximityGain(40)).toBe(0.0);
  });

  it('detects circle-circle boop collision with spatial hash, knockback, and 1.5s pair cooldown', () => {
    let now = 10_000;
    const sim = new RoomSimulation({
      roomCode: 'MEO482',
      spaceSlug: 'breezy-meadow',
      isPublic: false,
      nowMs: now,
    });

    const a = sim.addPlayer({ id: 'p1', name: 'Cat', characterId: 'meo-huh', pos: [0, 0, 0], nowMs: now });
    const b = sim.addPlayer({ id: 'p2', name: 'Duck', characterId: 'vit-cam-dao', pos: [1.0, 0, 0], nowMs: now });

    const events1 = sim.step(0.05, now);
    expect(events1.some((e) => e.type === 'boop')).toBe(true);
    expect(sim.vibeMetrics.totalBoops).toBe(1);
    expect(a.animState).toBe('boop');
    expect(b.animState).toBe('boop');
    // Elastic separation + knockback pushes them apart
    expect(Math.hypot(b.pos[0] - a.pos[0], b.pos[2] - a.pos[2])).toBeGreaterThan(1.8);

    // Move them back close together within 1.5s cooldown -> should separate without incrementing boops
    now += 500;
    sim.applyMoveInput('p1', [0, 0, 0], [0, 0], 1, 'idle', now);
    sim.applyMoveInput('p2', [0.8, 0, 0], [0, 0], -1, 'idle', now);
    const events2 = sim.step(0.05, now);
    expect(events2.some((e) => e.type === 'boop')).toBe(false);
    expect(sim.vibeMetrics.totalBoops).toBe(1);

    // Move close again after 1.5s cooldown expires -> should boop again
    now += BOOP_COOLDOWN_MS + 50;
    sim.applyMoveInput('p1', [0, 0, 0], [0, 0], 1, 'idle', now);
    sim.applyMoveInput('p2', [0.8, 0, 0], [0, 0], -1, 'idle', now);
    const events3 = sim.step(0.05, now);
    expect(events3.some((e) => e.type === 'boop')).toBe(true);
    expect(sim.vibeMetrics.totalBoops).toBe(2);
  });

  it('propagates Domino contagion within 6.5m and cancels on decline or movement vel > 0.4', () => {
    let now = 20_000;
    const sim = new RoomSimulation({
      roomCode: 'MEO483',
      spaceSlug: 'breezy-meadow',
      isPublic: false,
      nowMs: now,
    });

    sim.addPlayer({ id: 'src', name: 'Source', characterId: 'meo-bongo', pos: [0, 0, 0], nowMs: now });
    const nearStay = sim.addPlayer({ id: 'near1', name: 'NearStay', characterId: 'capybara-chill', pos: [4, 0, 0], nowMs: now });
    const nearMove = sim.addPlayer({ id: 'near2', name: 'NearMove', characterId: 'cheems-buff', pos: [0, 0, 5], nowMs: now });
    const nearDecline = sim.addPlayer({ id: 'near3', name: 'NearDecline', characterId: 'meo-huh', pos: [-5, 0, 0], nowMs: now });
    const far = sim.addPlayer({ id: 'far', name: 'FarAway', characterId: 'tieu-ky-lan', pos: [12, 0, 0], nowMs: now });

    sim.sendEmote('src', 'zzz', false, now);

    expect(nearStay.pendingContagion?.emoteId).toBe('zzz');
    expect(nearMove.pendingContagion?.emoteId).toBe('zzz');
    expect(nearDecline.pendingContagion?.emoteId).toBe('zzz');
    expect(far.pendingContagion).toBeNull();

    // Decline contagion on near3
    sim.declineContagion('near3', now + 100);
    expect(nearDecline.pendingContagion).toBeNull();

    // Move near2 with speed > 0.4
    sim.applyMoveInput('near2', [0, 0, 5.5], [0, 1.5], 1, 'walk', now + 200);
    expect(nearMove.pendingContagion).toBeNull();

    // Step past 650ms trigger delay
    now += 700;
    const events = sim.step(0.05, now);
    const dominoEvents = events.filter((e) => e.type === 'domino');
    expect(dominoEvents).toHaveLength(1);
    expect(dominoEvents[0]).toMatchObject({
      type: 'domino',
      sourceId: 'src',
      targetId: 'near1',
      emoteId: 'zzz',
    });
    expect(nearStay.activeEmote?.id).toBe('zzz');
    expect(nearStay.animState).toBe('contagion');
    expect(nearMove.activeEmote).toBeNull();
    expect(nearDecline.activeEmote).toBeNull();
    expect(far.activeEmote).toBeNull();
  });

  it('triggers 5-player 3000ms sliding window combo with 8s cooldown', () => {
    let now = 30_000;
    const sim = new RoomSimulation({
      roomCode: 'MEO484',
      spaceSlug: 'breezy-meadow',
      isPublic: false,
      nowMs: now,
    });

    for (let i = 1; i <= 5; i++) {
      sim.addPlayer({ id: `p${i}`, name: `P${i}`, characterId: 'meo-huh', pos: [i * 3, 0, 0], nowMs: now });
    }

    // 4 players say 'chốt' (deal keyword) -> should NOT trigger yet
    sim.sendChat('p1', 'Chốt đơn!', now);
    sim.sendChat('p2', 'deal', now + 300);
    sim.sendChat('p3', 'ship it', now + 600);
    sim.sendChat('p4', 'chot', now + 900);
    let events = sim.step(0.05, now + 1000);
    expect(events.some((e) => e.type === 'map_combo')).toBe(false);

    // 5th player joins within 3000ms -> triggers combo!
    sim.sendChat('p5', 'DEAL!', now + 1200);
    events = sim.step(0.05, now + 1250);
    const combo = events.find((e) => e.type === 'map_combo');
    expect(combo).toBeDefined();
    expect(combo).toMatchObject({
      type: 'map_combo',
      comboKey: 'deal',
      participantCount: 5,
    });
    expect(sim.vibeMetrics.totalCombos).toBe(1);
    expect(sim.vibeMetrics.vibeScore).toBeGreaterThanOrEqual(50);

    // Cooldown prevents immediate re-trigger within 8s
    for (let i = 1; i <= 5; i++) {
      sim.sendEmote(`p${i}`, 'heart', false, now + 2000);
    }
    const cdEvents = sim.step(0.05, now + 2050);
    expect(cdEvents.some((e) => e.type === 'map_combo')).toBe(false);
  });

  it('enforces max 5 stickers per owner and 30s sticker expiration', () => {
    let now = 40_000;
    const sim = new RoomSimulation({
      roomCode: 'MEO485',
      spaceSlug: 'breezy-meadow',
      isPublic: false,
      nowMs: now,
    });

    sim.addPlayer({ id: 'p1', name: 'StickerFan', characterId: 'meo-huh', nowMs: now });

    for (let i = 0; i < 6; i++) {
      sim.placeSticker('p1', 'bonk', [i, 0, 0], now + i * 100);
    }
    expect(sim.stickers).toHaveLength(5);
    expect(sim.stickers[0].pos[0]).toBe(1);

    sim.step(0.05, now + STICKER_TTL_MS + 1000);
    expect(sim.stickers).toHaveLength(0);
  });

  it('handles micro-event movement, capture, 20s power-up buff, and 15-min auto-spawn', () => {
    let now = 50_000;
    const sim = new RoomSimulation({
      roomCode: 'MEO486',
      spaceSlug: 'breezy-meadow',
      isPublic: false,
      nowMs: now,
    });

    const p1 = sim.addPlayer({ id: 'p1', name: 'Runner', characterId: 'tieu-thanh-long', pos: [10, 0, 10], nowMs: now });
    const mev = sim.spawnMicroEvent('mystery_box', now);
    expect(mev.reward).toBe('giant');

    // Step movement without capture
    const startX = mev.pos[0];
    sim.step(0.2, now + 200);
    expect(sim.microEvent).not.toBeNull();
    expect(sim.microEvent!.pos[0]).not.toBe(startX);

    // Move player within 2.2m to claim
    sim.applyMoveInput('p1', [sim.microEvent!.pos[0] + 0.5, 0, sim.microEvent!.pos[2]], [0, 0], 1, 'idle', now + 250);
    const claimEvents = sim.step(0.05, now + 300);
    expect(sim.microEvent).toBeNull();
    expect(claimEvents.some((e) => e.type === 'micro_event_claim' && e.reward === 'giant')).toBe(true);
    expect(p1.powerUp?.type).toBe('giant');

    // Power-up expires after 20s
    sim.step(0.05, now + 300 + POWERUP_DURATION_MS + 10);
    expect(p1.powerUp).toBeNull();

    // Auto-spawns after 15 minutes
    sim.step(0.05, now + MICRO_EVENT_INTERVAL_MS + 1000);
    expect(sim.microEvent).not.toBeNull();
  });

  it('computes spatial voting zones and chat quick votes', () => {
    const now = 60_000;
    const sim = new RoomSimulation({
      roomCode: 'MEO487',
      spaceSlug: 'breezy-meadow',
      isPublic: false,
      nowMs: now,
    });

    sim.addPlayer({ id: 'a1', name: 'Agree1', characterId: 'meo-huh', pos: [-3, 0, 0], nowMs: now });
    sim.addPlayer({ id: 'a2', name: 'Agree2', characterId: 'meo-bongo', pos: [-5, 0, 2], nowMs: now });
    sim.addPlayer({ id: 'd1', name: 'Disagree1', characterId: 'vit-cam-dao', pos: [4, 0, 0], nowMs: now });
    sim.addPlayer({ id: 'out', name: 'Outside', characterId: 'capybara-chill', pos: [15, 0, 0], nowMs: now });

    sim.toggleVotingZone(true, [0, 0, 0]);
    sim.step(0.05, now + 50);

    expect(sim.votingZone.agreeCount).toBe(2);
    expect(sim.votingZone.disagreeCount).toBe(1);

    sim.sendChat('a1', '+1 đồng ý', now + 100);
    sim.sendChat('d1', '-1 phản đối', now + 200);
    expect(sim.votingZone.quickVoteAgree).toBe(1);
    expect(sim.votingZone.quickVoteDisagree).toBe(1);
  });

  it('supports SCAMPER modes: combine morph, silent mode TTL, role swap, magnify emotes, and bot simulator', () => {
    let now = 70_000;
    const sim = new RoomSimulation({
      roomCode: 'MEO488',
      spaceSlug: 'breezy-meadow',
      isPublic: false,
      nowMs: now,
    });

    const p1 = sim.addPlayer({ id: 'p1', name: 'Host', role: 'host', characterId: 'meo-huh', pos: [0, 0, 0], nowMs: now });
    const p2 = sim.addPlayer({ id: 'p2', name: 'Intern', role: 'intern', characterId: 'vit-cam-dao', pos: [3, 0, 0], nowMs: now });

    // Silent mode shortens chat bubble TTL to 2800ms
    sim.toggleSilentMode(true);
    sim.toggleRoleSwap(true);
    sim.toggleMagnifyEmotes(true);
    expect(sim.silentMode).toBe(true);
    expect(sim.roleSwapMode).toBe(true);
    expect(sim.magnifyEmotes).toBe(true);

    sim.sendChat('p1', 'quiet note', now);
    sim.sendEmote('p1', 'laugh', false, now);
    expect(p1.activeEmote?.magnified).toBe(true);

    sim.step(0.05, now + 2900);
    expect(p1.activeChat).toBeNull();

    // Combine morph between human players
    const offer = sim.offerCombine('p1', undefined, 'knight-duck', now + 3000);
    expect(offer).not.toBeNull();
    expect(offer?.toId).toBe('p2');
    expect(sim.combineOffers).toHaveLength(1);

    const accepted = sim.acceptCombine('p2', offer!.id, now + 3100);
    expect(accepted).toBe(true);
    expect(p1.combinedForm).toBe('knight-duck');
    expect(p2.combinedForm).toBe('knight-duck');
    expect(p1.combinedWithId).toBe('p2');
    const combineEvents = sim.step(0.05, now + 3150);
    expect(combineEvents.some((e) => e.type === 'combine_accepted')).toBe(true);

    // Bot simulator
    const bots = sim.spawnBots(5, now + 4000);
    expect(bots).toHaveLength(5);
    expect(sim.players.size).toBe(7);

    // Offer combine to a bot auto-accepts immediately
    const botOffer = sim.offerCombine('p1', bots[0].id, 'dragon-lord', now + 4100);
    expect(botOffer).not.toBeNull();
    expect(p1.combinedForm).toBe('dragon-lord');
    expect(bots[0].combinedForm).toBe('dragon-lord');

    // Trigger bot domino & bot combo
    expect(sim.triggerBotDomino(now + 4200)).toBe(true);
    const dominoStep = sim.step(0.05, now + 4900);
    expect(dominoStep.some((e) => e.type === 'domino')).toBe(true);

    expect(sim.triggerBotCombo(now + 14_000)).toBe(true);
    const comboStep = sim.step(0.05, now + 14_050);
    expect(comboStep.some((e) => e.type === 'map_combo')).toBe(true);

    sim.clearBots();
    expect(sim.players.size).toBe(2);
  });

  it('executes pure simulation interactions (solo, high-five pairing, bonk-tap knockback, expiration)', () => {
    let now = 80_000;
    const sim = new RoomSimulation({
      roomCode: 'INT001',
      spaceSlug: 'breezy-meadow',
      isPublic: false,
      nowMs: now,
    });

    const p1 = sim.addPlayer({ id: 'p1', name: 'Pepe', characterId: 'pepe-sadge', pos: [0, 0, 0], nowMs: now });
    const p2 = sim.addPlayer({ id: 'p2', name: 'Doge', characterId: 'doge-classic', pos: [2.5, 0, 0], nowMs: now });

    // Social high-five pairs within 4.5m
    sim.triggerInteraction('p1', 'high-five', now);
    expect(p1.activeInteraction?.id).toBe('high-five');
    expect(p1.activeInteraction?.partnerId).toBe('p2');
    expect(p2.activeInteraction?.id).toBe('high-five');
    expect(p2.activeInteraction?.partnerId).toBe('p1');

    const events1 = sim.step(0.05, now + 50);
    expect(events1.some((e) => e.type === 'interaction' && e.interactionId === 'high-five')).toBe(true);

    // Bonk-tap knocks p2 back and sets 'bonk' emote
    now += 2000;
    sim.triggerInteraction('p1', 'bonk-tap', now);
    expect(p2.activeEmote?.id).toBe('bonk');
    expect(p2.animState).toBe('boop');
    const prevX = p2.pos[0];
    sim.step(0.15, now + 150);
    expect(p2.pos[0]).toBeGreaterThan(prevX);

    // Interaction expires cleanly after duration
    sim.step(0.05, now + 3000);
    expect(p1.activeInteraction).toBeNull();

    // Batch 2 social gg-salute & playful ghost-boo
    now += 4000;
    sim.triggerInteraction('p1', 'gg-salute', now);
    expect(p1.activeEmote?.id).toBe('gg');
    expect(p2.activeEmote?.id).toBe('gg');

    now += 3000;
    sim.triggerInteraction('p1', 'ghost-boo', now);
    expect(p2.animState).toBe('boop');
    expect(p2.activeEmote?.id).toBe('question');

    // Batch 3 social pizza-party & crown-bow
    now += 3000;
    sim.triggerInteraction('p1', 'pizza-party', now);
    expect(p1.activeEmote?.id).toBe('pizza');
    expect(p2.activeEmote?.id).toBe('pizza');

    now += 3000;
    sim.triggerInteraction('p1', 'crown-bow', now);
    expect(p1.activeEmote?.id).toBe('crown');
    expect(p2.activeEmote?.id).toBe('crown');

    // Batch 4 social party-popper & solo deal-shades
    now += 3000;
    sim.triggerInteraction('p1', 'party-popper', now);
    expect(p1.activeEmote?.id).toBe('confetti');
    expect(p2.activeEmote?.id).toBe('confetti');

    now += 3000;
    sim.triggerInteraction('p1', 'deal-shades', now);
    expect(p1.activeEmote?.id).toBe('shades');

    // Batch 5 final milestone: fist-bump pairing & bongo-jam social
    now += 3000;
    sim.triggerInteraction('p1', 'fist-bump', now);
    expect(p1.activeInteraction?.id).toBe('fist-bump');
    expect(p1.activeInteraction?.partnerId).toBe('p2');
    expect(p2.activeInteraction?.id).toBe('fist-bump');

    now += 3000;
    sim.triggerInteraction('p1', 'bongo-jam', now);
    expect(p1.activeEmote?.id).toBe('music');
    expect(p2.activeEmote?.id).toBe('music');

    // Wave 2 Batch 5: pedro-spin social & this-is-fine zen
    now += 3000;
    sim.triggerInteraction('p1', 'pedro-spin', now);
    expect(p1.activeEmote?.id).toBe('disco');
    expect(p2.activeEmote?.id).toBe('disco');

    now += 3500;
    sim.triggerInteraction('p1', 'this-is-fine', now);
    expect(p1.activeInteraction?.id).toBe('this-is-fine');
    expect(p1.activeEmote?.id).toBe('fine_mug');

    // Wave 2 Batch 6: uiia-spin social & aqua-blush zen
    now += 4000;
    sim.triggerInteraction('p1', 'uiia-spin', now);
    expect(p1.activeEmote?.id).toBe('uiia');
    expect(p2.activeEmote?.id).toBe('uiia');

    now += 3000;
    sim.triggerInteraction('p1', 'aqua-blush', now);
    expect(p1.activeInteraction?.id).toBe('aqua-blush');
    expect(p1.activeEmote?.id).toBe('axolotl');

    // Wave 2 Batch 7: cow-boogie social & red-panda-boo startle
    now += 4000;
    sim.triggerInteraction('p1', 'cow-boogie', now);
    expect(p1.activeEmote?.id).toBe('cow_dance');
    expect(p2.activeEmote?.id).toBe('cow_dance');

    now += 3500;
    sim.triggerInteraction('p1', 'red-panda-boo', now);
    expect(p1.activeInteraction?.partnerId).toBe('p2');
    expect(p2.activeEmote?.id).toBe('panda_boo');

    // Wave 2 Batch 8: stonks-pump social & grumpy-nope startle
    now += 4000;
    sim.triggerInteraction('p1', 'stonks-pump', now);
    expect(p1.activeEmote?.id).toBe('stonks_chart');
    expect(p2.activeEmote?.id).toBe('stonks_chart');

    now += 3500;
    sim.triggerInteraction('p1', 'grumpy-nope', now);
    expect(p1.activeInteraction?.partnerId).toBe('p2');
    expect(p2.activeEmote?.id).toBe('grumpy_no');
  });

  it('maintains complete 58 spirits / 58 VFX / 50 emotes / 50 interactions, EN/VI i18n coverage, and zero Three/React imports in simulation', () => {
    expect(PIXEL_CHARACTERS).toHaveLength(58);
    expect(ACCESSORY_OPTIONS.emotes).toHaveLength(50);
    expect(ACCESSORY_OPTIONS.vfx).toHaveLength(58);
    expect(SPIRIT_INTERACTIONS).toHaveLength(50);

    // Ensure zero duplicate IDs across all 4 groups
    expect(new Set(PIXEL_CHARACTERS.map((c) => c.id)).size).toBe(58);
    expect(new Set(ACCESSORY_OPTIONS.emotes).size).toBe(50);
    expect(new Set(ACCESSORY_OPTIONS.vfx).size).toBe(58);
    expect(new Set(SPIRIT_INTERACTIONS.map((i) => i.id)).size).toBe(50);

    // Non-meme elemental/animal/mythic spirits include our 8 balanced cozy additions (>= 26)
    const memeCount = PIXEL_CHARACTERS.filter((c) => c.category === 'meme').length;
    const nonMemeCount = PIXEL_CHARACTERS.length - memeCount;
    expect(nonMemeCount).toBeGreaterThanOrEqual(26);

    for (const featuredId of ['dom-lua-be', 'khuc-go-mam', 'rai-ca-cute'] as const) {
      expect(PIXEL_CHARACTERS.some((c) => c.id === featuredId)).toBe(true);
      expect(ROOM_DICTIONARY.en.characters[featuredId].name.length).toBeGreaterThan(0);
      expect(ROOM_DICTIONARY.vi.characters[featuredId].name.length).toBeGreaterThan(0);
    }

    for (const c of PIXEL_CHARACTERS) {
      expect(ROOM_DICTIONARY.en.characters[c.id].name.length).toBeGreaterThan(0);
      expect(ROOM_DICTIONARY.vi.characters[c.id].name.length).toBeGreaterThan(0);
    }
    for (const em of ACCESSORY_OPTIONS.emotes) {
      expect(ROOM_DICTIONARY.en.options.emotes[em].length).toBeGreaterThan(0);
      expect(ROOM_DICTIONARY.vi.options.emotes[em].length).toBeGreaterThan(0);
    }
    for (const vfx of ACCESSORY_OPTIONS.vfx) {
      expect(ROOM_DICTIONARY.en.vfx[vfx].name.length).toBeGreaterThan(0);
      expect(ROOM_DICTIONARY.vi.vfx[vfx].name.length).toBeGreaterThan(0);
    }
    for (const inter of SPIRIT_INTERACTIONS) {
      expect(ROOM_DICTIONARY.en.interactions[inter.id].name.length).toBeGreaterThan(0);
      expect(ROOM_DICTIONARY.vi.interactions[inter.id].name.length).toBeGreaterThan(0);
    }

    const pureFiles = [
      path.resolve(process.cwd(), 'src/shared/simulation/RoomSimulation.ts'),
      path.resolve(process.cwd(), 'src/shared/simulation/interactionLogic.ts'),
      path.resolve(process.cwd(), 'src/shared/data/spiritInteractions.ts'),
    ];
    for (const file of pureFiles) {
      const src = fs.readFileSync(file, 'utf8');
      expect(src).not.toMatch(/from\s+['"]three['"]/);
      expect(src).not.toMatch(/from\s+['"]react['"]/);
    }
  });

  it('supports all 12 hilarious mounts & flight styles in RoomSimulation and LocomotionModeSchema', () => {
    const sim = new RoomSimulation({
      roomCode: 'MNT012',
      spaceSlug: 'breezy-meadow',
      isPublic: false,
      nowMs: 90_000,
    });
    const p1 = sim.addPlayer({ id: 'p1', name: 'Hero', characterId: 'meo-huh', nowMs: 90_000 });

    const newMounts = [
      'superman',
      'rocket-wheelchair',
      'ufo-abduct',
      'plastic-chair',
      'flying-slipper',
      'toilet-jet',
      'shopping-cart',
      'rainbow-nyan',
    ] as const;

    expect(ACCESSORY_OPTIONS.locomotion).toHaveLength(12);
    for (const mode of newMounts) {
      expect(LocomotionModeSchema.parse(mode)).toBe(mode);
      sim.setLocomotion('p1', mode);
      expect(p1.locomotion).toBe(mode);
    }
  });

  it('syncs voting zone topic & custom labels, preserves center on update, and stores sticker yaw', () => {
    const sim = new RoomSimulation({
      roomCode: 'VOT999',
      spaceSlug: 'breezy-meadow',
      isPublic: false,
      nowMs: 120_000,
    });
    sim.addPlayer({ id: 'p1', name: 'Host', characterId: 'meo-huh', nowMs: 120_000 });

    sim.toggleVotingZone(true, [2, 0, -4], {
      question: 'Hôm nay ăn gì?',
      agreeLabel: 'Phở',
      disagreeLabel: 'Bún Bò',
    });
    expect(sim.votingZone.active).toBe(true);
    expect(sim.votingZone.center).toEqual([2, 0, -4]);
    expect(sim.votingZone.question).toBe('Hôm nay ăn gì?');
    expect(sim.votingZone.agreeLabel).toBe('Phở');
    expect(sim.votingZone.disagreeLabel).toBe('Bún Bò');

    sim.sendChat('p1', '+1', 120_100);
    sim.sendChat('p1', '-1', 120_200);
    expect(sim.votingZone.quickVoteAgree).toBe(1);
    expect(sim.votingZone.quickVoteDisagree).toBe(1);

    sim.toggleVotingZone(true, undefined, {
      question: 'Chốt đơn?',
    });
    expect(sim.votingZone.center).toEqual([2, 0, -4]);
    expect(sim.votingZone.question).toBe('Chốt đơn?');
    expect(sim.votingZone.quickVoteAgree).toBe(0);
    expect(sim.votingZone.quickVoteDisagree).toBe(0);

    expect(ACCESSORY_OPTIONS.stickers).toHaveLength(10);
    for (const stickerId of ACCESSORY_OPTIONS.stickers) {
      expect(StickerIdSchema.parse(stickerId)).toBe(stickerId);
      sim.placeSticker('p1', stickerId, [1, 0, 2], 120_300, 1.25);
      const latest = sim.stickers[sim.stickers.length - 1];
      expect(latest.stickerId).toBe(stickerId);
      expect(latest.yaw).toBe(1.25);
    }
  });

  it('shields studying spirits from nearby social interactions and targeted knockback', () => {
    const sim = new RoomSimulation({
      roomCode: 'STD001',
      spaceSlug: 'breezy-meadow',
      isPublic: false,
      nowMs: 125_000,
    });
    const p1 = sim.addPlayer({ id: 'p1', name: 'Pepe', characterId: 'pepe-sadge', pos: [0, 0, 0], nowMs: 125_000 });
    const p2 = sim.addPlayer({ id: 'p2', name: 'Doge', characterId: 'doge-classic', pos: [1.0, 0, 0], nowMs: 125_000 });
    const p3 = sim.addPlayer({ id: 'p3', name: 'Cap', characterId: 'capybara-zen', pos: [1.5, 0, 0], nowMs: 125_000 });

    sim.setStudying('p2', true, 125_000);
    expect(p2.studying).toBe(true);

    // Trigger targeted knockback from p1 right next to studying p2 and awake p3
    sim.triggerInteraction('p1', 'bonk-tap', 125_100);
    expect(p2.animState).toBe('idle');
    expect(p2.boopCooldownUntil).toBe(0);
    expect(p2.activeInteraction).toBeNull();
    expect(p2.activeEmote).toBeNull();

    // Non-studying neighbor p3 is still targeted cleanly
    expect(p3.animState).toBe('boop');
    expect(p3.boopCooldownUntil).toBeGreaterThan(125_100);

    // Wait out cooldown and trigger a synced social interaction
    sim.triggerInteraction('p1', 'high-five', 128_000);
    expect(p2.activeInteraction).toBeNull();
    expect(p1.activeInteraction?.id).toBe('high-five');
    expect(p1.activeInteraction?.partnerId).toBe('p3');
    expect(p3.activeInteraction?.partnerId).toBe('p1');
  });

  it('prevents boop collisions, social interactions, contagion, combine, and micro-event claims when vertically separated', () => {
    const sim = new RoomSimulation({
      roomCode: 'ALT001',
      spaceSlug: 'ghibli-valley',
      isPublic: false,
      nowMs: 140_000,
    });
    const groundUser = sim.addPlayer({
      id: 'ground',
      name: 'Ground',
      characterId: 'meo-huh',
      pos: [0, 0, 0],
      nowMs: 140_000,
    });
    const highFlyer = sim.addPlayer({
      id: 'flyer',
      name: 'Flyer',
      characterId: 'vit-cam-dao',
      pos: [0.2, 8.0, 0.2], // Directly overhead on XZ, 8m higher on Y
      nowMs: 140_000,
    });

    // 1. Stepping collisions should produce ZERO boops and zero horizontal displacement
    const events = sim.step(0.05, 140_050);
    expect(events.filter((e) => e.type === 'boop')).toHaveLength(0);
    expect(highFlyer.pos[0]).toBeCloseTo(0.2, 5);
    expect(highFlyer.pos[2]).toBeCloseTo(0.2, 5);
    expect(highFlyer.animState).toBe('idle');

    // 2. Ground interactions (bonk, high-five, group-cheer) must NOT hit the overhead flyer
    sim.triggerInteraction('ground', 'bonk-tap', 140_100);
    expect(groundUser.activeInteraction?.partnerId).toBeNull();
    expect(highFlyer.animState).toBe('idle');
    expect(highFlyer.boopCooldownUntil).toBe(0);

    sim.triggerInteraction('ground', 'high-five', 140_200);
    expect(groundUser.activeInteraction?.partnerId).toBeNull();
    expect(highFlyer.activeInteraction).toBeNull();

    sim.triggerInteraction('ground', 'group-cheer', 140_300);
    expect(highFlyer.activeInteraction).toBeNull();

    // 3. Domino emote contagion must NOT jump up 8m vertically
    sim.sendEmote('ground', 'dance', false, 140_400);
    expect(highFlyer.pendingContagion).toBeNull();

    // 4. Proximity combine offer must NOT target a player 8m overhead
    const offer = sim.offerCombine('ground', undefined, 'totem-tower', 140_500);
    expect(offer).toBeNull();

    // 5. Micro-event on the ground must NOT be claimed by the flyer 8m above it
    const mev = sim.spawnMicroEvent('tangerine', 140_600);
    mev.pos = [0.2, 0, 0.2];
    mev.vel = [0, 0];
    groundUser.pos = [12, 0, 12]; // Move ground user away so only flyer is over the item
    const mevEvents = sim.step(0.05, 140_650);
    expect(mevEvents.filter((e) => e.type === 'micro_event_claim')).toHaveLength(0);
    expect(sim.microEvent).not.toBeNull();
    expect(highFlyer.powerUp).toBeNull();
  });

  it('strips Unicode Bidi overrides & zero-width spoofing chars while preserving Vietnamese & emoji', () => {
    expect(stripDisguisingUnicode('Thiên\u202Eđường\u200B\uFEFF')).toBe('Thiênđường');
    expect(stripDisguisingUnicode('  Mèo\u0007 Trắng \u2066✨  ')).toBe('Mèo Trắng ✨');
    expect(stripDisguisingUnicode('\u200B\u202E')).toBe('');
  });

  it('resolves client IP safely with and without TRUST_PROXY enabled', () => {
    const req = {
      headers: {
        'cf-connecting-ip': '203.0.113.9',
        'x-forwarded-for': '198.51.100.4, 10.0.0.1',
      },
      socket: { remoteAddress: '127.0.0.1' },
    } as Parameters<typeof resolveClientIp>[0];

    expect(resolveClientIp(req, false)).toBe('127.0.0.1');
    expect(resolveClientIp(req, true)).toBe('203.0.113.9');
    expect(
      resolveClientIp(
        { headers: { 'x-forwarded-for': '198.51.100.4, 10.0.0.1' }, socket: { remoteAddress: '127.0.0.1' } } as Parameters<typeof resolveClientIp>[0],
        true,
      ),
    ).toBe('198.51.100.4');
  });

  it('maps WebSocket diagnostic codes strictly to allowlisted static messages', () => {
    expect(formatWsDiagnostic('RATE_LIMITED')).toBe('Too many WebSocket messages; slow down');
    expect(formatWsDiagnostic('INVALID_MESSAGE')).toBe('Invalid client message payload');
    expect(formatWsDiagnostic('UNTRUSTED_INTERNAL_LEAK')).toBe('Protocol error');
  });

  it('validates spaceSlug, caps roomCode length, avoids ROOM_NOT_FOUND reflection, and clamps spawnPos', () => {
    expect(isValidSpaceSlug('vietnam-heritage')).toBe(true);
    expect(isValidSpaceSlug('bad/slug')).toBe(false);
    expect(isValidSpaceSlug('')).toBe(false);
    expect(isValidSpaceSlug('a'.repeat(65))).toBe(false);
    expect(normalizeRoomCode('a'.repeat(80)).length).toBeLessThanOrEqual(MAX_ROOM_CODE_LEN);

    const mgr = new RoomManager();
    const sent: Array<Record<string, unknown>> = [];
    const sock = {
      readyState: 1,
      send(data: string) {
        sent.push(JSON.parse(data) as Record<string, unknown>);
      },
    };

    const badSlugOk = mgr.handleJoin('c1', sock, {
      type: 'join_room',
      mode: 'public',
      spaceSlug: '../etc/passwd',
      name: 'User',
      characterId: 'meo-huh',
    });
    expect(badSlugOk).toBe(false);
    expect(sent[0]).toMatchObject({ type: 'error', code: 'INVALID_SPACE' });

    const notFoundOk = mgr.handleJoin('c1', sock, {
      type: 'join_room',
      mode: 'private_join',
      spaceSlug: 'vietnam-heritage',
      roomCode: 'NOPE99',
      name: 'User',
      characterId: 'meo-huh',
    });
    expect(notFoundOk).toBe(false);
    expect(sent[1]).toMatchObject({ type: 'error', code: 'ROOM_NOT_FOUND', message: 'Room was not found' });

    const joinOk = mgr.handleJoin('c1', sock, {
      type: 'join_room',
      mode: 'public',
      spaceSlug: 'vietnam-heritage',
      name: 'User',
      characterId: 'meo-huh',
      spawnPos: [999999, Number.NaN, -999999],
    });
    expect(joinOk).toBe(true);
    const joined = sent[2] as { snapshot: { players: Array<{ pos: [number, number, number] }> } };
    expect(joined.snapshot.players[0].pos).toEqual([MAX_SPAWN_COORD, 0, -MAX_SPAWN_COORD]);
  });

  it('safely ignores malformed ServerMessages & non-finite delta coordinates in RoomClient', () => {
    const client = new RoomClient();
    const errors: Array<{ code: string; message: string }> = [];
    client.onError((e) => errors.push(e));

    const handle = (msg: unknown) => {
      (client as unknown as { handleServerMessage: (m: unknown) => void }).handleServerMessage(msg);
    };

    // Malformed snapshots / deltas / public_rooms must not throw
    expect(() => handle({ type: 'joined_room', playerId: '', snapshot: null })).not.toThrow();
    expect(() => handle({ type: 'room_snapshot', snapshot: { players: 'bad' }, events: 'bad' })).not.toThrow();
    expect(() => handle({ type: 'public_rooms', rooms: 'not-an-array' })).not.toThrow();
    expect(() => handle({ type: 'room_delta', serverTime: Number.NaN, moved: [['p1', Number.NaN, 0, 0, 0, 0, 1, 'idle']] })).not.toThrow();
    expect(() => handle({ type: 'error', code: 123, message: null })).not.toThrow();
    expect(errors[0]).toEqual({ code: 'UNKNOWN_ERROR', message: 'Room error' });

    // Valid join followed by non-finite moved tuple preserves original player coordinates
    const sim = new RoomSimulation({ roomCode: 'HUE123', spaceSlug: 'vietnam-heritage', isPublic: true, nowMs: 1000 });
    sim.addPlayer({ id: 'p1', name: 'A', characterId: 'meo-huh', pos: [4, 2, -6], nowMs: 1000 });
    handle({ type: 'joined_room', playerId: 'p1', snapshot: sim.getSnapshot(1000) });
    handle({
      type: 'room_delta',
      serverTime: 1100,
      moved: [['p1', Number.NaN, 99, Number.POSITIVE_INFINITY, 0, 0, 1, 'walk']],
    });
    expect(client.getSnapshot()?.players[0].pos).toEqual([4, 2, -6]);
    client.dispose();
  });
});
