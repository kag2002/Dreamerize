import { getInteractionById, InteractionMotionKind } from '../../../shared/data/spiritInteractions';
import { InteractionId } from '../../../shared/types/multiplayer';

export type ChoreographyFrameMode = 'calm' | 'dance' | 'frenzy' | 'pose' | 'hop';

export interface InteractionPoseDelta {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  squashX: number;
  stretchY: number;
  tiltZ: number;
  tiltX: number;
  spinSign: -1 | 1;
  pivotCenter: boolean;
  frameMode: ChoreographyFrameMode;
  frameRateHz: number;
}

export function createInteractionPoseDelta(): InteractionPoseDelta {
  return {
    offsetX: 0,
    offsetY: 0,
    offsetZ: 0,
    squashX: 1,
    stretchY: 1,
    tiltZ: 0,
    tiltX: 0,
    spinSign: 1,
    pivotCenter: false,
    frameMode: 'dance',
    frameRateHz: 6,
  };
}

export function resetInteractionPoseDelta(out: InteractionPoseDelta): void {
  out.offsetX = 0;
  out.offsetY = 0;
  out.offsetZ = 0;
  out.squashX = 1;
  out.stretchY = 1;
  out.tiltZ = 0;
  out.tiltX = 0;
  out.spinSign = 1;
  out.pivotCenter = false;
  out.frameMode = 'dance';
  out.frameRateHz = 6;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep01(v: number): number {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
}

function setPose(
  out: InteractionPoseDelta,
  frameMode: ChoreographyFrameMode,
  frameRateHz: number,
  offsetX = 0,
  offsetY = 0,
  squashX = 1,
  stretchY = 1,
  tiltZ = 0,
  tiltX = 0,
  spinSign: -1 | 1 = 1,
  pivotCenter = false,
  offsetZ = 0
): void {
  out.offsetX = offsetX;
  out.offsetY = offsetY;
  out.offsetZ = offsetZ;
  out.squashX = squashX;
  out.stretchY = stretchY;
  out.tiltZ = tiltZ;
  out.tiltX = tiltX;
  out.spinSign = spinSign;
  out.pivotCenter = pivotCenter;
  out.frameMode = frameMode;
  out.frameRateHz = frameRateHz;
}

function evalWindupLunge(
  p: number,
  t: number,
  lungeDist: number,
  lungeLean: number,
  peakSquashX: number,
  frameMode: ChoreographyFrameMode,
  out: InteractionPoseDelta
): void {
  if (p < 0.22) {
    const k = smoothstep01(p / 0.22);
    setPose(out, 'calm', 4, -0.2 * k, -0.06 * k, 1 - 0.08 * k, 1 - 0.08 * k, 0.18 * k, -0.06 * k);
  } else if (p < 0.52) {
    const k = Math.sin(((p - 0.22) / 0.3) * Math.PI * 0.5);
    setPose(
      out,
      frameMode,
      9,
      -0.2 + (lungeDist + 0.2) * k,
      0.18 * Math.sin(((p - 0.22) / 0.3) * Math.PI),
      1 + (peakSquashX - 1) * k,
      1 - 0.08 * k,
      -lungeLean * k,
      0.12 * k,
      1,
      false,
      0.16 * k
    );
  } else {
    const rec = clamp01((p - 0.52) / 0.48);
    const decay = Math.exp(-rec * 3.8);
    const bounce = Math.sin(rec * Math.PI * 2.5) * 0.08 * decay;
    setPose(
      out,
      'pose',
      5,
      lungeDist * decay + bounce,
      Math.max(0, Math.sin(t * 9) * 0.04 * decay),
      1 + (peakSquashX - 1) * decay,
      1 - bounce * 0.6,
      -lungeLean * decay * 0.8,
      0.1 * decay,
      1,
      false,
      0.12 * decay
    );
  }
}

function evalMotionFallback(
  motion: InteractionMotionKind,
  p: number,
  t: number,
  out: InteractionPoseDelta
): void {
  switch (motion) {
    case 'spin': {
      const wave = Math.cos(t * 10);
      setPose(
        out,
        'pose',
        6,
        Math.sin(t * 5) * 0.14,
        0.16 * Math.sin(p * Math.PI),
        Math.max(0.28, Math.abs(wave)),
        1.06,
        Math.sin(t * 5) * 0.08,
        0,
        wave >= 0 ? 1 : -1
      );
      return;
    }
    case 'twirl': {
      const wave = Math.cos(t * 14);
      setPose(
        out,
        'dance',
        8,
        Math.sin(t * 6.5) * 0.2,
        Math.abs(Math.sin(t * 6.5)) * 0.26,
        Math.max(0.28, Math.abs(wave)),
        1.05,
        Math.sin(t * 6.5) * 0.1,
        0,
        wave >= 0 ? 1 : -1
      );
      return;
    }
    case 'flip': {
      const air = Math.sin(p * Math.PI);
      setPose(out, 'pose', 6, 0, air * 1.1, 1 - 0.06 * air, 1 + 0.1 * air, -p * Math.PI * 2, 0, 1, true);
      return;
    }
    case 'sit': {
      const ease = smoothstep01(p < 0.85 ? p / 0.2 : (1 - p) / 0.15);
      setPose(
        out,
        'calm',
        1.8,
        Math.sin(t * 2.4) * 0.05 * ease,
        -0.1 * ease,
        1 + 0.16 * ease,
        1 - 0.24 * ease,
        Math.sin(t * 2.2) * 0.05 * ease,
        -0.08 * ease
      );
      return;
    }
    case 'levitate': {
      const lift = smoothstep01(p < 0.82 ? p / 0.24 : (1 - p) / 0.18);
      setPose(
        out,
        'calm',
        1.6,
        Math.sin(t * 2.1) * 0.1 * lift,
        (0.56 + Math.sin(t * 2.8) * 0.16) * lift,
        1 + 0.03 * Math.sin(t * 3.0),
        1 + 0.04 * Math.sin(t * 3.0),
        Math.sin(t * 1.8) * 0.08 * lift,
        -0.06 * lift
      );
      return;
    }
    case 'launch':
    case 'jump': {
      const air = Math.sin(p * Math.PI);
      setPose(
        out,
        'hop',
        6,
        Math.sin(t * 8) * 0.06,
        air * 1.35,
        1 - 0.12 * air,
        1 + 0.18 * air,
        Math.sin(t * 6) * 0.08 * air,
        -0.1 * air
      );
      return;
    }
    case 'bonk':
      evalWindupLunge(p, t, 0.42, 0.24, 1.24, 'frenzy', out);
      return;
    case 'pop':
    case 'toast':
    case 'cheer':
    case 'wave':
    default: {
      const hop = Math.abs(Math.sin(t * 7.5));
      setPose(
        out,
        'dance',
        7,
        Math.sin(t * 7.5) * 0.22,
        hop * 0.34,
        1 + 0.06 * (1 - hop),
        1 + 0.09 * hop,
        Math.sin(t * 7.5) * 0.18,
        0.04 * Math.cos(t * 7.5)
      );
      return;
    }
  }
}

/**
 * Computes distinctive per-interaction body choreography shared 1:1 between
 * the 3D scene sprite (`PixelAvatarEntity`) and the Discovery live preview (`LiveVfxInteractionPreview`).
 * Zero heap allocation: mutates caller-owned `out` struct in place.
 */
export function evaluateInteractionChoreography(
  interactionId: InteractionId,
  progress: number,
  elapsedSec: number,
  out: InteractionPoseDelta
): void {
  const p = clamp01(progress);
  const t = Math.max(0, elapsedSec);

  switch (interactionId) {
    case 'backflip': {
      if (p < 0.16) {
        const k = smoothstep01(p / 0.16);
        setPose(out, 'calm', 4, -0.06 * k, -0.08 * k, 1 + 0.18 * k, 1 - 0.22 * k, 0.12 * k, 0.1 * k);
      } else if (p < 0.84) {
        const airP = (p - 0.16) / 0.68;
        const arc = Math.sin(airP * Math.PI);
        setPose(
          out,
          'pose',
          6,
          Math.sin(airP * Math.PI) * 0.12,
          arc * 1.18,
          1 - 0.06 * arc,
          1 + 0.12 * arc,
          -airP * Math.PI * 2,
          0,
          1,
          true
        );
      } else {
        const land = clamp01((p - 0.84) / 0.16);
        const cushion = Math.sin(land * Math.PI);
        setPose(out, 'calm', 4, 0, -0.07 * cushion, 1 + 0.22 * cushion, 1 - 0.22 * cushion, 0, 0);
      }
      return;
    }

    case 'uiia-spin': {
      const ramp = smoothstep01(p < 0.88 ? p / 0.35 : (1 - p) / 0.12);
      const omega = 12 + 18 * ramp;
      const phase = t * omega;
      const wave = Math.cos(phase);
      setPose(
        out,
        'frenzy',
        12,
        Math.sin(t * 28) * 0.07 * ramp,
        (0.28 + Math.abs(Math.sin(t * 18)) * 0.1) * ramp,
        Math.max(0.24, Math.abs(wave)),
        1 + 0.1 * Math.sin(phase * 2) * ramp,
        Math.sin(t * 22) * 0.1 * ramp,
        0,
        wave >= 0 ? 1 : -1
      );
      return;
    }

    case 'pedro-spin': {
      const wave = Math.cos(t * 14);
      const bounce = Math.abs(Math.sin(t * 7.5));
      setPose(
        out,
        'dance',
        9,
        Math.sin(t * 7.5) * 0.28,
        bounce * 0.3,
        Math.max(0.26, Math.abs(wave)),
        1 + 0.1 * bounce,
        Math.sin(t * 7.5) * 0.14,
        0,
        wave >= 0 ? 1 : -1
      );
      return;
    }

    case 'maxwell-loop': {
      const wave = Math.cos(t * 7.5);
      const bob = Math.abs(Math.sin(t * 3.75));
      setPose(
        out,
        'calm',
        3,
        Math.sin(t * 3.75) * 0.08,
        bob * 0.12,
        Math.max(0.26, Math.abs(wave)),
        1 + 0.04 * (1 - bob),
        Math.sin(t * 3.75) * 0.05,
        0,
        wave >= 0 ? 1 : -1
      );
      return;
    }

    case 'spin-twirl': {
      const wave = Math.cos(t * 11.5);
      const rise = Math.sin(p * Math.PI);
      setPose(
        out,
        'pose',
        6,
        0,
        rise * 0.36,
        Math.max(0.26, Math.abs(wave)),
        1 + 0.12 * rise,
        Math.sin(t * 6) * 0.08,
        0,
        wave >= 0 ? 1 : -1
      );
      return;
    }

    case 'corgi-shake': {
      const wag = Math.sin(t * 18);
      const pulse = Math.abs(Math.cos(t * 18));
      setPose(
        out,
        'dance',
        10,
        wag * 0.22,
        pulse * 0.16,
        1 + 0.14 * (1 - pulse),
        1 - 0.08 * (1 - pulse),
        wag * 0.24,
        0.08,
        wag >= 0 ? 1 : -1
      );
      return;
    }

    case 'cow-boogie': {
      const sway = Math.sin(t * 6.5);
      const beat = Math.abs(Math.sin(t * 6.5));
      setPose(
        out,
        'dance',
        7,
        sway * 0.34,
        beat * 0.22,
        1 + 0.08 * (1 - beat),
        1 + 0.08 * beat,
        -sway * 0.22,
        0.06 * Math.cos(t * 13)
      );
      return;
    }

    case 'rock-out': {
      const bang = Math.sin(t * 14);
      setPose(
        out,
        'frenzy',
        10,
        Math.sin(t * 7) * 0.14,
        Math.abs(bang) * 0.16,
        1 + 0.08 * Math.max(0, -bang),
        1 + 0.12 * Math.max(0, bang),
        Math.sin(t * 7) * 0.16,
        -0.16 + bang * 0.22
      );
      return;
    }

    case 'bongo-jam':
    case 'keyboard-jam': {
      const slam = Math.sin(t * 20);
      setPose(
        out,
        'frenzy',
        12,
        Math.sin(t * 10) * 0.14,
        Math.abs(slam) * 0.14,
        1 + 0.1 * Math.abs(slam),
        1 - 0.08 * Math.abs(slam),
        slam * 0.17,
        0.1 + slam * 0.08
      );
      return;
    }

    case 'bonk-tap':
      evalWindupLunge(p, t, 0.44, 0.26, 1.24, 'frenzy', out);
      return;

    case 'salad-nope':
      evalWindupLunge(p, t, 0.36, 0.2, 1.18, 'pose', out);
      return;

    case 'borzoi-reach': {
      const stretch = Math.sin(p * Math.PI);
      const bob = Math.sin(t * 9) * 0.05;
      setPose(
        out,
        'pose',
        6,
        0.48 * stretch,
        0.08 * stretch + bob,
        1 + 0.32 * stretch,
        1 - 0.1 * stretch,
        -0.1 * stretch,
        0.16 * stretch,
        1,
        false,
        0.18 * stretch
      );
      return;
    }

    case 'grumpy-nope': {
      const shake = Math.sin(t * 24) * 0.12;
      setPose(
        out,
        'calm',
        3,
        shake,
        -0.06,
        1.14,
        0.84,
        Math.sin(t * 24) * 0.1,
        0.05
      );
      return;
    }

    case 'high-five':
    case 'fist-bump':
      evalWindupLunge(p, t, 0.38, 0.16, 1.14, 'dance', out);
      return;

    case 'marmot-scream': {
      if (p < 0.18) {
        const k = smoothstep01(p / 0.18);
        setPose(out, 'calm', 4, 0, -0.08 * k, 1 + 0.18 * k, 1 - 0.2 * k, 0, 0.12 * k);
      } else if (p < 0.78) {
        const screamK = Math.min(1, (p - 0.18) / 0.12);
        const tremor = Math.sin(t * 38) * 0.08;
        setPose(
          out,
          'frenzy',
          12,
          tremor,
          0.32 * screamK + Math.abs(Math.sin(t * 24)) * 0.08,
          1 - 0.12 * screamK,
          1 + 0.28 * screamK,
          Math.sin(t * 34) * 0.1,
          -0.24 * screamK
        );
      } else {
        const rec = 1 - smoothstep01((p - 0.78) / 0.22);
        setPose(out, 'pose', 6, 0, 0.2 * rec, 1 - 0.06 * rec, 1 + 0.1 * rec, 0, -0.1 * rec);
      }
      return;
    }

    case 'noot-noot': {
      // Twin Pingu horn-puff bursts: rapid inhale squish then forward trumpet flare
      const beat = (p * 2) % 1;
      if (beat < 0.28) {
        const inK = Math.sin((beat / 0.28) * Math.PI);
        setPose(out, 'calm', 5, -0.06 * inK, -0.06 * inK, 1 + 0.16 * inK, 1 - 0.16 * inK, 0.1 * inK, -0.1 * inK);
      } else {
        const blast = Math.sin(((beat - 0.28) / 0.72) * Math.PI);
        setPose(
          out,
          'frenzy',
          10,
          0.24 * blast,
          0.22 * blast,
          1 + 0.26 * blast,
          1 + 0.12 * blast,
          -0.22 * blast,
          0.24 * blast
        );
      }
      return;
    }

    case 'goose-honk': {
      // Mischievous low neck-jab chase: forward horizontal dart & rapid peck flutter
      const jab = Math.sin(clamp01(p / 0.65) * Math.PI);
      const step = Math.sin(t * 22);
      setPose(
        out,
        'frenzy',
        11,
        0.42 * jab + step * 0.05,
        Math.abs(step) * 0.14 - 0.05 * (1 - jab),
        1 + 0.18 * jab,
        1 - 0.12 * jab,
        -0.3 * jab + step * 0.08,
        0.2 * jab
      );
      return;
    }

    case 'red-panda-boo':
    case 'ghost-boo': {
      if (p < 0.2) {
        const k = smoothstep01(p / 0.2);
        setPose(out, 'calm', 4, 0, -0.1 * k, 1 + 0.16 * k, 1 - 0.2 * k, 0, 0.1 * k);
      } else {
        const q = (p - 0.2) / 0.8;
        const arc = Math.sin(Math.min(1, q * 1.35) * Math.PI);
        const puff = Math.exp(-q * 1.8);
        setPose(
          out,
          'pose',
          8,
          Math.sin(t * 14) * 0.1 * puff,
          arc * 0.62,
          1 + 0.26 * puff,
          1 + 0.24 * puff,
          Math.sin(t * 16) * 0.14 * puff,
          -0.1 * puff
        );
      }
      return;
    }

    case 'slime-bounce': {
      const cycle = (p * 3) % 1;
      if (cycle < 0.24) {
        const sq = Math.sin((cycle / 0.24) * Math.PI);
        setPose(out, 'calm', 5, 0, -0.06 * sq, 1 + 0.28 * sq, 1 - 0.28 * sq, 0, 0);
      } else {
        const air = Math.sin(((cycle - 0.24) / 0.76) * Math.PI);
        setPose(
          out,
          'hop',
          7,
          Math.sin(t * 6) * 0.08,
          air * 0.95,
          1 - 0.18 * air,
          1 + 0.26 * air,
          Math.sin(t * 6) * 0.08 * air,
          0
        );
      }
      return;
    }

    case 'moo-chomp': {
      // Rhythmic pasture grazing dip & sideways chew sway
      const nibble = Math.abs(Math.sin(t * 11));
      const chew = Math.sin(t * 5.5);
      const graze = smoothstep01(p < 0.84 ? p / 0.2 : (1 - p) / 0.16);
      setPose(
        out,
        'dance',
        7,
        chew * 0.2 * graze,
        -0.08 * graze + nibble * 0.14 * graze,
        1 + 0.12 * (1 - nibble) * graze,
        1 - 0.18 * graze + nibble * 0.12 * graze,
        chew * 0.14 * graze,
        0.26 * graze * nibble
      );
      return;
    }

    case 'rocket-launch':
    case 'victory-jump': {
      if (p < 0.18) {
        const k = smoothstep01(p / 0.18);
        setPose(
          out,
          'calm',
          5,
          Math.sin(t * 36) * 0.05 * k,
          -0.08 * k,
          1 + 0.2 * k,
          1 - 0.24 * k,
          Math.sin(t * 32) * 0.06 * k,
          0
        );
      } else if (p < 0.85) {
        const air = Math.sin(((p - 0.18) / 0.67) * Math.PI);
        setPose(
          out,
          'hop',
          8,
          0,
          air * 1.65,
          1 - 0.14 * air,
          1 + 0.22 * air,
          -0.12 * air,
          -0.14 * air
        );
      } else {
        const land = (p - 0.85) / 0.15;
        const sq = Math.sin(land * Math.PI);
        setPose(out, 'pose', 6, 0, -0.06 * sq, 1 + 0.22 * sq, 1 - 0.2 * sq, 0, 0);
      }
      return;
    }

    case 'stonks-pump': {
      // Ascending 3-tier candlestick step-hops finishing in a bullish skyward flex
      const stepIdx = Math.min(2, Math.floor(p * 3));
      const sub = (p * 3) % 1;
      const hop = Math.sin(sub * Math.PI);
      const tierY = (stepIdx + sub * 0.7) * 0.28;
      const fadeOut = p > 0.82 ? 1 - smoothstep01((p - 0.82) / 0.18) : 1;
      setPose(
        out,
        'hop',
        8,
        (stepIdx - 1) * 0.16 * fadeOut,
        (tierY + hop * 0.36) * fadeOut,
        1 - 0.08 * hop,
        1 + 0.18 * fadeOut + 0.08 * hop,
        -0.18 * fadeOut,
        -0.1 * fadeOut
      );
      return;
    }

    case 'zen-meditate':
    case 'ocean-float':
    case 'moon-gaze':
    case 'star-wish':
    case 'aqua-blush':
      evalMotionFallback('levitate', p, t, out);
      return;

    case 'forest-nap': {
      const ease = smoothstep01(p < 0.85 ? p / 0.2 : (1 - p) / 0.15);
      const nod = Math.max(0, Math.sin(t * 1.6));
      setPose(
        out,
        'calm',
        1.4,
        0,
        -0.1 * ease,
        1 + (0.16 + 0.03 * nod) * ease,
        1 - (0.24 + 0.03 * nod) * ease,
        Math.sin(t * 1.4) * 0.06 * ease,
        0.16 * nod * ease
      );
      return;
    }

    case 'sit-chill':
    case 'tea-zen':
    case 'this-is-fine':
    case 'coffee-break':
      evalMotionFallback('sit', p, t, out);
      return;

    case 'dab-pose': {
      const hold = smoothstep01(p < 0.82 ? p / 0.18 : (1 - p) / 0.18);
      const hop = p < 0.22 ? Math.sin((p / 0.22) * Math.PI) * 0.34 : 0;
      setPose(out, 'pose', 5, 0.2 * hold, hop, 1 + 0.06 * hold, 1 + 0.08 * hold, -0.34 * hold, 0.1 * hold);
      return;
    }

    case 'deal-shades': {
      const cool = smoothstep01(p < 0.85 ? p / 0.22 : (1 - p) / 0.15);
      setPose(
        out,
        'pose',
        3,
        -0.1 * cool,
        Math.sin(t * 3.5) * 0.04 * cool,
        1 + 0.05 * cool,
        1 + 0.05 * cool,
        0.18 * cool,
        -0.16 * cool
      );
      return;
    }

    case 'crown-bow': {
      const bow = Math.sin(p * Math.PI);
      setPose(out, 'pose', 4, 0.1 * bow, -0.06 * bow, 1 + 0.08 * bow, 1 - 0.12 * bow, -0.08 * bow, 0.34 * bow);
      return;
    }

    case 'eureka-idea': {
      const pop = Math.exp(-Math.pow((p - 0.24) / 0.14, 2));
      setPose(out, 'pose', 7, 0, pop * 0.72, 1 - 0.14 * pop, 1 + 0.24 * pop, Math.sin(t * 10) * 0.06, -0.08 * pop);
      return;
    }

    case 'violin-cry':
    case 'im-fine-like': {
      const sway = Math.sin(t * 3.4);
      const quiver = Math.sin(t * 24) * 0.035;
      setPose(
        out,
        'calm',
        2.5,
        sway * 0.09,
        -0.05,
        1 + 0.06,
        0.9 + Math.sin(t * 6.8) * 0.03,
        sway * 0.12 + quiver,
        0.1
      );
      return;
    }

    case 'side-eye': {
      const turn = smoothstep01(p < 0.82 ? p / 0.2 : (1 - p) / 0.18);
      setPose(out, 'pose', 3, -0.08 * turn, 0, 1 - 0.22 * turn, 1 + 0.04 * turn, 0.14 * turn, 0);
      return;
    }

    case 'pizza-party': {
      // Playful pizza-chef toss & half-turn spin juggle
      const toss = Math.abs(Math.sin(t * 7.5));
      const flip = Math.cos(t * 7.5) >= 0 ? 1 : -1;
      setPose(
        out,
        'dance',
        9,
        Math.sin(t * 5) * 0.24,
        toss * 0.56,
        0.92 + 0.16 * (1 - toss),
        1 + 0.14 * toss,
        Math.sin(t * 7.5) * 0.2,
        -0.08 * toss,
        flip
      );
      return;
    }

    case 'group-cheer':
    case 'confetti-pop':
    case 'party-popper': {
      const hop = Math.abs(Math.sin(t * 8.5));
      setPose(
        out,
        'dance',
        9,
        Math.sin(t * 8.5) * 0.2,
        hop * 0.44,
        1 + 0.12 * (1 - hop),
        1 + 0.12 * hop,
        Math.sin(t * 8.5) * 0.18,
        -0.06 * hop
      );
      return;
    }

    case 'wave-hi':
    case 'tea-toast':
    case 'gg-salute': {
      const spec = getInteractionById(interactionId);
      evalMotionFallback(spec.visualMotion, p, t, out);
      return;
    }

    default: {
      const _exhaustive: never = interactionId;
      void _exhaustive;
      const spec = getInteractionById(interactionId);
      evalMotionFallback(spec.visualMotion, p, t, out);
      return;
    }
  }
}
