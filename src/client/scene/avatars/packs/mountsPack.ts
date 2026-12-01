import type { CharacterId, LocomotionMode } from '../../../../shared/types/multiplayer';
import { CharacterAnchor, FrameFlags, PixelBuffer } from '../pixelBuffer';

/**
 * Draws the rear layer of a mount/flight effect behind the pixel avatar (48x48 virtual grid).
 */
export function drawBackMount(
  root: PixelBuffer,
  locomotion: LocomotionMode,
  anchor: CharacterAnchor,
  flags: FrameFlags
): void {
  const fy = anchor.feetRow;
  const alt = flags.isAlt ? 1 : 0;
  const boost = flags.isAction ? 2 : 0;

  if (locomotion === 'cloud') {
    const cloud = new PixelBuffer();
    const cy = fy;
    cloud.ellipse(15, cy, 6, 3.5, '#bae6fd');
    cloud.ellipse(24, cy - 1, 8, 4.2, '#e0f2fe');
    cloud.ellipse(33, cy, 6, 3.5, '#bae6fd');
    cloud.ellipse(24, cy + 2, 15, 2.2, '#7dd3fc');
    cloud.addOutline('#0369a1');
    root.composite(cloud, 0, alt === 1 ? -1 : 0);
    return;
  }

  if (locomotion === 'superman') {
    // Billowing crimson cape + supersonic wind streaks trailing left behind Superman & rider
    const layer = new PixelBuffer();
    const wave = alt === 1 ? -1 : 1;
    layer.tri(25, fy - 4, 3, fy - 9 + wave, 6, fy + 2 + wave, '#ef4444');
    layer.tri(22, fy - 2, 5, fy - 5 + wave, 9, fy + 3 + wave, '#dc2626');
    layer.line(4, fy - 7 + wave, 20, fy - 3, '#b91c1c', 1);
    layer.addOutline('#450a0a');
    layer.line(1, fy - 11, 13, fy - 11, '#e0f2fe', 1);
    layer.line(2 + alt * 2, fy + 5, 12, fy + 5, '#bae6fd', 1);
    root.composite(layer, 0, 0);
    return;
  }

  if (locomotion === 'rocket-wheelchair') {
    // Twin strapped NASA/ACME booster rockets + roaring animated plasma flames
    const layer = new PixelBuffer();
    const flameLen = 7 + alt * 3 + boost * 2;
    // Steel clamps & nitro tank
    layer.rect(12, fy - 12, 4, 9, '#64748b');
    layer.rect(13, fy - 13, 3, 4, '#38bdf8');
    // Upper & lower rocket pods
    for (const ry of [fy - 11, fy - 5]) {
      layer.rect(7, ry, 8, 4, '#f8fafc');
      layer.rect(8, ry + 1, 6, 2, '#ef4444');
      layer.rect(14, ry, 2, 4, '#94a3b8'); // nose clamp
      layer.rect(6, ry, 1, 4, '#475569'); // thruster bell
      // Roaring plasma exhaust
      layer.line(5, ry + 1, Math.max(0, 5 - flameLen), ry + 1 + (alt === 1 ? -1 : 1), '#ef4444', 2);
      layer.line(5, ry + 2, Math.max(0, 6 - Math.round(flameLen * 0.75)), ry + 2, '#f97316', 2);
      layer.line(5, ry + 1, Math.max(1, 5 - Math.round(flameLen * 0.45)), ry + 1, '#fde047', 1);
      layer.pset(5, ry + 1, '#ffffff');
    }
    layer.addOutline('#0f172a');
    root.composite(layer, 0, 0);
    return;
  }

  if (locomotion === 'ufo-abduct') {
    // Glowing striped cyan/lime tractor beam cone rising from below shifted-down rider
    const layer = new PixelBuffer();
    const topY = 9;
    const botY = 46;
    for (let y = topY; y <= botY; y++) {
      const t = (y - topY) / Math.max(1, botY - topY);
      const halfW = 5 + t * 11;
      const band = (y + alt) % 3 === 0;
      const col = band ? '#4ade80' : '#22d3ee';
      layer.rect(Math.round(24 - halfW), y, Math.round(halfW * 2), 1, col);
    }
    root.composite(layer, 0, 0);
    return;
  }

  if (locomotion === 'plastic-chair') {
    // Tall iconic Vietnamese royal-blue monoblock plastic chair backrest + ventilation slots + storm lightning
    const layer = new PixelBuffer();
    const top = Math.max(15, fy - 19);
    layer.rect(14, top, 20, 16, '#2563eb');
    layer.rect(16, top + 1, 16, 2, '#60a5fa');
    layer.rect(20, top + 4, 2, 8, '#1e3a8a');
    layer.rect(26, top + 4, 2, 8, '#1e3a8a');
    layer.addOutline('#0f172a');
    const boltShift = alt === 1 ? 2 : -1;
    layer.line(11, fy + 2, 15 + boltShift, fy + 4, '#38bdf8', 1);
    layer.line(15 + boltShift, fy + 4, 12, fy + 6, '#ffffff', 1);
    layer.line(36, fy + 1, 32 - boltShift, fy + 4, '#38bdf8', 1);
    layer.line(32 - boltShift, fy + 4, 37, fy + 6, '#ffffff', 1);
    root.composite(layer, 0, 0);
    return;
  }

  if (locomotion === 'flying-slipper') {
    // Swirling golden-cyan wind slice arcs trailing left
    const layer = new PixelBuffer();
    layer.line(2, fy - 3 + alt, 11, fy - 2, '#fde047', 1);
    layer.line(1 + alt * 2, fy + 1, 10, fy + 1, '#38bdf8', 1);
    layer.line(4, fy + 4 - alt, 12, fy + 3, '#facc15', 1);
    root.composite(layer, 0, 0);
    return;
  }

  if (locomotion === 'toilet-jet') {
    // Porcelain tank with chrome flush handle + pressurized cyan hydro-jet plume
    const layer = new PixelBuffer();
    const tankTop = Math.max(17, fy - 14);
    layer.rect(12, tankTop, 9, 11, '#f8fafc');
    layer.rect(11, tankTop - 1, 11, 2, '#e2e8f0');
    layer.rect(13, tankTop + 2, 3, 1, '#94a3b8'); // chrome flush lever
    layer.addOutline('#0f172a');
    // Downward hydro-jet water stream
    const jetH = 4 + alt * 2 + boost;
    layer.rect(19, fy + 2, 10, jetH, '#38bdf8');
    layer.rect(21, fy + 2, 6, jetH + 1, '#bae6fd');
    layer.rect(23, fy + 2, 2, jetH, '#ffffff');
    root.composite(layer, 0, 0);
    return;
  }

  if (locomotion === 'shopping-cart') {
    // Rear chrome push handle + rear basket rim
    const layer = new PixelBuffer();
    layer.line(11, fy - 14, 15, fy - 2, '#94a3b8', 2);
    layer.rect(9, fy - 15, 4, 2, '#ef4444'); // red grip
    layer.rect(14, fy - 9, 20, 2, '#cbd5e1');
    layer.addOutline('#0f172a');
    root.composite(layer, 0, 0);
    return;
  }

  if (locomotion === 'rainbow-nyan') {
    // Wide frosted pink Pop-Tart jetpack board strapped behind rider + 6-band neon rainbow exhaust
    const layer = new PixelBuffer();
    const colors = ['#f43f5e', '#f97316', '#fde047', '#22c55e', '#38bdf8', '#a855f7'];
    for (let x = 1; x <= 17; x++) {
      const wave = Math.round(Math.sin(x * 0.55 + alt * Math.PI) * 1.1);
      for (let b = 0; b < colors.length; b++) {
        layer.pset(x, fy - 8 + b * 2 + wave, colors[b]);
        layer.pset(x, fy - 7 + b * 2 + wave, colors[b]);
      }
    }
    // Horizontal Pop-Tart pastry board framing rider torso/hips cleanly!
    layer.rect(13, fy - 9, 22, 11, '#d97706');
    layer.rect(15, fy - 8, 18, 9, '#f472b6');
    layer.addOutline('#451a03');
    layer.pset(16, fy - 6, '#fde047');
    layer.pset(18, fy - 3, '#38bdf8');
    layer.pset(31, fy - 6, '#4ade80');
    layer.pset(30, fy - 2, '#fde047');
    layer.pset(4 + alt * 2, fy - 12, '#ffffff');
    layer.pset(10 - alt * 2, fy + 5, '#fde047');
    root.composite(layer, 0, 0);
  }
}

