import { describe, expect, it } from 'vitest';
import {
  censorProfanity,
  containsProfanity,
  sanitizeUserText,
} from '../../src/shared/moderation/profanityFilter';
import { RoomSimulation } from '../../src/shared/simulation/RoomSimulation';

describe('profanityFilter (EN + VI rule-based)', () => {
  describe('Vietnamese accented & unaccented profanity', () => {
    it('censors exact Vietnamese accented profanity words', () => {
      expect(censorProfanity('địt')).toBe('***');
      expect(censorProfanity('lồn')).toBe('***');
      expect(censorProfanity('cặc')).toBe('***');
      expect(censorProfanity('đéo hiểu nổi')).toBe('*** hiểu nổi');
      expect(censorProfanity('đụ má thật')).toBe('** ** thật');
      expect(censorProfanity('đm bạn nhé')).toBe('** bạn nhé');
      expect(censorProfanity('cứt thật')).toBe('*** thật');
      expect(censorProfanity('con phò kia')).toBe('*** *** kia');
      expect(censorProfanity('ĐỊT MẸ')).toBe('*** **');
    });

    it('censors multi-word Vietnamese phrases (both accented and unaccented)', () => {
      expect(censorProfanity('địt mẹ mày luôn')).toBe('*** ** *** luôn');
      expect(censorProfanity('dit me may luon')).toBe('*** ** *** luon');
      expect(censorProfanity('du ma chan qua')).toBe('** ** chan qua');
      expect(censorProfanity('đồ óc chó')).toBe('đồ ** ***');
      expect(censorProfanity('oc cho qua')).toBe('** *** qua');
      expect(censorProfanity('vãi lồn thật')).toBe('*** *** thật');
      expect(censorProfanity('vai lon that')).toBe('*** *** that');
      expect(censorProfanity('mất dạy quá')).toBe('*** *** quá');
      expect(censorProfanity('mat day qua')).toBe('*** *** qua');
      expect(censorProfanity('đồ khốn nạn')).toBe('đồ **** ***');
    });

    it('censors unambiguous Vietnamese teencode & abbreviations', () => {
      expect(censorProfanity('chơi hay vcl')).toBe('chơi hay ***');
      expect(censorProfanity('đỉnh vkl luôn')).toBe('đỉnh *** luôn');
      expect(censorProfanity('clgt bạn ơi')).toBe('**** bạn ơi');
      expect(censorProfanity('dmm nữa')).toBe('*** nữa');
      expect(censorProfanity('vailoz')).toBe('******');
    });
  });

  describe('English profanity & slurs', () => {
    it('censors standard English profanity and case variations', () => {
      expect(censorProfanity('what the fuck')).toBe('what the ****');
      expect(censorProfanity('BULLSHIT!')).toBe('*********');
      expect(censorProfanity('fuck! đm!')).toBe('***** ***');
      expect(censorProfanity('you are a bitch')).toBe('you are a *****');
      expect(censorProfanity('total asshole move')).toBe('total ******* move');
      expect(censorProfanity('stfu pls')).toBe('**** pls');
    });
  });

  describe('Evasion resistance (leetspeak, masks, stretching, separators, zero-width, emojis)', () => {
    it('catches leetspeak, asterisk masks, and homoglyphs', () => {
      expect(containsProfanity('f*ck you')).toBe(true);
      expect(containsProfanity('sh!t happens')).toBe(true);
      expect(containsProfanity('sh1t')).toBe(true);
      expect(containsProfanity('b!tch')).toBe(true);
      expect(containsProfanity('b1tch')).toBe(true);
      expect(containsProfanity('đ*t')).toBe(true);
      expect(containsProfanity('l*n')).toBe(true);
      expect(containsProfanity('f@ck')).toBe(true);
      expect(containsProfanity('@sshole')).toBe(true);
      expect(containsProfanity('$hit')).toBe(true);
      expect(containsProfanity('b!tch!')).toBe(true);
      expect(containsProfanity('bullllshit!')).toBe(true);
      // Cyrillic lookalike 'о' / 'а'
      expect(containsProfanity('dumа')).toBe(true);
    });

    it('catches stretched letters, dot/underscore splitting, spaced letters, and zero-width chars', () => {
      expect(containsProfanity('fuuuuuuck')).toBe(true);
      expect(containsProfanity('lồnnnnnn')).toBe(true);
      expect(containsProfanity('địtttt')).toBe(true);
      expect(censorProfanity('f.u.c.k you')).toBe('******* you');
      expect(censorProfanity('v.c.l thật')).toBe('***** thật');
      expect(censorProfanity('hello_fuck')).toBe('hello_****');
      expect(censorProfanity('f u c k')).toBe('* * * *');
      expect(censorProfanity('d u m a')).toBe('* * * *');
      expect(censorProfanity('đ m')).toBe('* *');
      expect(censorProfanity('f\u200Bu\u200Bc\u200Bk')).toBe('****');
    });

    it('keeps UTF-16 span alignment accurate when emojis precede bad words', () => {
      expect(censorProfanity('🔥 fuck bạn')).toBe('🔥 **** bạn');
      expect(censorProfanity('🎉✨ vcl luôn')).toBe('🎉✨ *** luôn');
      expect(censorProfanity('🐱 mèo cute không đéo đâu')).toBe('🐱 mèo cute không *** đâu');
    });
  });

  describe('Zero false positives (Scunthorpe problem & Vietnamese tone pairs)', () => {
    it('never flags benign English Scunthorpe words', () => {
      const benignEn = [
        'hello world',
        'classic password for assistant class',
        'peacock in the cockpit with a cocktail',
        'assassin assignment assets',
        'Scunthorpe dictionary document',
        'therapist analysis cucumber butterfly',
        'shiitake mushrooms and grapes',
        'title and subtitle button',
      ];
      for (const s of benignEn) {
        expect(containsProfanity(s), `false positive on: ${s}`).toBe(false);
        expect(censorProfanity(s)).toBe(s);
      }
    });

    it('never flags benign Vietnamese words & tone-distinct phrases', () => {
      const benignVi = [
        'mua vài lon nước ngọt uống nhé',
        'nhặt vỏ lon tái chế bảo vệ môi trường',
        'chọn cái lớn hơn đi bạn',
        'buổi sáng ăn bưởi và ăn phở bò',
        'đeo kính đi cắt tóc rồi đi học',
        'đạt điểm cao môn toán',
        'đi chích ngừa cúm mùa',
        'bé làm nũng bên lò nung gốm',
        'đi từ từ đi bạn ơi, còn chờ mình với',
        'con chó nhà mình dễ thương quá',
        'con đi học qua con phố nhỏ',
        'bộ máy tính mới chạy rất mượt',
        'bé tập làm tính cộng trừ',
        'mình bị mất dây sạc điện thoại rồi',
        'chả mấy khi gặp nhau ở phòng này',
        'con bướm xinh đậu trên cành hoa',
        'chốt đơn fire! +1 đồng ý',
      ];
      for (const s of benignVi) {
        expect(containsProfanity(s), `false positive on: ${s}`).toBe(false);
        expect(censorProfanity(s)).toBe(s);
      }
    });
  });

  describe('sanitizeUserText & RoomSimulation integration', () => {
    it('falls back when an entire display name is censored', () => {
      expect(sanitizeUserText('fuck', 20, 'Spirit')).toBe('Spirit');
      expect(sanitizeUserText('địt mẹ', 20, 'Spirit')).toBe('Spirit');
      expect(sanitizeUserText('   ', 20, 'Spirit')).toBe('Spirit');
      expect(sanitizeUserText('Mèo vcl', 20, 'Spirit')).toBe('Mèo ***');
      expect(sanitizeUserText('Mèo Cute', 20, 'Spirit')).toBe('Mèo Cute');
    });

    it('moderates names, chat, status signs, and poll labels while preserving combos and votes', () => {
      const sim = new RoomSimulation({
        roomCode: 'MOD01',
        spaceSlug: 'breezy-meadow',
        isPublic: true,
        now: 1000,
      });

      const p1 = sim.addPlayer({
        id: 'p1',
        name: 'fuck',
        characterId: 'meo-huh',
        now: 1000,
      });
      expect(p1.name).toBe('Spirit');

      const p2 = sim.addPlayer({
        id: 'p2',
        name: 'Bé Mèo',
        characterId: 'doge-classic',
        now: 1000,
      });
      expect(p2.name).toBe('Bé Mèo');

      // Chat is censored while still preserving quick vote "+1" and combo keyword "fire"
      sim.sendChat('p2', '+1 chốt đơn vcl fire!', 1100);
      expect(sim.players.get('p2')?.activeChat?.text).toBe('+1 chốt đơn *** fire!');
      expect(sim.players.get('p2')?.activeChat?.voteTag).toBe('agree');

      // Status sign moderation
      sim.updateAccessories('p2', { statusSign: 'đéo afk nhé' });
      expect(sim.players.get('p2')?.accessories.statusSign).toBe('*** afk nhé');

      // Poll moderation
      sim.toggleVotingZone(true, [0, 0, 0], {
        question: 'Có thích map vcl không?',
        agreeLabel: 'Có đm',
        disagreeLabel: 'Không fuck',
      });
      expect(sim.votingZone.question).toBe('Có thích map *** không?');
      expect(sim.votingZone.agreeLabel).toBe('Có **');
      expect(sim.votingZone.disagreeLabel).toBe('Không ****');
    });

    it('strips Unicode Bidi isolates, ASCII control characters, and caps oversized inputs against CPU DoS', () => {
      // Unicode Bidi isolates (LRI/RLI/FSI/PDI) + ASCII control bytes cannot smuggle profanity or corrupt UI
      const bidiSmuggled = 'v\u2066c\u2069l\u0007 và \u202Efuck\u202C\u0000';
      const cleaned = sanitizeUserText(bidiSmuggled);
      expect(cleaned).not.toMatch(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/);
      expect(cleaned).toBe('*** và ****');

      // Oversized payload is bounded to 8192 characters without catastrophic slowdown
      const huge = 'a '.repeat(6000) + 'fuck';
      const bounded = censorProfanity(huge);
      expect(bounded.length).toBeLessThanOrEqual(8192);
    });
  });
});
