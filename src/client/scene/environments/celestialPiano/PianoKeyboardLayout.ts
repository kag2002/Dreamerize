/**
 * Exact 88-key acoustic grand piano geometry math (MIDI 21 = A0 .. MIDI 108 = C8).
 * Monumental 60.65m ethereal liquid-water horizon scale.
 * Single source of truth for key meshes, falling note ribbons, volumetric beams,
 * impact particles, and mirror-lake ripple coordinates.
 */

export const MIDI_MIN = 21; // A0
export const MIDI_MAX = 108; // C8
export const KEY_COUNT = 88;
export const WHITE_KEY_COUNT = 52;
export const BLACK_KEY_COUNT = 36;

/** Pitch classes within an octave: C, C#, D, D#, E, F, F#, G, G#, A, A#, B */
export const IS_BLACK: readonly boolean[] = [
  false, // 0: C
  true,  // 1: C#
  false, // 2: D
  true,  // 3: D#
  false, // 4: E
  false, // 5: F
  true,  // 6: F#
  false, // 7: G
  true,  // 8: G#
  false, // 9: A
  true,  // 10: A#
  false, // 11: B
];

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

/**
 * Titanic 202.18m floating liquid-water keyboard dimensions (world meters).
 * At this megastructure scale, a single black key (2.09m wide x 14.7m long x 1.65m tall)
 * is the exact height of a strolling 1.7m spirit explorer walking across the mirror keys!
 */
export const PIANO_DIMENSIONS = {
  WHITE_W: 3.6,
  GAP_RATIO: 0.08,
  WHITE_GAP: 3.6 * 0.08,
  WHITE_STEP: 3.6 * 1.08, // 3.888m per white key -> 52 keys = 202.18m colossal span!
  WHITE_L: 24.5,
  WHITE_H: 0.85,

  BLACK_W: 3.6 * 0.58, // 2.088m wide
  BLACK_L: 24.5 * 0.6, // 14.7m long
  BLACK_H: 1.65,       // Exact height of a strolling human/spirit explorer!
  BLACK_H_OFFSET: 1.35, // Floating crystal prism monolith bars elevated above liquid white keys

  /** Hovering flush over y = 0 mirror water so keys feel carved out of living liquid glass */
  BRIDGE_Y: 0.62,
  /** World Y where falling crystal notes melt into the liquid white key surface */
  IMPACT_Y: 0.62 + 0.85 * 0.5, // 1.045m
  /** Rear hinge pivot Z (keys extend forward toward +Z) */
  PIVOT_Z: -24.5 * 0.5, // -12.25m
} as const;

export interface PianoKeyMetrics {
  /** MIDI note number (21..108) */
  midi: number;
  /** 0-based index (0..87) */
  keyIndex: number;
  /** World X center of the key */
  x: number;
  /** World Z where falling notes strike & ripples originate */
  zHit: number;
  /** World Y top surface of this specific key at rest */
  surfaceY: number;
  /** World Z center of the key mesh */
  centerZ: number;
  /** Rear hinge Z coordinate */
  pivotZ: number;
  width: number;
  length: number;
  height: number;
  isBlack: boolean;
  octave: number;
  pitchClass: number;
  noteName: string;
  /** 0..51 for white keys, or preceding white key index for black keys */
  whiteSlot: number;
}

export interface KeyboardLayoutResult {
  keyMap: Record<number, PianoKeyMetrics>;
  keyList: PianoKeyMetrics[];
  whiteKeys: PianoKeyMetrics[];
  blackKeys: PianoKeyMetrics[];
  bounds: {
    minX: number;
    maxX: number;
    spanX: number;
    minZ: number;
    maxZ: number;
  };
}

