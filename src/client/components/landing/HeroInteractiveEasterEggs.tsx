import React, { useEffect, useRef } from 'react';

export type EasterEggMood = 'chill' | 'study' | 'culture';

export interface HeroInteractiveEasterEggsProps {
  mood: EasterEggMood;
  accentColor: string;
  audioPlaying: boolean;
  pointerRef: React.MutableRefObject<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    active: boolean;
    clickBurst: { x: number; y: number; seq: number };
  }>;
}

type RelicKind =
  | 'lantern'
  | 'sunflower'
  | 'petal'
  | 'note'
  | 'star'
  | 'windchime'
  | 'crane'
  | 'prism'
  | 'koi'
  | 'lotus';

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
  color: string;
  auroraHue: string;
  history: Array<{ x: number; y: number }>;
}

interface LyDragon {
  x: number;
  y: number;
  vx: number;
  baseY: number;
  phase: number;
  scale: number;
  active: boolean;
}

interface WaterLotus {
  xFrac: number;
  depthFrac: number;
  size: number;
  phase: number;
  excite: number;
}

interface FloatingRelic {
  kind: RelicKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseRadius: number;
  angle: number;
  spin: number;
  phase: number;
  /** 0..1 excitation when cursor brushes nearby (lights lantern, blooms flower, rings note) */
  excite: number;
  color: string;
  secondaryColor: string;
}

interface TrailParticle {
  kind: RelicKind | 'spark' | 'ripple';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  life: number;
  maxLife: number;
  color: string;
  secondaryColor: string;
}

const PALETTES: Record<EasterEggMood, { primary: string; secondary: string; petal: string; star: string }> = {
  chill: {
    primary: '#fbbf24',
    secondary: '#fb923c',
    petal: '#fda4af',
    star: '#fef08a',
  },
  study: {
    primary: '#38bdf8',
    secondary: '#a78bfa',
    petal: '#93c5fd',
    star: '#fef08a',
  },
  culture: {
    primary: '#f59e0b',
    secondary: '#f43f5e',
    petal: '#f9a8d4',
    star: '#fde047',
  },
};

function drawLantern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  excite: number,
  alpha: number,
  color: string,
  secondary: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle * 0.25);
  ctx.globalAlpha = alpha;

  // Outer warm glow (flares dramatically when ignited by cursor)
  const glowR = size * (2.3 + excite * 2.2);
  const grad = ctx.createRadialGradient(0, 0, size * 0.15, 0, 0, glowR);
  grad.addColorStop(0, `rgba(255, 245, 200, ${0.55 + excite * 0.42})`);
  grad.addColorStop(0.4, color + (excite > 0.2 ? '99' : '55'));
  grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Paper lantern body
  const w = size * 0.72;
  const h = size * 1.05;
  const bodyGrad = ctx.createLinearGradient(0, -h, 0, h);
  bodyGrad.addColorStop(0, '#fffbeb');
  bodyGrad.addColorStop(0.45, color);
  bodyGrad.addColorStop(1, secondary);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-w, -h * 0.78, w * 2, h * 1.56, [w * 0.85, w * 0.85, w * 0.5, w * 0.5]);
  ctx.fill();

  // Inner bright flame core
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = alpha * (0.65 + excite * 0.35);
  ctx.beginPath();
  ctx.ellipse(0, h * 0.12, w * 0.32, h * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rim & tassel
  ctx.globalAlpha = alpha * 0.85;
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = Math.max(1, size * 0.11);
  ctx.beginPath();
  ctx.moveTo(-w * 0.55, h * 0.78);
  ctx.lineTo(w * 0.55, h * 0.78);
  ctx.stroke();

  ctx.restore();
}

function drawSunflower(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  excite: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  const bloomScale = 0.82 + excite * 0.58;
  ctx.scale(bloomScale, bloomScale);

  // Warm golden aura when blooming
  if (excite > 0.08) {
    const aura = ctx.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 2.4);
    aura.addColorStop(0, `rgba(250, 204, 21, ${excite * 0.55})`);
    aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, size * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 10 golden petals
  const petals = 10;
  for (let i = 0; i < petals; i++) {
    ctx.save();
    ctx.rotate((i / petals) * Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(size * 0.72, 0, size * 0.48, size * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Rich brown center seed disk
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = Math.max(0.8, size * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.28, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawPetal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  excite: number,
  alpha: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  const s = size * (1 + excite * 0.45);
  const grad = ctx.createLinearGradient(-s, -s * 0.5, s, s * 0.5);
  grad.addColorStop(0, '#fff1f2');
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, '#fb7185');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.bezierCurveTo(s * 0.85, -s * 0.55, s * 0.75, s * 0.55, 0, s);
  ctx.bezierCurveTo(-s * 0.75, s * 0.55, -s * 0.85, -s * 0.55, 0, -s);
  ctx.fill();

  ctx.restore();
}

function drawMusicalNote(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  excite: number,
  alpha: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle * 0.25);
  ctx.globalAlpha = alpha;

  // Resonant ring when excited
  if (excite > 0.05) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha * excite * 0.75;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, size * (1.2 + excite * 1.6), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = alpha;
  }

  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, size * 0.16);
  ctx.lineCap = 'round';

  // Note head
  ctx.beginPath();
  ctx.ellipse(-size * 0.22, size * 0.42, size * 0.36, size * 0.26, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Stem
  ctx.beginPath();
  ctx.moveTo(size * 0.08, size * 0.35);
  ctx.lineTo(size * 0.08, -size * 0.72);
  // Flowing flag
  ctx.bezierCurveTo(size * 0.55, -size * 0.58, size * 0.65, -size * 0.12, size * 0.32, size * 0.08);
  ctx.stroke();

  ctx.restore();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  excite: number,
  alpha: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  const r = size * (1 + excite * 0.65);

  // Soft Van Gogh star halo
  const halo = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 2.3);
  halo.addColorStop(0, `rgba(254, 249, 195, ${0.7 + excite * 0.3})`);
  halo.addColorStop(0.45, color + '66');
  halo.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.3, 0, Math.PI * 2);
  ctx.fill();

  // 4-point crisp star
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.28;
    const a = (i / 8) * Math.PI * 2;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// Delicate Glass Furin Wind Chime (wind-chime-sanctuary)
