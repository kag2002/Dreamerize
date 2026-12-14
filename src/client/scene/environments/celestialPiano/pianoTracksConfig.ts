import type { PianoMoodId } from './PianoMoods';

/**
 * ============================================================================
 * HÆ¯á»šNG DáºªN 3 BÆ¯á»šC THÃŠM BÃ€I NHáº C (.mp3 + .mid) Má»šI VÃ€O THáº¾ GIá»šI Äáº I DÆ¯Æ NG Cáº¦M
 * ============================================================================
 * BÆ°á»›c 1: Äáº·t file nháº¡c cá»§a báº¡n vÃ o thÆ° má»¥c `public/music/` cá»§a dá»± Ã¡n
 *         VÃ­ dá»¥: `public/music/my-song.mp3` vÃ  `public/music/my-song.mid`
 *         (Hoáº·c dÃ¹ng nÃºt "Táº£i file .mid / .mp3" trá»±c tiáº¿p trÃªn thanh phÃ¡t nháº¡c Ä‘á»ƒ thá»­ ngay).
 *
 * BÆ°á»›c 2: ThÃªm má»™t object `PianoTrackConfig` má»›i vÃ o máº£ng `PIANO_TRACKS` bÃªn dÆ°á»›i:
 *         {
 *           id: 'my-custom-track',
 *           title: 'TÃªn BÃ i Nháº¡c',
 *           composer: 'TÃªn Nháº¡c SÄ©',
 *           mood: 'moonlight', // 'moonlight' | 'golden' | 'aurora'
 *           bpm: 92,
 *           audioUrl: '/music/my-song.mp3',   // TÃ¹y chá»n (náº¿u chá»‰ cÃ³ .mp3, engine tá»± báº­t FFT fallback)
 *           midiUrl: '/music/my-song.mid',    // KhuyÃªn dÃ¹ng Ä‘á»ƒ ná»‘t rÆ¡i khá»›p tuyá»‡t Ä‘á»‘i tá»«ng mili-giÃ¢y
 *         }
 *
 * BÆ°á»›c 3: LÆ°u file â€” bÃ i nháº¡c má»›i sáº½ tá»± Ä‘á»™ng xuáº¥t hiá»‡n trong danh sÃ¡ch phÃ¡t cá»§a Music Dock
 *         vá»›i Ä‘á»“ng bá»™ thá»i gian Zero-Drift chuáº©n xÃ¡c vÃ  mÃ u Ã¡nh sÃ¡ng theo `mood` Ä‘Ã£ chá»n.
 * ============================================================================
 */

export interface NoteEvent {
  /** MIDI note number (21 = A0 .. 108 = C8) */
  midi: number;
  /** Exact impact time in seconds when the note touches the piano key */
  time: number;
  /** Sustain duration in seconds */
  duration: number;
  /** Strike intensity 0.1..1.0 */
  velocity: number;
  /** Left hand (bass / warm depth) or Right hand (melody / celestial sparkle) */
  hand: 'left' | 'right';
}

export interface PianoTrackConfig {
  id: string;
  title: string;
  composer: string;
  subtitleVi: string;
  mood: PianoMoodId;
  bpm: number;
  audioUrl?: string;
  midiUrl?: string;
  notesJsonUrl?: string;
  embeddedNotes?: NoteEvent[];
}

// Helper note-name-to-MIDI compiler so famous compositions are musical, readable, and exact
const PC_MAP: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