export function getKeyNoteName(midi: number): string {
  const pitchClass = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[pitchClass]}${octave}`;
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Real acoustic piano black-key micro-alignment:
 * C# / F# nudge slightly left (-0.08 * WHITE_W),
 * D# / A# nudge slightly right (+0.08 * WHITE_W),
 * G# stays dead-center on the G/A boundary.
 */
function getBlackKeyMicroOffset(pitchClass: number, whiteW: number): number {
  if (pitchClass === 1 || pitchClass === 6) return -0.08 * whiteW;
  if (pitchClass === 3 || pitchClass === 10) return 0.08 * whiteW;
  return 0;
}

export function buildPianoKeyboardLayout(): KeyboardLayoutResult {
  const {
    WHITE_W,
    WHITE_STEP,
    WHITE_L,
    WHITE_H,
    BLACK_W,
    BLACK_L,
    BLACK_H,
    BLACK_H_OFFSET,
    BRIDGE_Y,
    PIVOT_Z,
  } = PIANO_DIMENSIONS;

  const keyMap: Record<number, PianoKeyMetrics> = {};
  const keyList: PianoKeyMetrics[] = [];
  const whiteKeys: PianoKeyMetrics[] = [];
  const blackKeys: PianoKeyMetrics[] = [];

  let whiteIndex = 0;
  let prevWhiteIndex = 0;

  for (let midi = MIDI_MIN; midi <= MIDI_MAX; midi++) {
    const pitchClass = midi % 12;
    const octave = Math.floor(midi / 12) - 1;
    const isBlack = IS_BLACK[pitchClass];
    const keyIndex = midi - MIDI_MIN;
    const noteName = getKeyNoteName(midi);

    if (!isBlack) {
      const x = (whiteIndex - 25.5) * WHITE_STEP;
      const centerZ = PIVOT_Z + WHITE_L * 0.5;
      const surfaceY = BRIDGE_Y + WHITE_H * 0.5;
      const zHit = PIVOT_Z + WHITE_L * 0.72;

      const metrics: PianoKeyMetrics = {
        midi,
        keyIndex,
        x,
        zHit,
        surfaceY,
        centerZ,
        pivotZ: PIVOT_Z,
        width: WHITE_W,
        length: WHITE_L,
        height: WHITE_H,
        isBlack: false,
        octave,
        pitchClass,
        noteName,
        whiteSlot: whiteIndex,
      };

      keyMap[midi] = metrics;
      keyList.push(metrics);
      whiteKeys.push(metrics);

      prevWhiteIndex = whiteIndex;
      whiteIndex++;
    } else {
      const microOffset = getBlackKeyMicroOffset(pitchClass, WHITE_W);
      const x = (prevWhiteIndex - 25.0) * WHITE_STEP + microOffset;
      const centerZ = PIVOT_Z + BLACK_L * 0.5;
      const surfaceY = BRIDGE_Y + WHITE_H * 0.5 + BLACK_H_OFFSET;
      const zHit = PIVOT_Z + BLACK_L * 0.78;

      const metrics: PianoKeyMetrics = {
        midi,
        keyIndex,
        x,
        zHit,
        surfaceY,
        centerZ,
        pivotZ: PIVOT_Z,
        width: BLACK_W,
        length: BLACK_L,
        height: BLACK_H,
        isBlack: true,
        octave,
        pitchClass,
        noteName,
        whiteSlot: prevWhiteIndex,
      };

      keyMap[midi] = metrics;
      keyList.push(metrics);
      blackKeys.push(metrics);
    }
  }

  const minX = keyMap[MIDI_MIN].x - WHITE_W * 0.5;
  const maxX = keyMap[MIDI_MAX].x + WHITE_W * 0.5;

  return {
    keyMap,
    keyList,
    whiteKeys,
    blackKeys,
    bounds: {
      minX,
      maxX,
      spanX: maxX - minX,
      minZ: PIVOT_Z,
      maxZ: PIVOT_Z + WHITE_L,
    },
  };
}

export const PIANO_LAYOUT = buildPianoKeyboardLayout();
export const KEY_MAP = PIANO_LAYOUT.keyMap;
export const KEY_LIST = PIANO_LAYOUT.keyList;
export const KEYBOARD_BOUNDS = PIANO_LAYOUT.bounds;

/**
 * Computer keyboard mapping for live tactile piano play:
 * Home row A S D F G H J K = C D E F G A B C (white keys)
 * Top row W E   T Y U     = C# D#  F# G# A# (black keys)
 */
export const COMPUTER_KEY_TO_SEMITONE: Readonly<Record<string, number>> = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
  KeyO: 13,
  KeyL: 14,
  KeyP: 15,
  Semicolon: 16,
};