function drawWindChime(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  excite: number,
  alpha: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  const sway = Math.sin(angle * 2) * (0.14 + excite * 0.3);
  ctx.rotate(sway);
  ctx.globalAlpha = alpha;

  if (excite > 0.08) {
    ctx.strokeStyle = '#bae6fd';
    ctx.globalAlpha = alpha * excite * 0.65;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, size * (1.35 + excite * 1.5), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = alpha;
  }

  // Top hanging silk cord
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.7)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -size * 1.15);
  ctx.lineTo(0, -size * 0.68);
  ctx.stroke();

  // Round translucent glass furin bell (open at bottom)
  const bellR = size * 0.7;
  const grad = ctx.createRadialGradient(-bellR * 0.3, -bellR * 0.3, bellR * 0.1, 0, 0, bellR);
  grad.addColorStop(0, 'rgba(240, 249, 255, 0.75)');
  grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.28)');
  grad.addColorStop(1, 'rgba(14, 165, 233, 0.12)');
  ctx.fillStyle = grad;
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, bellR, Math.PI * 0.82, Math.PI * 0.18, false);
  ctx.quadraticCurveTo(0, bellR * 0.72, -bellR * 0.84, bellR * 0.54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glossy curved glass specular highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, bellR * 0.72, Math.PI * 1.12, Math.PI * 1.42, false);
  ctx.stroke();

  // Inner glass clapper bead + thin silk thread down to tanzaku
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(0, bellR * 0.36, size * 0.14, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, bellR * 0.45);
  ctx.lineTo(0, bellR * 0.98);
  ctx.stroke();

  // Fluttering rectangular tanzaku wish strip (tilts slightly more in the wind)
  ctx.save();
  ctx.translate(0, bellR * 0.98);
  ctx.rotate(sway * 1.25);
  const stripW = size * 0.42;
  const stripH = size * 1.35;
  const stripGrad = ctx.createLinearGradient(0, 0, 0, stripH);
  stripGrad.addColorStop(0, '#fff1f2');
  stripGrad.addColorStop(0.5, color);
  stripGrad.addColorStop(1, '#fb7185');
  ctx.fillStyle = stripGrad;
  ctx.beginPath();
  ctx.rect(-stripW / 2, 0, stripW, stripH);
  ctx.fill();
  // Subtle vertical calligraphy line on the paper strip
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.55)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0, stripH * 0.2);
  ctx.lineTo(0, stripH * 0.75);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

