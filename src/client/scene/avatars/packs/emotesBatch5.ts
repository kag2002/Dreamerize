import { EMOTE_GRID, PixelBuffer, SPARKLE_4PT } from '../pixelBuffer';
import type { EmoteId } from '../../../../shared/types/multiplayer';

function renderDisco(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const ball = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // 2px hanging cord & metallic mounting cap
  ball.rect(11, 0, 2, 5, '#64748b');
  ball.rect(11, 0, 1, 5, '#cbd5e1');
  ball.rect(10, 5, 4, 1, '#94a3b8');
  ball.pset(10, 5, '#e2e8f0');
  ball.pset(13, 5, '#475569');

  // Spherical mirror ball centered at (11.5, 12.5), radius 7 -> spans x=5..18, y=6..19
  const cx = 11.5;
  const cy = 12.5;
  const radius = 7.0;

  for (let y = 6; y <= 19; y++) {
    const dy = y - cy;
    for (let x = 5; x <= 18; x++) {
      const dx = x - cx;
      if (dx * dx + dy * dy > radius * radius) continue;

      const tx = Math.floor((x - 5) / 2);
      const ty = Math.floor((y - 6) / 2);
      const glitter = (tx + ty + step) % 2 === 0;
      const inTileX = (x - 5) % 2;
      const inTileY = (y - 6) % 2;
      const tileEdge = inTileX === 1 && inTileY === 1;

      // Spherical light vector from upper-left
      const light = -dx * 0.65 - dy * 0.65;
      const colorBand = (tx * 3 + ty * 2) % 5;

      let col: string;
      if (light > 4.2 && glitter) {
        col = tileEdge ? '#e2e8f0' : '#ffffff';
      } else if (light < -3.8 && !glitter) {
        col = colorBand === 1 ? '#164e63' : colorBand === 3 ? '#701a75' : '#334155';
      } else if (glitter) {
        if (colorBand === 0) {
          col = tileEdge ? '#0ea5e9' : '#38bdf8';
        } else if (colorBand === 2) {
          col = tileEdge ? '#d946ef' : '#e879f9';
        } else if (colorBand === 4) {
          col = tileEdge ? '#e11d48' : '#f43f5e';
        } else {
          col = tileEdge ? '#cbd5e1' : '#f8fafc';
        }
      } else {
        if (colorBand === 1) {
          col = tileEdge ? '#0284c7' : '#7dd3fc';
        } else if (colorBand === 3) {
          col = tileEdge ? '#a21caf' : '#f0abfc';
        } else {
          col = light > 0 ? (tileEdge ? '#94a3b8' : '#cbd5e1') : tileEdge ? '#475569' : '#64748b';
        }
      }

      ball.pset(x, y, col);
    }
  }

  // Crisp top-left specular hotspot on the disco sphere
  ball.pset(8, 8, '#ffffff');
  ball.pset(9, 8, '#ffffff');
  ball.pset(8, 9, '#f8fafc');

  ball.addOutline('#0f172a');
  buf.composite(ball, 0, 0);

  // Alternating pink / cyan / gold 4-point sparkles around the ball
  if (step === 0) {
    buf.stamp(0, 2, SPARKLE_4PT, { W: '#ffffff', Y: '#f43f5e' });
    buf.stamp(18, 1, SPARKLE_4PT, { W: '#ffffff', Y: '#38bdf8' });
    buf.stamp(18, 18, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    buf.pset(2, 16, '#38bdf8');
    buf.pset(5, 22, '#f43f5e');
    buf.pset(21, 11, '#fde047');
  } else {
    buf.stamp(1, 0, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    buf.stamp(0, 15, SPARKLE_4PT, { W: '#ffffff', Y: '#38bdf8' });
    buf.stamp(19, 17, SPARKLE_4PT, { W: '#ffffff', Y: '#f43f5e' });
    buf.pset(18, 4, '#f43f5e');
    buf.pset(15, 22, '#38bdf8');
    buf.pset(22, 9, '#fde047');
  }

  return buf;
}

function renderSalad(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const salad = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const bob = step === 1 ? -1 : 0;

  // Tiny silver salad fork tucked into the right side
  salad.line(15, 11 + bob, 19, 4 + bob, '#cbd5e1', 1);
  salad.pset(19, 4 + bob, '#ffffff');
  salad.pset(18, 5 + bob, '#ffffff');
  salad.pset(17, 8 + bob, '#94a3b8');
  salad.pset(16, 10 + bob, '#64748b');

  // Layered overflowing pixel lettuce leaves (#15803d shadow, #22c55e mid, #4ade80 highlight)
  salad.ellipse(11, 10 + bob, 6.5, 4.2, '#15803d');
  salad.circle(7, 9 + bob, 2.6, '#15803d');
  salad.circle(15, 9 + bob, 2.5, '#15803d');
  salad.circle(11, 7 + bob, 2.8, '#22c55e');

  // Mid vibrant green leaf clusters
  salad.circle(7, 10 + bob, 2.2, '#22c55e');
  salad.circle(11, 9 + bob, 2.6, '#22c55e');
  salad.circle(15, 10 + bob, 2.1, '#22c55e');
  salad.rect(5, 11 + bob, 13, 2, '#22c55e');

  // Bright lime ruffled leaf highlights
  salad.rect(6, 8 + bob, 2, 1, '#4ade80');
  salad.rect(10, 5 + bob, 3, 1, '#4ade80');
  salad.pset(9, 6 + bob, '#86efac');
  salad.pset(11, 6 + bob, '#4ade80');
  salad.rect(13, 7 + bob, 2, 1, '#4ade80');
  salad.pset(5, 10 + bob, '#4ade80');
  salad.pset(16, 9 + bob, '#4ade80');

  // Deep shadow leaf pockets
  salad.pset(9, 11 + bob, '#15803d');
  salad.pset(12, 11 + bob, '#15803d');
  salad.pset(16, 11 + bob, '#15803d');

  // 2 shiny red cherry tomatoes (#ef4444) nestled in the greens
  // Left tomato (x=7..9, y=8..10)
  salad.rect(7, 8 + bob, 3, 3, '#ef4444');
  salad.pset(9, 10 + bob, '#b91c1c');
  salad.pset(8, 10 + bob, '#dc2626');
  salad.pset(7, 8 + bob, '#ffffff');
  salad.pset(8, 8 + bob, '#fca5a5');

  // Right tomato (x=13..15, y=9..11)
  salad.rect(13, 9 + bob, 3, 3, '#ef4444');
  salad.pset(15, 11 + bob, '#b91c1c');
  salad.pset(14, 11 + bob, '#dc2626');
  salad.pset(13, 9 + bob, '#ffffff');
  salad.pset(14, 9 + bob, '#fca5a5');

  // Cute ceramic white/slate bowl (y=12..20 + bob)
  salad.rect(4, 12 + bob, 16, 1, '#ffffff');
  salad.rect(16, 12 + bob, 4, 1, '#cbd5e1');
  salad.rect(5, 13 + bob, 14, 2, '#f1f5f9');
  salad.rect(6, 15 + bob, 12, 2, '#e2e8f0');
  salad.rect(7, 17 + bob, 10, 1, '#cbd5e1');
  salad.rect(8, 18 + bob, 8, 1, '#cbd5e1');
  salad.rect(9, 19 + bob, 6, 1, '#94a3b8');

  // 3-tier ceramic bowl shading: white left rim/curve, slate right shadow, decorative slate band
  salad.rect(5, 13 + bob, 3, 2, '#ffffff');
  salad.rect(6, 15 + bob, 2, 2, '#ffffff');
  salad.pset(7, 17 + bob, '#f8fafc');
  salad.rect(5, 14 + bob, 14, 1, '#cbd5e1');
  salad.rect(5, 14 + bob, 3, 1, '#e2e8f0');

  salad.rect(16, 13 + bob, 3, 2, '#94a3b8');
  salad.rect(15, 15 + bob, 3, 2, '#94a3b8');
  salad.rect(14, 17 + bob, 3, 1, '#64748b');
  salad.rect(13, 18 + bob, 3, 1, '#64748b');
  salad.rect(13, 19 + bob, 2, 1, '#64748b');

  // Two cute overhanging leaf tips draping over the rim
  salad.pset(6, 12 + bob, '#22c55e');
  salad.pset(7, 13 + bob, '#15803d');
  salad.pset(13, 12 + bob, '#4ade80');
  salad.pset(14, 12 + bob, '#22c55e');

  salad.addOutline('#0f172a');
  buf.composite(salad, 0, 0);

  // Fork & salad freshness sparkles alternating between frames
  if (step === 0) {
    buf.stamp(18, 0, SPARKLE_4PT, { W: '#ffffff', Y: '#fde047' });
    buf.pset(2, 6, '#4ade80');
    buf.pset(3, 7, '#bbf7d0');
  } else {
    buf.stamp(0, 2, SPARKLE_4PT, { W: '#ffffff', Y: '#4ade80' });
    buf.pset(20, 1, '#ffffff');
    buf.pset(21, 2, '#fde047');
    buf.pset(19, 2, '#bae6fd');
  }

  return buf;
}

function renderHippo(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const hippo = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const headLift = step === 1 ? -1 : 0;

  // Tiny round ears with pink insides
  hippo.rect(6, 4 + headLift, 2, 2, '#9f8ca6');
  hippo.pset(7, 5 + headLift, '#fda4af');
  hippo.rect(16, 4 + headLift, 2, 2, '#9f8ca6');
  hippo.pset(16, 5 + headLift, '#fda4af');
  hippo.pset(17, 4 + headLift, '#7c6a84');

  // Upper chibi hippo cranium & chubby cheeks
  hippo.rect(8, 5 + headLift, 8, 1, '#b8a7bf');
  hippo.rect(6, 6 + headLift, 12, 2, '#9f8ca6');
  hippo.rect(5, 8 + headLift, 14, 4, '#9f8ca6');

  // Forehead highlight & right-edge shadow
  hippo.rect(8, 6 + headLift, 6, 1, '#b8a7bf');
  hippo.rect(7, 7 + headLift, 6, 2, '#b8a7bf');
  hippo.rect(17, 7 + headLift, 2, 4, '#7c6a84');
  hippo.pset(16, 6 + headLift, '#7c6a84');

  // Iconic Moo Deng shiny white wet highlights on forehead
  hippo.rect(9, 6 + headLift, 2, 1, '#ffffff');
  hippo.pset(8, 7 + headLift, '#e2d9e8');

  // Big glossy chibi eyes
  hippo.rect(7, 9 + headLift, 2, 2, '#1e1b4b');
  hippo.pset(7, 9 + headLift, '#ffffff');
  hippo.rect(15, 9 + headLift, 2, 2, '#1e1b4b');
  hippo.pset(15, 9 + headLift, '#ffffff');

  if (step === 0) {
    // Frame 0: Plump smiling round muzzle
    hippo.rect(4, 12, 16, 5, '#9f8ca6');
    hippo.rect(5, 17, 14, 2, '#9f8ca6');
    hippo.rect(7, 19, 10, 1, '#7c6a84');

    // Muzzle top highlight & underside shadow
    hippo.rect(6, 12, 11, 2, '#b8a7bf');
    hippo.pset(8, 12, '#ffffff');
    hippo.pset(14, 12, '#ffffff');
    hippo.rect(18, 13, 2, 4, '#7c6a84');
    hippo.rect(16, 17, 3, 2, '#7c6a84');
    hippo.rect(6, 18, 11, 1, '#7c6a84');

    // Rosy cheeks (#fda4af)
    hippo.rect(5, 13, 2, 2, '#fda4af');
    hippo.rect(17, 13, 2, 2, '#fda4af');

    // Cute nostrils
    hippo.pset(9, 13, '#4a3b52');
    hippo.pset(14, 13, '#4a3b52');

    // Gentle happy smile
    hippo.pset(8, 15, '#4a3b52');
    hippo.rect(9, 16, 6, 1, '#4a3b52');
    hippo.pset(15, 15, '#4a3b52');
    hippo.rect(11, 16, 2, 1, '#fb7185');
  } else {
    // Frame 1: Wide-open chomping pink mouth!
    // Upper snout & wide cheeks
    hippo.rect(4, 11, 16, 3, '#9f8ca6');
    hippo.rect(6, 11, 11, 2, '#b8a7bf');
    hippo.pset(8, 11, '#ffffff');
    hippo.pset(14, 11, '#ffffff');
    hippo.rect(18, 12, 2, 2, '#7c6a84');

    // Nostrils raised on chomp
    hippo.pset(9, 12, '#4a3b52');
    hippo.pset(14, 12, '#4a3b52');

    // Rosy cheeks
    hippo.rect(4, 12, 2, 2, '#fda4af');
    hippo.rect(18, 12, 2, 2, '#fda4af');

    // Jaw sides & dropped chin
    hippo.rect(5, 14, 2, 5, '#9f8ca6');
    hippo.rect(17, 14, 2, 5, '#7c6a84');
    hippo.rect(6, 19, 12, 1, '#7c6a84');
    hippo.rect(8, 20, 8, 1, '#7c6a84');

    // Wide-open pink chomping mouth (x=7..16, y=14..18)
    hippo.rect(7, 14, 10, 5, '#9f1239');
    hippo.rect(8, 14, 8, 1, '#be123c');
    // Plump pink tongue
    hippo.rect(9, 16, 6, 3, '#fb7185');
    hippo.rect(10, 16, 4, 1, '#fda4af');
    // Stubby white baby hippo teeth
    hippo.pset(8, 14, '#ffffff');
    hippo.pset(15, 14, '#ffffff');
    hippo.pset(8, 18, '#ffffff');
    hippo.pset(15, 18, '#ffffff');
  }

  hippo.addOutline('#2e1f36');
  buf.composite(hippo, 0, 0);

  // Aqua water splash drops (bursting on chomp frame!)
  if (step === 0) {
    buf.pset(2, 11, '#7dd3fc');
    buf.pset(21, 10, '#7dd3fc');
    buf.pset(12, 2, '#bae6fd');
  } else {
    buf.pset(1, 6, '#38bdf8');
    buf.pset(2, 7, '#67e8f9');
    buf.pset(1, 15, '#67e8f9');
    buf.pset(2, 16, '#ffffff');

    buf.pset(21, 5, '#67e8f9');
    buf.pset(22, 6, '#38bdf8');
    buf.pset(21, 14, '#ffffff');
    buf.pset(22, 15, '#38bdf8');

    buf.pset(11, 1, '#67e8f9');
    buf.pset(12, 0, '#ffffff');
    buf.pset(13, 1, '#38bdf8');
  }

  return buf;
}

function drawSideFlame(
  buf: PixelBuffer,
  baseX: number,
  step: number,
  mirror: boolean
): void {
  const dir = mirror ? -1 : 1;
  const flicker = (step === 1) !== mirror;

  // Outer red flame silhouette (#ef4444)
  buf.rect(baseX, 15, 4, 5, '#ef4444');
  buf.rect(baseX + (mirror ? 0 : 1), 13, 3, 2, '#ef4444');
  buf.pset(baseX + (flicker ? 1 : 2), 10, '#ef4444');
  buf.rect(baseX + (flicker ? 1 : 2), 11, 2, 2, '#ef4444');
  buf.pset(baseX + (flicker ? 3 : 0), 13, '#ef4444');
  buf.pset(baseX + (mirror ? 2 - dir : 1), 20, '#ef4444');

  // Mid orange tongue (#f97316)
  buf.rect(baseX + 1, 15, 2, 5, '#f97316');
  buf.pset(baseX + (flicker ? 1 : 2), 12, '#f97316');
  buf.rect(baseX + 1, 13, 2, 2, '#f97316');

  // Inner bright yellow core (#fde047)
  buf.rect(baseX + 1, 17, 2, 3, '#fde047');
  buf.pset(baseX + (flicker ? 1 : 2), 16, '#fde047');
  buf.pset(baseX + (mirror ? 1 : 2), 19, '#fef9c3');
}

function renderFineMug(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const flames = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const mug = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  // Left & right flickering 2-frame pixel flames
  drawSideFlame(flames, 1, step, false);
  drawSideFlame(flames, 19, step, true);
  flames.addOutline('#450a0a');

  // Crisp white coffee mug centered between the flames (body x=7..14, handle x=15..16)
  // Rim top & dark coffee peeking inside
  mug.rect(8, 10, 6, 1, '#e2e8f0');
  mug.pset(7, 11, '#ffffff');
  mug.rect(8, 11, 6, 1, '#78350f');
  mug.rect(10, 11, 3, 1, '#451a03');
  mug.pset(14, 11, '#cbd5e1');

  // Mug body (y=12..20) with 3-tier crisp white ceramic shading
  mug.rect(7, 12, 8, 7, '#f8fafc');
  mug.rect(7, 19, 8, 1, '#e2e8f0');
  mug.rect(8, 20, 6, 1, '#cbd5e1');

  // Bright left highlight
  mug.rect(7, 12, 3, 7, '#ffffff');
  mug.rect(7, 12, 8, 1, '#ffffff');
  mug.pset(14, 12, '#e2e8f0');

  // Right & lower ceramic shadow
  mug.rect(13, 13, 2, 6, '#cbd5e1');
  mug.rect(12, 18, 2, 2, '#cbd5e1');
  mug.rect(11, 20, 3, 1, '#94a3b8');
  mug.pset(14, 19, '#94a3b8');

  // Cup handle on right (x=15..16, y=13..17) with hollow inner pixel
  mug.rect(15, 13, 2, 1, '#e2e8f0');
  mug.pset(15, 13, '#ffffff');
  mug.pset(16, 14, '#cbd5e1');
  mug.pset(16, 15, '#cbd5e1');
  mug.pset(16, 16, '#94a3b8');
  mug.rect(15, 17, 2, 1, '#94a3b8');
  mug.pset(15, 14, '#1e293b');
  mug.pset(15, 15, '#1e293b');
  mug.pset(15, 16, '#1e293b');

  mug.addOutline('#1e293b');

  buf.composite(flames, 0, 0);
  buf.composite(mug, 0, 0);

  // Rising steam wisps above the mug + floating flame sparks
  if (step === 0) {
    // Left steam curl
    buf.pset(9, 8, '#f8fafc');
    buf.pset(8, 7, '#ffffff');
    buf.pset(8, 6, '#e2e8f0');
    buf.pset(9, 5, '#cbd5e1');
    // Right steam curl
    buf.pset(12, 8, '#ffffff');
    buf.pset(13, 7, '#f8fafc');
    buf.pset(13, 6, '#e2e8f0');
    buf.pset(12, 4, '#cbd5e1');
    buf.pset(12, 3, '#94a3b8');
    // Rising ember sparks
    buf.pset(3, 7, '#fde047');
    buf.pset(20, 8, '#f97316');
  } else {
    // Shifted rising steam curls
    buf.pset(8, 8, '#ffffff');
    buf.pset(9, 7, '#f8fafc');
    buf.pset(9, 6, '#e2e8f0');
    buf.pset(8, 4, '#cbd5e1');
    buf.pset(8, 3, '#94a3b8');
    // Right steam curl
    buf.pset(13, 8, '#f8fafc');
    buf.pset(12, 7, '#ffffff');
    buf.pset(12, 6, '#e2e8f0');
    buf.pset(13, 5, '#cbd5e1');
    // Rising ember sparks
    buf.pset(2, 8, '#f97316');
    buf.pset(21, 7, '#fde047');
  }

  return buf;
}

function renderSpin(step: number): PixelBuffer {
  const buf = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);
  const ring = new PixelBuffer(EMOTE_GRID, EMOTE_GRID);

  const cx = 11.5;
  const cy = 11.5;
  const rInner = 5.0;
  const rOuter = 8.1;

  // Helper to check if angle (wrapped to [-PI, PI]) lies inside [start, end] clockwise
  const inClockwiseArc = (angle: number, start: number, end: number): boolean => {
    const twoPi = Math.PI * 2;
    const span = (end - start + twoPi) % twoPi;
    const rel = (angle - start + twoPi) % twoPi;
    return rel <= span;
  };

  const purpleStart = step === 0 ? -2.65 : -1.45;
  const purpleEnd = step === 0 ? -0.35 : 0.65;
  const cyanStart = step === 0 ? 0.49 : 1.69;
  const cyanEnd = step === 0 ? 2.79 : -2.49;

  for (let y = 2; y <= 21; y++) {
    const dy = y - cy;
    for (let x = 2; x <= 21; x++) {
      const dx = x - cx;
      const r = Math.hypot(dx, dy);
      if (r < rInner || r > rOuter) continue;

      const angle = Math.atan2(dy, dx);
      if (inClockwiseArc(angle, purpleStart, purpleEnd)) {
        // 3-tier neon purple shading along arc & radial bevel
        const twoPi = Math.PI * 2;
        const progress = ((angle - purpleStart + twoPi) % twoPi) / ((purpleEnd - purpleStart + twoPi) % twoPi);
        let col = '#a855f7';
        if (progress > 0.7 || r > 7.2) {
          col = '#d8b4fe';
        } else if (progress < 0.25 || r < 5.7) {
          col = '#7e22ce';
        }
        ring.pset(x, y, col);
      } else if (inClockwiseArc(angle, cyanStart, cyanEnd)) {
        // 3-tier neon cyan shading along arc & radial bevel
        const twoPi = Math.PI * 2;
        const progress = ((angle - cyanStart + twoPi) % twoPi) / ((cyanEnd - cyanStart + twoPi) % twoPi);
        let col = '#38bdf8';
        if (progress > 0.7 || r > 7.2) {
          col = '#bae6fd';
        } else if (progress < 0.25 || r < 5.7) {
          col = '#0284c7';
        }
        ring.pset(x, y, col);
      }
    }
  }

  if (step === 0) {
    // Purple clockwise arrowhead pointing down on right side
    ring.rect(14, 9, 8, 1, '#d8b4fe');
    ring.rect(15, 10, 6, 1, '#a855f7');
    ring.rect(16, 11, 4, 1, '#a855f7');
    ring.rect(17, 12, 2, 1, '#7e22ce');
    ring.pset(15, 9, '#ffffff');
    ring.pset(16, 10, '#d8b4fe');

    // Cyan clockwise arrowhead pointing up on left side
    ring.rect(2, 14, 8, 1, '#0284c7');
    ring.rect(3, 13, 6, 1, '#38bdf8');
    ring.rect(4, 12, 4, 1, '#38bdf8');
    ring.rect(5, 11, 2, 1, '#bae6fd');
    ring.pset(5, 12, '#ffffff');
    ring.pset(7, 13, '#bae6fd');
  } else {
    // Purple clockwise arrowhead pointing down-left at bottom-right
    ring.tri(13, 19, 15, 13, 20, 18, '#a855f7');
    ring.pset(15, 14, '#d8b4fe');
    ring.pset(16, 15, '#d8b4fe');
    ring.pset(17, 16, '#ffffff');
    ring.pset(18, 17, '#d8b4fe');
    ring.pset(13, 19, '#7e22ce');
    ring.pset(14, 18, '#7e22ce');

    // Cyan clockwise arrowhead pointing up-right at top-left
    ring.tri(10, 4, 8, 10, 3, 5, '#38bdf8');
    ring.pset(7, 8, '#bae6fd');
    ring.pset(6, 7, '#bae6fd');
    ring.pset(5, 6, '#ffffff');
    ring.pset(4, 5, '#bae6fd');
    ring.pset(10, 4, '#0284c7');
    ring.pset(9, 5, '#0284c7');
  }

  ring.addOutline('#1e1b4b');
  buf.composite(ring, 0, 0);

  // Rotating sparkle accents in neon purple & cyan
  if (step === 0) {
    buf.stamp(0, 0, SPARKLE_4PT, { W: '#ffffff', Y: '#38bdf8' });
    buf.stamp(18, 18, SPARKLE_4PT, { W: '#ffffff', Y: '#d8b4fe' });
    buf.pset(11, 11, '#d8b4fe');
    buf.pset(12, 12, '#38bdf8');
  } else {
    buf.stamp(18, 0, SPARKLE_4PT, { W: '#ffffff', Y: '#d8b4fe' });
    buf.stamp(0, 18, SPARKLE_4PT, { W: '#ffffff', Y: '#38bdf8' });
    buf.pset(12, 11, '#38bdf8');
    buf.pset(11, 12, '#d8b4fe');
  }

  return buf;
}

/**
 * Renders Batch 5 pixel-art emotes (`disco`, `salad`, `hippo`, `fine_mug`, `spin`).
 * Returns `null` for any emote ID handled by other batches or the core bakery.
 */
export function renderEmoteBatch5(emoteId: EmoteId, step: number): PixelBuffer | null {
  switch (emoteId) {
    case 'disco':
      return renderDisco(step);
    case 'salad':
      return renderSalad(step);
    case 'hippo':
      return renderHippo(step);
    case 'fine_mug':
      return renderFineMug(step);
    case 'spin':
      return renderSpin(step);
    default:
      return null;
  }
}
