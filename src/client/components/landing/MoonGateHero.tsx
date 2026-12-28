import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { useLocale } from '../../context/LocaleContext';
import { HeroSanctuaryCanvas } from './HeroSanctuaryCanvas';
import { HeroInteractiveEasterEggs } from './HeroInteractiveEasterEggs';
import {
  fetchProtectedAudioBlobUrl,
  isProtectedAudioRequired,
} from '../../scene/audio/protectedAudioClient';
import { resolveMediaUrl } from '../../../shared/media/mediaUrl';
import { unlockGlobalAudio } from '../../scene/audio/audioUnlock';

export interface MoonGateMood {
  id: 'chill' | 'study' | 'culture';
  slug: string;
  imageSrc: string;
  audioSrc: string;
  accentColor: string;
  pillEn: string;
  pillVi: string;
  worldEn: string;
  worldVi: string;
  captionEn: string;
  captionVi: string;
}

const MOON_GATE_MOODS: readonly MoonGateMood[] = [
  {
    id: 'chill',
    slug: 'lantern-night',
    imageSrc: '/thumbnails/hero/lantern-night.jpg',
    audioSrc: '/music/heaven-horizon.mp3',
    accentColor: '#eab308',
    pillEn: 'Sightseeing & Chill',
    pillVi: 'Ngắm cảnh & Chill',
    worldEn: 'Lantern Night Sanctuary',
    worldVi: 'Đêm Hoa Đăng & Đèn Trời',
    captionEn: 'An immersive 3D audio-visual sanctuary for presence, calm, and quiet wonder.',
    captionVi: 'Không gian 3D kết hợp âm thanh dịu êm để ngắm cảnh, thả lỏng và tìm lại sự tĩnh tại.',
  },
  {
    id: 'study',
    slug: 'starry-night',
    imageSrc: '/thumbnails/starry-night.jpg',
    audioSrc: '/music/starry-night-horizon.mp3',
    accentColor: '#38bdf8',
    pillEn: 'Co-Study Together',
    pillVi: 'Học cùng nhau',
    worldEn: 'The Starry Night',
    worldVi: 'Đêm Đầy Sao · Phòng Tập Trung',
    captionEn: 'Join live Spirit Rooms, link luminous friend tethers, and stay in deep focus side by side.',
    captionVi: 'Vào phòng học chung thời gian thực, nối sợi dây bạn bè và giữ trọn nhịp tập trung sâu.',
  },
  {
    id: 'culture',
    slug: 'vietnam-heritage',
    imageSrc: '/thumbnails/hero/vietnam-heritage.jpg',
    audioSrc: '/music/dong-ho-painting/afternoon_by_the_lotus.m4a',
    accentColor: '#f59e0b',
    pillEn: 'Culture & Art',
    pillVi: 'Văn hóa & Nghệ thuật',
    worldEn: 'Majestic Vietnam Heritage',
    worldVi: 'Việt Nam Kỳ Vĩ · Di Sản Sống',
    captionEn: 'Walk through living Vietnamese heritage, folk woodblock villages, and timeless fine art.',
    captionVi: 'Bước vào các miền di sản Việt Nam, làng tranh Đông Hồ và kiệt tác nghệ thuật sống động.',
  },
];

export interface MoonGateHeroProps {
  isMobile: boolean;
  onPreload: () => void;
  onAccentChange: (accent: string) => void;
  onEnterSlug: (slug: string) => void;
}

