#!/usr/bin/env node
/**
 * Dreamerize Flagship Product & Cinema Commercial Audio Mixer (V2)
 *
 * Generates frame-accurate, cinema-mastered stereo 48kHz 16-bit PCM WAV masters:
 *   - promo/audio/master-16x9.wav (58.000s, exact match to V2 promo/shot-sheet.json)
 *   - promo/audio/master-9x16.wav (33.000s, exact match to V2 promo/shot-sheet.json)
 *   - promo/audio/audio-cue-sheet.json (exact hit markers, stem map, and EBU R128 QC metrics)
 *
 * Harmonic Architecture: D minor / D Dorian / C major across all 7 world soundtracks,
 * blending seamless cinema transitions with tactile study/UI micro-SFX (frosted-glass card slides,
 * warm mascot emote pops, Pomodoro singing-bowl chime, triptych panel reveals) and resolving to
 * a luminous Picardy-third D-add9 sound logo on the DREAMERIZE Moon Gate lockup.
 */

import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const FFMPEG = "/Applications/CapCut.app/Contents/Resources/ffmpeg";
const SHOT_SHEET_PATH = path.join(ROOT, "promo", "shot-sheet.json");
const AUDIO_OUT_DIR = path.join(ROOT, "promo", "audio");
const SR = 48000;
const TWO_PI = Math.PI * 2;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function dbToGain(db) {
  return Math.pow(10, db / 20);
}

function gainToDb(g) {
  return 20 * Math.log10(Math.max(1e-9, g));
}

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// ---------------------------------------------------------------------------
// WAV I/O and FFmpeg Audio Decoding
// ---------------------------------------------------------------------------

function parseStereoWav16(buf) {
  let offset = 12;
  let channels = 2;
  while (offset + 8 <= buf.length) {
    const id = buf.toString("ascii", offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    if (id === "fmt ") {
      channels = buf.readUInt16LE(offset + 10);
    } else if (id === "data") {
      const start = offset + 8;
      const bytes = Math.min(size, buf.length - start);
      const frameCount = Math.floor(bytes / (2 * channels));
      const left = new Float32Array(frameCount);
      const right = new Float32Array(frameCount);
      if (channels === 2) {
        for (let i = 0; i < frameCount; i++) {
          const p = start + i * 4;
          left[i] = buf.readInt16LE(p) / 32768;
          right[i] = buf.readInt16LE(p + 2) / 32768;
        }
      } else {
        for (let i = 0; i < frameCount; i++) {
          const v = buf.readInt16LE(start + i * 2) / 32768;
          left[i] = v;
          right[i] = v;
        }
      }
      return { left, right, length: frameCount };
    }
    offset += 8 + size + (size & 1);
  }
  throw new Error("WAV data chunk not found");
}

function writeStereoWav16(filePath, left, right) {
  const n = left.length;
  const dataBytes = n * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(dataBytes, 40);

  let p = 44;
  for (let i = 0; i < n; i++) {
    const l = clamp(left[i], -0.9999, 0.9999);
    const r = clamp(right[i], -0.9999, 0.9999);
    buf.writeInt16LE(Math.round(l * 32767), p);
    buf.writeInt16LE(Math.round(r * 32767), p + 2);
    p += 4;
  }
  fs.writeFileSync(filePath, buf);
}

const decodedCache = new Map();

function loadTrackSegment(relPath, offsetSec, durationSec) {
  const absPath = path.join(ROOT, relPath);
  const key = `${absPath}|${offsetSec.toFixed(3)}|${durationSec.toFixed(3)}`;
  if (decodedCache.has(key)) return decodedCache.get(key);

  const buf = execFileSync(
    FFMPEG,
    [
      "-v", "error",
      "-ss", offsetSec.toFixed(4),
      "-t", (durationSec + 0.15).toFixed(4),
      "-i", absPath,
      "-ac", "2",
      "-ar", String(SR),
      "-c:a", "pcm_s16le",
      "-f", "wav",
      "pipe:1",
    ],
    { maxBuffer: 80 * 1024 * 1024 }
  );
  const stereo = parseStereoWav16(buf);
  decodedCache.set(key, stereo);
  return stereo;
}

// ---------------------------------------------------------------------------
// DSP Building Blocks (Biquad Filters, Stereo Hall Reverb, Panning)
// ---------------------------------------------------------------------------

class Biquad {
  constructor() {
    this.b0 = 1; this.b1 = 0; this.b2 = 0;
    this.a1 = 0; this.a2 = 0;
    this.x1 = 0; this.x2 = 0;
    this.y1 = 0; this.y2 = 0;
  }
  setBandpass(freq, q) {
    const f = clamp(freq, 20, SR * 0.45);
    const w0 = TWO_PI * f / SR;
    const alpha = Math.sin(w0) / (2 * Math.max(0.1, q));
    const a0 = 1 + alpha;
    this.b0 = alpha / a0;
    this.b1 = 0;
    this.b2 = -alpha / a0;
    this.a1 = (-2 * Math.cos(w0)) / a0;
    this.a2 = (1 - alpha) / a0;
  }
  setLowpass(freq, q = 0.707) {
    const f = clamp(freq, 20, SR * 0.45);
    const w0 = TWO_PI * f / SR;
    const cw = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * Math.max(0.1, q));
    const a0 = 1 + alpha;
    this.b0 = ((1 - cw) / 2) / a0;
    this.b1 = (1 - cw) / a0;
    this.b2 = ((1 - cw) / 2) / a0;
    this.a1 = (-2 * cw) / a0;
    this.a2 = (1 - alpha) / a0;
  }
  setHighpass(freq, q = 0.707) {
    const f = clamp(freq, 20, SR * 0.45);
    const w0 = TWO_PI * f / SR;
    const cw = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * Math.max(0.1, q));
    const a0 = 1 + alpha;
    this.b0 = ((1 + cw) / 2) / a0;
    this.b1 = -(1 + cw) / a0;
    this.b2 = ((1 + cw) / 2) / a0;
    this.a1 = (-2 * cw) / a0;
    this.a2 = (1 - alpha) / a0;
  }
  process(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x;
    this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

function applyStereoHallReverb(inL, inR, wetMix = 0.38, decay = 0.84, damp = 0.34) {
  const n = inL.length;
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);

  const combLensL = [1559, 1783, 2017, 2287];
  const combLensR = [1601, 1823, 2063, 2333];
  const apLensL = [241, 557];
  const apLensR = [263, 593];

  function runChannel(input, output, combLens, apLens) {
    const combs = combLens.map((len) => ({ buf: new Float32Array(len), idx: 0, lp: 0, len }));
    const aps = apLens.map((len) => ({ buf: new Float32Array(len), idx: 0, len }));
    const preDelayLen = Math.floor(0.022 * SR);
    const preBuf = new Float32Array(preDelayLen);
    let preIdx = 0;

    for (let i = 0; i < n; i++) {
      const x = input[i];
      const delayedIn = preBuf[preIdx];
      preBuf[preIdx] = x;
      preIdx = (preIdx + 1) % preDelayLen;

      let sum = 0;
      for (let c = 0; c < combs.length; c++) {
        const cb = combs[c];
        const y = cb.buf[cb.idx];
        cb.lp = y * (1 - damp) + cb.lp * damp;
        cb.buf[cb.idx] = delayedIn + cb.lp * decay;
        cb.idx = (cb.idx + 1) % cb.len;
        sum += y;
      }
      let v = sum * 0.25;
      for (let a = 0; a < aps.length; a++) {
        const ap = aps[a];
        const bufOut = ap.buf[ap.idx];
        const y = -0.5 * v + bufOut;
        ap.buf[ap.idx] = v + 0.5 * bufOut;
        ap.idx = (ap.idx + 1) % ap.len;
        v = y;
      }
      output[i] = x * (1 - wetMix) + v * wetMix;
    }
  }

  const revInL = new Float32Array(n);
  const revInR = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    revInL[i] = inL[i] * 0.85 + inR[i] * 0.15;
    revInR[i] = inR[i] * 0.85 + inL[i] * 0.15;
  }
  runChannel(revInL, outL, combLensL, apLensL);
  runChannel(revInR, outR, combLensR, apLensR);
  return { left: outL, right: outR };
}

function addStereoInto(destL, destR, srcL, srcR, startSec, gain = 1.0) {
  const startIdx = Math.round(startSec * SR);
  const n = srcL.length;
  for (let i = 0; i < n; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= destL.length) continue;
    destL[idx] += srcL[i] * gain;
    destR[idx] += srcR[i] * gain;
  }
}

function panGains(pan) {
  const angle = (clamp(pan, -1, 1) + 1) * 0.25 * Math.PI;
  return [Math.cos(angle), Math.sin(angle)];
}

// ---------------------------------------------------------------------------
// Procedural Cinema SFX & Tactile Study/UI Micro-SFX (Tuned to D Dorian / D-add9)
// ---------------------------------------------------------------------------

/**
 * Tactile Frosted-Glass UI Card Slide Whoosh:
 * Silky high-Q airy sweep with a refined soft glass settle tap when a product UI panel slides in.
 */
function synthGlassCardSlide(durationSec = 0.42, opts = {}) {
  const { seed = 601, panStart = -0.55, panEnd = 0.15, gain = 0.46 } = opts;
  const rng = mulberry32(seed);
  const n = Math.floor(durationSec * SR);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  const bp = new Biquad();
  const settleT = durationSec * 0.72;
  let phTone = 0;

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const u = t / durationSec;
    const airEnv = Math.sin(Math.pow(u, 0.75) * Math.PI) * smoothstep(0, 0.12, u) * smoothstep(1, 0.68, u);

    if ((i & 15) === 0) {
      const f = 850 + 2600 * Math.pow(u, 1.35);
      bp.setBandpass(f, 3.2);
    }
    const air = bp.process(rng() * 2 - 1) * 1.45 * airEnv;

    // Delicate crystalline settle tap (D6 1174.66Hz + A6 1760Hz)
    let tap = 0;
    if (t >= settleT) {
      const dt = t - settleT;
      const tapEnv = smoothstep(0, 0.003, dt) * Math.exp(-dt * 28);
      tap = (Math.sin(TWO_PI * 1174.66 * dt) * 0.65 + Math.sin(TWO_PI * 1760.0 * dt) * 0.35) * tapEnv * 0.34;
    }

    // Subtle glass shimmer slide harmonic (A5 -> D6)
    const glideHz = 880 + (1174.66 - 880) * smoothstep(0.1, 0.8, u);
    phTone += TWO_PI * glideHz / SR;
    const shimmer = Math.sin(phTone) * airEnv * 0.12;

    const [gL, gR] = panGains(panStart + (panEnd - panStart) * u);
    const sig = (air + shimmer + tap) * gain;
    left[i] = sig * gL;
    right[i] = sig * gR;
  }
  return { left, right };
}

/**
 * Warm Organic Mascot Emote Pop:
 * Playful, tactile double marimba-bubble pop tuned to D Dorian (D4->D5, A4->E5)
 * when live 3D mascots emote or chat bubbles appear.
 */
