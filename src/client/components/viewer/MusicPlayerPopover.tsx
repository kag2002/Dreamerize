import React, { useEffect, useState } from 'react';
import {
  ListMusic,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ViewportProfile } from '../../hooks/useViewportProfile';
import type {
  AudioManager,
  CurrentTrackInfo,
  PlaybackProgress,
  RepeatMode,
} from '../../scene/audio/AudioManager';
import { PopoverHeader, PopoverShell } from './hudPrimitives';
import { getSliderProgressStyle, HUD_COLORS } from './viewerHudTokens';

function formatTrackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export interface MusicDockTriggerProps {
  vp: ViewportProfile;
  isTouchUi: boolean;
  isVi: boolean;
  currentTrack: CurrentTrackInfo | null;
  isOpen: boolean;
  isMuted: boolean;
  isPaused: boolean;
  accentColor: string;
  onToggle: () => void;
}

export const MusicDockTrigger: React.FC<MusicDockTriggerProps> = ({
  vp,
  isTouchUi,
  isVi,
  currentTrack,
  isOpen,
  isMuted,
  isPaused,
  accentColor,
  onToggle,
}) => {
  const activePlaying = !isMuted && !isPaused;
  const label = currentTrack?.title || (isVi ? 'Âm nhạc' : 'Music');

  return (
    <button
      type="button"
      data-testid="now-playing-pill"
      className="hud-ctrl-btn"
      aria-expanded={isOpen}
      aria-label={isVi ? 'Mở bảng quản lý âm nhạc' : 'Open music player'}
      title={label}
      onClick={onToggle}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
        width: vp.isMobilePortrait ? '40px' : undefined,
        height: vp.isMobilePortrait ? '40px' : isTouchUi ? '36px' : '30px',
        padding: vp.isMobilePortrait ? 0 : '0 10px',
        borderRadius: vp.isMobilePortrait ? '10px' : '999px',
        border: isOpen
          ? `1px solid ${HUD_COLORS.controlActiveBorder}`
          : '1px solid rgba(255, 255, 255, 0.1)',
        background: isOpen ? HUD_COLORS.controlActive : 'rgba(255, 255, 255, 0.06)',
        color: isOpen ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
        fontSize: '0.73rem',
        fontWeight: 500,
        maxWidth: vp.isMobilePortrait ? '40px' : '180px',
        cursor: 'pointer',
        flexShrink: 0,
      }}
    >
      <Music size={isTouchUi ? 15 : 13} color={activePlaying ? accentColor : undefined} style={{ flexShrink: 0 }} />
      {!vp.isMobilePortrait && (
        <span
          style={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            color: HUD_COLORS.textPrimary,
            maxWidth: '132px',
          }}
        >
          {label}
        </span>
      )}
    </button>
  );
};

export interface MusicPlayerPopoverProps {
  vp: ViewportProfile;
  isTouchUi: boolean;
  isVi: boolean;
  audioManager: AudioManager | null;
  currentTrack: CurrentTrackInfo | null;
  worldTitle: string;
  worldGradient?: string;
  accentColor: string;
  volume: number;
  isMuted: boolean;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onClose: () => void;
}