// Origami Crane / Ghibli Kite (dong-ho & ghibli-valley)
function drawCrane(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  excite: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle * 0.22);
  ctx.globalAlpha = alpha;

  const flap = Math.sin(angle * 4.5) * (0.25 + excite * 0.35);
  const s = size * (1 + excite * 0.35);

  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 0.9;

  // Back wing
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-s * 0.35, -s * (0.95 + flap));
  ctx.lineTo(s * 0.45, -s * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Body + neck
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.moveTo(-s * 0.85, s * 0.15);
  ctx.lineTo(s * 0.95, -s * 0.15);
  ctx.lineTo(s * 0.15, s * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front wing
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.moveTo(-s * 0.1, s * 0.05);
  ctx.lineTo(-s * 0.65, -s * (0.7 - flap));
  ctx.lineTo(s * 0.3, s * 0.22);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// Kaleidoscope Crystal Prism (kaleidoscope-sanctuary & infinity-castle)
function drawPrism(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  excite: number,
  alpha: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  const s = size * (0.95 + excite * 0.55);
  const grad = ctx.createLinearGradient(-s, -s, s, s);
  grad.addColorStop(0, '#c084fc');
  grad.addColorStop(0.5, '#38bdf8');
  grad.addColorStop(1, color);

  ctx.fillStyle = grad;
  ctx.strokeStyle = '#f5d0fe';
  ctx.lineWidth = 1;

  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.68, 0);
  ctx.lineTo(0, s);
  ctx.lineTo(-s * 0.68, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner facet cross
  ctx.globalAlpha = alpha * 0.65;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(0, s);
  ctx.moveTo(-s * 0.68, 0);
  ctx.lineTo(s * 0.68, 0);
  ctx.stroke();

  ctx.restore();
}

// Mother-of-Pearl Koi Silhouette (mother-of-pearl & ceramic-world)
function drawKoi(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  excite: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  const s = size * (1.05 + excite * 0.35);
  const grad = ctx.createLinearGradient(-s, 0, s, 0);
  grad.addColorStop(0, '#67e8f9');
  grad.addColorStop(0.55, '#f0f9ff');
  grad.addColorStop(1, '#fbbf24');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(s * 0.15, 0, s * 0.72, s * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing tail fin
  ctx.beginPath();
  ctx.moveTo(-s * 0.45, 0);
  ctx.lineTo(-s * 1.15, -s * 0.42);
  ctx.lineTo(-s * 0.92, 0);
  ctx.lineTo(-s * 1.15, s * 0.42);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// Floating Vietnamese Lotus Flower (Hoa sen nổi trên mặt nước / hoa đăng sen)
function drawLotus(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  excite: number,
  alpha: number,
  frame: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;

  const bloom = 1 + excite * 0.34;
  const s = size * bloom;

  // Gentle concentric water ripple beneath the lotus
  const rippleR = s * (1.55 + 0.35 * Math.sin(frame * 0.04 + x * 0.02));
  ctx.strokeStyle = '#fda4af';
  ctx.globalAlpha = alpha * (0.2 + excite * 0.35);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.25, rippleR, rippleR * 0.28, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Warm lantern-lotus reflection glow on water
  const glow = ctx.createRadialGradient(0, 0, s * 0.1, 0, s * 0.1, s * (2.1 + excite * 1.4));
  glow.addColorStop(0, `rgba(254, 240, 138, ${0.42 + excite * 0.4})`);
  glow.addColorStop(0.45, `rgba(244, 114, 182, ${0.24 + excite * 0.28})`);
  glow.addColorStop(1, 'rgba(244, 114, 182, 0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, s * (2.1 + excite * 1.4), 0, Math.PI * 2);
  ctx.fill();

  // Emerald lotus leaf pad
  ctx.fillStyle = 'rgba(16, 185, 129, 0.38)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.28, s * 1.25, s * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outer pink lotus petals (5 splayed petals)
  const outerAngles = [-1.15, -0.58, 0, 0.58, 1.15];
  for (let i = 0; i < outerAngles.length; i++) {
    ctx.save();
    ctx.rotate(outerAngles[i]);
    const pGrad = ctx.createLinearGradient(0, 0, 0, -s * 1.1);
    pGrad.addColorStop(0, '#ec4899');
    pGrad.addColorStop(0.55, '#f9a8d4');
    pGrad.addColorStop(1, '#fff1f2');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.18);
    ctx.bezierCurveTo(s * 0.42, -s * 0.18, s * 0.36, -s * 0.85, 0, -s * 1.12);
    ctx.bezierCurveTo(-s * 0.36, -s * 0.85, -s * 0.42, -s * 0.18, 0, s * 0.18);
    ctx.fill();
    ctx.restore();
  }

  // Inner bright rose-white petals
  const innerAngles = [-0.42, 0, 0.42];
  for (let i = 0; i < innerAngles.length; i++) {
    ctx.save();
    ctx.rotate(innerAngles[i]);
    ctx.fillStyle = '#fce7f3';
    ctx.beginPath();
    ctx.moveTo(0, s * 0.12);
    ctx.bezierCurveTo(s * 0.28, -s * 0.15, s * 0.22, -s * 0.65, 0, -s * 0.88);
    ctx.bezierCurveTo(-s * 0.22, -s * 0.65, -s * 0.28, -s * 0.15, 0, s * 0.12);
    ctx.fill();
    ctx.restore();
  }

  // Luminous golden stamen core
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(0, -s * 0.14, s * (0.2 + excite * 0.08), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Graceful Ly Dynasty Golden Dragon (Rồng thời Lý sprite with live sinusoidal undulation)
function drawLyDragon(
  ctx: CanvasRenderingContext2D,
  dragon: LyDragon,
  frame: number,
  sprite: HTMLCanvasElement | null
) {
  if (!dragon.active || !sprite || sprite.width === 0) return;
  const dir = dragon.vx >= 0 ? 1 : -1;
  const drawW = 340 * dragon.scale;
  const drawH = drawW * (sprite.height / sprite.width);
  const slices = 24;
  const srcSliceW = sprite.width / slices;
  const dstSliceW = drawW / slices;

  ctx.save();
  ctx.translate(dragon.x, dragon.baseY + Math.sin(dragon.phase * 0.5) * 14);
  if (dir < 0) ctx.scale(-1, 1);
  ctx.globalAlpha = 0.92;

  // Undulate the authentic transparent Ly Dynasty dragon sprite in 24 vertical strips
  for (let i = 0; i < slices; i++) {
    const t = i / slices;
    const waveY = Math.sin(dragon.phase * 1.35 - t * 5.2 + frame * 0.01) * (8.5 * dragon.scale);
    ctx.drawImage(
      sprite,
      i * srcSliceW,
      0,
      srcSliceW + 0.5,
      sprite.height,
      -drawW * 0.5 + i * dstSliceW,
      -drawH * 0.5 + waveY,
      dstSliceW + 0.8,
      drawH
    );
  }

  ctx.restore();
}

export const HeroInteractiveEasterEggs: React.FC<HeroInteractiveEasterEggsProps> = ({
  mood,
  accentColor,
  audioPlaying,
  pointerRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const moodRef = useRef<EasterEggMood>(mood);
  const accentRef = useRef<string>(accentColor);
  const audioRef = useRef<boolean>(audioPlaying);

  moodRef.current = mood;
  accentRef.current = accentColor;
  audioRef.current = audioPlaying;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const parent = canvas.parentElement;
      width = parent ? parent.clientWidth : window.innerWidth;
      height = parent ? parent.clientHeight : window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Seed 26 floating interactive map easter egg relics representing Dreamerize's worlds
    const relicKinds: RelicKind[] = [
      'lantern',
      'petal',
      'star',
      'sunflower',
      'note',
      'windchime',
      'crane',
      'prism',
      'koi',
      'petal',
      'lantern',
      'star',
      'note',
      'sunflower',
      'windchime',
      'crane',
      'lantern',
      'prism',
      'star',
      'petal',
      'koi',
      'note',
      'sunflower',
      'lantern',
      'crane',
      'star',
    ];

    const relics: FloatingRelic[] = relicKinds.map((kind, i) => {
      const seed = (i + 1) * 1.6180339;
      const fracX = (seed * 0.73) % 1;
      const fracY = ((seed * 1.37) % 0.84) + 0.08;
      return {
        kind,
        x: fracX * width,
        y: fracY * height,
        vx: ((i % 2 === 0 ? 1 : -1) * (0.12 + (i % 5) * 0.04)),
        vy: kind === 'lantern' ? -(0.16 + (i % 4) * 0.05) : (0.06 - (i % 3) * 0.06),
        baseRadius:
          kind === 'lantern'
            ? 8.5 + (i % 3) * 2
            : kind === 'sunflower'
              ? 9 + (i % 3) * 1.8
              : kind === 'note'
                ? 8.5 + (i % 2) * 2
                : kind === 'star'
                  ? 6.5 + (i % 3) * 1.6
                  : 6.5 + (i % 3) * 1.5,
        angle: (i * 0.9) % (Math.PI * 2),
        spin: (i % 2 === 0 ? 1 : -1) * (0.004 + (i % 4) * 0.002),
        phase: i * 0.7,
        excite: 0,
        color: '#fbbf24',
        secondaryColor: '#fb923c',
      };
    });

    const trails: TrailParticle[] = [];
    const shootingStars: ShootingStar[] = [];
    const waterLotuses: WaterLotus[] = [
      { xFrac: 0.14, depthFrac: 0.28, size: 13.5, phase: 0.4, excite: 0 },
      { xFrac: 0.29, depthFrac: 0.62, size: 15.5, phase: 1.7, excite: 0 },
      { xFrac: 0.44, depthFrac: 0.36, size: 12.5, phase: 2.9, excite: 0 },
      { xFrac: 0.56, depthFrac: 0.72, size: 16.0, phase: 4.1, excite: 0 },
      { xFrac: 0.83, depthFrac: 0.44, size: 14.5, phase: 5.2, excite: 0 },
      { xFrac: 0.92, depthFrac: 0.68, size: 13.0, phase: 0.9, excite: 0 },
    ];
    let dragonSprite: HTMLCanvasElement | null = null;
    if (typeof Image !== 'undefined') {
      const rawImg = new Image();
      rawImg.crossOrigin = 'anonymous';
      rawImg.onload = () => {
        const off = document.createElement('canvas');
        off.width = rawImg.naturalWidth;
        off.height = rawImg.naturalHeight;
        const octx = off.getContext('2d');
        if (!octx) return;
        octx.drawImage(rawImg, 0, 0);
        const imgData = octx.getImageData(0, 0, off.width, off.height);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = Math.max(d[i], d[i + 1], d[i + 2]);
          if (lum <= 14) {
            d[i + 3] = 0;
          } else {
            d[i + 3] = Math.min(255, Math.round(((lum - 14) / 140) * 255));
          }
        }
        octx.putImageData(imgData, 0, 0);
        dragonSprite = off;
      };
      rawImg.src = '/assets/ly-dragon-sprite.jpg';
    }

    const lyDragon: LyDragon = {
      x: -220,
      y: height * 0.22,
      vx: 2.2,
      baseY: height * 0.22,
      phase: 0,
      scale: 1.05,
      active: false,
    };
    const MAX_TRAILS = 150;
    let lastSpawnX = -999;
    let lastSpawnY = -999;
    let lastClickSeq = pointerRef.current.clickBurst.seq;
    let spawnCounter = 0;
    let nextMeteorFrame = 90;
    let nextDragonFrame = 75;

    const pickTrailKind = (m: EasterEggMood, idx: number): RelicKind => {
      if (m === 'chill') {
        const list: RelicKind[] = ['petal', 'lantern', 'lotus', 'windchime', 'star', 'note', 'koi', 'sunflower'];
        return list[idx % list.length];
      }
      if (m === 'study') {
        const list: RelicKind[] = ['star', 'note', 'prism', 'windchime', 'petal', 'lantern', 'lotus'];
        return list[idx % list.length];
      }
      const list: RelicKind[] = ['lotus', 'sunflower', 'crane', 'petal', 'lantern', 'koi', 'star', 'prism'];
      return list[idx % list.length];
    };

    const spawnTrailItem = (x: number, y: number, vx: number, vy: number, burst = false) => {
      const pal = PALETTES[moodRef.current];
      const kind = pickTrailKind(moodRef.current, spawnCounter++);
      const speed = burst ? 1.4 + Math.random() * 2.4 : 0.4 + Math.random() * 0.9;
      const dir = burst ? Math.random() * Math.PI * 2 : Math.atan2(vy, vx) + (Math.random() - 0.5) * 1.6;

      trails.push({
        kind,
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(dir) * speed,
        vy: kind === 'lantern' ? -0.6 - Math.random() * 0.8 : Math.sin(dir) * speed - 0.25,
        size:
          kind === 'sunflower'
            ? 8 + Math.random() * 5
            : kind === 'lantern'
              ? 7 + Math.random() * 4
              : kind === 'note'
                ? 8 + Math.random() * 3.5
                : 5.5 + Math.random() * 4,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.06,
        life: 0,
        maxLife: burst ? 75 + Math.random() * 40 : 58 + Math.random() * 34,
        color: kind === 'petal' ? pal.petal : kind === 'star' ? pal.star : pal.primary,
        secondaryColor: pal.secondary,
      });

      // Add 1 tiny golden spark alongside
      trails.push({
        kind: 'spark',
        x,
        y,
        vx: (Math.random() - 0.5) * 2.2,
        vy: (Math.random() - 0.5) * 2.2 - 0.4,
        size: 1.6 + Math.random() * 2,
        angle: 0,
        spin: 0,
        life: 0,
        maxLife: 32 + Math.random() * 20,
        color: pal.star,
        secondaryColor: pal.primary,
      });

      if (trails.length > MAX_TRAILS) {
        trails.splice(0, trails.length - MAX_TRAILS);
      }
    };

    const spawnBurst = (bx: number, by: number) => {
      const pal = PALETTES[moodRef.current];
      trails.push({
        kind: 'ripple',
        x: bx,
        y: by,
        vx: 0,
        vy: 0,
        size: 14,
        angle: 0,
        spin: 0,
        life: 0,
        maxLife: 42,
        color: pal.primary,
        secondaryColor: pal.secondary,
      });
      for (let i = 0; i < 14; i++) {
        spawnTrailItem(bx, by, 0, 0, true);
      }
    };

    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    io.observe(canvas);

    window.addEventListener('resize', resize);

    let rafId = 0;
    let frame = 0;

    const tick = () => {
      rafId = window.requestAnimationFrame(tick);
      if (!isVisible || document.hidden) return;
      frame++;

      ctx.clearRect(0, 0, width, height);

      const ptr = pointerRef.current;
      const pal = PALETTES[moodRef.current];

      // 0A. Seamless Infinity Sea Mirror Water Plane cutting across the lower arc of the Moon Gate
      const horizonY = height * 0.725;
      const waterH = height - horizonY;
      const reflectX = width < 960 ? width * 0.5 : width * 0.68;

      ctx.save();
      // Same midnight palette as sky above, feathered smoothly with no hard line
      const waterGrad = ctx.createLinearGradient(0, horizonY - 12, 0, height);
      waterGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      waterGrad.addColorStop(0.14, 'rgba(255, 255, 255, 0.032)');
      waterGrad.addColorStop(0.32, 'rgba(148, 163, 184, 0.02)');
      waterGrad.addColorStop(1, 'rgba(2, 6, 23, 0.1)');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, horizonY - 12, width, waterH + 12);

      // Soft mirrored glow of the Moon Gate resting in the water
      const gateReflectGrad = ctx.createRadialGradient(
        reflectX,
        horizonY + waterH * 0.14,
        10,
        reflectX,
        horizonY + waterH * 0.24,
        Math.min(width * 0.3, 300)
      );
      gateReflectGrad.addColorStop(0, `${pal.primary}38`);
      gateReflectGrad.addColorStop(0.5, `${pal.primary}14`);
      gateReflectGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = gateReflectGrad;
      ctx.fillRect(0, horizonY, width, waterH);

      // Gentle undulating water ripples along the lower rim of the Moon Gate
      const waveRows = 14;
      for (let row = 0; row < waveRows; row++) {
        const frac = row / waveRows;
        const ry = horizonY + 4 + frac * (waterH - 10);
        const arcWidth = Math.sin((1 - frac * 0.82) * Math.PI * 0.5) * Math.min(width * 0.22, 220);
        const sway = Math.sin(frame * 0.045 + row * 0.95) * (9 + frac * 14);
        const segW = Math.max(20, arcWidth * (0.86 + 0.16 * Math.cos(frame * 0.032 + row)));

        const bandGrad = ctx.createLinearGradient(reflectX - segW + sway, ry, reflectX + segW + sway, ry);
        bandGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        bandGrad.addColorStop(0.22, `${pal.primary}44`);
        bandGrad.addColorStop(0.5, '#fffbeb77');
        bandGrad.addColorStop(0.78, `${pal.primary}44`);
        bandGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

        ctx.strokeStyle = bandGrad;
        ctx.globalAlpha = Math.max(0.06, 0.48 * (1 - frac * 0.8));
        ctx.lineWidth = 2.0 - frac * 1.0;
        ctx.beginPath();
        ctx.moveTo(reflectX - segW + sway, ry);
        ctx.lineTo(reflectX + segW + sway, ry);
        ctx.stroke();
      }

      // Live mirrored reflection of the Pointer Aura Light on the water surface
      if (ptr.active) {
        const distAbove = horizonY - ptr.y;
        const mirrorY = distAbove >= 0 ? horizonY + distAbove * 0.42 : ptr.y;
        if (mirrorY >= horizonY && mirrorY < height) {
          const depthFrac = Math.min(1, (mirrorY - horizonY) / Math.max(1, waterH));
          const auraW = 135 + depthFrac * 95;
          const auraH = 26 + depthFrac * 22;

          const ptrGrad = ctx.createRadialGradient(ptr.x, mirrorY, 4, ptr.x, mirrorY, auraW);
          ptrGrad.addColorStop(0, `${pal.primary}55`);
          ptrGrad.addColorStop(0.45, `${pal.primary}20`);
          ptrGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
          ctx.save();
          ctx.translate(ptr.x, mirrorY);
          ctx.scale(1, auraH / auraW);
          ctx.fillStyle = ptrGrad;
          ctx.beginPath();
          ctx.arc(0, 0, auraW, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Horizontal water shimmer streaks reflecting the cursor light
          for (let k = -2; k <= 2; k++) {
            const sy = mirrorY + k * 7;
            if (sy < horizonY + 2 || sy > height - 4) continue;
            const sw = (54 - Math.abs(k) * 12) + Math.sin(frame * 0.08 + k) * 10;
            const sx = ptr.x + Math.sin(frame * 0.06 + k * 1.4) * 8;
            ctx.strokeStyle = '#fffbeb';
            ctx.globalAlpha = (0.28 - Math.abs(k) * 0.06) * (1 - depthFrac * 0.5);
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(sx - sw, sy);
            ctx.lineTo(sx + sw, sy);
            ctx.stroke();
          }
        }
      }

      // Interactive water ripple when cursor hovers directly inside the water zone
      if (ptr.active && ptr.y > horizonY) {
        const rippleR = 24 + ((frame * 1.4) % 58);
        const rippleAlpha = Math.max(0, 0.42 * (1 - (rippleR - 24) / 58));
        ctx.strokeStyle = pal.primary;
        ctx.globalAlpha = rippleAlpha;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(ptr.x, ptr.y, rippleR, rippleR * 0.26, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 0B. Distant Cosmic Blackhole Accretion Swirl (upper-left sky easter egg)
      const bhX = width * 0.11;
      const bhY = height * 0.2;
      const bhDist = ptr.active ? Math.hypot(ptr.x - bhX, ptr.y - bhY) : 999;
      const bhExcite = Math.max(0, 1 - bhDist / 220);
      ctx.save();
      ctx.translate(bhX, bhY);
      ctx.rotate(-0.28 + frame * (0.004 + bhExcite * 0.015));
      ctx.globalAlpha = 0.24 + bhExcite * 0.45;
      // Glowing accretion ring
      ctx.strokeStyle = pal.primary;
      ctx.lineWidth = 1.4 + bhExcite * 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26 + bhExcite * 8, 8 + bhExcite * 3, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Event horizon core
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(0, 0, 7.5 + bhExcite * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();

      // 0C. Slow "Your Name" (Tiamat) Comet tearing a luminous Cosmic Nebula Rift across the sky
      if (frame >= nextMeteorFrame) {
        nextMeteorFrame = frame + 180 + Math.floor(Math.random() * 210);
        const flyRight = Math.random() > 0.5;
        const startX = flyRight
          ? width * (0.06 + Math.random() * 0.42)
          : width * (0.52 + Math.random() * 0.42);
        const startY = height * (0.04 + Math.random() * 0.28);
        // Varied diagonal angle (10..38 deg downward-right, or 142..170 deg downward-left)
        const deg = flyRight ? 10 + Math.random() * 28 : 142 + Math.random() * 28;
        const angle = (deg * Math.PI) / 180;
        const speed = 1.8 + Math.random() * 2.0;
        shootingStars.push({
          x: startX,
          y: startY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          length: 120 + Math.random() * 140,
          life: 0,
          maxLife: 95 + Math.floor(Math.random() * 145),
          color: '#e0f2fe',
          auroraHue: '#f472b6',
          history: [],
        });
      }

      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const s = shootingStars[i];
        s.life++;
        const fadeDuration = 190;
        const isFlying = s.life <= s.maxLife;
        if (isFlying) {
          s.x += s.vx;
          s.y += s.vy;
          if (s.life % 2 === 0 || s.history.length === 0) {
            s.history.push({ x: s.x, y: s.y });
          }
        }
        if (s.life >= s.maxLife + fadeDuration) {
          shootingStars.splice(i, 1);
          continue;
        }

        // Comet head fades in quickly and dissolves smoothly right after flight ends
        const headAlpha = isFlying
          ? Math.min(1, s.life / 18) * (s.life > s.maxLife - 24 ? (s.maxLife - s.life) / 24 : 1)
          : 0;
        // Nebula/Aurora rift lingers brightly in the sky for ~3s, then gently dissolves
        const lingerProg = isFlying ? 0 : (s.life - s.maxLife) / fadeDuration;
        const riftAlpha = (isFlying ? Math.min(1, s.life / 24) : Math.pow(1 - lingerProg, 1.45)) * 0.96;
        const driftExpand = 1 + lingerProg * 0.55;

        const speedMag = Math.hypot(s.vx, s.vy) || 1;
        // Unit perpendicular vector to the comet trajectory
        const perpX = -s.vy / speedMag;
        const perpY = s.vx / speedMag;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // 1. Lingering Cosmic Nebula Rift (Vệt nứt tinh vân / cực quang kiểu Your Name)
        if (s.history.length > 2) {
          for (let h = 0; h < s.history.length; h++) {
            const frac = h / Math.max(1, s.history.length - 1);
            const pt = s.history[h];
            // Swell widest in the mid-rift, tapering gracefully at both ends
            const swell = Math.sin(frac * Math.PI);
            const nebR = (14 + swell * 36) * driftExpand * (0.88 + 0.12 * Math.sin(frame * 0.045 + h * 0.5));

            const ng = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, nebR);
            ng.addColorStop(0, 'rgba(244, 114, 182, 0.34)');
            ng.addColorStop(0.42, 'rgba(139, 92, 246, 0.24)');
            ng.addColorStop(0.75, 'rgba(56, 189, 248, 0.12)');
            ng.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = ng;
            ctx.globalAlpha = riftAlpha * (0.3 + swell * 0.7) * 0.82;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, nebR, 0, Math.PI * 2);
            ctx.fill();

            // Tiny twinkling micro-stars lingering inside the rift
            if (h % 2 === 0) {
              const offset = Math.sin(h * 12.7) * nebR * 0.6;
              const sx = pt.x + perpX * offset;
              const sy = pt.y + perpY * offset;
              ctx.fillStyle = h % 4 === 0 ? '#fbcfe8' : '#e0f2fe';
              ctx.globalAlpha = riftAlpha * swell * (0.4 + 0.5 * Math.sin(frame * 0.16 + h));
              ctx.beginPath();
              ctx.arc(sx, sy, 1.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Twin split plasma streams lingering along the rift
          const tailPt = s.history[0];
          const headPt = s.history[s.history.length - 1];
          const drawStream = (offsetPx: number, strokeCol: string, widthPx: number, op: number) => {
            const g = ctx.createLinearGradient(
              headPt.x + perpX * offsetPx,
              headPt.y + perpY * offsetPx,
              tailPt.x + perpX * offsetPx * 1.6,
              tailPt.y + perpY * offsetPx * 1.6
            );
            g.addColorStop(0, 'rgba(255, 255, 255, 0)');
            g.addColorStop(0.18, strokeCol);
            g.addColorStop(0.55, strokeCol);
            g.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.strokeStyle = g;
            ctx.globalAlpha = riftAlpha * op;
            ctx.lineWidth = widthPx * driftExpand;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(headPt.x, headPt.y);
            ctx.quadraticCurveTo(
              (headPt.x + tailPt.x) * 0.5 + perpX * offsetPx * 1.7 * driftExpand,
              (headPt.y + tailPt.y) * 0.5 + perpY * offsetPx * 1.7 * driftExpand,
              tailPt.x + perpX * offsetPx * 1.2,
              tailPt.y + perpY * offsetPx * 1.2
            );
            ctx.stroke();
          };

          drawStream(-6, '#f472b6', 3.4, 0.7);
          drawStream(6, '#38bdf8', 3.4, 0.75);
          drawStream(0, '#ffffff', 1.7, 0.85);
        }

        // 2. Dazzling Tiamat Comet 4-point star head (visible while flying)
        if (headAlpha > 0.01) {
          const twinkle = 0.85 + 0.3 * Math.sin(frame * 0.22 + i * 2);
          const headR = 11 * twinkle;
          const hGrad = ctx.createRadialGradient(s.x, s.y, 0.5, s.x, s.y, headR * 2.6);
          hGrad.addColorStop(0, '#ffffff');
          hGrad.addColorStop(0.32, '#bae6fd');
          hGrad.addColorStop(0.65, 'rgba(244, 114, 182, 0.45)');
          hGrad.addColorStop(1, 'rgba(139, 92, 246, 0)');
          ctx.fillStyle = hGrad;
          ctx.globalAlpha = headAlpha;
          ctx.beginPath();
          ctx.arc(s.x, s.y, headR * 2.6, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const rad = k % 2 === 0 ? headR : headR * 0.2;
            const a = (k / 8) * Math.PI * 2 + frame * 0.025;
            const px = s.x + Math.cos(a) * rad;
            const py = s.y + Math.sin(a) * rad;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        }

        ctx.restore();
      }

      // 0D. Floating Vietnamese Lotus Flowers emerging on the mirror water
      for (let i = 0; i < waterLotuses.length; i++) {
        const l = waterLotuses[i];
        const lx = l.xFrac * width + Math.sin(frame * 0.014 + l.phase) * 14;
        const ly = horizonY + 18 + l.depthFrac * Math.max(24, waterH - 42) + Math.cos(frame * 0.02 + l.phase) * 3;
        if (ptr.active) {
          const d = Math.hypot(ptr.x - lx, ptr.y - ly);
          if (d < 130) {
            l.excite = Math.min(1, l.excite + 0.08);
          } else {
            l.excite = Math.max(0, l.excite - 0.025);
          }
        } else {
          l.excite = Math.max(0, l.excite - 0.025);
        }
        drawLotus(ctx, lx, ly, l.size, l.excite, 0.72 + l.excite * 0.28, frame);
      }

      // 0E. Ly Dynasty Golden Dragon (Rồng thời Lý) gliding gracefully across the sky
      if (!lyDragon.active && frame >= nextDragonFrame) {
        const fromLeft = Math.random() > 0.45;
        lyDragon.active = true;
        lyDragon.x = fromLeft ? -80 : width + 80;
        lyDragon.vx = fromLeft ? 2.1 + Math.random() * 0.9 : -(2.1 + Math.random() * 0.9);
        lyDragon.baseY = height * (0.14 + Math.random() * 0.22);
        lyDragon.phase = Math.random() * Math.PI * 2;
        lyDragon.scale = 0.92 + Math.random() * 0.26;
      }
      if (lyDragon.active) {
        lyDragon.x += lyDragon.vx;
        lyDragon.phase += 0.075;
        drawLyDragon(ctx, lyDragon, frame, dragonSprite);
        if ((lyDragon.vx > 0 && lyDragon.x > width + 360) || (lyDragon.vx < 0 && lyDragon.x < -360)) {
          lyDragon.active = false;
          nextDragonFrame = frame + 480 + Math.floor(Math.random() * 340);
        }
      }

      // Handle click burst
      if (ptr.clickBurst.seq !== lastClickSeq) {
        lastClickSeq = ptr.clickBurst.seq;
        spawnBurst(ptr.clickBurst.x, ptr.clickBurst.y);
      }

      // Spawn blooming trail along cursor path
      if (ptr.active) {
        const dx = ptr.x - lastSpawnX;
        const dy = ptr.y - lastSpawnY;
        const dist = Math.hypot(dx, dy);
        if (dist > 26) {
          spawnTrailItem(ptr.x, ptr.y, ptr.vx, ptr.vy, false);
          lastSpawnX = ptr.x;
          lastSpawnY = ptr.y;
        }
      }

      // 1. Update & render persistent floating map easter egg relics
      const interactRadius = 155;
      for (let i = 0; i < relics.length; i++) {
        const r = relics[i];
        r.phase += 0.02;
        r.angle += r.spin + r.excite * 0.045;

        // Gentle organic sway
        const swayX = Math.sin(r.phase) * 0.15;
        const swayY = Math.cos(r.phase * 0.8) * 0.1;

        // Cursor repulsion + excitation (ignite lantern, bloom sunflower, swirl petals, ring notes)
        if (ptr.active) {
          const dx = r.x - ptr.x;
          const dy = r.y - ptr.y;
          const dist = Math.hypot(dx, dy);
          if (dist < interactRadius && dist > 1) {
            const force = (1 - dist / interactRadius);
            r.excite = Math.min(1, r.excite + force * 0.16);
            // Push gently away + tangential swirl
            const nx = dx / dist;
            const ny = dy / dist;
            r.vx += (nx * 0.28 - ny * 0.09) * force;
            r.vy += (ny * 0.28 + nx * 0.09) * force;
          } else {
            r.excite = Math.max(0, r.excite - 0.02);
          }
        } else {
          r.excite = Math.max(0, r.excite - 0.02);
        }

        // Gentle damping back to drift velocity
        r.vx *= 0.965;
        r.vy *= 0.965;
        const baseVy = r.kind === 'lantern' ? -0.22 : r.kind === 'petal' ? 0.14 : -0.04;
        r.vy += (baseVy - r.vy) * 0.02;

        r.x += r.vx + swayX;
        r.y += r.vy + swayY;

        // Wrap around viewport edges smoothly
        const pad = 42;
        if (r.x < -pad) r.x = width + pad;
        if (r.x > width + pad) r.x = -pad;
        if (r.y < -pad) r.y = height + pad;
        if (r.y > height + pad) r.y = -pad;

        const audioBoost = audioRef.current ? 0.14 * Math.sin(frame * 0.08 + r.phase) : 0;
        const alpha = Math.min(1, 0.34 + r.excite * 0.64 + audioBoost);
        const col = r.kind === 'petal' ? pal.petal : r.kind === 'star' ? pal.star : pal.primary;

        if (r.kind === 'lantern') {
          drawLantern(ctx, r.x, r.y, r.baseRadius, r.angle, r.excite, alpha, col, pal.secondary);
        } else if (r.kind === 'sunflower') {
          drawSunflower(ctx, r.x, r.y, r.baseRadius, r.angle, r.excite, alpha);
        } else if (r.kind === 'petal') {
          drawPetal(ctx, r.x, r.y, r.baseRadius, r.angle, r.excite, alpha, col);
        } else if (r.kind === 'note') {
          drawMusicalNote(ctx, r.x, r.y, r.baseRadius, r.angle, r.excite, alpha, col);
        } else if (r.kind === 'windchime') {
          drawWindChime(ctx, r.x, r.y, r.baseRadius, r.angle, r.excite, alpha, col);
        } else if (r.kind === 'crane') {
          drawCrane(ctx, r.x, r.y, r.baseRadius, r.angle, r.excite, alpha);
        } else if (r.kind === 'prism') {
          drawPrism(ctx, r.x, r.y, r.baseRadius, r.angle, r.excite, alpha, col);
        } else if (r.kind === 'koi') {
          drawKoi(ctx, r.x, r.y, r.baseRadius, Math.atan2(r.vy, r.vx || 0.2), r.excite, alpha);
        } else {
          drawStar(ctx, r.x, r.y, r.baseRadius, r.angle, r.excite, alpha, col);
        }

        // Live mirrored reflection in the Infinity Sea water plane for relics above the horizon
        if (r.y < horizonY && r.y > horizonY - waterH * 2.1) {
          const mirrorY = horizonY + (horizonY - r.y) * 0.45;
          if (mirrorY < height - 6) {
            const distFrac = (mirrorY - horizonY) / Math.max(1, waterH);
            const rippleX = r.x + Math.sin(frame * 0.05 + r.phase) * (5 + distFrac * 8);
            ctx.save();
            ctx.fillStyle = col;
            ctx.globalAlpha = alpha * (0.28 * (1 - distFrac));
            ctx.beginPath();
            ctx.ellipse(rippleX, mirrorY, r.baseRadius * (1.2 + distFrac), r.baseRadius * 0.28, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // 2. Update & render cursor trail blooming easter eggs & click bursts
      for (let i = trails.length - 1; i >= 0; i--) {
        const p = trails[i];
        p.life++;
        if (p.life >= p.maxLife) {
          trails.splice(i, 1);
          continue;
        }
        const progress = p.life / p.maxLife;
        // Smooth bloom-in (0..0.18) and graceful fade-out (0.18..1)
        const easeIn = Math.min(1, progress / 0.18);
        const fadeOut = 1 - Math.pow(progress, 1.7);
        const alpha = easeIn * fadeOut;

        if (p.kind === 'ripple') {
          const radius = p.size + progress * 125;
          ctx.save();
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = (1 - progress) * 0.55;
          ctx.lineWidth = 2.2 * (1 - progress * 0.6);
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          continue;
        }

        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.975;
        p.vy *= 0.975;
        if (p.kind === 'lantern') p.vy -= 0.018;
        if (p.kind === 'petal') p.vy += 0.012;
        p.angle += p.spin;

        const curSize = p.size * (0.45 + easeIn * 0.65);

        if (p.kind === 'spark') {
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha * 0.9;
          ctx.beginPath();
          ctx.arc(p.x, p.y, curSize, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.kind === 'lantern') {
          drawLantern(ctx, p.x, p.y, curSize, p.angle, 0.85, alpha * 0.95, p.color, p.secondaryColor);
        } else if (p.kind === 'sunflower') {
          drawSunflower(ctx, p.x, p.y, curSize, p.angle, easeIn, alpha * 0.95);
        } else if (p.kind === 'petal') {
          drawPetal(ctx, p.x, p.y, curSize, p.angle, 0.5, alpha * 0.9, p.color);
        } else if (p.kind === 'note') {
          drawMusicalNote(ctx, p.x, p.y, curSize, p.angle, 0.7, alpha * 0.95, p.color);
        } else if (p.kind === 'windchime') {
          drawWindChime(ctx, p.x, p.y, curSize, p.angle, 0.75, alpha * 0.95, p.color);
        } else if (p.kind === 'crane') {
          drawCrane(ctx, p.x, p.y, curSize, p.angle, 0.7, alpha * 0.95);
        } else if (p.kind === 'prism') {
          drawPrism(ctx, p.x, p.y, curSize, p.angle, 0.8, alpha * 0.95, p.color);
        } else if (p.kind === 'koi') {
          drawKoi(ctx, p.x, p.y, curSize, Math.atan2(p.vy, p.vx || 0.2), 0.7, alpha * 0.95);
        } else if (p.kind === 'lotus') {
          drawLotus(ctx, p.x, p.y, curSize * 1.15, easeIn, alpha * 0.95, frame);
        } else {
          drawStar(ctx, p.x, p.y, curSize, p.angle, 0.8, alpha * 0.95, p.color);
        }

        // Live mirrored reflection of cursor trail & bloom burst particles in the water
        if (p.y < horizonY && p.y > horizonY - waterH * 2.2) {
          const mirrorY = horizonY + (horizonY - p.y) * 0.42;
          if (mirrorY < height - 6) {
            const distFrac = (mirrorY - horizonY) / Math.max(1, waterH);
            const rippleX = p.x + Math.sin(frame * 0.07 + i) * (6 + distFrac * 8);
            ctx.save();
            ctx.fillStyle = p.color;
            ctx.globalAlpha = alpha * (0.32 * (1 - distFrac));
            ctx.beginPath();
            ctx.ellipse(rippleX, mirrorY, curSize * (1.35 + distFrac), Math.max(1.5, curSize * 0.26), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      io.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [pointerRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 1,
      }}
    />
  );
};