function synthEmotePop(durationSec = 0.55, opts = {}) {
  const { gain = 0.54, pan = 0.15 } = opts;
  const n = Math.floor(durationSec * SR);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  const pops = [
    { t0: 0.00, fStart: 293.66, fEnd: 622.25, dur: 0.095, amp: 0.72, p: pan - 0.25 }, // D4 -> warm rise
    { t0: 0.09, fStart: 440.00, fEnd: 880.00, dur: 0.120, amp: 0.82, p: pan + 0.25 }, // A4 -> A5 playful pop
  ];

  for (const pop of pops) {
    const startIdx = Math.floor(pop.t0 * SR);
    const [gL, gR] = panGains(pop.p);
    let ph = 0;
    let ph2 = 0;
    for (let i = startIdx; i < n; i++) {
      const t = (i - startIdx) / SR;
      if (t > pop.dur * 3.2) break;
      const u = clamp(t / pop.dur, 0, 1);
      // Fast upward organic bubble chirp
      const f = pop.fStart * Math.pow(pop.fEnd / pop.fStart, smoothstep(0, 0.55, u));
      ph += TWO_PI * f / SR;
      ph2 += TWO_PI * (f * 2.0) / SR;
      const att = smoothstep(0, 0.004, t);
      const dec = Math.exp(-t * 24);
      const v = (Math.sin(ph) * 0.82 + Math.sin(ph2) * 0.18 * Math.exp(-t * 38)) * att * dec * pop.amp * gain;
      left[i] += v * gL;
      right[i] += v * gR;
    }
  }
  return { left, right };
}

/**
 * Delicate Iconic Pomodoro Focus Chime:
 * Warm Zen singing bowl + wooden celesta bell (D5 + A5 + D6) signaling deep focus activation.
 */
function synthPomodoroChime(durationSec = 2.6, opts = {}) {
  const { gain = 0.58 } = opts;
  const n = Math.floor(durationSec * SR);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  // Two gentle staggered strikes: warm singing bowl D5 (587.33Hz) + radiant fifth A5 (880Hz)
  const strikes = [
    { t0: 0.00, f0: 587.33, pan: -0.18, amp: 0.62, decay: 1.15 },
    { t0: 0.11, f0: 880.00, pan: 0.22, amp: 0.44, decay: 1.35 },
    { t0: 0.24, f0: 1174.66, pan: 0.0, amp: 0.26, decay: 1.65 },
  ];

  for (const st of strikes) {
    const startIdx = Math.floor(st.t0 * SR);
    const [gL, gR] = panGains(st.pan);
    for (let i = startIdx; i < n; i++) {
      const t = (i - startIdx) / SR;
      const endFade = smoothstep(durationSec, durationSec - 0.35, i / SR);
      const att = smoothstep(0, 0.005, t);
      // Warm singing-bowl shimmer beating (subtle 1.8Hz amplitude shimmer)
      const shimmer = 0.90 + 0.10 * Math.sin(TWO_PI * 1.8 * t);
      const v = (
        Math.sin(TWO_PI * st.f0 * t) * 0.72 * Math.exp(-t * st.decay) +
        Math.sin(TWO_PI * st.f0 * 2.002 * t) * 0.18 * Math.exp(-t * (st.decay * 2.2)) +
        Math.sin(TWO_PI * st.f0 * 2.756 * t) * 0.10 * Math.exp(-t * (st.decay * 3.8))
      ) * att * shimmer * endFade * st.amp * gain;
      left[i] += v * gL;
      right[i] += v * gR;
    }
  }
  return { left, right };
}

/**
 * Staggered 3-Panel Editorial Triptych Reveal Chime Ticks (left -> center -> right).
 */
function synthPanelRevealTicks(durationSec = 1.4, opts = {}) {
  const { gain = 0.42, staggerSec = 0.15 } = opts;
  const n = Math.floor(durationSec * SR);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  const panels = [
    { t0: 0.0, midi: 74, pan: -0.62 },          // D5 left panel
    { t0: staggerSec, midi: 76, pan: 0.0 },     // E5 center panel
    { t0: staggerSec * 2, midi: 81, pan: 0.62 },// A5 right panel
  ];

  for (const p of panels) {
    const startIdx = Math.floor(p.t0 * SR);
    const f0 = midiToHz(p.midi);
    const [gL, gR] = panGains(p.pan);
    for (let i = startIdx; i < n; i++) {
      const t = (i - startIdx) / SR;
      const att = smoothstep(0, 0.003, t);
      const endFade = smoothstep(durationSec, durationSec - 0.25, i / SR);
      const click = Math.sin(TWO_PI * f0 * 2.0 * t) * Math.exp(-t * 42) * 0.24;
      const bell = (
        Math.sin(TWO_PI * f0 * t) * 0.72 * Math.exp(-t * 2.8) +
        Math.sin(TWO_PI * f0 * 2.756 * t) * 0.18 * Math.exp(-t * 6.5)
      );
      const v = (bell + click) * att * endFade * 0.42 * gain;
      left[i] += v * gL;
      right[i] += v * gR;
    }
  }
  return { left, right };
}

function synthSubRiser(durationSec, opts = {}) {
  const {
    seed = 101,
    startHz = 55,
    endHz = 293.66,
    noiseStartHz = 280,
    noiseEndHz = 5800,
    breathGapSec = 0.048,
    intensity = 1.0,
  } = opts;
  const rng = mulberry32(seed);
  const n = Math.floor(durationSec * SR);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  const bpL = new Biquad();
  const bpR = new Biquad();
  const activeDur = Math.max(0.2, durationSec - breathGapSec);
  const activeN = Math.floor(activeDur * SR);

  let ph1 = 0, ph2 = 0, ph3 = 0, phSub = 0;

  for (let i = 0; i < activeN; i++) {
    const u = i / activeN;
    const curve = Math.pow(u, 2.35);
    const freq = startHz * Math.pow(endHz / startHz, curve);
    const subFreq = 36.71 * Math.pow(2.0, curve * 0.9);

    ph1 += TWO_PI * freq / SR;
    ph2 += TWO_PI * (freq * 1.006) / SR;
    ph3 += TWO_PI * (freq * 1.498) / SR;
    phSub += TWO_PI * subFreq / SR;

    const toneL = Math.tanh((Math.sin(ph1) + 0.55 * Math.sin(ph2 * 2) + 0.35 * Math.sin(ph3)) * (0.7 + 1.1 * curve));
    const toneR = Math.tanh((Math.sin(ph2) + 0.55 * Math.sin(ph1 * 2) + 0.35 * Math.sin(ph3 + 0.4)) * (0.7 + 1.1 * curve));
    const sub = Math.sin(phSub) * (0.45 + 0.35 * u);

    if ((i & 31) === 0) {
      const nf = noiseStartHz * Math.pow(noiseEndHz / noiseStartHz, Math.pow(u, 1.9));
      bpL.setBandpass(nf, 2.2 + 2.4 * curve);
      bpR.setBandpass(nf * 1.06, 2.2 + 2.4 * curve);
    }
    const airL = bpL.process(rng() * 2 - 1) * 1.65;
    const airR = bpR.process(rng() * 2 - 1) * 1.65;

    const envIn = smoothstep(0, 0.25, u);
    const tailFade = smoothstep(1.0, Math.max(0.9, 1.0 - 0.014 / activeDur), u);
    const env = envIn * tailFade * (0.12 + 0.88 * Math.pow(u, 1.7)) * intensity;

    left[i] = (toneL * 0.28 + sub * 0.32 + airL * 0.42) * env;
    right[i] = (toneR * 0.28 + sub * 0.32 + airR * 0.42) * env;
  }
  return { left, right };
}

function synthImpactBoom(durationSec = 2.6, opts = {}) {
  const {
    seed = 202,
    startHz = 118,
    endHz = 36.71,
    punchGain = 0.85,
    subGain = 0.95,
    tailNoiseGain = 0.35,
  } = opts;
  const rng = mulberry32(seed);
  const n = Math.floor(durationSec * SR);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  const lpL = new Biquad();
  const lpR = new Biquad();
  lpL.setLowpass(620, 0.8);
  lpR.setLowpass(680, 0.8);

  let phSub = 0, phPunch = 0, phBody1 = 0, phBody2 = 0;

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const att = smoothstep(0, 0.0045, t);
    const fadeOut = smoothstep(durationSec, durationSec - 0.35, t);

    const fSub = endHz + (startHz - endHz) * Math.exp(-t * 14.5);
    phSub += TWO_PI * fSub / SR;
    const sub = Math.sin(phSub) * Math.exp(-t * 1.45) * att * fadeOut * subGain;

    const fPunch = 48 + 135 * Math.exp(-t * 55);
    phPunch += TWO_PI * fPunch / SR;
    const punch = Math.tanh(Math.sin(phPunch) * 2.2) * Math.exp(-t * 22) * att * punchGain;

    phBody1 += TWO_PI * 73.42 / SR;
    phBody2 += TWO_PI * 110.0 / SR;
    const bodyEnv = Math.exp(-t * 2.6) * att * fadeOut;
    const bodyL = Math.tanh((Math.sin(phBody1) * 0.6 + Math.sin(phBody2 + 0.2) * 0.4) * 1.4) * bodyEnv * 0.28;
    const bodyR = Math.tanh((Math.sin(phBody1 + 0.15) * 0.6 + Math.sin(phBody2) * 0.4) * 1.4) * bodyEnv * 0.28;

    if ((i & 63) === 0) {
      const cut = 220 + 1800 * Math.exp(-t * 5.2);
      lpL.setLowpass(cut, 0.9);
      lpR.setLowpass(cut * 1.08, 0.9);
    }
    const nEnv = Math.exp(-t * 3.8) * att * fadeOut * tailNoiseGain;
    const nL = lpL.process(rng() * 2 - 1) * nEnv;
    const nR = lpR.process(rng() * 2 - 1) * nEnv;

    left[i] = Math.tanh(sub + punch * 0.7 + bodyL + nL);
    right[i] = Math.tanh(sub + punch * 0.7 + bodyR + nR);
  }
  return { left, right };
}