export const MusicPlayerPopover: React.FC<MusicPlayerPopoverProps> = ({
  vp,
  isTouchUi,
  isVi,
  audioManager,
  currentTrack,
  worldTitle,
  worldGradient,
  accentColor,
  volume,
  isMuted,
  onVolumeChange,
  onToggleMute,
  onClose,
}) => {
  const [progress, setProgress] = useState<PlaybackProgress>(() =>
    audioManager
      ? audioManager.getPlaybackProgress()
      : { currentTime: 0, duration: 0, isPaused: false, isLoading: false }
  );
  const [scrubSec, setScrubSec] = useState<number | null>(null);
  const [playlistOpen, setPlaylistOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!audioManager) return;
    setProgress(audioManager.getPlaybackProgress());
    const id = window.setInterval(() => {
      setProgress(audioManager.getPlaybackProgress());
    }, 250);
    return () => window.clearInterval(id);
  }, [audioManager, currentTrack?.url]);

  const repeatMode: RepeatMode = audioManager?.getRepeatMode() ?? 'all';
  const shuffleOn = audioManager?.isShuffleEnabled() ?? false;
  const playlist = audioManager?.getPlaylist() ?? [];
  const hasPlaylist = playlist.length > 1;
  const duration = progress.duration;
  const displayTime = scrubSec !== null ? scrubSec : progress.currentTime;
  const remaining = duration > 0 ? Math.max(0, duration - displayTime) : 0;
  const canSeek = duration > 0;
  const title = currentTrack?.title || (isVi ? 'Nhạc nền không gian' : 'Ambient Soundscape');
  const subtitle = hasPlaylist
    ? `${worldTitle} · ${(currentTrack?.index ?? 0) + 1} / ${currentTrack?.total ?? playlist.length}`
    : `${worldTitle} · ${isVi ? 'Nhạc nền tổng hợp' : 'Ambient Loop'}`;

  const iconBtnStyle = (active: boolean, disabled = false): React.CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: isTouchUi ? '40px' : '38px',
    height: isTouchUi ? '40px' : '38px',
    borderRadius: '999px',
    border: active
      ? `1px solid ${HUD_COLORS.controlActiveBorder}`
      : `1px solid ${HUD_COLORS.hairline}`,
    background: active ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.05)',
    color: disabled
      ? HUD_COLORS.textMuted
      : active
        ? HUD_COLORS.textPrimary
        : HUD_COLORS.textSecondary,
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.45 : 1,
    flexShrink: 0,
  });

  const handleSeekCommit = (value: number) => {
    setScrubSec(null);
    audioManager?.seekTo(value);
  };

  return (
    <PopoverShell
      testId="music-player-popover"
      vp={vp}
      width="336px"
      padding="14px"
      gap="12px"
      fontSize="0.78rem"
    >
      <PopoverHeader
        vp={vp}
        isTouchUi={isTouchUi}
        icon={<Music size={14} color={accentColor} />}
        title={isVi ? 'Âm nhạc' : 'Music'}
        closeAriaLabel={isVi ? 'Đóng trình phát nhạc' : 'Close music player'}
        onClose={onClose}
      />

      {/* Hero row matching compact music player card */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
        <div
          aria-hidden="true"
          style={{
            width: '62px',
            height: '62px',
            borderRadius: '14px',
            background:
              worldGradient ||
              'linear-gradient(135deg, rgba(30, 41, 59, 0.95) 0%, rgba(15, 23, 42, 0.95) 100%)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 8px 20px rgba(0, 0, 0, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Music size={24} color="rgba(255, 255, 255, 0.92)" />
        </div>

        <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div
            title={title}
            style={{
              fontSize: '0.94rem',
              fontWeight: 700,
              color: HUD_COLORS.textPrimary,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              letterSpacing: '-0.01em',
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: '0.73rem',
              color: HUD_COLORS.textSecondary,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {progress.isLoading ? (isVi ? 'Đang tải âm thanh...' : 'Loading audio...') : subtitle}
          </div>
        </div>
      </div>

      {/* Progress scrubber row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span
          style={{
            fontSize: '0.7rem',
            color: HUD_COLORS.textSecondary,
            fontVariantNumeric: 'tabular-nums',
            minWidth: '30px',
          }}
        >
          {formatTrackTime(displayTime)}
        </span>
        <input
          type="range"
          data-testid="music-seek-slider"
          aria-label={isVi ? 'Tua nhạc' : 'Seek track'}
          className="hud-slim-slider"
          min={0}
          max={canSeek ? duration : 1}
          step={0.1}
          value={canSeek ? Math.min(displayTime, duration) : 0}
          disabled={!canSeek}
          onChange={(e) => setScrubSec(Number(e.target.value))}
          onPointerUp={(e) => handleSeekCommit(Number(e.currentTarget.value))}
          onKeyUp={(e) => handleSeekCommit(Number(e.currentTarget.value))}
          style={{
            flex: 1,
            minWidth: 0,
            opacity: canSeek ? 1 : 0.45,
            ...getSliderProgressStyle(canSeek ? displayTime : 0, 0, canSeek ? duration : 1),
          }}
        />
        <span
          style={{
            fontSize: '0.7rem',
            color: HUD_COLORS.textSecondary,
            fontVariantNumeric: 'tabular-nums',
            minWidth: '36px',
            textAlign: 'right',
          }}
        >
          {canSeek ? `-${formatTrackTime(remaining)}` : '--:--'}
        </span>
      </div>

      {/* Primary transport controls */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
        }}
      >
        <button
          type="button"
          data-testid="music-shuffle-btn"
          className="hud-ctrl-btn"
          disabled={!hasPlaylist}
          aria-label={isVi ? 'Phát ngẫu nhiên' : 'Shuffle playlist'}
          aria-pressed={shuffleOn}
          title={isVi ? (shuffleOn ? 'Ngẫu nhiên: BẬT' : 'Ngẫu nhiên: TẮT') : shuffleOn ? 'Shuffle: ON' : 'Shuffle: OFF'}
          onClick={() => audioManager?.setShuffle(!shuffleOn)}
          style={iconBtnStyle(shuffleOn, !hasPlaylist)}
        >
          <Shuffle size={15} />
        </button>

        <button
          type="button"
          data-testid="music-prev-btn"
          className="hud-ctrl-btn"
          aria-label={isVi ? 'Bài trước' : 'Previous track'}
          title={isVi ? 'Bài trước' : 'Previous track'}
          onClick={() => {
            void audioManager?.skipToPrevTrack();
          }}
          style={iconBtnStyle(false)}
        >
          <SkipBack size={16} />
        </button>

        <button
          type="button"
          data-testid="music-play-pause-btn"
          className="hud-ctrl-btn"
          aria-label={progress.isPaused ? (isVi ? 'Phát' : 'Play') : isVi ? 'Tạm dừng' : 'Pause'}
          title={progress.isPaused ? (isVi ? 'Phát' : 'Play') : isVi ? 'Tạm dừng' : 'Pause'}
          onClick={() => {
            void audioManager?.togglePlayPause();
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '68px',
            height: '42px',
            borderRadius: '999px',
            border: '1px solid rgba(255, 255, 255, 0.22)',
            background: progress.isPaused
              ? 'rgba(255, 255, 255, 0.14)'
              : 'rgba(120, 82, 62, 0.72)',
            color: '#f8fafc',
            cursor: 'pointer',
            flexShrink: 0,
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.18)',
          }}
        >
          {progress.isPaused ? <Play size={18} fill="currentColor" /> : <Pause size={18} fill="currentColor" />}
        </button>

        <button
          type="button"
          data-testid="music-next-btn"
          className="hud-ctrl-btn"
          disabled={!hasPlaylist}
          aria-label={isVi ? 'Bài tiếp theo' : 'Next track'}
          title={isVi ? 'Bài tiếp theo' : 'Next track'}
          onClick={() => {
            void audioManager?.skipToNextTrack();
          }}
          style={iconBtnStyle(false, !hasPlaylist)}
        >
          <SkipForward size={16} />
        </button>

        <button
          type="button"
          data-testid="music-repeat-btn"
          className="hud-ctrl-btn"
          aria-label={isVi ? 'Chế độ lặp' : 'Repeat mode'}
          title={
            repeatMode === 'one'
              ? isVi ? 'Lặp 1 bài' : 'Repeat one'
              : repeatMode === 'all'
                ? isVi ? 'Lặp danh sách' : 'Repeat all'
                : isVi ? 'Không lặp' : 'Repeat off'
          }
          onClick={() => audioManager?.cycleRepeatMode()}
          style={iconBtnStyle(repeatMode !== 'off')}
        >
          {repeatMode === 'one' ? <Repeat1 size={15} /> : <Repeat size={15} />}
        </button>
      </div>

      {/* Volume + rating + playlist drawer toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          paddingTop: '6px',
          borderTop: `1px solid ${HUD_COLORS.hairline}`,
        }}
      >
        <button
          type="button"
          className="hud-ctrl-btn"
          aria-label={isMuted ? (isVi ? 'Bật tiếng' : 'Unmute') : isVi ? 'Tắt tiếng' : 'Mute'}
          onClick={onToggleMute}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '28px',
            height: '28px',
            borderRadius: '8px',
            border: '1px solid transparent',
            background: isMuted ? HUD_COLORS.dangerTint : 'transparent',
            color: isMuted ? HUD_COLORS.dangerText : HUD_COLORS.textSecondary,
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
        </button>

        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          aria-label={isVi ? 'Âm lượng' : 'Volume'}
          className="hud-slim-slider"
          onChange={(e) => onVolumeChange(Number(e.target.value))}
          style={{
            flex: 1,
            minWidth: 0,
            ...getSliderProgressStyle(volume, 0, 1),
          }}
        />

        {currentTrack && (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
            <button
              type="button"
              className="hud-ctrl-btn"
              aria-label={isVi ? 'Thích bài này' : 'Like track'}
              title={isVi ? 'Thích bài này' : 'Like track'}
              onClick={() => {
                const next = currentTrack.rating === 'like' ? null : 'like';
                audioManager?.setTrackRating(currentTrack.url, next);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '28px',
                height: '28px',
                borderRadius: '8px',
                border: '1px solid transparent',
                background: currentTrack.rating === 'like' ? 'rgba(34, 197, 94, 0.2)' : 'transparent',
                color: currentTrack.rating === 'like' ? '#4ade80' : HUD_COLORS.textSecondary,
                cursor: 'pointer',
              }}
            >
              <ThumbsUp size={13} />
            </button>
            <button
              type="button"
              className="hud-ctrl-btn"
              aria-label={isVi ? 'Không thích & bỏ qua' : 'Dislike & skip'}
              title={isVi ? 'Không thích & bỏ qua' : 'Dislike & skip'}
              onClick={() => {
                const next = currentTrack.rating === 'dislike' ? null : 'dislike';
                audioManager?.setTrackRating(currentTrack.url, next);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '28px',
                height: '28px',
                borderRadius: '8px',
                border: '1px solid transparent',
                background: currentTrack.rating === 'dislike' ? 'rgba(239, 68, 68, 0.2)' : 'transparent',
                color: currentTrack.rating === 'dislike' ? '#f87171' : HUD_COLORS.textSecondary,
                cursor: 'pointer',
              }}
            >
              <ThumbsDown size={13} />
            </button>
          </div>
        )}

        {hasPlaylist && (
          <button
            type="button"
            data-testid="music-playlist-toggle"
            className="hud-ctrl-btn"
            aria-expanded={playlistOpen}
            aria-label={isVi ? 'Danh sách phát' : 'Playlist'}
            title={isVi ? 'Danh sách phát' : 'Playlist'}
            onClick={() => setPlaylistOpen((prev) => !prev)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              height: '28px',
              padding: '0 8px',
              borderRadius: '8px',
              border: playlistOpen
                ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                : `1px solid ${HUD_COLORS.hairline}`,
              background: playlistOpen ? HUD_COLORS.controlActive : HUD_COLORS.controlSubtle,
              color: playlistOpen ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
              fontSize: '0.7rem',
              fontWeight: 600,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <ListMusic size={13} />
            <span>{playlist.length}</span>
          </button>
        )}
      </div>

      {/* Expandable playlist drawer */}
      {hasPlaylist && playlistOpen && (
        <div
          data-testid="music-playlist-list"
          className="hud-scroll"
          style={{
            maxHeight: '192px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '3px',
            paddingTop: '6px',
            borderTop: `1px solid ${HUD_COLORS.hairline}`,
          }}
        >
          {playlist.map((item) => (
            <button
              key={item.url}
              type="button"
              className="hud-ctrl-btn"
              onClick={() => {
                void audioManager?.playTrackByIndex(item.index);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '7px 8px',
                borderRadius: '8px',
                border: item.isCurrent
                  ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                  : '1px solid transparent',
                background: item.isCurrent ? HUD_COLORS.controlActive : 'transparent',
                color: item.isCurrent ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
                fontSize: '0.73rem',
                fontWeight: item.isCurrent ? 600 : 400,
                textAlign: 'left',
                cursor: 'pointer',
                width: '100%',
              }}
            >
              <span
                style={{
                  minWidth: '18px',
                  fontSize: '0.68rem',
                  color: item.isCurrent ? accentColor : HUD_COLORS.textMuted,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {item.index + 1}
              </span>
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {item.title}
              </span>
              {item.rating === 'like' && <ThumbsUp size={11} color="#4ade80" style={{ flexShrink: 0 }} />}
              {item.rating === 'dislike' && <ThumbsDown size={11} color="#f87171" style={{ flexShrink: 0 }} />}
            </button>
          ))}
        </div>
      )}
    </PopoverShell>
  );
};