function n(name: string): number {
  const match = /^([A-G][#b]?)(-?\d)$/.exec(name);
  if (!match) return 60;
  const pc = PC_MAP[match[1]] ?? 0;
  const oct = parseInt(match[2], 10);
  return Math.max(21, Math.min(108, (oct + 1) * 12 + pc));
}

function finalizeNotes(events: NoteEvent[]): NoteEvent[] {
  return events
    .filter((e) => e.midi >= 21 && e.midi <= 108 && e.duration > 0.04)
    .sort((a, b) => a.time - b.time || a.midi - b.midi);
}

/**
 * 1. CLAIR DE LUNE â€” Claude Debussy (Db Major, 9/8 flowing impressionist nocturne)
 * Features the unmistakable opening descending thirds (F5-Db5, Eb5-C5, Db5-Bb4)
 * blooming into wide shimmering 9/8 arpeggiated waves across the mirror lake.
 */
function buildClairDeLune(): NoteEvent[] {
  const notes: NoteEvent[] = [];
  const beat = 60 / 68; // Dotted-quarter feel
  const eighth = beat / 3;
  let t = 1.2;

  const pushChord = (
    mids: string[],
    start: number,
    dur: number,
    vel: number,
    hand: 'left' | 'right',
    rollSec = 0.035,
  ) => {
    mids.forEach((m, idx) => {
      notes.push({
        midi: n(m),
        time: start + idx * rollSec,
        duration: Math.max(0.18, dur - idx * rollSec * 0.5),
        velocity: vel * (0.92 + idx * 0.04),
        hand,
      });
    });
  };

  // Opening iconic impressionist descending thirds (bars 1â€“8)
  const introBars: Array<{
    bass: string[];
    rh: Array<{ notes: string[]; off: number; dur: number; vel: number }>;
  }> = [
    {
      bass: ['Db3', 'Ab3'],
      rh: [
        { notes: ['F5', 'Db5'], off: 1, dur: 5.2, vel: 0.62 },
        { notes: ['Db5', 'Bb4'], off: 6, dur: 3.0, vel: 0.56 },
      ],
    },
    {
      bass: ['C3', 'Gb3'],
      rh: [
        { notes: ['Eb5', 'C5'], off: 0, dur: 2.8, vel: 0.6 },
        { notes: ['Db5', 'Bb4'], off: 3, dur: 2.8, vel: 0.58 },
        { notes: ['C5', 'Ab4'], off: 6, dur: 3.0, vel: 0.54 },
      ],
    },
    {
      bass: ['Bb2', 'F3'],
      rh: [
        { notes: ['Db5', 'Bb4'], off: 0, dur: 4.5, vel: 0.62 },
        { notes: ['C5', 'Ab4'], off: 5, dur: 2.2, vel: 0.55 },
        { notes: ['Bb4', 'Gb4'], off: 7, dur: 2.2, vel: 0.52 },
      ],
    },
    {
      bass: ['Ab2', 'Eb3', 'Ab3'],
      rh: [
        { notes: ['C5', 'Ab4'], off: 0, dur: 5.5, vel: 0.58 },
        { notes: ['Bb4', 'Gb4'], off: 6, dur: 3.0, vel: 0.52 },
      ],
    },
    {
      bass: ['Gb2', 'Db3', 'Gb3'],
      rh: [
        { notes: ['Bb4', 'Gb4'], off: 0, dur: 3.8, vel: 0.6 },
        { notes: ['Ab4', 'F4'], off: 4, dur: 2.5, vel: 0.56 },
        { notes: ['Gb4', 'Eb4'], off: 6.5, dur: 2.5, vel: 0.52 },
      ],
    },
    {
      bass: ['F2', 'C3', 'Ab3'],
      rh: [
        { notes: ['Ab4', 'F4'], off: 0, dur: 4.2, vel: 0.62 },
        { notes: ['C5', 'Ab4'], off: 4.5, dur: 2.5, vel: 0.65 },
        { notes: ['Eb5', 'C5'], off: 7, dur: 2.5, vel: 0.68 },
      ],
    },
  ];

  for (const bar of introBars) {
    pushChord(bar.bass, t, eighth * 8.6, 0.52, 'left', 0.055);
    for (const ev of bar.rh) {
      pushChord(ev.notes, t + ev.off * eighth, ev.dur * eighth, ev.vel, 'right', 0.025);
    }
    t += eighth * 9;
  }

  // Un poco mosso â€” famous luminous 9/8 flowing moonlit arpeggios
  const arpChords: Array<{
    lh: string[];
    melody: Array<{ note: string; step: number; dur: number; vel: number }>;
  }> = [
    {
      lh: ['Db2', 'Ab2', 'Db3', 'F3', 'Ab3', 'Db4', 'F4', 'Ab3', 'F3'],
      melody: [
        { note: 'F5', step: 0, dur: 3.2, vel: 0.78 },
        { note: 'Ab5', step: 3, dur: 2.6, vel: 0.82 },
        { note: 'F5', step: 6, dur: 2.8, vel: 0.72 },
      ],
    },
    {
      lh: ['Bb1', 'F2', 'Bb2', 'Db3', 'F3', 'Bb3', 'Db4', 'F3', 'Db3'],
      melody: [
        { note: 'Gb5', step: 0, dur: 2.8, vel: 0.8 },
        { note: 'F5', step: 3, dur: 2.6, vel: 0.76 },
        { note: 'Eb5', step: 6, dur: 2.8, vel: 0.74 },
      ],
    },
    {
      lh: ['Gb2', 'Db3', 'Gb3', 'Bb3', 'Db4', 'Gb4', 'Bb4', 'Db4', 'Bb3'],
      melody: [
        { note: 'Db5', step: 0, dur: 3.5, vel: 0.78 },
        { note: 'Eb5', step: 4, dur: 2.2, vel: 0.75 },
        { note: 'F5', step: 6, dur: 3.0, vel: 0.82 },
      ],
    },
    {
      lh: ['Ab1', 'Eb2', 'Ab2', 'C3', 'Eb3', 'Ab3', 'C4', 'Eb3', 'C3'],
      melody: [
        { note: 'Eb5', step: 0, dur: 4.5, vel: 0.76 },
        { note: 'C5', step: 5, dur: 2.0, vel: 0.68 },
        { note: 'Db5', step: 7, dur: 2.2, vel: 0.72 },
      ],
    },
    {
      lh: ['Db2', 'Ab2', 'Db3', 'F3', 'Ab3', 'Db4', 'F4', 'Ab4', 'Db5'],
      melody: [
        { note: 'Ab5', step: 0, dur: 3.4, vel: 0.88 },
        { note: 'Bb5', step: 3, dur: 2.8, vel: 0.9 },
        { note: 'Db6', step: 6, dur: 3.2, vel: 0.92 },
      ],
    },
    {
      lh: ['Gb2', 'Db3', 'Gb3', 'Bb3', 'Db4', 'Gb4', 'Bb4', 'Gb4', 'Db4'],
      melody: [
        { note: 'C6', step: 0, dur: 2.8, vel: 0.88 },
        { note: 'Bb5', step: 3, dur: 2.8, vel: 0.84 },
        { note: 'Ab5', step: 6, dur: 3.0, vel: 0.8 },
      ],
    },
    {
      lh: ['Eb2', 'Bb2', 'Eb3', 'Gb3', 'Bb3', 'Eb4', 'Gb4', 'Bb3', 'Gb3'],
      melody: [
        { note: 'Gb5', step: 0, dur: 3.0, vel: 0.78 },
        { note: 'F5', step: 3, dur: 2.8, vel: 0.74 },
        { note: 'Eb5', step: 6, dur: 3.0, vel: 0.7 },
      ],
    },
    {
      lh: ['Ab1', 'Eb2', 'Ab2', 'C3', 'Gb3', 'Ab3', 'C4', 'Eb4', 'Ab4'],
      melody: [
        { note: 'F5', step: 0, dur: 3.2, vel: 0.76 },
        { note: 'Eb5', step: 3, dur: 3.0, vel: 0.72 },
        { note: 'C5', step: 6, dur: 3.0, vel: 0.66 },
      ],
    },
  ];

  // Play the lush arpeggio cycle twice, second pass even wider and softer into resolution
  for (let pass = 0; pass < 2; pass++) {
    const velScale = pass === 0 ? 1.0 : 0.88;
    for (const bar of arpChords) {
      bar.lh.forEach((noteName, i) => {
        notes.push({
          midi: n(noteName),
          time: t + i * eighth,
          duration: eighth * (i === 0 ? 7.5 : 3.2),
          velocity: (i === 0 ? 0.68 : 0.48 + (i % 3) * 0.05) * velScale,
          hand: 'left',
        });
      });
      for (const m of bar.melody) {
        notes.push({
          midi: n(m.note),
          time: t + m.step * eighth,
          duration: m.dur * eighth,
          velocity: m.vel * velScale,
          hand: 'right',
        });
        if (pass === 1 && m.vel > 0.76) {
          // Soft octave shimmer on climax repeat
          notes.push({
            midi: n(m.note) - 12,
            time: t + m.step * eighth + 0.02,
            duration: m.dur * eighth * 0.9,
            velocity: m.vel * 0.55,
            hand: 'right',
          });
        }
      }
      t += eighth * 9;
    }
  }

  // Dreamy final Db major celestial cascade across 6 octaves
  const finale = ['Db2', 'Ab2', 'Db3', 'F3', 'Ab3', 'Db4', 'F4', 'Ab4', 'Db5', 'F5', 'Ab5', 'Db6'];
  finale.forEach((noteName, idx) => {
    notes.push({
      midi: n(noteName),
      time: t + idx * 0.16,
      duration: 4.5 - idx * 0.15,
      velocity: 0.52 + idx * 0.025,
      hand: idx < 5 ? 'left' : 'right',
    });
  });

  return finalizeNotes(notes);
}

/**
 * 2. MOONLIGHT SONATA (Op. 27 No. 2, Mvt. 1) â€” Ludwig van Beethoven (C# Minor)
 * Exact hypnotic triplet ostinato + descending bass octaves + iconic dotted G#4 melody.
 */
function buildMoonlightSonata(): NoteEvent[] {
  const notes: NoteEvent[] = [];
  const beat = 60 / 56;
  const triplet = beat / 3;
  let t = 1.2;

  interface MoonBar {
    bass: [string, string];
    triplets: [string, string, string][]; // 4 groups of 3
    melody?: Array<{ note: string; tripIndex: number; durTrips: number; vel: number }>;
  }

  const bars: MoonBar[] = [
    // Bar 1: C#m
    {
      bass: ['C#2', 'C#3'],
      triplets: [
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C#4', 'E4'],
      ],
    },
    // Bar 2: C#m / B
    {
      bass: ['B1', 'B2'],
      triplets: [
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C#4', 'E4'],
      ],
    },
    // Bar 3: A major -> D major (Neapolitan!)
    {
      bass: ['A1', 'A2'],
      triplets: [
        ['A3', 'C#4', 'E4'],
        ['A3', 'C#4', 'E4'],
        ['A3', 'D4', 'F#4'],
        ['A3', 'D4', 'F#4'],
      ],
    },
    // Bar 4: G#7 -> C#m
    {
      bass: ['G#1', 'G#2'],
      triplets: [
        ['G#3', 'C4', 'F#4'],
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C#4', 'D#4'],
        ['F#3', 'C4', 'D#4'],
      ],
    },
    // Bar 5: Iconic haunting dotted G#4 entry!
    {
      bass: ['C#2', 'C#3'],
      triplets: [
        ['E3', 'G#3', 'C#4'],
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C#4', 'E4'],
      ],
      melody: [
        { note: 'G#4', tripIndex: 9, durTrips: 2.2, vel: 0.78 },
        { note: 'G#4', tripIndex: 11.25, durTrips: 0.85, vel: 0.72 },
      ],
    },
    // Bar 6: G#4 sustained over D#7/G#
    {
      bass: ['G#1', 'G#2'],
      triplets: [
        ['G#3', 'D#4', 'F#4'],
        ['G#3', 'D#4', 'F#4'],
        ['G#3', 'D#4', 'F#4'],
        ['G#3', 'D#4', 'F#4'],
      ],
      melody: [
        { note: 'G#4', tripIndex: 0, durTrips: 8.5, vel: 0.82 },
        { note: 'G#4', tripIndex: 9, durTrips: 2.2, vel: 0.78 },
        { note: 'G#4', tripIndex: 11.25, durTrips: 0.85, vel: 0.74 },
      ],
    },
    // Bar 7: G#4 -> A4 -> G#4 -> F#4
    {
      bass: ['C#2', 'C#3'],
      triplets: [
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C#4', 'E4'],
        ['A3', 'C#4', 'F#4'],
        ['A3', 'C#4', 'F#4'],
      ],
      melody: [
        { note: 'G#4', tripIndex: 0, durTrips: 5.5, vel: 0.82 },
        { note: 'A4', tripIndex: 6, durTrips: 5.8, vel: 0.85 },
      ],
    },
    // Bar 8: G#4 -> F#4 -> E4
    {
      bass: ['B1', 'B2'],
      triplets: [
        ['G#3', 'B3', 'E4'],
        ['G#3', 'B3', 'E4'],
        ['A3', 'B3', 'D#4'],
        ['A3', 'B3', 'D#4'],
      ],
      melody: [
        { note: 'G#4', tripIndex: 0, durTrips: 5.5, vel: 0.8 },
        { note: 'F#4', tripIndex: 6, durTrips: 5.8, vel: 0.76 },
      ],
    },
    // Bar 9: E major luminous lift
    {
      bass: ['E2', 'E3'],
      triplets: [
        ['G#3', 'B3', 'E4'],
        ['G#3', 'B3', 'E4'],
        ['G#3', 'B3', 'E4'],
        ['G#3', 'B3', 'E4'],
      ],
      melody: [
        { note: 'E4', tripIndex: 0, durTrips: 7.5, vel: 0.74 },
        { note: 'G4', tripIndex: 9, durTrips: 2.2, vel: 0.76 },
        { note: 'G4', tripIndex: 11.25, durTrips: 0.85, vel: 0.72 },
      ],
    },
    // Bar 10: Dramatic ascending modulation (B major -> E minor -> C#m)
    {
      bass: ['E2', 'E3'],
      triplets: [
        ['G3', 'B3', 'E4'],
        ['G3', 'B3', 'E4'],
        ['G3', 'C4', 'E4'],
        ['G3', 'C4', 'E4'],
      ],
      melody: [
        { note: 'G4', tripIndex: 0, durTrips: 5.8, vel: 0.82 },
        { note: 'G4', tripIndex: 6, durTrips: 3.0, vel: 0.84 },
        { note: 'A4', tripIndex: 9, durTrips: 2.8, vel: 0.86 },
      ],
    },
    // Bar 11: Soaring B4 -> C5 -> B4 climax
    {
      bass: ['F#2', 'F#3'],
      triplets: [
        ['A3', 'C#4', 'F#4'],
        ['A3', 'C#4', 'F#4'],
        ['B3', 'D#4', 'G#4'],
        ['B3', 'D#4', 'G#4'],
      ],
      melody: [
        { note: 'B4', tripIndex: 0, durTrips: 3.0, vel: 0.88 },
        { note: 'C#5', tripIndex: 3, durTrips: 3.0, vel: 0.92 },
        { note: 'E5', tripIndex: 6, durTrips: 5.6, vel: 0.94 },
      ],
    },
    // Bar 12: Falling celestial echo E5 -> D#5 -> C#5 -> B4
    {
      bass: ['G#1', 'G#2'],
      triplets: [
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C4', 'D#4'],
        ['G#3', 'C4', 'D#4'],
      ],
      melody: [
        { note: 'D#5', tripIndex: 0, durTrips: 3.0, vel: 0.88 },
        { note: 'C#5', tripIndex: 3, durTrips: 3.0, vel: 0.84 },
        { note: 'C5', tripIndex: 6, durTrips: 5.5, vel: 0.78 },
      ],
    },
    // Bar 13: Return to C# minor serenity
    {
      bass: ['C#2', 'C#3'],
      triplets: [
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C#4', 'E4'],
        ['G#3', 'C#4', 'E4'],
      ],
      melody: [
        { note: 'C#5', tripIndex: 0, durTrips: 8.5, vel: 0.82 },
        { note: 'G#4', tripIndex: 9, durTrips: 3.0, vel: 0.68 },
      ],
    },
  ];

  // Play twice with richer octave bass on 2nd phrase
  for (let rep = 0; rep < 2; rep++) {
    for (const bar of bars) {
      // Bass octaves held for full bar
      notes.push({
        midi: n(bar.bass[0]),
        time: t,
        duration: triplet * 11.6,
        velocity: 0.68 + rep * 0.06,
        hand: 'left',
      });
      notes.push({
        midi: n(bar.bass[1]),
        time: t + 0.02,
        duration: triplet * 11.4,
        velocity: 0.6 + rep * 0.05,
        hand: 'left',
      });

      // 12 hypnotic triplets
      for (let g = 0; g < 4; g++) {
        for (let k = 0; k < 3; k++) {
          const tripIdx = g * 3 + k;
          notes.push({
            midi: n(bar.triplets[g][k]),
            time: t + tripIdx * triplet,
            duration: triplet * 1.65,
            velocity: 0.44 + (k === 2 ? 0.06 : 0),
            hand: 'right',
          });
        }
      }

      if (bar.melody) {
        for (const m of bar.melody) {
          notes.push({
            midi: n(m.note) + (rep === 1 ? 12 : 0),
            time: t + m.tripIndex * triplet,
            duration: m.durTrips * triplet,
            velocity: Math.min(0.96, m.vel + rep * 0.06),
            hand: 'right',
          });
        }
      }

      t += triplet * 12;
    }
  }

  // Final deep C# minor chord
  ['C#2', 'G#2', 'C#3', 'E3', 'G#3', 'C#4', 'E4'].forEach((noteName, i) => {
    notes.push({
      midi: n(noteName),
      time: t + i * 0.14,
      duration: 4.2,
      velocity: 0.56,
      hand: i < 3 ? 'left' : 'right',
    });
  });

  return finalizeNotes(notes);
}

/**
 * 3. RIVER FLOWS IN YOU â€” Yiruma (A Major / F# Minor)
 * Iconic lyrical right-hand A5-G#5-A5-G#5-A5-E5-A5-D5 motif + flowing 16th-note cascades.
 */
function buildRiverFlowsInYou(): NoteEvent[] {
  const notes: NoteEvent[] = [];
  const beat = 60 / 74;
  const s16 = beat / 4; // 16th note
  let t = 1.1;

  // Classic 4-bar chord cycle: F#m -> D -> A -> E
  const lhPattern = [
    ['F#2', 'C#3', 'F#3', 'A3', 'F#3', 'C#3', 'A2', 'C#3'],
    ['D2', 'A2', 'D3', 'F#3', 'D3', 'A2', 'F#2', 'A2'],
    ['A2', 'E3', 'A3', 'C#4', 'A3', 'E3', 'C#3', 'E3'],
    ['E2', 'B2', 'E3', 'G#3', 'E3', 'B2', 'G#2', 'B2'],
  ];

  // Section A: Tender opening motif (2 cycles)
  for (let cycle = 0; cycle < 2; cycle++) {
    const octShift = cycle === 0 ? 0 : 0;
    // Bar 1 (F#m): A5 G#5 A5 G#5 A5 E5 A5 D5
    const b1 = t;
    lhPattern[0].forEach((m, i) => {
      notes.push({ midi: n(m), time: b1 + i * s16 * 2, duration: s16 * 3.6, velocity: i === 0 ? 0.66 : 0.48, hand: 'left' });
    });
    const motif1: Array<[string, number, number]> = [
      ['A5', 0, 2], ['G#5', 2, 2], ['A5', 4, 2], ['G#5', 6, 2],
      ['A5', 8, 2], ['E5', 10, 2], ['A5', 12, 2], ['D5', 14, 3],
    ];
    motif1.forEach(([m, step, dur]) => {
      notes.push({ midi: n(m) + octShift, time: b1 + step * s16, duration: dur * s16, velocity: 0.78, hand: 'right' });
    });

    // Bar 2 (D): D5 hold -> A4 B4 C#5
    const b2 = b1 + s16 * 16;
    lhPattern[1].forEach((m, i) => {
      notes.push({ midi: n(m), time: b2 + i * s16 * 2, duration: s16 * 3.6, velocity: i === 0 ? 0.66 : 0.48, hand: 'left' });
    });
    [
      ['D5', 0, 8], ['A4', 10, 2], ['B4', 12, 2], ['C#5', 14, 2],
    ].forEach(([m, step, dur]) => {
      notes.push({ midi: n(m as string), time: b2 + (step as number) * s16, duration: (dur as number) * s16, velocity: 0.74, hand: 'right' });
    });

    // Bar 3 (A): E5 -> C#5 -> B4 -> A4 -> A5 G#5
    const b3 = b2 + s16 * 16;
    lhPattern[2].forEach((m, i) => {
      notes.push({ midi: n(m), time: b3 + i * s16 * 2, duration: s16 * 3.6, velocity: i === 0 ? 0.66 : 0.5, hand: 'left' });
    });
    [
      ['E5', 0, 4], ['C#5', 4, 4], ['B4', 8, 2], ['A4', 10, 2], ['A5', 12, 2], ['G#5', 14, 2],
    ].forEach(([m, step, dur]) => {
      notes.push({ midi: n(m as string), time: b3 + (step as number) * s16, duration: (dur as number) * s16, velocity: 0.78, hand: 'right' });
    });

    // Bar 4 (E): B4 -> E5 -> G#5 -> B5
    const b4 = b3 + s16 * 16;
    lhPattern[3].forEach((m, i) => {
      notes.push({ midi: n(m), time: b4 + i * s16 * 2, duration: s16 * 3.6, velocity: i === 0 ? 0.64 : 0.48, hand: 'left' });
    });
    [
      ['B4', 0, 6], ['E5', 6, 3], ['G#5', 9, 3], ['B5', 12, 4],
    ].forEach(([m, step, dur]) => {
      notes.push({ midi: n(m as string), time: b4 + (step as number) * s16, duration: (dur as number) * s16, velocity: 0.8, hand: 'right' });
    });

    t = b4 + s16 * 16;
  }

  // Section B: Famous sparkling 16th-note river cascade (2 soaring cycles!)
  const cascadeBars: string[][] = [
    ['A5', 'G#5', 'A5', 'E5', 'A5', 'G#5', 'A5', 'E5', 'A5', 'B5', 'C#6', 'B5', 'A5', 'G#5', 'F#5', 'E5'],
    ['D5', 'E5', 'F#5', 'A5', 'D6', 'C#6', 'B5', 'A5', 'F#5', 'E5', 'D5', 'E5', 'F#5', 'A5', 'B5', 'C#6'],
    ['E6', 'C#6', 'A5', 'E5', 'A5', 'B5', 'C#6', 'E6', 'A6', 'E6', 'C#6', 'B5', 'A5', 'E5', 'C#5', 'A4'],
    ['B4', 'E5', 'G#5', 'B5', 'E6', 'D6', 'C#6', 'B5', 'G#5', 'E5', 'B5', 'G#5', 'E5', 'F#5', 'G#5', 'B5'],
  ];

  for (let rep = 0; rep < 2; rep++) {
    for (let barIdx = 0; barIdx < 4; barIdx++) {
      lhPattern[barIdx].forEach((m, i) => {
        notes.push({
          midi: n(m),
          time: t + i * s16 * 2,
          duration: s16 * 3.8,
          velocity: i === 0 ? 0.74 : 0.56,
          hand: 'left',
        });
      });

      cascadeBars[barIdx].forEach((m, i) => {
        notes.push({
          midi: n(m),
          time: t + i * s16,
          duration: s16 * 2.1,
          velocity: 0.76 + (i % 4 === 0 ? 0.14 : 0) + rep * 0.05,
          hand: 'right',
        });
      });
      t += s16 * 16;
    }
  }

  // Final serene A major arpeggio resolution
  ['A2', 'E3', 'A3', 'C#4', 'E4', 'A4', 'C#5', 'E5', 'A5'].forEach((m, idx) => {
    notes.push({
      midi: n(m),
      time: t + idx * 0.14,
      duration: 4.0 - idx * 0.12,
      velocity: 0.56 + idx * 0.025,
      hand: idx < 4 ? 'left' : 'right',
    });
  });

  return finalizeNotes(notes);
}

/**
 * 4. INTERSTELLAR â€” Cornfield Chase / First Step (Hans Zimmer, A Minor, 3/4)
 * Begins with crystalline hypnotic 2-note clockwork droplets (A4-E5, B4-E5, C5-E5, D5-E5)
 * and swells into a massive galaxy-spanning cathedral climax across nearly all 88 keys!
 */
function buildInterstellar(): NoteEvent[] {
  const notes: NoteEvent[] = [];
  const beat = 60 / 108;
  const eighth = beat / 2;
  let t = 1.0;

  // Classic 4-bar chord cycle: Fmaj7 -> G6 -> Am -> Em/G
  const cycleSpec: Array<{
    bass: [string, string];
    pulseTop: string;
    pulseLow: string;
    arp: string[];
  }> = [
    { bass: ['F1', 'F2'], pulseLow: 'A4', pulseTop: 'E5', arp: ['F3', 'C4', 'A4', 'E5', 'A4', 'C4'] },
    { bass: ['G1', 'G2'], pulseLow: 'B4', pulseTop: 'E5', arp: ['G3', 'D4', 'B4', 'E5', 'B4', 'D4'] },
    { bass: ['A1', 'A2'], pulseLow: 'C5', pulseTop: 'E5', arp: ['A3', 'E4', 'C5', 'E5', 'C5', 'E4'] },
    { bass: ['E1', 'E2'], pulseLow: 'D5', pulseTop: 'E5', arp: ['E3', 'B3', 'D5', 'E5', 'D5', 'B3'] },
  ];

  // Phase 1: Delicate cosmic clockwork droplets (2 cycles = 8 bars)
  for (let rep = 0; rep < 2; rep++) {
    for (const bar of cycleSpec) {
      for (let step = 0; step < 6; step++) {
        const pitch = step % 2 === 0 ? bar.pulseLow : bar.pulseTop;
        notes.push({
          midi: n(pitch),
          time: t + step * eighth,
          duration: eighth * 1.9,
          velocity: 0.56 + rep * 0.08 + (step === 0 ? 0.08 : 0),
          hand: 'right',
        });
      }
      if (rep === 1) {
        notes.push({
          midi: n(bar.bass[1]),
          time: t,
          duration: eighth * 5.8,
          velocity: 0.62,
          hand: 'left',
        });
      }
      t += eighth * 6;
    }
  }

  // Phase 2: Expanding orbital arpeggios (2 cycles = 8 bars)
  for (let rep = 0; rep < 2; rep++) {
    for (const bar of cycleSpec) {
      notes.push({ midi: n(bar.bass[0]), time: t, duration: eighth * 5.8, velocity: 0.74, hand: 'left' });
      notes.push({ midi: n(bar.bass[1]), time: t, duration: eighth * 5.8, velocity: 0.7, hand: 'left' });

      bar.arp.forEach((p, idx) => {
        notes.push({
          midi: n(p),
          time: t + idx * eighth,
          duration: eighth * 2.1,
          velocity: 0.68 + rep * 0.08,
          hand: idx < 2 ? 'left' : 'right',
        });
      });

      // Soaring melody voice an octave higher
      notes.push({
        midi: n(bar.pulseLow) + 12,
        time: t,
        duration: eighth * 3.0,
        velocity: 0.82 + rep * 0.06,
        hand: 'right',
      });
      notes.push({
        midi: n(bar.pulseTop) + 12,
        time: t + eighth * 3,
        duration: eighth * 3.0,
        velocity: 0.8 + rep * 0.06,
        hand: 'right',
      });

      t += eighth * 6;
    }
  }

  // Phase 3: Full Galactic Organ Climax â€” cascading 16th-note starfall across 7 octaves! (3 cycles)
  const sixteenth = eighth / 2;
  for (let rep = 0; rep < 3; rep++) {
    for (const bar of cycleSpec) {
      // Thunderous bass octaves pulsing on beat 1 & beat 2.5
      notes.push({ midi: n(bar.bass[0]), time: t, duration: eighth * 5.6, velocity: 0.94, hand: 'left' });
      notes.push({ midi: n(bar.bass[1]), time: t, duration: eighth * 5.6, velocity: 0.9, hand: 'left' });
      notes.push({ midi: n(bar.bass[1]) + 12, time: t + eighth * 2, duration: eighth * 3.5, velocity: 0.84, hand: 'left' });

      // Rapid 12-note 16th-note shimmering constellation arpeggio
      for (let i = 0; i < 12; i++) {
        const baseNote = bar.arp[i % bar.arp.length];
        const octaveLift = i >= 6 ? 12 : 0;
        notes.push({
          midi: Math.min(104, n(baseNote) + octaveLift),
          time: t + i * sixteenth,
          duration: sixteenth * 2.4,
          velocity: 0.78 + (i % 3 === 0 ? 0.14 : 0),
          hand: i < 4 ? 'left' : 'right',
        });
      }

      // Monumental high octave melody bells
      notes.push({
        midi: n(bar.pulseLow) + 12,
        time: t,
        duration: eighth * 5.2,
        velocity: 0.96,
        hand: 'right',
      });
      if (rep >= 1) {
        notes.push({
          midi: n(bar.pulseTop) + 24,
          time: t + eighth * 3,
          duration: eighth * 3.0,
          velocity: 0.92,
          hand: 'right',
        });
      }

      t += eighth * 6;
    }
  }

  // Cosmic fade-out echo back to lone A4-E5 droplets
  for (let step = 0; step < 6; step++) {
    notes.push({
      midi: n(step % 2 === 0 ? 'A4' : 'E5'),
      time: t + step * eighth * 1.15,
      duration: 2.2,
      velocity: 0.62 - step * 0.07,
      hand: 'right',
    });
  }
  notes.push({ midi: n('A1'), time: t, duration: 5.0, velocity: 0.68, hand: 'left' });
  notes.push({ midi: n('A2'), time: t + 0.05, duration: 5.0, velocity: 0.62, hand: 'left' });

  return finalizeNotes(notes);
}

/**
 * 5. NOCTURNE OP. 9 NO. 2 â€” FrÃ©dÃ©ric Chopin (Eb Major, 12/8 Romantic Bel Canto)
 * Classic expressive singing right-hand melody (Bb4 -> G5 -> F5-G5-F5-Eb5 -> C5)
 * over graceful waltz-nocturne stride chords.
 */
function buildChopinNocturne(): NoteEvent[] {
  const notes: NoteEvent[] = [];
  const beat = 60 / 64;
  const eighth = beat / 3; // 12/8 compound triplet feel
  let t = 1.2;

  interface ChopinBar {
    lh: Array<{ notes: string[]; step: number; vel: number }>;
    rh: Array<{ note: string; step: number; dur: number; vel: number }>;
  }

  const phrase: ChopinBar[] = [
    // Bar 1: Pickup Bb4 -> soaring G5 over Eb major stride
    {
      lh: [
        { notes: ['Eb2'], step: 0, vel: 0.68 },
        { notes: ['G3', 'Bb3', 'Eb4'], step: 1, vel: 0.5 },
        { notes: ['G3', 'Bb3', 'Eb4'], step: 2, vel: 0.46 },
        { notes: ['G2'], step: 3, vel: 0.64 },
        { notes: ['Bb3', 'Eb4', 'G4'], step: 4, vel: 0.5 },
        { notes: ['Bb3', 'Eb4', 'G4'], step: 5, vel: 0.46 },
        { notes: ['Ab2'], step: 6, vel: 0.66 },
        { notes: ['C4', 'Eb4', 'Ab4'], step: 7, vel: 0.52 },
        { notes: ['C4', 'Eb4', 'Ab4'], step: 8, vel: 0.48 },
        { notes: ['Bb2'], step: 9, vel: 0.64 },
        { notes: ['D4', 'F4', 'Ab4'], step: 10, vel: 0.5 },
        { notes: ['D4', 'F4', 'Ab4'], step: 11, vel: 0.46 },
      ],
      rh: [
        { note: 'Bb4', step: 0, dur: 1.2, vel: 0.72 },
        { note: 'G5', step: 1, dur: 4.5, vel: 0.86 },
        { note: 'F5', step: 6, dur: 1.4, vel: 0.8 },
        { note: 'G5', step: 7.5, dur: 1.2, vel: 0.82 },
        { note: 'F5', step: 9, dur: 1.4, vel: 0.78 },
        { note: 'Eb5', step: 10.5, dur: 1.8, vel: 0.76 },
      ],
    },
    // Bar 2: Expressive turn C5 -> Bb4 -> G5 -> Bb5
    {
      lh: [
        { notes: ['Eb2'], step: 0, vel: 0.68 },
        { notes: ['G3', 'Bb3', 'Eb4'], step: 1, vel: 0.5 },
        { notes: ['G3', 'Bb3', 'Eb4'], step: 2, vel: 0.46 },
        { notes: ['C2'], step: 3, vel: 0.66 },
        { notes: ['G3', 'C4', 'Eb4'], step: 4, vel: 0.52 },
        { notes: ['G3', 'C4', 'Eb4'], step: 5, vel: 0.48 },
        { notes: ['F2'], step: 6, vel: 0.66 },
        { notes: ['Ab3', 'C4', 'F4'], step: 7, vel: 0.52 },
        { notes: ['Ab3', 'C4', 'F4'], step: 8, vel: 0.48 },
        { notes: ['Bb1'], step: 9, vel: 0.66 },
        { notes: ['Ab3', 'D4', 'F4'], step: 10, vel: 0.52 },
        { notes: ['Ab3', 'D4', 'F4'], step: 11, vel: 0.48 },
      ],
      rh: [
        { note: 'Bb4', step: 0, dur: 2.8, vel: 0.74 },
        { note: 'C5', step: 3, dur: 3.0, vel: 0.8 },
        { note: 'Ab5', step: 6, dur: 2.6, vel: 0.88 },
        { note: 'G5', step: 8.5, dur: 1.4, vel: 0.82 },
        { note: 'F5', step: 10, dur: 2.0, vel: 0.78 },
      ],
    },
    // Bar 3: Singing climb Bb4 -> G5 -> Bb5 -> C6 -> Bb5 -> G5
    {
      lh: [
        { notes: ['Eb2'], step: 0, vel: 0.7 },
        { notes: ['G3', 'Bb3', 'Eb4'], step: 1, vel: 0.52 },
        { notes: ['G3', 'Bb3', 'Eb4'], step: 2, vel: 0.48 },
        { notes: ['G2'], step: 3, vel: 0.68 },
        { notes: ['Bb3', 'Eb4', 'G4'], step: 4, vel: 0.54 },
        { notes: ['Bb3', 'Eb4', 'G4'], step: 5, vel: 0.5 },
        { notes: ['Ab2'], step: 6, vel: 0.72 },
        { notes: ['C4', 'Eb4', 'Ab4'], step: 7, vel: 0.56 },
        { notes: ['C4', 'Eb4', 'Ab4'], step: 8, vel: 0.52 },
        { notes: ['F2'], step: 9, vel: 0.68 },
        { notes: ['C4', 'Eb4', 'A4'], step: 10, vel: 0.54 },
        { notes: ['C4', 'Eb4', 'A4'], step: 11, vel: 0.5 },
      ],
      rh: [
        { note: 'Eb5', step: 0, dur: 2.5, vel: 0.78 },
        { note: 'G5', step: 2.5, dur: 1.5, vel: 0.82 },
        { note: 'Bb5', step: 4, dur: 2.0, vel: 0.88 },
        { note: 'C6', step: 6, dur: 2.8, vel: 0.94 },
        { note: 'Bb5', step: 9, dur: 1.5, vel: 0.86 },
        { note: 'A5', step: 10.5, dur: 1.6, vel: 0.84 },
      ],
    },
    // Bar 4: Delicate Chopin ornamental cadenza & warm cadence
    {
      lh: [
        { notes: ['Bb1'], step: 0, vel: 0.72 },
        { notes: ['Bb3', 'D4', 'F4'], step: 1, vel: 0.54 },
        { notes: ['Bb3', 'D4', 'F4'], step: 2, vel: 0.5 },
        { notes: ['Bb1'], step: 3, vel: 0.7 },
        { notes: ['Ab3', 'D4', 'F4'], step: 4, vel: 0.54 },
        { notes: ['Ab3', 'D4', 'F4'], step: 5, vel: 0.5 },
        { notes: ['Eb2'], step: 6, vel: 0.7 },
        { notes: ['G3', 'Bb3', 'Eb4'], step: 7, vel: 0.52 },
        { notes: ['G3', 'Bb3', 'Eb4'], step: 8, vel: 0.48 },
        { notes: ['Bb2'], step: 9, vel: 0.64 },
        { notes: ['Ab3', 'D4', 'F4'], step: 10, vel: 0.5 },
        { notes: ['Ab3', 'D4', 'F4'], step: 11, vel: 0.46 },
      ],
      rh: [
        { note: 'Bb5', step: 0, dur: 2.4, vel: 0.9 },
        { note: 'Ab5', step: 2.5, dur: 1.2, vel: 0.84 },
        { note: 'G5', step: 3.7, dur: 1.2, vel: 0.82 },
        { note: 'F5', step: 4.9, dur: 1.1, vel: 0.78 },
        { note: 'Eb5', step: 6, dur: 4.2, vel: 0.8 },
        { note: 'D5', step: 10.2, dur: 1.8, vel: 0.72 },
      ],
    },
  ];

  // Play 3 expressive variations (2nd with Chopin grace ornaments, 3rd tender resolution)
  for (let v = 0; v < 3; v++) {
    for (const bar of phrase) {
      for (const lhEv of bar.lh) {
        lhEv.notes.forEach((m, idx) => {
          notes.push({
            midi: n(m),
            time: t + lhEv.step * eighth + idx * 0.015,
            duration: eighth * (lhEv.notes.length === 1 ? 2.8 : 1.4),
            velocity: lhEv.vel * (v === 1 ? 1.06 : 0.96),
            hand: 'left',
          });
        });
      }
      for (const rhEv of bar.rh) {
        notes.push({
          midi: n(rhEv.note),
          time: t + rhEv.step * eighth,
          duration: rhEv.dur * eighth,
          velocity: Math.min(0.96, rhEv.vel * (v === 1 ? 1.06 : 1.0)),
          hand: 'right',
        });
        // Add shimmering harmonic grace note on variation 2
        if (v === 1 && rhEv.dur >= 2.4) {
          notes.push({
            midi: Math.min(104, n(rhEv.note) + 12),
            time: t + (rhEv.step + 0.5) * eighth,
            duration: rhEv.dur * eighth * 0.7,
            velocity: rhEv.vel * 0.62,
            hand: 'right',
          });
        }
      }
      t += eighth * 12;
    }
  }

  // Final Eb major nocturne harp-like chord
  ['Eb2', 'Bb2', 'Eb3', 'G3', 'Bb3', 'Eb4', 'G4', 'Bb4', 'Eb5'].forEach((m, i) => {
    notes.push({
      midi: n(m),
      time: t + i * 0.14,
      duration: 4.4,
      velocity: 0.52 + i * 0.025,
      hand: i < 4 ? 'left' : 'right',
    });
  });

  return finalizeNotes(notes);
}

export const PIANO_TRACKS: PianoTrackConfig[] = [
  {
    id: 'clair-de-lune',
    title: 'Clair de Lune',
    composer: 'Claude Debussy',
    subtitleVi: 'Ãnh trÄƒng 9/8 bay bá»•ng, há»£p Ã¢m ráº£i mÆ°á»£t mÃ  trÃªn máº·t há»“ Ä‘Ãªm',
    mood: 'moonlight',
    bpm: 68,
    embeddedNotes: buildClairDeLune(),
  },
  {
    id: 'river-flows-in-you',
    title: 'River Flows in You',
    composer: 'Yiruma',
    subtitleVi: 'Giai Ä‘iá»‡u lÃ£ng máº¡n kinh Ä‘iá»ƒn vá»›i dÃ²ng suá»‘i ná»‘t mÃ³c kÃ©p tuÃ´n rÆ¡i',
    mood: 'aurora',
    bpm: 74,
    embeddedNotes: buildRiverFlowsInYou(),
  },
  {
    id: 'interstellar-first-step',
    title: 'Interstellar (Cornfield Chase)',
    composer: 'Hans Zimmer',
    subtitleVi: 'Cao trÃ o ngÃ¢n hÃ  ká»‹ch tÃ­nh, bÃ¹ng ná»• dáº£i ná»‘t rá»™ng kháº¯p 88 phÃ­m',
    mood: 'golden',
    bpm: 108,
    embeddedNotes: buildInterstellar(),
  },
  {
    id: 'moonlight-sonata',
    title: 'Moonlight Sonata (Mvt. 1)',
    composer: 'Ludwig van Beethoven',
    subtitleVi: 'Äoáº¡n chÃ¹m ba C# thá»© sÃ¢u láº¯ng huyá»n bÃ­ cÃ¹ng bÃ¨ tráº§m vang vá»ng',
    mood: 'moonlight',
    bpm: 56,
    embeddedNotes: buildMoonlightSonata(),
  },
  {
    id: 'chopin-nocturne-op9-2',
    title: 'Nocturne Op. 9 No. 2',
    composer: 'FrÃ©dÃ©ric Chopin',
    subtitleVi: 'Dáº¡ khÃºc Eâ™­ trÆ°á»Ÿng trá»¯ tÃ¬nh, ngÃ¢n nga vÃ  láº¥p lÃ¡nh nhÆ° Ã¡nh náº¿n',
    mood: 'golden',
    bpm: 64,
    embeddedNotes: buildChopinNocturne(),
  },
];