function synthWhoosh(durationSec, opts = {}) {
  const {
    seed = 303,
    variant = "air",
    panStart = -0.65,
    panEnd = 0.65,
    peakPos = 0.55,
    gain = 0.75,
  } = opts;
  const rng = mulberry32(seed);
  const n = Math.floor(durationSec * SR);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  const presets = {
    ember: { fLo: 240, fHi: 2200, q: 2.0, shimmerHz: 587.33, shimmerMix: 0.16 },
    ink: { fLo: 150, fHi: 1150, q: 1.6, shimmerHz: 293.66, shimmerMix: 0.12 },
    "gold-whip": { fLo: 320, fHi: 3600, q: 2.4, shimmerHz: 880.0, shimmerMix: 0.14 },
    air: { fLo: 360, fHi: 3200, q: 1.8, shimmerHz: 587.33, shimmerMix: 0.12 },
    "prism-whip": { fLo: 480, fHi: 6800, q: 2.8, shimmerHz: 1174.66, shimmerMix: 0.22 },
  };
  const cfg = presets[variant] || presets.air;

  const bp1 = new Biquad();
  const bp2 = new Biquad();
  let ph = 0, ph2 = 0;

  for (let i = 0; i < n; i++) {
    const u = i / n;
    const shape = u < peakPos
      ? Math.pow(Math.sin((u / peakPos) * (Math.PI * 0.5)), 1.6)
      : Math.pow(Math.sin(((1 - u) / (1 - peakPos)) * (Math.PI * 0.5)), 1.9);

    if ((i & 15) === 0) {
      const f = cfg.fLo * Math.pow(cfg.fHi / cfg.fLo, shape);
      bp1.setBandpass(f, cfg.q);
      bp2.setBandpass(f * 1.42, cfg.q * 1.15);
    }
    const sig1 = bp1.process(rng() * 2 - 1) * 1.9;
    const sig2 = bp2.process(rng() * 2 - 1) * 1.25;

    ph += TWO_PI * (cfg.shimmerHz * (0.85 + 0.3 * shape)) / SR;
    ph2 += TWO_PI * (cfg.shimmerHz * 1.5 * (0.85 + 0.3 * shape)) / SR;
    const shimmer = (Math.sin(ph) * 0.65 + Math.sin(ph2) * 0.35) * cfg.shimmerMix;

    const [gL, gR] = panGains(panStart + (panEnd - panStart) * u);
    const mono = (sig1 + sig2 * 0.6 + shimmer) * shape * gain;
    left[i] = mono * gL + sig2 * 0.18 * shape * gain;
    right[i] = mono * gR - sig2 * 0.18 * shape * gain;
  }
  return { left, right };
}

function synthReversedSwell(durationSec = 1.65, opts = {}) {
  const { notesMidi = [50, 57, 62, 64, 69, 74], gain = 0.55 } = opts;
  const n = Math.floor(durationSec * SR);
  const dryL = new Float32Array(n);
  const dryR = new Float32Array(n);

  notesMidi.forEach((midi, idx) => {
    const f0 = midiToHz(midi);
    const pan = ((idx / Math.max(1, notesMidi.length - 1)) - 0.5) * 1.1;
    const [gL, gR] = panGains(pan);
    const amp = 0.24 / Math.sqrt(notesMidi.length);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const att = smoothstep(0, 0.012, t);
      const decay = Math.exp(-t * (1.8 + idx * 0.22));
      const v = (
        Math.sin(TWO_PI * f0 * t) * 0.68 +
        Math.sin(TWO_PI * f0 * 2.001 * t) * 0.22 * Math.exp(-t * 1.2) +
        Math.sin(TWO_PI * f0 * 3.004 * t) * 0.10 * Math.exp(-t * 2.4)
      ) * att * decay * amp;
      dryL[i] += v * gL;
      dryR[i] += v * gR;
    }
  });

  const rev = applyStereoHallReverb(dryL, dryR, 0.68, 0.87, 0.28);
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const revIdx = n - 1 - i;
    const u = i / n;
    const env = smoothstep(0, 0.18, u) * smoothstep(1.0, 1.0 - 0.012 / durationSec, u);
    outL[i] = rev.left[revIdx] * env * gain;
    outR[i] = rev.right[revIdx] * env * gain;
  }
  return { left: outL, right: outR };
}

function synthCrystallinePianoSweep(durationSec = 1.4, opts = {}) {
  const { notesMidi = [62, 64, 69, 74, 76, 79, 81, 86], spreadSec = 0.36, gain = 0.48 } = opts;
  const n = Math.floor(durationSec * SR);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  notesMidi.forEach((midi, idx) => {
    const startT = (idx / Math.max(1, notesMidi.length - 1)) * spreadSec;
    const startIdx = Math.floor(startT * SR);
    const f0 = midiToHz(midi);
    const [gL, gR] = panGains(-0.65 + (idx / Math.max(1, notesMidi.length - 1)) * 1.3);
    const amp = (0.34 / Math.sqrt(notesMidi.length)) * gain;

    for (let i = startIdx; i < n; i++) {
      const t = (i - startIdx) / SR;
      const att = smoothstep(0, 0.005, t);
      const dec = Math.exp(-t * (2.6 + idx * 0.15));
      const endFade = smoothstep(durationSec, durationSec - 0.18, i / SR);
      const v = (
        Math.sin(TWO_PI * f0 * t) * 0.65 +
        Math.sin(TWO_PI * f0 * 2.002 * t) * 0.24 * Math.exp(-t * 2.5) +
        Math.sin(TWO_PI * f0 * 4.01 * t) * 0.11 * Math.exp(-t * 5.0)
      ) * att * dec * endFade * amp;
      left[i] += v * gL;
      right[i] += v * gR;
    }
  });
  return { left, right };
}

function synthBiwaSlam(durationSec = 1.35, opts = {}) {
  const { seed = 404, gain = 0.85 } = opts;
  const rng = mulberry32(seed);
  const n = Math.floor(durationSec * SR);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  const freqs = [146.83, 220.0, 293.66, 440.0];
  let phTaiko = 0;
  const bpSnap = new Biquad();
  bpSnap.setBandpass(2400, 1.8);

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const att = smoothstep(0, 0.0025, t);
    const endFade = smoothstep(durationSec, durationSec - 0.25, t);

    const fTaiko = 55 + 85 * Math.exp(-t * 28);
    phTaiko += TWO_PI * fTaiko / SR;
    const taiko = Math.tanh(Math.sin(phTaiko) * 1.9) * Math.exp(-t * 4.8) * att * 0.68;

    const snap = bpSnap.process(rng() * 2 - 1) * Math.exp(-t * 65) * 0.85;

    let biwaL = 0, biwaR = 0;
    const pluckEnv = Math.exp(-t * 5.2) * att;
    for (let k = 0; k < freqs.length; k++) {
      const f = freqs[k];
      const s = Math.tanh((
        Math.sin(TWO_PI * f * t) +
        Math.sin(TWO_PI * f * 2.008 * t) * 0.55 +
        Math.sin(TWO_PI * f * 3.02 * t) * 0.35
      ) * 1.35) * pluckEnv * (0.22 / freqs.length);
      biwaL += s * (k % 2 === 0 ? 1.0 : 0.65);
      biwaR += s * (k % 2 === 0 ? 0.65 : 1.0);
    }

    left[i] = Math.tanh((taiko + snap * 0.55 + biwaL) * gain) * endFade;
    right[i] = Math.tanh((taiko + snap * 0.55 + biwaR) * gain) * endFade;
  }
  return { left, right };
}

function synthBambooBreath(durationSec = 1.2, opts = {}) {
  const { seed = 505, gain = 0.42 } = opts;
  const rng = mulberry32(seed);
  const n = Math.floor(durationSec * SR);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  const bp = new Biquad();
  bp.setBandpass(1850, 2.5);

  let ph = 0, ph2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const u = t / durationSec;
    const env = Math.sin(Math.pow(u, 0.7) * Math.PI) * smoothstep(0, 0.08, u) * smoothstep(1, 0.72, u);
    const vib = 1 + 0.008 * Math.sin(TWO_PI * 5.6 * t) * smoothstep(0.25, 0.6, u);
    const pitch = u < 0.28
      ? 587.33 + (659.25 - 587.33) * smoothstep(0.08, 0.28, u)
      : 659.25 + (880.0 - 659.25) * smoothstep(0.32, 0.58, u);
    ph += TWO_PI * (pitch * vib) / SR;
    ph2 += TWO_PI * (pitch * 2.0 * vib) / SR;

    const chiff = bp.process(rng() * 2 - 1) * 0.42;
    const flute = (Math.sin(ph) * 0.75 + Math.sin(ph2) * 0.18 + chiff) * env * gain;
    const [gL, gR] = panGains(-0.25 + 0.5 * u);
    left[i] = flute * gL;
    right[i] = flute * gR;
  }
  return { left, right };
}

function synthChimeSparkle(durationSec = 2.0, opts = {}) {
  const { notesMidi = [74, 81, 86], staggerSec = 0.09, gain = 0.28 } = opts;
  const n = Math.floor(durationSec * SR);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  notesMidi.forEach((midi, idx) => {
    const startIdx = Math.floor(idx * staggerSec * SR);
    const f0 = midiToHz(midi);
    const [gL, gR] = panGains((idx - (notesMidi.length - 1) * 0.5) * 0.45);
    const amp = (0.36 / notesMidi.length) * gain;

    for (let i = startIdx; i < n; i++) {
      const t = (i - startIdx) / SR;
      const att = smoothstep(0, 0.004, t);
      const endFade = smoothstep(durationSec, durationSec - 0.3, i / SR);
      const v = (
        Math.sin(TWO_PI * f0 * t) * 0.72 * Math.exp(-t * 1.9) +
        Math.sin(TWO_PI * f0 * 2.756 * t) * 0.20 * Math.exp(-t * 4.5) +
        Math.sin(TWO_PI * f0 * 5.404 * t) * 0.08 * Math.exp(-t * 8.0)
      ) * att * endFade * amp;
      left[i] += v * gL;
      right[i] += v * gR;
    }
  });
  return { left, right };
}

function synthTensionPulse(durationSec = 3.6, opts = {}) {
  const { gain = 0.48, pulseHz = 2.6 } = opts;
  const n = Math.floor(durationSec * SR);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  let ph1 = 0, ph2 = 0, ph3 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const u = t / durationSec;
    const env = smoothstep(0, 0.14, u) * smoothstep(1.0, 0.88, u) * (0.55 + 0.45 * u);
    const pulse = 0.65 + 0.35 * Math.pow(0.5 + 0.5 * Math.sin(TWO_PI * pulseHz * t), 2.0);

    ph1 += TWO_PI * 73.42 / SR;
    ph2 += TWO_PI * 110.0 / SR;
    ph3 += TWO_PI * 146.83 / SR;

    const sL = Math.tanh((Math.sin(ph1) * 0.65 + Math.sin(ph2) * 0.42 + Math.sin(ph3 + 0.3) * 0.25) * 1.45);
    const sR = Math.tanh((Math.sin(ph1 + 0.15) * 0.65 + Math.sin(ph2 - 0.2) * 0.42 + Math.sin(ph3) * 0.25) * 1.45);
    left[i] = sL * env * pulse * gain;
    right[i] = sR * env * pulse * gain;
  }
  return { left, right };
}