export const MoonGateHero: React.FC<MoonGateHeroProps> = ({
  isMobile,
  onPreload,
  onAccentChange,
  onEnterSlug,
}) => {
  const { locale, t } = useLocale();
  const [moodIdx, setMoodIdx] = useState(0);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [isDiving, setIsDiving] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const blobRevokeRef = useRef<(() => void) | null>(null);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const mediaSourceConnectedRef = useRef<boolean>(false);
  const diveTimerRef = useRef<number | null>(null);
  const pointerRef = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    active: false,
    clickBurst: { x: 0, y: 0, seq: 0 },
  });

  const activeMood = MOON_GATE_MOODS[moodIdx];

  useEffect(() => {
    onAccentChange(activeMood.accentColor);
  }, [activeMood.accentColor, onAccentChange]);

  // Scroll-linked subtle portal recession (GPU CSS var, zero React re-renders)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScroll = () => {
      if (!sectionRef.current) return;
      const ratio = Math.min(1, Math.max(0, window.scrollY / Math.max(400, window.innerHeight * 0.85)));
      sectionRef.current.style.setProperty('--hero-scroll', ratio.toFixed(3));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Audio playback via protected media ticket + Web Audio AnalyserNode for Moon Gate halo
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audioPlaying) {
      fetchAbortRef.current?.abort();
      fetchAbortRef.current = null;
      if (fadeTimerRef.current !== null) {
        window.clearInterval(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
      audio.pause();
      setAudioLoading(false);
      sectionRef.current?.style.setProperty('--audio-pulse', '0');
      return;
    }

    let cancelled = false;
    let rafId = 0;
    fetchAbortRef.current?.abort();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    fetchAbortRef.current = controller;
    if (fadeTimerRef.current !== null) {
      window.clearInterval(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    setAudioLoading(true);

    const startPlayback = async () => {
      let resolvedSrc: string | null = null;
      let nextRevoke: (() => void) | null = null;

      try {
        const protectedResult = await fetchProtectedAudioBlobUrl(
          activeMood.audioSrc,
          controller?.signal
        );
        if (cancelled || controller?.signal.aborted) {
          protectedResult?.revoke();
          return;
        }
        if (protectedResult) {
          resolvedSrc = protectedResult.blobUrl;
          nextRevoke = protectedResult.revoke;
        } else if (!isProtectedAudioRequired()) {
          resolvedSrc = resolveMediaUrl(activeMood.audioSrc);
        }
      } catch (err) {
        if (cancelled || controller?.signal.aborted || (err as { name?: string })?.name === 'AbortError') {
          return;
        }
        if (!isProtectedAudioRequired()) {
          resolvedSrc = resolveMediaUrl(activeMood.audioSrc);
        }
      }

      if (cancelled || controller?.signal.aborted) {
        nextRevoke?.();
        return;
      }

      if (!resolvedSrc) {
        setAudioLoading(false);
        setAudioPlaying(false);
        return;
      }

      const prevRevoke = blobRevokeRef.current;
      blobRevokeRef.current = nextRevoke;
      if (prevRevoke) {
        prevRevoke();
      }

      const ctxState = audioCtxRef.current?.state as string | undefined;
      if (ctxState === 'suspended' || ctxState === 'interrupted') {
        void audioCtxRef.current?.resume().catch(() => {});
      }

      audio.crossOrigin = 'anonymous';
      audio.src = resolvedSrc;
      audio.loop = true;
      audio.volume = 0.02;

      try {
        await audio.play();
      } catch {
        if (!cancelled) {
          setAudioLoading(false);
          setAudioPlaying(false);
        }
        return;
      }

      if (cancelled) {
        audio.pause();
        return;
      }

      setAudioLoading(false);
      let vol = 0.02;
      fadeTimerRef.current = window.setInterval(() => {
        if (cancelled || !audioRef.current || audioRef.current.paused) {
          if (fadeTimerRef.current !== null) {
            window.clearInterval(fadeTimerRef.current);
            fadeTimerRef.current = null;
          }
          return;
        }
        vol = Math.min(0.36, vol + 0.035);
        audioRef.current.volume = vol;
        if (vol >= 0.36 && fadeTimerRef.current !== null) {
          window.clearInterval(fadeTimerRef.current);
          fadeTimerRef.current = null;
        }
      }, 55);

      const analyser = analyserRef.current;
      if (analyser) {
        const bins = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (cancelled) return;
          analyser.getByteFrequencyData(bins);
          // Average low-mid energy (bins 1..12) for organic breathing glow
          let sum = 0;
          const n = Math.min(12, bins.length);
          for (let i = 1; i < n; i++) sum += bins[i];
          const energy = Math.min(1, sum / Math.max(1, (n - 1) * 185));
          sectionRef.current?.style.setProperty('--audio-pulse', energy.toFixed(3));
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      }
    };

    void startPlayback();

    return () => {
      cancelled = true;
      controller?.abort();
      if (fetchAbortRef.current === controller) {
        fetchAbortRef.current = null;
      }
      if (fadeTimerRef.current !== null) {
        window.clearInterval(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [audioPlaying, activeMood.audioSrc]);

  // Vivid multi-layer circular soundwave visualizer around the Moon Gate
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const size = 540;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = size / 2;
    const cy = size / 2;
    // Moon Gate diameter is ~67.5% of the 148% canvas wrapper -> outer ring radius ~184px at size=540
    const rBase = 184;
    const barCount = 72;
    const ribbonPoints = 84;
    const accent = activeMood.accentColor;

    let rafId = 0;
    let t = 0;
    let smoothLevel = 0;
    let bins: Uint8Array<ArrayBuffer> | null = null;
    let isVisible = true;
    // Cache canvas center relative to section once per resize (eliminates 450+ getBoundingClientRect calls/frame)
    let cachedCenterX = 0;
    let cachedCenterY = 0;
    let cachedRadius = 240;

    const updateBounds = () => {
      const rect = canvas.getBoundingClientRect();
      const secRect = sectionRef.current?.getBoundingClientRect();
      if (rect.width > 0 && secRect) {
        cachedCenterX = rect.left - secRect.left + rect.width / 2;
        cachedCenterY = rect.top - secRect.top + rect.height / 2;
        cachedRadius = rect.width * 0.72;
      }
    };
    updateBounds();
    window.addEventListener('resize', updateBounds);

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    io.observe(canvas);

    let framePtrAngle = 0;
    let framePtrProx = 0;

    const getPointerAngleBoost = (theta: number): number => {
      if (framePtrProx <= 0.01) return 0;
      let diff = Math.abs(theta - framePtrAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      return Math.exp(-diff * diff * 2.4) * framePtrProx;
    };

    const drawRibbon = (
      phaseOffset: number,
      ampScale: number,
      alpha: number,
      lineWidth: number,
      freqMult: number,
      activeBoost: number,
      strokeColor: string
    ) => {
      const pts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < ribbonPoints; i++) {
        const theta = (i / ribbonPoints) * Math.PI * 2;
        let binEnergy = 0;
        if (bins && audioPlaying) {
          const norm = i < ribbonPoints / 2 ? i / (ribbonPoints / 2) : (ribbonPoints - i) / (ribbonPoints / 2);
          const idx = Math.min(bins.length - 1, Math.floor(norm * (bins.length * 0.6)));
          binEnergy = Math.pow(bins[idx] / 255, 0.85);
        }
        const ptrSwell = getPointerAngleBoost(theta) * 18;
        const harmonic =
          Math.sin(theta * freqMult + t * 1.65 + phaseOffset) * 0.55 +
          Math.sin(theta * (freqMult + 4) - t * 2.4 + phaseOffset * 1.7) * 0.45;
        const r = rBase + 3.5 + Math.max(0, harmonic) * ampScale + binEnergy * activeBoost + ptrSwell;
        pts.push({
          x: cx + Math.cos(theta) * r,
          y: cy + Math.sin(theta) * r,
        });
      }

      ctx.beginPath();
      for (let i = 0; i < ribbonPoints; i++) {
        const curr = pts[i];
        const next = pts[(i + 1) % ribbonPoints];
        const mx = (curr.x + next.x) * 0.5;
        const my = (curr.y + next.y) * 0.5;
        if (i === 0) {
          const prev = pts[ribbonPoints - 1];
          ctx.moveTo((prev.x + curr.x) * 0.5, (prev.y + curr.y) * 0.5);
        }
        ctx.quadraticCurveTo(curr.x, curr.y, mx, my);
      }
      ctx.closePath();
      ctx.strokeStyle = strokeColor;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    };

    const renderFrame = () => {
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
      if (!isVisible || document.hidden) return;

      ctx.clearRect(0, 0, size, size);

      // Compute pointer angle & proximity once per frame (zero DOM reads)
      const ptr = pointerRef.current;
      if (ptr.active && cachedRadius > 0) {
        const dx = ptr.x - cachedCenterX;
        const dy = ptr.y - cachedCenterY;
        const dist = Math.hypot(dx, dy);
        if (dist < cachedRadius) {
          framePtrAngle = Math.atan2(dy, dx);
          framePtrProx = 1 - dist / cachedRadius;
        } else {
          framePtrProx = 0;
        }
      } else {
        framePtrProx = 0;
      }

      const analyser = analyserRef.current;
      let frameEnergy = 0;
      if (audioPlaying && analyser) {
        if (!bins || bins.length !== analyser.frequencyBinCount) {
          bins = new Uint8Array(analyser.frequencyBinCount);
        }
        analyser.getByteFrequencyData(bins);
        let sum = 0;
        const n = Math.min(24, bins.length);
        for (let i = 1; i < n; i++) sum += bins[i];
        frameEnergy = Math.min(1, sum / Math.max(1, (n - 1) * 165));
      }

      const targetLevel = audioPlaying ? Math.max(0.42, frameEnergy) : 0;
      smoothLevel += (targetLevel - smoothLevel) * 0.16;
      t += reducedMotion ? 0 : audioPlaying ? 0.032 : 0.018;

      ctx.globalCompositeOperation = 'lighter';

      // 1. Three luminous layered soundwave ribbons (zero shadowBlur -> 10x faster)
      drawRibbon(0.9, 7 + smoothLevel * 9, 0.22 + smoothLevel * 0.28, 6.0, 5, 30, accent);
      drawRibbon(0, 6 + smoothLevel * 8, 0.5 + smoothLevel * 0.42, 2.2, 7, 26, accent);
      drawRibbon(2.4, 4 + smoothLevel * 6, 0.36 + smoothLevel * 0.5, 1.2, 10, 19, '#fffbeb');

      // 2. 72 luminous radial frequency spikes with glowing peak sparks
      ctx.lineCap = 'round';
      for (let i = 0; i < barCount; i++) {
        const theta = (i / barCount) * Math.PI * 2 - Math.PI / 2;
        const half = barCount / 2;
        const mirrorIdx = i < half ? i : barCount - 1 - i;
        let mag = 0;

        if (audioPlaying && bins) {
          const binIdx = Math.min(bins.length - 1, Math.floor((mirrorIdx / half) * (bins.length * 0.62)));
          mag = Math.pow(bins[binIdx] / 255, 0.85);
        } else {
          mag = 0.22 + 0.2 * Math.sin(theta * 5 + t * 1.8) * Math.cos(theta * 3 - t * 1.1);
        }

        const ptrBoost = getPointerAngleBoost(theta);
        const barLen = (audioPlaying ? 9 + mag * 40 : 5 + Math.max(0, mag) * 14) + ptrBoost * 24;
        const r0 = rBase + 2;
        const r1 = r0 + barLen;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);

        ctx.strokeStyle = accent;
        ctx.globalAlpha = Math.min(1, (audioPlaying ? 0.46 + mag * 0.5 : 0.32 + Math.max(0, mag) * 0.34) + ptrBoost * 0.42);
        ctx.lineWidth = audioPlaying ? 2.1 : 1.5;
        ctx.beginPath();
        ctx.moveTo(cx + cos * r0, cy + sin * r0);
        ctx.lineTo(cx + cos * r1, cy + sin * r1);
        ctx.stroke();

        if (i % 2 === 0 || mag > 0.45 || ptrBoost > 0.25) {
          ctx.fillStyle = '#fffbeb';
          ctx.globalAlpha = Math.min(1, 0.55 + mag * 0.42 + ptrBoost * 0.4);
          ctx.beginPath();
          ctx.arc(cx + cos * (r1 + 2.2), cy + sin * (r1 + 2.2), audioPlaying ? 1.4 + mag * 1.1 : 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    };

    renderFrame();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      io.disconnect();
      window.removeEventListener('resize', updateBounds);
    };
  }, [audioPlaying, activeMood.accentColor]);

  // Clean up audio & timers on unmount
  useEffect(() => {
    return () => {
      if (diveTimerRef.current !== null) {
        window.clearTimeout(diveTimerRef.current);
      }
      if (fadeTimerRef.current !== null) {
        window.clearInterval(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
      fetchAbortRef.current?.abort();
      fetchAbortRef.current = null;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
      mediaSourceConnectedRef.current = false;
      if (blobRevokeRef.current) {
        blobRevokeRef.current();
        blobRevokeRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => { });
        audioCtxRef.current = null;
      }
      analyserRef.current = null;
    };
  }, []);

  const ensurePreviewAudioGraph = () => {
    unlockGlobalAudio();
    if (typeof Audio === 'undefined') return;
    if (!audioRef.current) {
      const el = new Audio();
      el.crossOrigin = 'anonymous';
      el.preload = 'none';
      try {
        (el as unknown as { playsInline?: boolean }).playsInline = true;
        el.setAttribute?.('playsinline', '');
        el.setAttribute?.('webkit-playsinline', '');
      } catch {}
      audioRef.current = el;
      mediaSourceConnectedRef.current = false;
    }

    try {
      if (!audioCtxRef.current && typeof window !== 'undefined') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          audioCtxRef.current = new AudioCtx();
        }
      }
      const ctx = audioCtxRef.current;
      if (ctx) {
        if (!mediaSourceConnectedRef.current && audioRef.current) {
          const source = ctx.createMediaElementSource(audioRef.current);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.84;
          source.connect(analyser);
          analyser.connect(ctx.destination);
          analyserRef.current = analyser;
          mediaSourceConnectedRef.current = true;
        }
        const state = ctx.state as string;
        if (state === 'suspended' || state === 'interrupted') {
          void ctx.resume().catch(() => {});
        }
      }
    } catch {
      // Fallback gracefully to normal HTMLAudio playback without analyser
    }
  };

  const toggleAmbientPreview = () => {
    ensurePreviewAudioGraph();
    if (audioPlaying) {
      fetchAbortRef.current?.abort();
      fetchAbortRef.current = null;
      if (fadeTimerRef.current !== null) {
        window.clearInterval(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
      audioRef.current?.pause();
      setAudioLoading(false);
      sectionRef.current?.style.setProperty('--audio-pulse', '0');
      setAudioPlaying(false);
      return;
    }
    setAudioPlaying(true);
  };

  // Portal Dive-In Transition before entering the 3D world
  const handleLaunchWorld = () => {
    if (isDiving) return;
    unlockGlobalAudio();
    onPreload();
    if (audioRef.current) {
      audioRef.current.pause();
      setAudioPlaying(false);
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      onEnterSlug(activeMood.slug);
      return;
    }

    setIsDiving(true);
    diveTimerRef.current = window.setTimeout(() => {
      setIsDiving(false);
      onEnterSlug(activeMood.slug);
    }, 460);
  };

  // Pointer Aura Lantern Light + 3D Window Depth Parallax + Interactive Easter Egg Physics
  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch' || !sectionRef.current) return;
    const rect = sectionRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const nx = (x / Math.max(1, rect.width)) * 2 - 1;
    const ny = (y / Math.max(1, rect.height)) * 2 - 1;

    pointerRef.current.vx = x - pointerRef.current.x;
    pointerRef.current.vy = y - pointerRef.current.y;
    pointerRef.current.x = x;
    pointerRef.current.y = y;
    pointerRef.current.active = true;

    sectionRef.current.style.setProperty('--aura-x', `${x}px`);
    sectionRef.current.style.setProperty('--aura-y', `${y}px`);
    sectionRef.current.style.setProperty('--aura-op', '1');
    sectionRef.current.style.setProperty('--gate-rx', `${(-ny * 6.0).toFixed(2)}deg`);
    sectionRef.current.style.setProperty('--gate-ry', `${(nx * 7.0).toFixed(2)}deg`);
    sectionRef.current.style.setProperty('--inner-x', `${(-nx * 14).toFixed(1)}px`);
    sectionRef.current.style.setProperty('--inner-y', `${(-ny * 10).toFixed(1)}px`);
  };

  const handlePointerLeave = () => {
    pointerRef.current.active = false;
    if (!sectionRef.current) return;
    sectionRef.current.style.setProperty('--aura-op', '0');
    sectionRef.current.style.setProperty('--gate-rx', '0deg');
    sectionRef.current.style.setProperty('--gate-ry', '0deg');
    sectionRef.current.style.setProperty('--inner-x', '0px');
    sectionRef.current.style.setProperty('--inner-y', '0px');
  };

  const handleSectionClick = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input')) return;
    if (!sectionRef.current) return;
    const rect = sectionRef.current.getBoundingClientRect();
    pointerRef.current.clickBurst = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      seq: pointerRef.current.clickBurst.seq + 1,
    };
  };

  const gateSize = isMobile ? 'min(82vw, 310px)' : 'min(42vw, 490px)';

  return (
    <section
      ref={sectionRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={handleSectionClick}
      style={
        {
          '--aura-accent': activeMood.accentColor,
          '--aura-x': '66%',
          '--aura-y': '48%',
          '--aura-op': '0',
          '--gate-rx': '0deg',
          '--gate-ry': '0deg',
          '--inner-x': '0px',
          '--inner-y': '0px',
          '--audio-pulse': '0',
          '--hero-scroll': '0',
          position: 'relative',
          minHeight: isMobile ? '96dvh' : '100dvh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflow: 'hidden',
          background:
            'radial-gradient(ellipse 70% 65% at 68% 48%, rgba(20, 32, 62, 0.55) 0%, #040814 72%, #020617 100%)',
        } as React.CSSProperties
      }
    >
      {/* Portal Dive-In Bloom Veil Overlay */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 90,
          pointerEvents: 'none',
          opacity: isDiving ? 1 : 0,
          background: `radial-gradient(circle at 65% 48%, ${activeMood.accentColor}44 0%, #020617 72%)`,
          transition: 'opacity 420ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />

      {/* Subtle 3D floating golden dust motes */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none', opacity: 0.85 }}>
        <HeroSanctuaryCanvas accentColor={activeMood.accentColor} />
      </div>

      {/* Interactive Map Easter Eggs: blooming sunflowers, igniting lanterns, petals, notes, stars */}
      <HeroInteractiveEasterEggs
        mood={activeMood.id}
        accentColor={activeMood.accentColor}
        audioPlaying={audioPlaying}
        pointerRef={pointerRef}
      />

      {/* Interactive Cursor Aura Lantern Light */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          pointerEvents: 'none',
          opacity: 'var(--aura-op, 0)' as unknown as number,
          transition: 'opacity 360ms ease',
          background: `radial-gradient(540px circle at var(--aura-x, 66%) var(--aura-y, 48%), ${activeMood.accentColor}26, rgba(255, 245, 220, 0.06) 38%, transparent 70%)`,
        }}
      />

      {/* Main Centered Editorial + Moon Gate Grid */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          flex: 1,
          maxWidth: '1240px',
          width: '100%',
          margin: '0 auto',
          paddingTop: isMobile ? '6.4rem' : '7rem',
          paddingBottom: isMobile ? '1.5rem' : '2rem',
          paddingLeft: isMobile ? 'max(1.1rem, env(safe-area-inset-left, 0px))' : '2.2rem',
          paddingRight: isMobile ? 'max(1.1rem, env(safe-area-inset-right, 0px))' : '2.2rem',
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : 'minmax(0, 1fr) minmax(0, 1.05fr)',
          alignItems: 'center',
          gap: isMobile ? '2.2rem' : '3rem',
        }}
      >
        {/* Left Column: Editorial Headline + 1-Tap Enter & Ambient Preview */}
        <div
          style={{
            order: isMobile ? 2 : 1,
            opacity: isDiving ? 0 : 'calc(1 - var(--hero-scroll, 0) * 0.55)',
            transform: isDiving
              ? 'translate3d(-18px, 0, 0)'
              : 'translate3d(0, calc(var(--hero-scroll, 0) * -22px), 0)',
            transition: isDiving ? 'opacity 320ms ease, transform 360ms ease' : 'none',
          }}
        >
          <h2
            style={{
              margin: '0 0 1rem',
              fontSize: 'clamp(2.35rem, 5.4vw, 4.35rem)',
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: '-0.035em',
              color: '#f8fafc',
            }}
          >
            {locale === 'vi' ? (
              <>
                Chạm vào
                <br />
                <span
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontStyle: 'italic',
                    fontWeight: 600,
                    color: activeMood.accentColor,
                    transition: 'color 350ms ease',
                  }}
                >
                  những thế giới sống
                </span>
              </>
            ) : (
              <>
                Step into
                <br />
                <span
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontStyle: 'italic',
                    fontWeight: 600,
                    color: activeMood.accentColor,
                    transition: 'color 350ms ease',
                  }}
                >
                  living worlds
                </span>
              </>
            )}
          </h2>

          <p
            style={{
              margin: '0 0 1.9rem',
              maxWidth: '460px',
              fontSize: 'clamp(0.95rem, 1.9vw, 1.06rem)',
              color: '#94a3b8',
              lineHeight: 1.65,
            }}
          >
            {locale === 'vi' ? activeMood.captionVi : activeMood.captionEn}
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem' }}>
            <button
              type="button"
              className="dm-focus-ring"
              onMouseEnter={onPreload}
              onClick={handleLaunchWorld}
              style={{
                minHeight: '48px',
                padding: '0.76rem 1.5rem',
                borderRadius: '999px',
                border: 'none',
                background: `linear-gradient(135deg, ${activeMood.accentColor}, #f59e0b)`,
                color: '#020617',
                fontSize: '0.92rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                boxShadow: `0 12px 36px ${activeMood.accentColor}44`,
                transition: 'transform 180ms ease, box-shadow 260ms ease',
              }}
            >
              <span>{t('Enter Sanctuary', 'Bước vào không gian')}</span>
              <ArrowRight size={17} strokeWidth={2.4} />
            </button>

            <button
              type="button"
              data-testid="landing-ambient-preview-btn"
              className="dm-focus-ring"
              aria-pressed={audioPlaying}
              onClick={toggleAmbientPreview}
              style={{
                minHeight: '48px',
                padding: '0.76rem 1.25rem',
                borderRadius: '999px',
                border: audioPlaying
                  ? `1px solid ${activeMood.accentColor}99`
                  : '1px solid rgba(148, 163, 184, 0.24)',
                background: audioPlaying ? 'rgba(15, 23, 42, 0.88)' : 'rgba(15, 23, 42, 0.56)',
                backdropFilter: 'blur(14px)',
                WebkitBackdropFilter: 'blur(14px)',
                color: audioPlaying ? '#fef3c7' : '#e2e8f0',
                fontSize: '0.88rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.55rem',
                transition: 'border-color 220ms ease, background-color 220ms ease',
              }}
            >
              {audioPlaying ? (
                <span aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'flex-end', gap: '2.5px', height: '14px' }}>
                  <span className="dm-eq-bar" style={{ background: activeMood.accentColor, animationDelay: '0ms' }} />
                  <span className="dm-eq-bar" style={{ background: activeMood.accentColor, animationDelay: '160ms' }} />
                  <span className="dm-eq-bar" style={{ background: activeMood.accentColor, animationDelay: '320ms' }} />
                </span>
              ) : (
                <Volume2 size={16} color="#94a3b8" />
              )}
              <span>
                {audioLoading
                  ? t('Loading sound...', 'Đang tải âm thanh...')
                  : audioPlaying
                    ? t('Pause Ambient', 'Tắt âm thanh nền')
                    : t('Ambient Preview', 'Nghe thử không khí')}
              </span>
            </button>
          </div>
        </div>

        {/* Right Column: 3D Window-Parallax + Audio-Reactive + Dive-In Moon Gate Portal */}
        <div
          style={{
            order: isMobile ? 1 : 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            perspective: '1100px',
          }}
        >
          <button
            type="button"
            className="dm-moongate-btn dm-focus-ring"
            aria-label={t(
              `Enter ${activeMood.worldEn}`,
              `Bước vào ${activeMood.worldVi}`
            )}
            onMouseEnter={onPreload}
            onClick={handleLaunchWorld}
            style={{
              position: 'relative',
              width: gateSize,
              height: gateSize,
              borderRadius: '50%',
              padding: 0,
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transform: isDiving
                ? 'scale(2.85) translateZ(160px)'
                : 'translate3d(0, calc(var(--hero-scroll, 0) * 38px), 0) rotateX(var(--gate-rx, 0deg)) rotateY(var(--gate-ry, 0deg)) scale(calc(1 - var(--hero-scroll, 0) * 0.08))',
              opacity: isDiving ? 0.15 : 'calc(1 - var(--hero-scroll, 0) * 0.5)',
              transition: isDiving
                ? 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease'
                : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* Audio-Reactive Outer Warm Halo */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: '-12%',
                borderRadius: '50%',
                background: `radial-gradient(circle, ${activeMood.accentColor}38 34%, transparent 72%)`,
                filter: 'blur(22px)',
                transform: 'scale(calc(1 + var(--audio-pulse, 0) * 0.18))',
                opacity: 'calc(0.65 + var(--audio-pulse, 0) * 0.6)',
                transition: 'background 400ms ease',
                pointerEvents: 'none',
              }}
            />

            {/* Vivid Circular Audio Soundwave Visualizer Ring */}
            <canvas
              ref={waveCanvasRef}
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: '-24%',
                width: '148%',
                height: '148%',
                pointerEvents: 'none',
                zIndex: 4,
              }}
            />

            {/* Ornate Gilded Multi-Ring East Asian Moon Gate SVG Frame */}
            <svg
              aria-hidden="true"
              viewBox="0 0 420 420"
              className="dm-moongate-rings"
              style={{
                position: 'absolute',
                inset: '-5.5%',
                width: '111%',
                height: '111%',
                pointerEvents: 'none',
                zIndex: 3,
                filter: 'drop-shadow(0 0 calc(6px + var(--audio-pulse, 0) * 14px) rgba(251, 191, 36, 0.45))',
              }}
            >
              <defs>
                <linearGradient id="moonGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fef08a" stopOpacity="0.95" />
                  <stop offset="50%" stopColor={activeMood.accentColor} stopOpacity="0.88" />
                  <stop offset="100%" stopColor="#92400e" stopOpacity="0.7" />
                </linearGradient>
              </defs>
              <circle cx="210" cy="210" r="204" fill="none" stroke="url(#moonGoldGrad)" strokeWidth="1" opacity="0.44" />
              <circle cx="210" cy="210" r="196" fill="none" stroke="url(#moonGoldGrad)" strokeWidth="2.4" opacity="0.92" />
              <circle cx="210" cy="210" r="188" fill="none" stroke="url(#moonGoldGrad)" strokeWidth="1.2" opacity="0.6" />
              {[45, 135, 225, 315].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 210 210)`}>
                  <rect
                    x="202"
                    y="9"
                    width="16"
                    height="12"
                    rx="2"
                    fill="#040814"
                    stroke="url(#moonGoldGrad)"
                    strokeWidth="1.4"
                  />
                  <line x1="206" y1="15" x2="214" y2="15" stroke="url(#moonGoldGrad)" strokeWidth="1.2" />
                </g>
              ))}
            </svg>

            {/* Circular Portal Viewport with Counter-Shifted 3D Window Depth Layer */}
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                overflow: 'hidden',
                boxShadow: 'inset 0 0 42px rgba(2, 6, 23, 0.72), 0 24px 70px rgba(0, 0, 0, 0.72)',
                zIndex: 2,
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  inset: '-6%',
                  transform: 'translate3d(var(--inner-x, 0px), var(--inner-y, 0px), 0)',
                  transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {MOON_GATE_MOODS.map((m, idx) => (
                  <img
                    key={m.id}
                    src={m.imageSrc}
                    alt=""
                    aria-hidden="true"
                    className={idx % 2 === 0 ? 'dm-ken-burns' : 'dm-ken-burns-alt'}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      opacity: idx === moodIdx ? 1 : 0,
                      transition: 'opacity 950ms ease',
                    }}
                  />
                ))}
              </div>

              {activeMood.id === 'study' && (
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    pointerEvents: 'none',
                  }}
                >
                  <svg viewBox="0 0 360 360" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
                    <path
                      d="M84 205 Q172 132 215 178 T282 156"
                      fill="none"
                      stroke="#fbbf24"
                      strokeOpacity="0.88"
                      strokeWidth="2"
                      strokeDasharray="5 5"
                      className="dm-tether-flow"
                    />
                  </svg>
                  {[
                    { label: 'Minh · 25:00', left: '15%', top: '53%', color: '#38bdf8', d: '0s' },
                    { label: 'Lan · Focus', left: '48%', top: '42%', color: '#fbbf24', d: '0.5s' },
                    { label: 'An', left: '72%', top: '38%', color: '#34d399', d: '1s' },
                  ].map((p) => (
                    <span
                      key={p.label}
                      className="dm-spirit-bob"
                      style={{
                        position: 'absolute',
                        left: p.left,
                        top: p.top,
                        animationDelay: p.d,
                        padding: '0.22rem 0.52rem',
                        borderRadius: '999px',
                        background: 'rgba(2, 6, 23, 0.78)',
                        border: `1px solid ${p.color}88`,
                        color: '#f8fafc',
                        fontSize: '0.66rem',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <span style={{ width: '6px', height: '6px', borderRadius: '999px', background: p.color }} />
                      <span>{p.label}</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Subtle Hover Hint Pill ("Nhấp để xuyên cổng") */}
              <div
                aria-hidden="true"
                className="dm-moongate-hint"
                style={{
                  position: 'absolute',
                  left: '50%',
                  bottom: '12%',
                  transform: 'translateX(-50%)',
                  padding: '0.36rem 0.85rem',
                  borderRadius: '999px',
                  background: 'rgba(2, 6, 23, 0.72)',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                  border: `1px solid ${activeMood.accentColor}77`,
                  color: '#f8fafc',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                }}
              >
                {t('Click to enter portal', 'Nhấp để xuyên cổng')}
              </div>

              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  background:
                    'radial-gradient(circle at 50% 50%, transparent 58%, rgba(2, 6, 23, 0.56) 100%)',
                  pointerEvents: 'none',
                }}
              />
            </div>
          </button>
        </div>
      </div>

      {/* Bottom Signature Bar: Index Left · 3 Mood Pills Center · Audio Status Right */}
      <div
        style={{
          position: 'relative',
          zIndex: 3,
          maxWidth: '1240px',
          width: '100%',
          margin: '0 auto',
          paddingBottom: isMobile ? '1.35rem' : '1.9rem',
          paddingLeft: isMobile ? 'max(1rem, env(safe-area-inset-left, 0px))' : '2.2rem',
          paddingRight: isMobile ? 'max(1rem, env(safe-area-inset-right, 0px))' : '2.2rem',
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : '1fr auto 1fr',
          alignItems: 'center',
          gap: '0.85rem',
        }}
      >
        {!isMobile && (
          <div
            style={{
              fontSize: '0.78rem',
              color: '#94a3b8',
              fontVariantNumeric: 'tabular-nums',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.55rem',
            }}
          >
            <span
              className="dm-pulse-dot"
              style={{
                width: '6.5px',
                height: '6.5px',
                borderRadius: '999px',
                background: '#34d399',
              }}
            />
            <span style={{ color: '#e2e8f0', fontWeight: 600 }}>
              0{moodIdx + 1} / 0{MOON_GATE_MOODS.length}
            </span>
            <span>·</span>
            <span>{locale === 'vi' ? activeMood.worldVi : activeMood.worldEn}</span>
          </div>
        )}

        <div
          role="tablist"
          aria-label={t('Select sanctuary mood', 'Chọn không khí trải nghiệm')}
          style={{
            justifySelf: 'center',
            display: 'inline-flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '0.35rem',
            padding: '0.32rem',
            borderRadius: '999px',
            background: 'rgba(10, 15, 29, 0.78)',
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          {MOON_GATE_MOODS.map((mood, idx) => {
            const active = idx === moodIdx;
            return (
              <button
                key={mood.id}
                role="tab"
                aria-selected={active}
                type="button"
                className="dm-focus-ring"
                onClick={() => setMoodIdx(idx)}
                style={{
                  minHeight: '38px',
                  padding: isMobile ? '0.4rem 0.78rem' : '0.45rem 1.05rem',
                  borderRadius: '999px',
                  border: active
                    ? `1px solid ${mood.accentColor}88`
                    : '1px solid transparent',
                  background: active ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
                  color: active ? '#f8fafc' : '#94a3b8',
                  fontSize: isMobile ? '0.75rem' : '0.8rem',
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  transition: 'background-color 200ms ease, border-color 200ms ease, color 200ms ease',
                }}
              >
                <span
                  style={{
                    width: '6.5px',
                    height: '6.5px',
                    borderRadius: '999px',
                    background: active ? mood.accentColor : 'rgba(148, 163, 184, 0.45)',
                    boxShadow: active ? `0 0 8px ${mood.accentColor}` : 'none',
                  }}
                />
                <span>{locale === 'vi' ? mood.pillVi : mood.pillEn}</span>
              </button>
            );
          })}
        </div>

        {!isMobile && (
          <button
            type="button"
            className="dm-focus-ring"
            onClick={toggleAmbientPreview}
            style={{
              justifySelf: 'end',
              background: 'transparent',
              border: 'none',
              color: audioPlaying ? '#fde68a' : '#64748b',
              fontSize: '0.76rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.42rem',
              padding: '0.25rem 0.4rem',
              borderRadius: '8px',
            }}
          >
            {audioPlaying ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span>
              {audioPlaying
                ? t('Ambient audio on', 'Âm thanh nền đang bật')
                : t('Ambient audio off', 'Âm thanh nền đang tắt')}
            </span>
          </button>
        )}
      </div>
    </section>
  );
};
