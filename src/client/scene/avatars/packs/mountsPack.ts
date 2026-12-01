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
    // Billowing crimson cape + supersonic wind streaks trailing left
    const layer = new PixelBuffer();
    const wave = alt === 1 ? -1 : 1;
    layer.tri(23, fy - 4, 4, fy - 7 + wave, 6, fy + 2 + wave, '#ef4444');
    layer.tri(21, fy - 2, 5, fy - 4 + wave, 8, fy + 3 + wave, '#dc2626');
    layer.line(4, fy - 5 + wave, 18, fy - 3, '#b91c1c', 1);
    layer.addOutline('#450a0a');
    // Supersonic wind lines
    layer.line(2, fy - 8, 12, fy - 8, '#e0f2fe', 1);
    layer.line(1 + alt * 2, fy + 4, 11, fy + 4, '#bae6fd', 1);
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
    // Glowing striped cyan/lime tractor beam cone rising from below feet
    const layer = new PixelBuffer();
    const topY = Math.max(7, anchor.headTopRow - 1);
    const botY = Math.min(46, fy + 5);
    for (let y = topY; y <= botY; y++) {
      const t = (y - topY) / Math.max(1, botY - topY);
      const halfW = 4 + t * 11;
      const band = (y + alt) % 3 === 0;
      const col = band ? '#4ade80' : '#22d3ee';
      layer.rect(Math.round(24 - halfW), y, Math.round(halfW * 2), 1, col);
    }
    root.composite(layer, 0, 0);
    return;
  }

  if (locomotion === 'plastic-chair') {
    // Iconic Vietnamese blue monoblock plastic chair backrest + storm lightning below
    const layer = new PixelBuffer();
    const top = Math.max(16, fy - 14);
    layer.rect(15, top, 18, 12, '#2563eb');
    layer.rect(17, top + 1, 14, 2, '#60a5fa');
    // Ventilation slot
    layer.rect(22, top + 4, 4, 6, '#1e3a8a');
    layer.addOutline('#0f172a');
    // Crackling storm lightning arcs under chair
    const boltShift = alt === 1 ? 2 : -1;
    layer.line(12, fy + 3, 16 + boltShift, fy + 5, '#38bdf8', 1);
    layer.line(16 + boltShift, fy + 5, 13, fy + 7, '#ffffff', 1);
    layer.line(35, fy + 2, 31 - boltShift, fy + 5, '#38bdf8', 1);
    layer.line(31 - boltShift, fy + 5, 36, fy + 7, '#ffffff', 1);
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
    // 6-band wavy neon rainbow comet tail + twinkling white pixel stars
    const layer = new PixelBuffer();
    const colors = ['#f43f5e', '#f97316', '#fde047', '#22c55e', '#38bdf8', '#a855f7'];
    for (let x = 1; x <= 18; x++) {
      const wave = Math.round(Math.sin(x * 0.55 + alt * Math.PI) * 1.1);
      for (let b = 0; b < colors.length; b++) {
        layer.pset(x, fy - 7 + b * 2 + wave, colors[b]);
        layer.pset(x, fy - 6 + b * 2 + wave, colors[b]);
      }
    }
    // Twinkling stars
    layer.pset(4 + alt * 2, fy - 11, '#ffffff');
    layer.pset(10 - alt * 2, fy + 6, '#fde047');
    layer.pset(2, fy + 4, '#ffffff');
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
    // Buff horizontal flying Superman carrying the spirit on his back!
    const sy = Math.min(43, fy + 1);
    // Red boots & legs trailing left
    layer.rect(7, sy, 6, 3, '#ef4444');
    layer.rect(13, sy, 5, 3, '#2563eb');
    // Red briefs & yellow belt
    layer.rect(18, sy - 1, 4, 4, '#ef4444');
    layer.rect(21, sy - 1, 1, 4, '#facc15');
    // Royal blue muscular torso
    layer.ellipse(26, sy, 5.5, 2.8, '#2563eb');
    // Yellow diamond S emblem on chest
    layer.rect(25, sy, 3, 2, '#facc15');
    layer.pset(26, sy + 1, '#ef4444');
    // Outstretched flying hero arms + fist forward
    layer.line(28, sy - 1, 42, sy - 2 + (alt === 1 ? -1 : 0), '#1d4ed8', 2);
    layer.rect(42, sy - 3 + (alt === 1 ? -1 : 0), 3, 3, '#fed7aa');
    // Head + black hair + spit-curl
    layer.circle(34, sy - 2, 3.2, '#fed7aa');
    layer.rect(32, sy - 5, 4, 2, '#0f172a');
    layer.pset(36, sy - 3, '#0f172a'); // curl
    layer.pset(36, sy - 2, '#1e293b'); // eye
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
    // Retro chrome flying saucer hovering near the top + green beam sparkles at feet
    const uy = Math.max(4, anchor.headTopRow - 6);
    layer.ellipse(24, uy, 6, 3.2, '#38bdf8'); // cyan dome
    layer.pset(22, uy - 1, '#e0f2fe');
    layer.ellipse(24, uy + 2.5, 13.5, 2.8, '#94a3b8'); // metallic saucer hull
    layer.rect(12, uy + 2, 24, 1, '#e2e8f0');
    layer.addOutline('#0f172a');
    // Blinking rim lights
    const c1 = alt === 1 ? '#4ade80' : '#f472b6';
    const c2 = alt === 1 ? '#f472b6' : '#fde047';
    layer.pset(14, uy + 3, c1);
    layer.pset(19, uy + 4, c2);
    layer.pset(24, uy + 4, c1);
    layer.pset(29, uy + 4, c2);
    layer.pset(34, uy + 3, c1);
    // Glowing beam ring around feet
    layer.rect(14, Math.min(46, fy + 3), 20, 1, '#86efac');
  } else if (locomotion === 'plastic-chair') {
    // Front plastic chair armrests, seat lip & 4 splayed legs
    const seatY = fy - 2;
    layer.rect(14, seatY, 20, 3, '#3b82f6');
    layer.rect(14, seatY - 4, 2, 5, '#60a5fa'); // left armrest
    layer.rect(32, seatY - 4, 2, 5, '#60a5fa'); // right armrest
    layer.line(15, seatY + 2, 13, fy + 5, '#2563eb', 2);
    layer.line(33, seatY + 2, 35, fy + 5, '#2563eb', 2);
    layer.line(20, seatY + 2, 19, fy + 5, '#1d4ed8', 1);
    layer.line(28, seatY + 2, 29, fy + 5, '#1d4ed8', 1);
    layer.addOutline('#0f172a');
  } else if (locomotion === 'flying-slipper') {
    // Oversized Vietnamese honeycomb slipper ("Dép Tổ Ong") surfboard
    const sy = Math.min(44, fy + 1);
    layer.ellipse(24, sy + 2, 16, 2.8, '#fde047'); // thick sole
    layer.rect(9, sy + 2, 30, 2, '#eab308');
    // Honeycomb perforated strap
    layer.ellipse(25, sy - 1, 7.5, 2.6, '#fef08a');
    layer.addOutline('#422006');
    // Honeycomb holes along the strap
    for (const hx of [20, 23, 26, 29]) {
      layer.pset(hx, sy - 1, '#a16207');
    }
    layer.pset(22, sy - 2, '#a16207');
    layer.pset(25, sy - 2, '#a16207');
    layer.pset(28, sy - 2, '#a16207');
  } else if (locomotion === 'toilet-jet') {
    // Sculpted white porcelain toilet bowl + foaming hydro bubbles
    const sy = fy - 4;
    layer.ellipse(25, sy, 9.5, 2.4, '#cbd5e1'); // seat rim
    layer.ellipse(25, sy + 3, 8, 4.2, '#f8fafc'); // bowl body
    layer.rect(20, sy + 5, 10, 3, '#e2e8f0'); // pedestal
    layer.addOutline('#0f172a');
    // Cyan hydro splash bubbles around base
    layer.circle(17, fy + 4 + alt, 1.5, '#38bdf8');
    layer.circle(32, fy + 4 - alt, 1.5, '#bae6fd');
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
    // Cute frosted pink toaster-pastry jetpack wings flanking lower sides
    for (const wx of [12, 33]) {
      layer.rect(wx, fy - 7, 5, 8, '#d97706'); // crust
      layer.rect(wx + 1, fy - 6, 3, 6, '#f472b6'); // pink frosting
    }
    layer.addOutline('#451a03');
    // Sprinkles
    layer.pset(13, fy - 5, '#fde047');
    layer.pset(14, fy - 3, '#38bdf8');
    layer.pset(35, fy - 5, '#4ade80');
    layer.pset(34, fy - 2, '#fde047');
  }

  root.composite(layer, 0, 0);
}