function synthBrandResolution(durationSec = 5.2, opts = {}) {
  const { gain = 1.15 } = opts;
  const n = Math.floor(durationSec * SR);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  const padNotes = [
    { midi: 38, amp: 0.34, pan: 0.0, decay: 0.68 },
    { midi: 45, amp: 0.22, pan: -0.15, decay: 0.78 },
    { midi: 50, amp: 0.24, pan: 0.15, decay: 0.82 },
    { midi: 52, amp: 0.16, pan: -0.35, decay: 0.90 },
    { midi: 54, amp: 0.18, pan: 0.35, decay: 0.88 }, // F#3 Picardy third glow
    { midi: 57, amp: 0.20, pan: -0.45, decay: 0.94 },
    { midi: 62, amp: 0.18, pan: 0.45, decay: 1.00 },
    { midi: 64, amp: 0.13, pan: 0.0, decay: 1.10 },
  ];

  for (const pn of padNotes) {
    const f0 = midiToHz(pn.midi);
    const [gL, gR] = panGains(pn.pan);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const att = smoothstep(0, 0.09, t);
      const tail = smoothstep(durationSec, durationSec - 0.95, t);
      const env = att * Math.exp(-t * pn.decay) * tail * pn.amp * 0.42;
      const chorus = Math.sin(TWO_PI * f0 * t) * 0.65 +
        Math.sin(TWO_PI * (f0 * 1.003) * t + 0.5) * 0.25 +
        Math.sin(TWO_PI * (f0 * 2.0) * t) * 0.10 * Math.exp(-t * 1.5);
      left[i] += chorus * env * gL;
      right[i] += chorus * env * gR;
    }
  }

  const chimeHits = [
    { t0: 0.00, midi: 74, pan: 0.0, amp: 0.35 },
    { t0: 0.06, midi: 81, pan: -0.35, amp: 0.24 },
    { t0: 0.24, midi: 88, pan: 0.42, amp: 0.18 },
    { t0: 0.48, midi: 90, pan: -0.52, amp: 0.15 },
    { t0: 0.82, midi: 81, pan: 0.30, amp: 0.14 },
    { t0: 1.25, midi: 86, pan: -0.20, amp: 0.13 },
  ];

  for (const ch of chimeHits) {
    const startIdx = Math.floor(ch.t0 * SR);
    const f0 = midiToHz(ch.midi);
    const [gL, gR] = panGains(ch.pan);
    for (let i = startIdx; i < n; i++) {
      const t = (i - startIdx) / SR;
      const globalT = i / SR;
      const att = smoothstep(0, 0.004, t);
      const tail = smoothstep(durationSec, durationSec - 0.85, globalT);
      const bell = (
        Math.sin(TWO_PI * f0 * t) * 0.70 * Math.exp(-t * 1.22) +
        Math.sin(TWO_PI * f0 * 2.756 * t) * 0.22 * Math.exp(-t * 3.4) +
        Math.sin(TWO_PI * f0 * 5.404 * t) * 0.08 * Math.exp(-t * 6.5)
      ) * att * tail * ch.amp;
      left[i] += bell * gL;
      right[i] += bell * gR;
    }
  }

  const rev = applyStereoHallReverb(left, right, 0.56, 0.88, 0.25);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const endFade = smoothstep(durationSec, durationSec - 0.75, t);
    rev.left[i] *= endFade * gain;
    rev.right[i] *= endFade * gain;
  }
  return rev;
}

// ---------------------------------------------------------------------------
// Music Stem Arrangement & Dynamic Automation
// ---------------------------------------------------------------------------

function evalAutomationDb(keyframes, tSec) {
  if (tSec <= keyframes[0][0]) return keyframes[0][1];
  const last = keyframes[keyframes.length - 1];
  if (tSec >= last[0]) return last[1];
  for (let i = 0; i < keyframes.length - 1; i++) {
    const [t0, db0] = keyframes[i];
    const [t1, db1] = keyframes[i + 1];
    if (tSec >= t0 && tSec <= t1) {
      const u = smoothstep(t0, t1, tSec);
      return db0 + (db1 - db0) * u;
    }
  }
  return 0;
}

function renderMusicBed(totalDurationSec, stems, automationDb, duckMarkers) {
  const totalSamples = Math.round(totalDurationSec * SR);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  for (const st of stems) {
    const dur = st.endSec - st.startSec;
    const seg = loadTrackSegment(st.file, st.sourceOffsetSec, dur);
    const startIdx = Math.round(st.startSec * SR);
    const segSamples = Math.round(dur * SR);
    const fadeInSamples = Math.max(1, Math.round((st.fadeInSec || 0.05) * SR));
    const fadeOutSamples = Math.max(1, Math.round((st.fadeOutSec || 0.05) * SR));
    const gainLin = dbToGain(st.gainDb || 0);

    const lpL = st.lpfEndHz ? new Biquad() : null;
    const lpR = st.lpfEndHz ? new Biquad() : null;
    const hpfL = st.hpfHz ? new Biquad() : null;
    const hpfR = st.hpfHz ? new Biquad() : null;
    if (hpfL && hpfR) {
      hpfL.setHighpass(st.hpfHz, 0.707);
      hpfR.setHighpass(st.hpfHz, 0.707);
    }

    for (let i = 0; i < segSamples && i < seg.length; i++) {
      const outIdx = startIdx + i;
      if (outIdx < 0 || outIdx >= totalSamples) continue;

      let env = 1.0;
      if (i < fadeInSamples) {
        env *= Math.sin((i / fadeInSamples) * (Math.PI * 0.5));
      }
      if (i > segSamples - fadeOutSamples) {
        const rem = (segSamples - i) / fadeOutSamples;
        env *= Math.sin(clamp(rem, 0, 1) * (Math.PI * 0.5));
      }

      let sL = seg.left[i] * gainLin;
      let sR = seg.right[i] * gainLin;

      if (hpfL && hpfR) {
        sL = hpfL.process(sL);
        sR = hpfR.process(sR);
      }
      if (lpL && lpR && st.lpfStartSec !== undefined) {
        const masterT = outIdx / SR;
        if ((i & 31) === 0) {
          const u = smoothstep(st.lpfStartSec, st.endSec, masterT);
          const cut = 18000 * Math.pow(st.lpfEndHz / 18000, u);
          lpL.setLowpass(cut, 0.707);
          lpR.setLowpass(cut, 0.707);
        }
        sL = lpL.process(sL);
        sR = lpR.process(sR);
      }

      left[outIdx] += sL * env;
      right[outIdx] += sR * env;
    }
  }

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SR;
    let db = evalAutomationDb(automationDb, t);

    for (let d = 0; d < duckMarkers.length; d++) {
      const dm = duckMarkers[d];
      const dt = t - dm.sec;
      if (dt >= -0.025 && dt <= dm.releaseSec) {
        if (dt < 0) {
          db += dm.depthDb * smoothstep(-0.025, 0, dt);
        } else {
          db += dm.depthDb * (1 - smoothstep(0, dm.releaseSec, dt));
        }
      }
    }

    const g = dbToGain(db);
    left[i] *= g;
    right[i] *= g;
  }

  return { left, right };
}

// ---------------------------------------------------------------------------
// FFmpeg 2-Pass EBU R128 Mastering + Objective QC Measurement
// ---------------------------------------------------------------------------

