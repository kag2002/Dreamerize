import { describe, it, expect, vi } from 'vitest';
import { resolveClientIp } from '../../src/server/realtime/wsServer';
import { RoomManager, COSMETIC_RATE_LIMIT_MS } from '../../src/server/realtime/RoomManager';

describe('wsServer & RoomManager security hardening', () => {
  it('normalizes IPv4-mapped IPv6 addresses in resolveClientIp()', () => {
    const ip = resolveClientIp(
      { headers: {}, socket: { remoteAddress: '::ffff:198.51.100.7' } as any },
      false,
    );
    expect(ip).toBe('198.51.100.7');
  });

  it('enforces per-session cooldown on burst change_character cosmetic messages', () => {
    const mgr = new RoomManager();
    const sock = { readyState: 1, send: vi.fn() };
    const t0 = 50_000;

    expect(
      mgr.handleJoin(
        'u1',
        sock,
        {
          type: 'join_room',
          mode: 'private_create',
          spaceSlug: 'vietnam-heritage',
          name: 'Explorer',
          role: 'member',
          characterId: 'meo-huh',
        },
        t0,
      ),
    ).toBe(true);

    mgr.handleMessage('u1', sock, { type: 'change_character', characterId: 'capybara-chill' }, t0 + 1000);
    mgr.handleMessage('u1', sock, { type: 'change_character', characterId: 'cheems-buff' }, t0 + 1050);

    const roomsMap = (mgr as any).rooms as Map<string, any>;
    const room = Array.from(roomsMap.values())[0];
    expect(room.sim.players.get('u1')?.characterId).toBe('capybara-chill');

    mgr.handleMessage(
      'u1',
      sock,
      { type: 'change_character', characterId: 'cheems-buff' },
      t0 + 1000 + COSMETIC_RATE_LIMIT_MS + 10,
    );
    expect(room.sim.players.get('u1')?.characterId).toBe('cheems-buff');
  });
});