/**
 * Draws the foreground layer of a mount/flight effect around/beneath the pixel avatar.
 */
export function drawFrontMount(
  root: PixelBuffer,
  locomotion: LocomotionMode,
  characterId: CharacterId,
  anchor: CharacterAnchor,
  flags: FrameFlags
): void {
  const fy = anchor.feetRow;
  const alt = flags.isAlt ? 1 : 0;
  const layer = new PixelBuffer();

  if (locomotion === 'skateboard') {
    layer.rect(10, fy, 28, 2, '#0f172a');
    layer.rect(12, fy, 24, 1, '#f97316');
    layer.line(10, fy, 8, fy - 2, '#38bdf8', 2);
    layer.line(38, fy, 40, fy - 2, '#38bdf8', 2);
    layer.circle(15, fy + 3, 2.2, '#1e293b');
    layer.pset(15, fy + 3, '#22d3ee');
    layer.circle(33, fy + 3, 2.2, '#1e293b');
    layer.pset(33, fy + 3, '#22d3ee');
    layer.addOutline('#020617');
  } else if (locomotion === 'wheelchair') {
    if (characterId === 'shiba-wheelchair') {
      root.pset(16, 31, '#fb923c');
      root.pset(22, 37, '#fb923c');
      root.pset(34, 39, '#fde047');
      return;
    }
    layer.line(14, fy - 9, 16, fy - 2, '#64748b', 2);
    layer.rect(16, fy - 3, 16, 2, '#334155');
    layer.ring(17, fy, 5.2, 3.4, '#0f172a');
    layer.ring(17, fy, 3.6, 2.8, '#cbd5e1');
    layer.line(14, fy, 20, fy, '#94a3b8', 1);
    layer.line(17, fy - 3, 17, fy + 3, '#94a3b8', 1);
    layer.circle(33, fy + 2, 2.2, '#0f172a');
    layer.pset(33, fy + 2, '#cbd5e1');
    layer.addOutline('#0f172a');
  } else if (locomotion === 'cloud') {
    layer.ellipse(16, fy + 1, 5, 2, '#ffffff');
    layer.ellipse(24, fy + 1, 7, 2.2, '#ffffff');
    layer.ellipse(32, fy + 1, 5, 2, '#ffffff');
  } else if (locomotion === 'superman') {
    // Large recognizable flying Superman carrying the spirit on his broad blue back!
    const sy = Math.min(39, fy - 1);
    // Red boots & royal blue legs trailing left
    layer.rect(6, sy, 6, 4, '#ef4444');
    layer.rect(12, sy, 6, 4, '#2563eb');
    // Red briefs & yellow utility belt
    layer.rect(18, sy - 1, 5, 5, '#ef4444');
    layer.rect(22, sy - 1, 1, 5, '#facc15');
    // Broad heroic blue torso
    layer.ellipse(27, sy, 6.2, 3.6, '#2563eb');
    layer.ellipse(27, sy + 1, 3.4, 2.2, '#facc15'); // prominent yellow diamond S-shield!
    layer.pset(27, sy + 1, '#ef4444');
    layer.pset(28, sy, '#ef4444');
    // Muscular outstretched hero arm & fist forward
    layer.line(30, sy - 1, 42, sy - 2 + (alt === 1 ? -1 : 0), '#1d4ed8', 3);
    layer.rect(42, sy - 4 + (alt === 1 ? -1 : 0), 3, 3, '#fed7aa');
    // Clear heroic face + black hair + classic spit-curl!
    layer.circle(35, sy - 4, 3.6, '#fed7aa');
    layer.rect(32, sy - 8, 6, 3, '#0f172a');
    layer.pset(37, sy - 5, '#0f172a'); // spit-curl
    layer.pset(37, sy - 4, '#1e293b'); // eye
    layer.addOutline('#0f172a');
  } else if (locomotion === 'rocket-wheelchair') {
    // Reinforced chrome wheelchair doing a high-speed rocket wheelie
    layer.line(15, fy - 10, 17, fy - 2, '#94a3b8', 2);
    layer.rect(16, fy - 3, 15, 2, '#1e293b');
    layer.line(30, fy - 2, 35, fy, '#cbd5e1', 2);
    // Big rear racing wheel with glowing orange rim
    layer.ring(18, fy + 1, 5.4, 3.6, '#0f172a');
    layer.ring(18, fy + 1, 3.8, 2.8, '#fb923c');
    layer.line(15, fy + 1, 21, fy + 1, '#fde047', 1);
    layer.line(18, fy - 2, 18, fy + 4, '#fde047', 1);
    // Lifted front caster wheel
    layer.circle(35, fy, 2.1, '#0f172a');
    layer.pset(35, fy, '#fb923c');
    layer.addOutline('#0f172a');
  } else if (locomotion === 'ufo-abduct') {
    // Retro chrome flying saucer hovering cleanly at top ABOVE the shifted-down spirit!
    const uy = 4;
    layer.ellipse(24, uy, 6.2, 3.2, '#38bdf8'); // cyan glass dome
    layer.pset(22, uy - 1, '#e0f2fe');
    layer.ellipse(24, uy + 2.8, 14.2, 2.8, '#94a3b8'); // metallic saucer hull
    layer.rect(11, uy + 2, 26, 1, '#f8fafc');
    layer.addOutline('#0f172a');
    const c1 = alt === 1 ? '#4ade80' : '#f472b6';
    const c2 = alt === 1 ? '#f472b6' : '#fde047';
    layer.pset(13, uy + 3, c1);
    layer.pset(18, uy + 4, c2);
    layer.pset(24, uy + 4, c1);
    layer.pset(30, uy + 4, c2);
    layer.pset(35, uy + 3, c1);
    layer.rect(13, 44, 22, 1, '#86efac');
  } else if (locomotion === 'plastic-chair') {
    // Front plastic chair armrests, seat lip & 4 splayed legs
    const seatY = fy - 4;
    layer.rect(13, seatY, 22, 3, '#3b82f6');
    layer.rect(13, seatY - 5, 2, 6, '#60a5fa'); // left armrest
    layer.rect(33, seatY - 5, 2, 6, '#60a5fa'); // right armrest
    layer.line(14, seatY + 2, 12, fy + 5, '#2563eb', 2);
    layer.line(34, seatY + 2, 36, fy + 5, '#2563eb', 2);
    layer.line(19, seatY + 2, 18, fy + 5, '#1d4ed8', 1);
    layer.line(29, seatY + 2, 30, fy + 5, '#1d4ed8', 1);
    layer.addOutline('#0f172a');
  } else if (locomotion === 'flying-slipper') {
    // Unmistakable Vietnamese cream-yellow Honeycomb Sandal ("Dép Tổ Ong") surfboard
    const sy = Math.min(42, fy - 1);
    layer.ellipse(24, sy + 2, 16.5, 3.0, '#fde047'); // thick sole
    layer.rect(8, sy + 2, 32, 2, '#eab308');
    // Wide arched honeycomb toe strap across front-top
    layer.ellipse(24, sy - 2, 9.2, 3.4, '#fef08a');
    layer.addOutline('#422006');
    // Iconic 2-row perforated honeycomb holes!
    for (const hx of [18, 21, 24, 27, 30]) {
      layer.pset(hx, sy - 1, '#78350f');
    }
    for (const hx of [19, 22, 25, 28]) {
      layer.pset(hx, sy - 3, '#78350f');
    }
  } else if (locomotion === 'toilet-jet') {
    // Sculpted white porcelain toilet bowl + chrome flush handle + foaming hydro bubbles
    const sy = fy - 5;
    layer.ellipse(25, sy, 10.0, 2.6, '#cbd5e1');
    layer.ellipse(25, sy + 3, 8.2, 4.4, '#f8fafc');
    layer.rect(20, sy + 5, 10, 4, '#e2e8f0');
    layer.addOutline('#0f172a');
    layer.circle(17, fy + 3 + alt, 1.6, '#38bdf8');
    layer.circle(33, fy + 3 - alt, 1.6, '#bae6fd');
  } else if (locomotion === 'shopping-cart') {
    // Criss-cross silver wire supermarket basket + red bumper + sparking caster wheels
    const topY = Math.max(18, fy - 9);
    layer.rect(14, topY, 22, 2, '#ef4444'); // red upper bumper
    layer.rect(15, fy - 2, 20, 2, '#64748b'); // lower tray
    // Wire grid bars
    for (let x = 16; x <= 34; x += 3) {
      layer.line(x, topY + 2, x, fy - 2, '#cbd5e1', 1);
    }
    layer.line(15, topY + 4, 35, topY + 4, '#94a3b8', 1);
    // Caster wheels
    layer.circle(17, fy + 3, 2.2, '#0f172a');
    layer.pset(17, fy + 3, '#e2e8f0');
    layer.circle(32, fy + 3, 2.2, '#0f172a');
    layer.pset(32, fy + 3, '#e2e8f0');
    layer.addOutline('#0f172a');
    // Drift wheel sparks
    layer.pset(13 - alt * 2, fy + 4, '#fde047');
    layer.pset(11, fy + 3 - alt, '#f97316');
    layer.pset(28 - alt * 2, fy + 4, '#fde047');
  } else if (locomotion === 'rainbow-nyan') {
    // Front shoulder straps holding the frosted Pop-Tart jetpack
    layer.line(18, fy - 9, 17, fy - 5, '#451a03', 1);
    layer.line(30, fy - 9, 31, fy - 5, '#451a03', 1);
    layer.pset(18, fy - 7, '#f472b6');
    layer.pset(30, fy - 7, '#f472b6');
  }

  root.composite(layer, 0, 0);
}
