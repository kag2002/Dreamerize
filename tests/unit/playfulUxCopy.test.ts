import { describe, expect, it } from 'vitest';
import {
  AWAY_TAB_TITLES,
  getTimeOfDayDelight,
  pickPlayfulLine,
  QUEUE_WITTY_LINES,
  RANDOM_BOOST_QUOTES,
} from '../../src/shared/i18n/playfulUxCopy';

describe('Playful UX Copy & Easter Eggs', () => {
  it('returns distinct relatable time-of-day greetings in VI and EN', () => {
    expect(getTimeOfDayDelight(2, 'vi')).toContain('Cú đêm');
    expect(getTimeOfDayDelight(7, 'vi')).toContain('Dậy sớm');
    expect(getTimeOfDayDelight(13, 'vi')).toContain('mí mắt');
    expect(getTimeOfDayDelight(22, 'vi')).toContain('deadline');
    expect(getTimeOfDayDelight(2, 'en')).toContain('Midnight owl');
  });

  it('picks deterministic playful lines for queue, away tab title, and random boosts', () => {
    expect(pickPlayfulLine(QUEUE_WITTY_LINES, 0, 'vi')).toBeTruthy();
    expect(pickPlayfulLine(AWAY_TAB_TITLES, 1, 'vi')).toContain('Deadline');
    expect(pickPlayfulLine(RANDOM_BOOST_QUOTES, 1, 'vi')).toContain('con tôm');
  });
});