function runFfmpegCapture(args) {
  const res = spawnSync(FFMPEG, args, { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
  if (res.status !== 0) {
    throw new Error(`ffmpeg failed (${res.status}): ${res.stderr}`);
  }
  return { stdout: res.stdout || "", stderr: res.stderr || "" };
}

function masterAudioTwoPass(preMasterPath, finalMasterPath, exactDurationSec, targetCfg) {
  const { targetI, targetTP, targetLRA, fadeInSec, fadeOutSec } = targetCfg;

  const p1 = runFfmpegCapture([
    "-y", "-v", "info",
    "-i", preMasterPath,
    "-af", `loudnorm=I=${targetI}:TP=${targetTP}:LRA=${targetLRA}:print_format=json`,
    "-f", "null", "-",
  ]);

  const jsonMatch = p1.stderr.match(/\{\s*"input_i"[\s\S]*?\}/);
  if (!jsonMatch) {
    throw new Error("Could not parse loudnorm pass 1 JSON from ffmpeg stderr");
  }
  const m = JSON.parse(jsonMatch[0]);

  const exactSamples = Math.round(exactDurationSec * SR);
  const fadeOutStart = Math.max(0, exactDurationSec - fadeOutSec);

  const filterChain = [
    `loudnorm=I=${targetI}:TP=${targetTP}:LRA=${targetLRA}:linear=true:` +
      `measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:` +
      `measured_thresh=${m.input_thresh}:offset=${m.target_offset}`,
    `aresample=${SR}`,
    `alimiter=limit=${dbToGain(targetTP).toFixed(4)}:attack=3:release=40:level=disabled`,
    `afade=t=in:st=0:d=${fadeInSec.toFixed(3)}:curve=qsin`,
    `afade=t=out:st=${fadeOutStart.toFixed(3)}:d=${fadeOutSec.toFixed(3)}:curve=hsin`,
    `apad=whole_len=${exactSamples}`,
    `atrim=start_sample=0:end_sample=${exactSamples}`,
  ].join(",");

  runFfmpegCapture([
    "-y", "-v", "error",
    "-i", preMasterPath,
    "-af", filterChain,
    "-ac", "2",
    "-ar", String(SR),
    "-c:a", "pcm_s16le",
    finalMasterPath,
  ]);
}

function verifyMasterFile(wavPath, expectedDurationSec) {
  const ebu = runFfmpegCapture([
    "-v", "info",
    "-i", wavPath,
    "-af", "ebur128=peak=true",
    "-f", "null", "-",
  ]);
  const vol = runFfmpegCapture([
    "-v", "info",
    "-i", wavPath,
    "-af", "volumedetect",
    "-f", "null", "-",
  ]);

  const parseNum = (str, re) => {
    const match = str.match(re);
    return match ? Number(match[1]) : null;
  };

  const integratedLufs = parseNum(ebu.stderr, /Integrated loudness:\s*\n\s*I:\s*([-\d.]+)\s*LUFS/);
  const lraLu = parseNum(ebu.stderr, /Loudness range:\s*\n\s*LRA:\s*([-\d.]+)\s*LU/);
  const truePeakDbfs = parseNum(ebu.stderr, /True peak:\s*\n\s*Peak:\s*([-\d.]+)\s*dBFS/);
  const meanVolumeDb = parseNum(vol.stderr, /mean_volume:\s*([-\d.]+)\s*dB/);
  const maxVolumeDb = parseNum(vol.stderr, /max_volume:\s*([-\d.]+)\s*dB/);

  const raw = fs.readFileSync(wavPath);
  const stereo = parseStereoWav16(raw);
  const actualDurationSec = stereo.length / SR;

  let clippedSamples = 0;
  let maxAbs = 0;
  let maxSampleDelta = 0;
  for (let i = 0; i < stereo.length; i++) {
    const aL = Math.abs(stereo.left[i]);
    const aR = Math.abs(stereo.right[i]);
    if (aL >= 0.999 || aR >= 0.999) clippedSamples++;
    if (aL > maxAbs) maxAbs = aL;
    if (aR > maxAbs) maxAbs = aR;
    if (i > 0) {
      const dL = Math.abs(stereo.left[i] - stereo.left[i - 1]);
      const dR = Math.abs(stereo.right[i] - stereo.right[i - 1]);
      if (dL > maxSampleDelta) maxSampleDelta = dL;
      if (dR > maxSampleDelta) maxSampleDelta = dR;
    }
  }

  const energyCurve2s = [];
  const win = 2 * SR;
  for (let s = 0; s < stereo.length; s += win) {
    const end = Math.min(stereo.length, s + win);
    let sq = 0;
    for (let i = s; i < end; i++) {
      sq += 0.5 * (stereo.left[i] * stereo.left[i] + stereo.right[i] * stereo.right[i]);
    }
    energyCurve2s.push({
      sec: Number((s / SR).toFixed(1)),
      rmsDb: Number((10 * Math.log10(sq / Math.max(1, end - s) + 1e-12)).toFixed(1)),
    });
  }

  const edgeLen = Math.floor(0.005 * SR);
  let startSq = 0, endSq = 0;
  for (let i = 0; i < edgeLen; i++) {
    startSq += 0.5 * (stereo.left[i] ** 2 + stereo.right[i] ** 2);
    const j = stereo.length - 1 - i;
    endSq += 0.5 * (stereo.left[j] ** 2 + stereo.right[j] ** 2);
  }
  const startEdgeDb = Number((10 * Math.log10(startSq / edgeLen + 1e-12)).toFixed(1));
  const endEdgeDb = Number((10 * Math.log10(endSq / edgeLen + 1e-12)).toFixed(1));

  const durationDeltaMs = Math.abs(actualDurationSec - expectedDurationSec) * 1000;
  const passed =
    durationDeltaMs < 1.0 &&
    clippedSamples === 0 &&
    maxSampleDelta < 0.75 &&
    truePeakDbfs !== null && truePeakDbfs <= -1.0 &&
    integratedLufs !== null && integratedLufs >= -15.0 && integratedLufs <= -13.0;

  return {
    file: path.relative(ROOT, wavPath),
    sampleRateHz: SR,
    channels: 2,
    bitDepth: 16,
    sampleCount: stereo.length,
    expectedDurationSec,
    actualDurationSec: Number(actualDurationSec.toFixed(4)),
    durationDeltaMs: Number(durationDeltaMs.toFixed(3)),
    integratedLufs,
    loudnessRangeLu: lraLu,
    truePeakDbfs,
    maxSamplePeakDbfs: Number(gainToDb(maxAbs).toFixed(2)),
    maxSampleDelta: Number(maxSampleDelta.toFixed(4)),
    maxVolumeDb,
    meanVolumeDb,
    clippedSamples,
    startEdge5msDb: startEdgeDb,
    endEdge5msDb: endEdgeDb,
    energyCurve2s,
    passed,
  };
}

// ---------------------------------------------------------------------------
// Mix Builder V2: 16:9 Flagship Product & Cinema Master (58.000s)
// ---------------------------------------------------------------------------

function buildMaster16x9(shotSheet) {
  const spec = shotSheet.master16x9;
  const totalSec = spec.totalDurationSec; // 58.0
  const totalSamples = Math.round(totalSec * SR);

  const stems = [
    {
      id: "act1_wonder_triptych",
      act: "Act 1: Lantern Night & 3-World Editorial Triptych",
      file: "public/music/starry-night-horizon.mp3",
      sourceOffsetSec: 2.0, // hushed nocturnal wonder rising softly across the triptych
      startSec: 0.0,
      endSec: 11.4,
      fadeInSec: 0.8,
      fadeOutSec: 2.0,
      gainDb: 1.6,
    },
    {
      id: "act2a_vietnam_heritage",
      act: "Act 2A: Vietnam Heritage & Atmosphere Glass Panel",
      file: "public/music/vietnam-1.mp3",
      // Natural +12dB orchestral bloom at source 24.0s lands EXACTLY at master 10.20s!
      sourceOffsetSec: 23.0, // master 9.2s -> source 23.0s => master 10.2s = source 24.0s
      startSec: 9.2,
      endSec: 15.6,
      fadeInSec: 1.4,
      fadeOutSec: 1.6,
      gainDb: -0.6,
    },
    {
      id: "act2b_ghibli_breather",
      act: "Act 2B: Sunlit Ghibli Coastal Valley",
      file: "public/music/ghibli-hill.mp3",
      // Joyful sunlit breeze section (source 89.2s -> 95.4s)
      sourceOffsetSec: 89.2,
      startSec: 13.8,
      endSec: 20.0,
      fadeInSec: 1.5,
      fadeOutSec: 1.6,
      gainDb: -2.2,
    },
    {
      id: "act3a_mascot_study_group",
      act: "Act 3A: 6 Live 3D Mascots Studying & Emoting Together",
      file: "public/music/The_Cartographer_s_Desk.mp3",
      // Warm tactile desk-study groove blooms at source 55.0s -> lands EXACTLY at master 18.80s!
      sourceOffsetSec: 54.0, // master 17.8s -> source 54.0s => master 18.8s = source 55.0s
      startSec: 17.8,
      endSec: 27.8,
      fadeInSec: 1.5,
      fadeOutSec: 1.8,
      gainDb: -1.6,
    },
    {
      id: "act3b_mascot_cozy_focus",
      act: "Act 3B: Cozy Pomodoro Focus & Shared Study Aura",
      file: "public/music/wind-chime-sanctuary/sunlight-on-the-floor.mp3",
      // Serene cozy focus piano blooms at source 51.5s -> lands EXACTLY at master 26.60s!
      sourceOffsetSec: 50.3, // master 25.4s -> source 50.3s => master 26.6s = source 51.5s
      startSec: 25.4,
      endSec: 35.4,
      fadeInSec: 1.8,
      fadeOutSec: 1.6,
      gainDb: -1.4,
    },
    {
      id: "act4a_celestial_piano",
      act: "Act 4A: Celestial Piano Audio-Reactive Sanctuary",
      file: "public/music/ghibli-hill.mp3",
      // Soaring symphonic peak (source 94.0s -> 99.8s)
      sourceOffsetSec: 93.2, // master 33.6s -> source 93.2s => master 34.4s = source 94.0s
      startSec: 33.6,
      endSec: 39.4,
      fadeInSec: 1.3,
      fadeOutSec: 1.4,
      gainDb: -2.4,
    },
    {
      id: "act4b_castle_blackhole",
      act: "Act 4B: Infinity Castle -> Cosmic Black Hole Peak",
      file: "public/music/cosmic-blackhole/luminous_meridian.m4a",
      // Massive +35dB cosmic drop at source 48.0s lands EXACTLY at master 42.20s (Cosmic Black Hole!)
      sourceOffsetSec: 43.2, // master 37.4s -> source 43.2s => master 42.2s = source 48.0s
      startSec: 37.4,
      endSec: 48.0,
      fadeInSec: 1.4,
      fadeOutSec: 1.8,
      gainDb: 2.6,
    },
    {
      id: "act5_paradise_lockup",
      act: "Act 5: Paradise Sanctuary -> DREAMERIZE Moon Gate Lockup",
      file: "public/music/heaven-horizon.mp3",
      // Euphoric sky bloom at source 48.0s lands EXACTLY at master 46.80s!
      sourceOffsetSec: 46.8, // master 45.6s -> source 46.8s => master 46.8s = source 48.0s
      startSec: 45.6,
      endSec: 57.7,
      fadeInSec: 1.8,
      fadeOutSec: 3.4,
      gainDb: 0.2,
      lpfStartSec: 52.2,
      lpfEndHz: 1800,
    },
    {
      id: "act5_chime_texture",
      act: "Act 5: Brand Portal Crystalline Breeze",
      file: "public/music/wind-chime-zen-meditation.m4a",
      sourceOffsetSec: 22.8, // 24.0s crystal chime aligns with 52.6s brand lockup
      startSec: 51.4,
      endSec: 57.6,
      fadeInSec: 1.2,
      fadeOutSec: 1.8,
      gainDb: -5.5,
      hpfHz: 550,
    },
  ];

  // Dynamic theatrical & product commercial arc:
  // Intimate opening -> Triptych bloom -> Heritage/Ghibli lift -> Warm breathing Mascot & Focus heart ->
  // Soaring Celestial Piano -> UNMISTAKABLE Cosmic Black Hole Peak (-10.5dB) -> Serene DREAMERIZE Lockup
  const automationDb = [
    [0.0, -4.8],
    [4.6, -3.8],
    [4.9, -2.4],   // Triptych showcase bloom
    [9.9, -2.2],
    [10.25, -1.6], // Vietnam Heritage + Atmosphere card
    [14.65, -1.2], // Ghibli Valley sunlit lift
    [18.5, -1.6],
    [18.9, -1.4],  // Mascot Study Group warm tactile energy
    [26.2, -1.8],
    [26.7, -2.4],  // Cozy Pomodoro Focus intimate breathing room for micro-SFX & bell
    [32.5, -2.0],
    [34.45, -0.4], // Act 4 Celestial Piano ignition
    [38.4, 1.4],   // Infinity Castle tension climb
    [41.95, -2.0], // Vacuum breath before cosmic singularity drop
    [42.22, 2.0],  // PEAK CLIMAX: Cosmic Black Hole!
    [46.4, 1.6],
    [46.85, 1.2],  // Paradise Sanctuary euphoric transcendence
    [51.2, -0.8],
    [52.6, -4.6],  // Breathless space for DREAMERIZE Moon Gate lockup + 3 pillars
    [55.4, -8.8],
    [57.3, -18.5],
    [58.0, -36.0],
  ];

  const duckMarkers = [
    { sec: 10.2, depthDb: -2.0, releaseSec: 0.30 },
    { sec: 14.6, depthDb: -2.2, releaseSec: 0.32 },
    { sec: 18.8, depthDb: -2.2, releaseSec: 0.32 },
    { sec: 27.3, depthDb: -2.6, releaseSec: 0.55 }, // Pomodoro bell clarity
    { sec: 34.4, depthDb: -2.4, releaseSec: 0.34 },
    { sec: 38.4, depthDb: -3.2, releaseSec: 0.32 },
    { sec: 42.2, depthDb: -4.4, releaseSec: 0.48 }, // Cosmic Black Hole sub impact
    { sec: 46.8, depthDb: -2.8, releaseSec: 0.45 },
    { sec: 52.6, depthDb: -3.0, releaseSec: 0.65 },
  ];

  const music = renderMusicBed(totalSec, stems, automationDb, duckMarkers);

  const sfxDryL = new Float32Array(totalSamples);
  const sfxDryR = new Float32Array(totalSamples);
  const sfxRevL = new Float32Array(totalSamples);
  const sfxRevR = new Float32Array(totalSamples);
  const cues = [];

  function placeSfx(sec, name, label, stereoBuf, dryGain, revGain) {
    if (dryGain > 0) addStereoInto(sfxDryL, sfxDryR, stereoBuf.left, stereoBuf.right, sec, dryGain);
    if (revGain > 0) addStereoInto(sfxRevL, sfxRevR, stereoBuf.left, stereoBuf.right, sec, revGain);
    cues.push({
      sec: Number(sec.toFixed(3)),
      frame: Math.round(sec * shotSheet.fps),
      cue: name,
      label,
      durationSec: Number((stereoBuf.left.length / SR).toFixed(3)),
    });
  }

  // ACT 1: Lantern Night (0.0 -> 4.8s) & 3-World Triptych (4.8 -> 10.2s)
  placeSfx(0.02, "open_ambient_breath", "Commercial open warm air bloom",
    synthWhoosh(1.3, { seed: 11, variant: "air", panStart: -0.3, panEnd: 0.3, peakPos: 0.42, gain: 0.28 }),
    0.55, 0.45);
  placeSfx(0.60, "title1_promise_sparkle", "Opening product promise sparkle",
    synthChimeSparkle(2.0, { notesMidi: [74, 81], staggerSec: 0.12, gain: 0.24 }),
    0.45, 0.70);

  // 4.80s: Ember-sweep into 3-World Editorial Triptych + staggered 3-panel ticks + glass badge slide
  placeSfx(4.24, "warm_ember_whoosh_rise", "Cut 01->Triptych golden ember sweep (peak @ 4.80s)",
    synthWhoosh(1.00, { seed: 22, variant: "ember", panStart: -0.7, panEnd: 0.7, peakPos: 0.56, gain: 0.62 }),
    0.66, 0.48);
  placeSfx(4.80, "triptych_3panel_reveal", "3-World Triptych staggered panel chime reveal (L->C->R)",
    synthPanelRevealTicks(1.5, { staggerSec: 0.16, gain: 0.48 }),
    0.62, 0.68);
  placeSfx(5.20, "triptych_glass_slide", "Triptych 17 Worlds glass metric strip slide",
    synthGlassCardSlide(0.42, { seed: 602, panStart: -0.5, panEnd: 0.2, gain: 0.42 }),
    0.72, 0.28);

  // ACT 2: Vietnam Heritage split-screen (10.2 -> 14.6s) & Ghibli Valley (14.6 -> 18.8s)
  placeSfx(9.72, "ui_panel_whip_and_chime", "Act 2 anamorphic gold whip into Vietnam Heritage (peak @ 10.20s)",
    synthWhoosh(0.88, { seed: 44, variant: "gold-whip", panStart: -0.75, panEnd: 0.75, peakPos: 0.54, gain: 0.68 }),
    0.68, 0.45);
  placeSfx(10.20, "heritage_bronze_pulse", "Vietnam Heritage warm bronze sub hit",
    synthImpactBoom(1.8, { seed: 46, startHz: 102, endHz: 36.71, punchGain: 0.42, subGain: 0.58, tailNoiseGain: 0.14 }),
    0.50, 0.28);
  placeSfx(10.55, "atmosphere_card_slide", "Atmosphere Controls frosted-glass split card slide",
    synthGlassCardSlide(0.44, { seed: 603, panStart: -0.75, panEnd: -0.15, gain: 0.48 }),
    0.76, 0.30);

  // 14.60s: Bamboo flute + Portal-iris bloom into Ghibli Valley
  placeSfx(14.12, "bamboo_flute_portal_lift", "Portal-iris air bloom into Ghibli Valley (peak @ 14.60s)",
    synthWhoosh(0.90, { seed: 55, variant: "air", panStart: -0.55, panEnd: 0.55, peakPos: 0.52, gain: 0.62 }),
    0.65, 0.48);
  placeSfx(14.52, "bamboo_flute_flourish", "Airy bamboo flute harmonic bridge",
    synthBambooBreath(1.25, { seed: 45, gain: 0.38 }),
    0.52, 0.72);
  placeSfx(14.60, "ghibli_arrival_pulse", "Ghibli Valley sunlit bloom pulse",
    synthImpactBoom(1.5, { seed: 56, startHz: 96, endHz: 36.71, punchGain: 0.34, subGain: 0.52, tailNoiseGain: 0.14 }),
    0.48, 0.26);

  // ACT 3A: Hero 3D Mascot Study Group (18.8 -> 26.6s) + Tactile UI Micro-SFX!
  placeSfx(18.28, "mascot_reveal_sparkle_whoosh", "Act 3 ember sparkle sweep into 6 Live Study Mascots (peak @ 18.80s)",
    synthWhoosh(0.94, { seed: 61, variant: "ember", panStart: -0.65, panEnd: 0.65, peakPos: 0.54, gain: 0.60 }),
    0.64, 0.46);
  placeSfx(18.80, "mascot_reveal_sparkle", "Mascot group joyful entrance chime",
    synthChimeSparkle(1.8, { notesMidi: [74, 79, 81, 86], staggerSec: 0.06, gain: 0.34 }),
    0.55, 0.68);
  // Exact shot-sheet uiMicroSfxSec markers: 19.3s, 21.4s, 23.8s
  placeSfx(19.30, "ui_glass_card_slide", "Mascot Picker & Room HUD frosted-glass card slide",
    synthGlassCardSlide(0.44, { seed: 610, panStart: 0.75, panEnd: 0.15, gain: 0.54 }),
    0.82, 0.30);
  placeSfx(21.40, "mascot_emote_pop", "Warm double marimba-bubble emote pop (Capybara & Meo Bongo)",
    synthEmotePop(0.55, { gain: 0.64, pan: 0.10 }),
    0.86, 0.36);
  placeSfx(23.80, "mascot_cheer_sparkle", "Playful mascot cheer ascending sparkle",
    synthChimeSparkle(1.6, { notesMidi: [74, 76, 81, 86, 88], staggerSec: 0.055, gain: 0.36 }),
    0.62, 0.65);

  // ACT 3B: Cozy Pomodoro Focus & Study Aura Circle (26.6 -> 34.4s)
  placeSfx(25.10, "cozy_evening_swell", "Pre-Focus reversed warm evening piano swell",
    synthReversedSwell(1.50, { notesMidi: [50, 57, 62, 64, 69], gain: 0.48 }),
    0.60, 0.32);
  placeSfx(26.10, "cozy_focus_dissolve_air", "Luminous dissolve into Lantern Night Study Aura (peak @ 26.60s)",
    synthWhoosh(0.96, { seed: 68, variant: "air", panStart: 0.5, panEnd: -0.5, peakPos: 0.52, gain: 0.52 }),
    0.58, 0.48);
  // Exact shot-sheet uiMicroSfxSec markers: 27.3s, 29.8s, 32.8s
  placeSfx(27.30, "pomodoro_bell_chime", "Iconic Pomodoro 25:00 Focus singing-bowl & celesta chime",
    synthPomodoroChime(2.6, { gain: 0.70 }),
    0.78, 0.68);
  placeSfx(29.80, "ui_glass_card_slide", "Focus Pomodoro real UI plate glass card slide",
    synthGlassCardSlide(0.45, { seed: 615, panStart: -0.7, panEnd: -0.1, gain: 0.54 }),
    0.82, 0.30);
  placeSfx(32.80, "study_aura_riser", "Glowing Study Aura ascending riser into Act 4 (32.80s -> 34.36s)",
    synthSubRiser(1.60, { seed: 70, startHz: 82.4, endHz: 293.66, noiseStartHz: 360, noiseEndHz: 5200, breathGapSec: 0.042, intensity: 0.76 }),
    0.65, 0.42);

  // ACT 4: Celestial Piano (34.4s) -> Infinity Castle (38.4s) -> Cosmic Black Hole Peak (42.2s)
  placeSfx(33.96, "act4_light_streak_whip", "Act 4 anamorphic light-streak whip into Celestial Piano (peak @ 34.40s)",
    synthWhoosh(0.82, { seed: 72, variant: "prism-whip", panStart: -0.85, panEnd: 0.85, peakPos: 0.54, gain: 0.68 }),
    0.68, 0.44);
  placeSfx(34.36, "crystalline_piano_sweep", "Celestial Piano glowing 88-key arpeggio cascade",
    synthCrystallinePianoSweep(1.85, { gain: 0.64 }),
    0.62, 0.75);

  // 38.40s: Prism flash + Biwa/Taiko slam + dark tension pulse into Infinity Castle
  placeSfx(37.40, "pre_castle_mini_riser", "Pre-Infinity Castle tension sweep",
    synthSubRiser(1.00, { seed: 76, startHz: 90, endHz: 330, noiseStartHz: 450, noiseEndHz: 5200, breathGapSec: 0.035, intensity: 0.66 }),
    0.55, 0.35);
  placeSfx(38.08, "prism_flash_whip", "Chromatic prism flash whip (peak @ 38.40s)",
    synthWhoosh(0.62, { seed: 77, variant: "prism-whip", panStart: 0.8, panEnd: -0.8, peakPos: 0.52, gain: 0.74 }),
    0.70, 0.40);
  placeSfx(38.40, "biwa_percussive_slam", "Infinity Castle biwa pluck + taiko percussive slam",
    synthBiwaSlam(1.45, { seed: 78, gain: 0.90 }),
    0.85, 0.50);
  placeSfx(38.48, "infinity_castle_tension_pulse", "Infinity Castle dark D2-A2 pulsing tension bed into cosmic drop",
    synthTensionPulse(3.55, { gain: 0.58, pulseHz: 2.6 }),
    0.72, 0.34);

  // 39.80s -> 42.20s: HERO ACT 4 COSMIC SINGULARITY RISER + IMAX SUB-BASS PEAK IMPACT!
  placeSfx(39.80, "cosmic_climax_riser", "Hero Cosmic Black Hole singularity riser (39.80s -> 42.15s)",
    synthSubRiser(2.40, { seed: 88, startHz: 48, endHz: 392, noiseStartHz: 240, noiseEndHz: 7200, breathGapSec: 0.052, intensity: 1.12 }),
    0.88, 0.45);
  placeSfx(41.86, "cosmic_warp_whip", "Chromatic prism warp cut sweep (peak @ 42.20s)",
    synthWhoosh(0.68, { seed: 89, variant: "prism-whip", panStart: -0.9, panEnd: 0.9, peakPos: 0.50, gain: 0.80 }),
    0.76, 0.42);
  placeSfx(42.20, "deep_cosmic_sub_impact", "ACT 4 PEAK IMAX sub-bass singularity boom (Cosmic Black Hole)",
    synthImpactBoom(3.0, { seed: 90, startHz: 124, endHz: 36.71, punchGain: 0.95, subGain: 1.0, tailNoiseGain: 0.38 }),
    0.96, 0.45);
  placeSfx(42.80, "cosmic_title_radiant_chime", "Cosmic lower-third title radiant shimmer",
    synthChimeSparkle(2.0, { notesMidi: [74, 81, 86, 93], staggerSec: 0.07, gain: 0.24 }),
    0.45, 0.72);

  // ACT 5: Paradise Sanctuary (46.8s) -> DREAMERIZE Moon Gate Lockup (52.6s -> 58.0s)
  placeSfx(45.15, "act5_reversed_bloom", "Pre-Paradise ethereal reversed piano swell",
    synthReversedSwell(1.65, { notesMidi: [50, 57, 62, 64, 66, 69, 74], gain: 0.62 }),
    0.68, 0.35);
  placeSfx(46.32, "paradise_portal_bloom_whoosh", "Luminous dissolve into Paradise Sanctuary (peak @ 46.80s)",
    synthWhoosh(1.02, { seed: 95, variant: "air", panStart: -0.6, panEnd: 0.6, peakPos: 0.48, gain: 0.66 }),
    0.65, 0.55);
  placeSfx(46.80, "climax_singularity_bloom_release", "Act 5 euphoric warm singularity bloom hit",
    synthImpactBoom(2.6, { seed: 96, startHz: 96, endHz: 36.71, punchGain: 0.42, subGain: 0.72, tailNoiseGain: 0.20 }),
    0.65, 0.42);

  // 50.95s -> 52.60s: Breathless reversed swell into DREAMERIZE Moon Gate Brand Lockup
  placeSfx(50.95, "brand_pre_swell", "Pre-brand lockup reversed crystalline swell",
    synthReversedSwell(1.65, { notesMidi: [50, 57, 62, 66, 69, 74, 76], gain: 0.62 }),
    0.68, 0.35);

  // 52.60s -> 57.90s: ICONIC DREAMERIZE MOON GATE D-add9 SOUND LOGO + 3-pillar value strip shimmer
  placeSfx(52.60, "resonant_chime_chord_tail", "DREAMERIZE Moon Gate iconic D-add9 sound logo and chime tail",
    synthBrandResolution(5.25, { gain: 1.25 }),
    1.05, 0.25);
  placeSfx(53.45, "brand_pillars_shimmer", "3-Pillar value strip subtle crystalline ticks",
    synthPanelRevealTicks(1.3, { staggerSec: 0.14, gain: 0.26 }),
    0.45, 0.55);

  const revProcessed = applyStereoHallReverb(sfxRevL, sfxRevR, 1.0, 0.85, 0.30);

  const mixL = new Float32Array(totalSamples);
  const mixR = new Float32Array(totalSamples);
  for (let i = 0; i < totalSamples; i++) {
    const l = (music.left[i] * 0.86 + sfxDryL[i] * 0.66 + revProcessed.left[i] * 0.34) * 0.68;
    const r = (music.right[i] * 0.86 + sfxDryR[i] * 0.66 + revProcessed.right[i] * 0.34) * 0.68;
    mixL[i] = Math.abs(l) > 0.88 ? Math.sign(l) * (0.88 + 0.11 * Math.tanh((Math.abs(l) - 0.88) * 3)) : l;
    mixR[i] = Math.abs(r) > 0.88 ? Math.sign(r) * (0.88 + 0.11 * Math.tanh((Math.abs(r) - 0.88) * 3)) : r;
  }

  const prePath = path.join(AUDIO_OUT_DIR, ".pre-master-16x9.wav");
  const finalPath = path.join(ROOT, spec.audioPath);
  writeStereoWav16(prePath, mixL, mixR);

  masterAudioTwoPass(prePath, finalPath, totalSec, {
    targetI: -14.0,
    targetTP: -1.5,
    targetLRA: 11.0,
    fadeInSec: 0.08,
    fadeOutSec: 0.65,
  });
  fs.unlinkSync(prePath);

  const qc = verifyMasterFile(finalPath, totalSec);
  return {
    format: "16:9 Cinema Master (V2)",
    stems: stems.map(({ id, act, file, sourceOffsetSec, startSec, endSec, gainDb }) => ({
      id, act, file, sourceOffsetSec, startSec, endSec, gainDb,
    })),
    sfxCues: cues.sort((a, b) => a.sec - b.sec),
    qc,
  };
}

// ---------------------------------------------------------------------------
// Mix Builder V2: 9:16 Social Reel (33.000s, Hook-First + Mascots + Layouts)
// ---------------------------------------------------------------------------

function buildMaster9x16(shotSheet) {
  const spec = shotSheet.social9x16;
  const totalSec = spec.totalDurationSec; // 33.0
  const totalSamples = Math.round(totalSec * SR);

  const stems = [
    {
      id: "reel_hook_lantern",
      act: "Hook: Lantern Night Vertical",
      file: "public/music/starry-night-horizon.mp3",
      sourceOffsetSec: 36.0, // instant melodic hook (-14dB)
      startSec: 0.0,
      endSec: 4.0,
      fadeInSec: 0.10,
      fadeOutSec: 1.1,
      gainDb: 0.5,
    },
    {
      id: "reel_triptych_worlds",
      act: "3-Band Vertical Triptych (Ink Wash + Vietnam + Ghibli)",
      file: "public/music/vietnam-1.mp3",
      // Natural +12dB orchestral bloom at source 24.0s lands EXACTLY at master 3.20s!
      sourceOffsetSec: 23.4, // master 2.6s -> source 23.4s => master 3.2s = source 24.0s
      startSec: 2.6,
      endSec: 7.8,
      fadeInSec: 0.9,
      fadeOutSec: 1.1,
      gainDb: -0.2,
    },
    {
      id: "reel_mascot_study",
      act: "Mascot Spotlight: 6 Live 3D Mascots Interacting",
      file: "public/music/The_Cartographer_s_Desk.mp3",
      // Warm tactile groove at source 55.0s lands EXACTLY at master 7.00s!
      sourceOffsetSec: 54.2, // master 6.2s -> source 54.2s => master 7.0s = source 55.0s
      startSec: 6.2,
      endSec: 13.8,
      fadeInSec: 1.0,
      fadeOutSec: 1.2,
      gainDb: -1.4,
    },
    {
      id: "reel_cozy_focus",
      act: "Cozy Focus: Pomodoro Study Aura Circle",
      file: "public/music/wind-chime-sanctuary/sunlight-on-the-floor.mp3",
      // Cozy piano blooms at source 51.5s -> lands EXACTLY at master 13.00s!
      sourceOffsetSec: 50.7, // master 12.2s -> source 50.7s => master 13.0s = source 51.5s
      startSec: 12.2,
      endSec: 19.8,
      fadeInSec: 1.1,
      fadeOutSec: 1.1,
      gainDb: -1.2,
    },
    {
      id: "reel_celestial_piano",
      act: "Celestial Piano Sanctuary",
      file: "public/music/ghibli-hill.mp3",
      sourceOffsetSec: 94.0, // soaring peak
      startSec: 18.2,
      endSec: 22.6,
      fadeInSec: 1.0,
      fadeOutSec: 1.0,
      gainDb: -2.2,
    },
    {
      id: "reel_castle_blackhole",
      act: "Infinity Castle -> Cosmic Black Hole Peak",
      file: "public/music/cosmic-blackhole/luminous_meridian.m4a",
      // Massive +32dB cosmic drop at source 112.0s lands EXACTLY at master 24.40s!
      sourceOffsetSec: 108.6, // master 21.0s -> source 108.6s => master 24.4s = source 112.0s
      startSec: 21.0,
      endSec: 28.4,
      fadeInSec: 1.0,
      fadeOutSec: 1.1,
      gainDb: 2.6,
    },
    {
      id: "reel_paradise_lockup",
      act: "Paradise Sanctuary -> Vertical DREAMERIZE Lockup",
      file: "public/music/heaven-horizon.mp3",
      // Euphoric bloom at source 48.0s lands EXACTLY at master 27.60s!
      sourceOffsetSec: 47.2, // master 26.8s -> source 47.2s => master 27.6s = source 48.0s
      startSec: 26.8,
      endSec: 32.8,
      fadeInSec: 1.0,
      fadeOutSec: 2.2,
      gainDb: 0.2,
      lpfStartSec: 29.6,
      lpfEndHz: 1800,
    },
  ];

  const automationDb = [
    [0.0, -0.8],   // Punchy opening hook
    [3.0, -0.8],
    [3.25, -0.4],  // 3-Band vertical triptych lift
    [6.8, -0.6],
    [7.05, -0.8],  // Mascot spotlight warm energy
    [12.7, -1.2],
    [13.05, -1.6], // Cozy Pomodoro focus breathing room for bell & UI slide
    [18.7, -1.2],
    [19.05, 0.2],  // Celestial Piano ignition
    [21.8, 1.8],   // Infinity Castle slam
    [24.15, -1.8], // Riser vacuum
    [24.42, 2.0],  // PEAK DROP: Cosmic Black Hole!
    [27.4, 1.6],
    [27.65, 1.2],  // Paradise radiant bloom
    [29.7, -3.6],  // Luminous space for DREAMERIZE lockup
    [31.4, -8.0],
    [32.5, -18.0],
    [33.0, -36.0],
  ];

  const duckMarkers = [
    { sec: 0.0, depthDb: -2.0, releaseSec: 0.25 },
    { sec: 3.2, depthDb: -2.0, releaseSec: 0.28 },
    { sec: 7.0, depthDb: -2.2, releaseSec: 0.28 },
    { sec: 13.6, depthDb: -2.6, releaseSec: 0.45 }, // Pomodoro bell
    { sec: 19.0, depthDb: -2.4, releaseSec: 0.28 },
    { sec: 21.8, depthDb: -3.2, releaseSec: 0.28 },
    { sec: 24.4, depthDb: -4.4, releaseSec: 0.42 }, // Cosmic drop
    { sec: 27.6, depthDb: -2.6, releaseSec: 0.35 },
    { sec: 29.8, depthDb: -3.0, releaseSec: 0.55 },
  ];

  const music = renderMusicBed(totalSec, stems, automationDb, duckMarkers);

  const sfxDryL = new Float32Array(totalSamples);
  const sfxDryR = new Float32Array(totalSamples);
  const sfxRevL = new Float32Array(totalSamples);
  const sfxRevR = new Float32Array(totalSamples);
  const cues = [];

  function placeSfx(sec, name, label, stereoBuf, dryGain, revGain) {
    if (dryGain > 0) addStereoInto(sfxDryL, sfxDryR, stereoBuf.left, stereoBuf.right, sec, dryGain);
    if (revGain > 0) addStereoInto(sfxRevL, sfxRevR, stereoBuf.left, stereoBuf.right, sec, revGain);
    cues.push({
      sec: Number(sec.toFixed(3)),
      frame: Math.round(sec * shotSheet.fps),
      cue: name,
      label,
      durationSec: Number((stereoBuf.left.length / SR).toFixed(3)),
    });
  }

  // 0.00s: Punchy hook open
  placeSfx(0.02, "reel_hook_hit", "Social reel instant opening sub-thump",
    synthImpactBoom(1.4, { seed: 201, startHz: 108, endHz: 36.71, punchGain: 0.52, subGain: 0.65, tailNoiseGain: 0.16 }),
    0.58, 0.25);
  placeSfx(0.30, "reel_hook_title_chime", "Hook title sparkle (17 THE GIOI 3D & 58+ LINH VAT)",
    synthChimeSparkle(1.6, { notesMidi: [74, 81, 86], staggerSec: 0.06, gain: 0.28 }),
    0.50, 0.65);

  // 3.20s: Ink-wash into 3-Band Vertical Triptych
  placeSfx(2.80, "hook_ink_whoosh", "Cut 1->Triptych ink-wash whoosh (peak @ 3.20s)",
    synthWhoosh(0.75, { seed: 202, variant: "ink", panStart: 0.65, panEnd: -0.65, peakPos: 0.54, gain: 0.66 }),
    0.68, 0.42);
  placeSfx(3.20, "reel_triptych_3band_reveal", "3-Band vertical triptych staggered chime ticks",
    synthPanelRevealTicks(1.3, { staggerSec: 0.13, gain: 0.46 }),
    0.62, 0.62);

  // 7.00s: Portal-iris into Mascot Spotlight (7.0 -> 13.0s) + micro-SFX at 7.4s & 9.8s
  placeSfx(6.62, "mascot_reveal_sparkle_whoosh", "Portal-iris sparkle sweep into Mascot Spotlight (peak @ 7.00s)",
    synthWhoosh(0.74, { seed: 204, variant: "ember", panStart: -0.6, panEnd: 0.6, peakPos: 0.52, gain: 0.64 }),
    0.66, 0.44);
  placeSfx(7.00, "reel_mascot_sparkle", "Mascot spotlight joyful chime",
    synthChimeSparkle(1.5, { notesMidi: [74, 79, 81, 86], staggerSec: 0.055, gain: 0.34 }),
    0.55, 0.65);
  placeSfx(7.40, "ui_glass_card_slide", "Mascot Picker frosted-glass card slide",
    synthGlassCardSlide(0.42, { seed: 620, panStart: -0.5, panEnd: 0.2, gain: 0.54 }),
    0.82, 0.28);
  placeSfx(9.80, "mascot_emote_pop", "Warm double marimba-bubble emote pop",
    synthEmotePop(0.55, { gain: 0.64, pan: 0.08 }),
    0.86, 0.36);

  // 13.00s: Luminous dissolve into Cozy Focus (13.0 -> 19.0s) + micro-SFX at 13.6s & 16.0s
  placeSfx(11.90, "cozy_evening_swell", "Pre-Focus reversed warm evening swell",
    synthReversedSwell(1.10, { notesMidi: [50, 57, 62, 64, 69], gain: 0.48 }),
    0.60, 0.30);
  placeSfx(12.60, "reel_focus_dissolve", "Luminous dissolve into Pomodoro Study Aura (peak @ 13.00s)",
    synthWhoosh(0.78, { seed: 207, variant: "air", panStart: 0.5, panEnd: -0.5, peakPos: 0.52, gain: 0.54 }),
    0.60, 0.46);
  placeSfx(13.60, "pomodoro_bell_chime", "Iconic Pomodoro 25:00 Focus singing-bowl chime",
    synthPomodoroChime(2.3, { gain: 0.70 }),
    0.78, 0.65);
  placeSfx(16.00, "ui_glass_card_slide", "Focus Pomodoro UI card glass slide",
    synthGlassCardSlide(0.42, { seed: 625, panStart: 0.55, panEnd: -0.1, gain: 0.54 }),
    0.82, 0.28);

  // 17.75s -> 19.00s: Aura riser + Anamorphic whip into Celestial Piano
  placeSfx(17.75, "reel_aura_riser", "Study Aura riser into Celestial Piano (17.75s -> 18.96s)",
    synthSubRiser(1.25, { seed: 208, startHz: 84, endHz: 293.66, noiseStartHz: 380, noiseEndHz: 4800, breathGapSec: 0.038, intensity: 0.74 }),
    0.64, 0.38);
  placeSfx(18.66, "piano_whoosh", "Anamorphic light-streak whip into Celestial Piano (peak @ 19.00s)",
    synthWhoosh(0.64, { seed: 209, variant: "prism-whip", panStart: -0.85, panEnd: 0.85, peakPos: 0.54, gain: 0.68 }),
    0.68, 0.40);
  placeSfx(18.98, "reel_piano_cascade", "Celestial Piano glowing cascade",
    synthCrystallinePianoSweep(1.35, { spreadSec: 0.26, gain: 0.62 }),
    0.62, 0.70);

  // 21.80s: Prism flash + Biwa/Taiko slam + tension pulse into Infinity Castle
  placeSfx(21.50, "reel_prism_flash", "Prism flash whip into Infinity Castle (peak @ 21.80s)",
    synthWhoosh(0.55, { seed: 210, variant: "prism-whip", panStart: 0.8, panEnd: -0.8, peakPos: 0.54, gain: 0.74 }),
    0.72, 0.38);
  placeSfx(21.80, "biwa_slam", "Infinity Castle biwa + taiko slam",
    synthBiwaSlam(1.2, { seed: 211, gain: 0.90 }),
    0.85, 0.46);
  placeSfx(21.88, "reel_castle_tension_pulse", "Infinity Castle dark pulsing tension into cosmic drop",
    synthTensionPulse(2.35, { gain: 0.58, pulseHz: 2.8 }),
    0.72, 0.32);

  // 22.65s -> 24.40s: Cosmic Black Hole PEAK DROP!
  placeSfx(22.65, "reel_cosmic_riser", "Pre-Cosmic Black Hole riser (22.65s -> 24.35s)",
    synthSubRiser(1.75, { seed: 212, startHz: 52, endHz: 392, noiseStartHz: 260, noiseEndHz: 7000, breathGapSec: 0.048, intensity: 1.1 }),
    0.88, 0.42);
  placeSfx(24.10, "reel_cosmic_warp", "Chromatic prism warp sweep (peak @ 24.40s)",
    synthWhoosh(0.58, { seed: 213, variant: "prism-whip", panStart: -0.9, panEnd: 0.9, peakPos: 0.50, gain: 0.80 }),
    0.76, 0.40);
  placeSfx(24.40, "cosmic_sub_drop", "PEAK DROP: Cosmic Black Hole IMAX sub-bass impact",
    synthImpactBoom(2.3, { seed: 214, startHz: 124, endHz: 36.71, punchGain: 0.95, subGain: 1.0, tailNoiseGain: 0.36 }),
    0.96, 0.42);

  // 26.45s -> 27.60s: Paradise Sanctuary bloom release
  placeSfx(26.45, "reel_paradise_swell", "Pre-Paradise reversed piano bloom",
    synthReversedSwell(1.15, { notesMidi: [50, 57, 62, 66, 69, 74], gain: 0.56 }),
    0.66, 0.32);
  placeSfx(27.24, "climax_bloom_release", "Luminous dissolve into Paradise Sanctuary (peak @ 27.60s)",
    synthWhoosh(0.74, { seed: 215, variant: "air", panStart: -0.55, panEnd: 0.55, peakPos: 0.48, gain: 0.66 }),
    0.65, 0.50);
  placeSfx(27.60, "reel_paradise_hit", "Paradise Sanctuary euphoric release hit",
    synthImpactBoom(1.7, { seed: 216, startHz: 94, endHz: 36.71, punchGain: 0.42, subGain: 0.68, tailNoiseGain: 0.18 }),
    0.62, 0.38);

  // 28.85s -> 29.80s -> 33.00s: Vertical DREAMERIZE Moon Gate lockup + 3 pillars
  placeSfx(28.85, "reel_brand_pre_swell", "Pre-brand reversed shimmer",
    synthReversedSwell(0.95, { notesMidi: [50, 57, 62, 66, 69, 74], gain: 0.58 }),
    0.66, 0.30);
  placeSfx(29.80, "final_chime_resolve", "Vertical DREAMERIZE Moon Gate D-add9 sound logo",
    synthBrandResolution(3.12, { gain: 1.25 }),
    1.05, 0.24);
  placeSfx(30.45, "reel_pillars_shimmer", "Vertical 3-pillar value strip shimmer",
    synthPanelRevealTicks(1.1, { staggerSec: 0.12, gain: 0.24 }),
    0.45, 0.50);

  const revProcessed = applyStereoHallReverb(sfxRevL, sfxRevR, 1.0, 0.83, 0.32);

  const mixL = new Float32Array(totalSamples);
  const mixR = new Float32Array(totalSamples);
  for (let i = 0; i < totalSamples; i++) {
    const l = (music.left[i] * 0.86 + sfxDryL[i] * 0.68 + revProcessed.left[i] * 0.32) * 0.68;
    const r = (music.right[i] * 0.86 + sfxDryR[i] * 0.68 + revProcessed.right[i] * 0.32) * 0.68;
    mixL[i] = Math.abs(l) > 0.88 ? Math.sign(l) * (0.88 + 0.11 * Math.tanh((Math.abs(l) - 0.88) * 3)) : l;
    mixR[i] = Math.abs(r) > 0.88 ? Math.sign(r) * (0.88 + 0.11 * Math.tanh((Math.abs(r) - 0.88) * 3)) : r;
  }

  const prePath = path.join(AUDIO_OUT_DIR, ".pre-master-9x16.wav");
  const finalPath = path.join(ROOT, spec.audioPath);
  writeStereoWav16(prePath, mixL, mixR);

  masterAudioTwoPass(prePath, finalPath, totalSec, {
    targetI: -14.0,
    targetTP: -1.2,
    targetLRA: 7.5,
    fadeInSec: 0.04,
    fadeOutSec: 0.45,
  });
  fs.unlinkSync(prePath);

  const qc = verifyMasterFile(finalPath, totalSec);
  return {
    format: "9:16 Social Reel (V2)",
    stems: stems.map(({ id, act, file, sourceOffsetSec, startSec, endSec, gainDb }) => ({
      id, act, file, sourceOffsetSec, startSec, endSec, gainDb,
    })),
    sfxCues: cues.sort((a, b) => a.sec - b.sec),
    qc,
  };
}

// ---------------------------------------------------------------------------
// Entry Point
// ---------------------------------------------------------------------------

function main() {
  if (!fs.existsSync(SHOT_SHEET_PATH)) {
    throw new Error(`Missing shot sheet: ${SHOT_SHEET_PATH}`);
  }
  fs.mkdirSync(AUDIO_OUT_DIR, { recursive: true });
  const shotSheet = JSON.parse(fs.readFileSync(SHOT_SHEET_PATH, "utf8"));

  console.log(`Mixing Dreamerize V2 16:9 Master (${shotSheet.master16x9.totalDurationSec.toFixed(1)}s, 48kHz stereo 16-bit PCM)...`);
  const result16x9 = buildMaster16x9(shotSheet);

  console.log(`Mixing Dreamerize V2 9:16 Social Reel (${shotSheet.social9x16.totalDurationSec.toFixed(1)}s, 48kHz stereo 16-bit PCM)...`);
  const result9x16 = buildMaster9x16(shotSheet);

  const cueSheet = {
    project: shotSheet.project,
    version: shotSheet.version,
    generatedAt: new Date().toISOString(),
    harmonicKey: "D minor / D Dorian / C major resolving to D-add9 (Picardy third) on DREAMERIZE lockup",
    masterSpec: {
      sampleRateHz: SR,
      channels: 2,
      bitDepth: 16,
      codec: "pcm_s16le",
      targetLoudnessLufs: -14.0,
      maxTruePeakDbfs: -1.0,
    },
    master16x9: result16x9,
    social9x16: result9x16,
  };

  const cueSheetPath = path.join(AUDIO_OUT_DIR, "audio-cue-sheet.json");
  fs.writeFileSync(cueSheetPath, JSON.stringify(cueSheet, null, 2) + "\n", "utf8");

  console.log("\n=== V2 AUDIO MASTER QC SUMMARY ===");
  for (const r of [result16x9, result9x16]) {
    const q = r.qc;
    console.log(
      `${r.format} (${q.file}): dur=${q.actualDurationSec}s (delta=${q.durationDeltaMs}ms) | ` +
      `I=${q.integratedLufs} LUFS | LRA=${q.loudnessRangeLu} LU | TP=${q.truePeakDbfs} dBFS | ` +
      `maxDelta=${q.maxSampleDelta} | clipped=${q.clippedSamples} | edges=${q.startEdge5msDb}dB/${q.endEdge5msDb}dB | ` +
      `PASS=${q.passed}`
    );
    const curveStr = q.energyCurve2s.map((p) => `${p.sec}s:${p.rmsDb}`).join(" ");
    console.log(`  2s RMS arc: ${curveStr}`);
  }
  console.log(`Cue sheet written: ${path.relative(ROOT, cueSheetPath)}`);

  if (!result16x9.qc.passed || !result9x16.qc.passed) {
    process.exitCode = 1;
  }
}

main();
