import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ROOM_DICTIONARY } from '../../../shared/i18n/roomI18n';
import type {
  Locale,
  RoomStateSnapshot,
  SpiritPlayerState,
} from '../../../shared/types/multiplayer';
import type { ProjectedSpiritBubble } from '../../scene/avatars/AvatarManager';
import { createPixelEmoteDataUrl } from '../../scene/avatars/PixelSpriteBakery';
import { useViewportProfile } from '../../hooks/useViewportProfile';
import { RANK_TIER_MAP, TITLE_MAP } from '../../../shared/progression/ranks';
import type { RankTierId, TitleId } from '../../../shared/progression/types';
import { RANK_CHANGED_EVENT, type RankChangedDetail } from '../../scene/avatars/RankAuraEffect';
import { loadGuestProgressionSnapshot } from '../../state/localPreferences';

const MAX_MOUNTED_BUBBLES = 36;
const MAX_BUBBLE_DIST_SQ = 45 * 45;

export interface FloatingSpiritBubblesHandle {
  updateProjections: (bubbles: ProjectedSpiritBubble[]) => void;
}

export interface FloatingSpiritBubblesProps {
  snapshot: RoomStateSnapshot | null;
  localPlayerId: string | null;
  locale: Locale;
  onDeclineContagion: () => void;
  onAcceptCombine: (offerId: string) => void;
}

const BUBBLE_KEYFRAMES = `
@keyframes spiritBubblePopIn {
  0% { opacity: 0; transform: translateY(6px) scale(0.86); }
  70% { opacity: 1; transform: translateY(-2px) scale(1.04); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes spiritEmoteBounce {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-6px) scale(1.08); }
}
@keyframes spiritEmoteMagnifiedBounce {
  0%, 100% { transform: translateY(0) scale(1.35); }
  50% { transform: translateY(-8px) scale(1.48); }
}
`;

const preventSpaceClick = (e: React.KeyboardEvent<HTMLButtonElement>) => {
  if (e.key === ' ') e.preventDefault();
};

interface PlayerBubbleItemProps {
  playerId: string;
  name: string;
  role: SpiritPlayerState['role'];
  isBot: boolean;
  isLocal: boolean;
  chatText: string | null;
  chatExpiresAt: number;
  chatVoteTag: 'agree' | 'disagree' | null;
  emoteId: SpiritPlayerState['activeEmote'] extends infer E
    ? E extends { id: infer ID }
      ? ID | null
      : null
    : null;
  emoteMagnified: boolean;
  emoteFrame: number;
  statusSign: string;
  compactMobile: boolean;
  rankTier?: RankTierId;
  activeTitleId?: TitleId;
  locale: Locale;
  nodeRef: (el: HTMLDivElement | null) => void;
}

const PlayerBubbleItem = React.memo(function PlayerBubbleItem({
  playerId,
  name,
  role,
  isBot,
  isLocal,
  chatText,
  chatExpiresAt,
  chatVoteTag,
  emoteId,
  emoteMagnified,
  emoteFrame,
  statusSign,
  compactMobile,
  rankTier,
  activeTitleId,
  locale,
  nodeRef,
}: PlayerBubbleItemProps) {
  const rankDef = rankTier ? RANK_TIER_MAP[rankTier] : null;
  const titleDef = activeTitleId ? TITLE_MAP[activeTitleId] : null;
  const titleLabel = titleDef ? (locale === 'vi' ? titleDef.label.vi : titleDef.label.en) : null;
  const roleBadge = role === 'host' ? 'HOST' : role === 'intern' ? 'INTERN' : null;

  let chatBorder = '1px solid rgba(148, 163, 184, 0.32)';
  let chatBg = 'rgba(10, 15, 29, 0.92)';
  if (chatVoteTag === 'agree') {
    chatBorder = '1.5px solid rgba(34, 197, 94, 0.85)';
    chatBg = 'rgba(6, 42, 24, 0.92)';
  } else if (chatVoteTag === 'disagree') {
    chatBorder = '1.5px solid rgba(239, 68, 68, 0.85)';
    chatBg = 'rgba(54, 12, 16, 0.92)';
  }

  return (
    <div
      ref={nodeRef}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        visibility: 'hidden',
        opacity: 0,
        contain: 'layout style',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '0.28rem',
        paddingBottom: '6px',
        userSelect: 'none',
      }}
    >
      {/* Floating Pixel Art Emote Badge */}
      {emoteId && (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            lineHeight: 1,
            padding: emoteMagnified ? '0.32rem 0.42rem' : '0.22rem 0.34rem',
            borderRadius: '14px',
            background: 'rgba(15, 23, 42, 0.88)',
            border: emoteMagnified
              ? '1.5px solid rgba(251, 191, 36, 0.8)'
              : '1px solid rgba(148, 163, 184, 0.3)',
            boxShadow: emoteMagnified
              ? '0 0 18px rgba(251, 191, 36, 0.45)'
              : '0 4px 10px rgba(0,0,0,0.35)',
            animation: emoteMagnified
              ? 'spiritEmoteMagnifiedBounce 0.75s ease-in-out infinite'
              : 'spiritEmoteBounce 1s ease-in-out infinite',
            transformOrigin: 'center bottom',
            marginBottom: emoteMagnified ? '8px' : '2px',
          }}
        >
          <img
            src={createPixelEmoteDataUrl(emoteId, emoteFrame)}
            alt={emoteId}
            style={{
              width: emoteMagnified ? (compactMobile ? 36 : 46) : compactMobile ? 26 : 30,
              height: emoteMagnified ? (compactMobile ? 36 : 46) : compactMobile ? 26 : 30,
              imageRendering: 'pixelated',
              objectFit: 'contain',
              display: 'block',
            }}
          />
        </div>
      )}

      {/* Crisp Chat Bubble */}
      {chatText && (
        <div
          key={`${playerId}-${chatExpiresAt}-${chatText}`}
          style={{
            maxWidth: compactMobile ? 'min(170px, 46vw)' : '210px',
            padding: compactMobile ? '0.28rem 0.5rem' : '0.34rem 0.62rem',
            borderRadius: '12px',
            background: chatBg,
            border: chatBorder,
            color: '#f8fafc',
            fontSize: compactMobile ? '0.72rem' : '0.76rem',
            fontWeight: 500,
            lineHeight: 1.32,
            textAlign: 'center',
            wordBreak: 'break-word',
            boxShadow: '0 6px 14px rgba(0, 0, 0, 0.4)',
            animation: 'spiritBubblePopIn 180ms ease-out forwards',
          }}
        >
          {chatText}
        </div>
      )}

      {/* Mini Status Sign Pill */}
      {statusSign && (
        <div
          style={{
            maxWidth: compactMobile ? 'min(140px, 40vw)' : '170px',
            padding: '0.14rem 0.45rem',
            borderRadius: '999px',
            background: 'rgba(30, 41, 59, 0.9)',
            border: '1px solid rgba(251, 191, 36, 0.35)',
            color: '#fde68a',
            fontSize: '0.64rem',
            fontWeight: 600,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          📌 {statusSign}
        </div>
      )}

      {/* Active Rank Title mini-plaque */}
      {rankDef && titleLabel && (
        <div
          style={{
            padding: '0.08rem 0.42rem',
            borderRadius: '999px',
            background: 'rgba(11, 18, 28, 0.88)',
            border: `1px solid ${rankDef.accentHex}66`,
            color: rankDef.accentHex,
            fontSize: '0.58rem',
            fontWeight: 600,
            letterSpacing: '0.04em',
            whiteSpace: 'nowrap',
            textTransform: 'uppercase',
            boxShadow: `0 0 8px ${rankDef.glowColor}`,
          }}
        >
          {titleLabel}
        </div>
      )}

      {/* Compact Nametag Pill + Rank Crest + Role Badge */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.3rem',
          padding: rankDef ? '0.16rem 0.52rem 0.16rem 0.22rem' : '0.18rem 0.52rem',
          borderRadius: '999px',
          background: isLocal ? 'rgba(14, 116, 144, 0.9)' : 'rgba(10, 15, 29, 0.86)',
          border: rankDef
            ? `1px solid ${rankDef.accentHex}bb`
            : isLocal
              ? '1px solid rgba(56, 189, 248, 0.7)'
              : '1px solid rgba(148, 163, 184, 0.24)',
          color: '#f8fafc',
          fontSize: '0.7rem',
          fontWeight: 700,
          whiteSpace: 'nowrap',
          boxShadow: rankDef
            ? `0 2px 8px rgba(0,0,0,0.36), 0 0 10px ${rankDef.glowColor}`
            : '0 2px 8px rgba(0,0,0,0.32)',
        }}
      >
        {rankDef && (
          <img
            src={rankDef.iconPath}
            alt={locale === 'vi' ? rankDef.label.vi : rankDef.label.en}
            width={16}
            height={16}
            style={{
              width: 16,
              height: 16,
              borderRadius: '50%',
              objectFit: 'cover',
              imageRendering: 'pixelated',
              border: `1px solid ${rankDef.accentHex}88`,
              flexShrink: 0,
              display: 'block',
            }}
          />
        )}
        <span>{name}</span>
        {roleBadge && (
          <span
            style={{
              fontSize: '0.58rem',
              fontWeight: 800,
              padding: '0.06rem 0.32rem',
              borderRadius: '999px',
              background:
                role === 'host' ? 'rgba(251, 191, 36, 0.25)' : 'rgba(168, 85, 247, 0.25)',
              color: role === 'host' ? '#fde68a' : '#e9d5ff',
              letterSpacing: '0.04em',
            }}
          >
            {roleBadge}
          </span>
        )}
        {isBot && (
          <span
            style={{
              fontSize: '0.56rem',
              fontWeight: 700,
              color: '#94a3b8',
            }}
          >
            BOT
          </span>
        )}
      </div>
    </div>
  );
});

export const FloatingSpiritBubbles = React.forwardRef<
  FloatingSpiritBubblesHandle,
  FloatingSpiritBubblesProps
>(function FloatingSpiritBubbles(
  { snapshot, localPlayerId, locale, onDeclineContagion, onAcceptCombine },
  ref
) {
  const viewport = useViewportProfile();
  const { isMobile, isMobileLandscape, isCoarsePointer, keyboardInsetPx } = viewport;
  const isTouch = isMobile || isCoarsePointer;
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const nodeRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const lastStyleRef = useRef<Map<string, { x: number; y: number; op: number; vis: boolean }>>(
    new Map()
  );
  const seenIdsRef = useRef<Set<string>>(new Set());
  const refCallbacksRef = useRef<Map<string, (el: HTMLDivElement | null) => void>>(new Map());
  const getPlayerNodeRef = (playerId: string) => {
    let cb = refCallbacksRef.current.get(playerId);
    if (!cb) {
      cb = (el: HTMLDivElement | null) => {
        if (el) {
          if (nodeRefs.current.get(playerId) !== el) {
            lastStyleRef.current.delete(playerId);
          }
          nodeRefs.current.set(playerId, el);
        } else {
          nodeRefs.current.delete(playerId);
          lastStyleRef.current.delete(playerId);
          refCallbacksRef.current.delete(playerId);
        }
      };
      refCallbacksRef.current.set(playerId, cb);
    }
    return cb;
  };
  const [emoteFrame, setEmoteFrame] = useState<number>(0);
  const [localRank, setLocalRank] = useState<{ tier: RankTierId; titleId?: TitleId }>(() => {
    const snap = loadGuestProgressionSnapshot(locale === 'vi' ? 'vi' : 'en');
    return { tier: snap.state.rankTier, titleId: snap.state.activeTitleId };
  });
  const t = ROOM_DICTIONARY[locale];

  useEffect(() => {
    const onRankChange = (e: Event) => {
      const detail = (e as CustomEvent<RankChangedDetail>).detail;
      if (detail?.rankTier) {
        setLocalRank({
          tier: detail.rankTier,
          titleId: detail.activeTitleId as TitleId | undefined,
        });
      }
    };
    window.addEventListener(RANK_CHANGED_EVENT, onRankChange);
    return () => window.removeEventListener(RANK_CHANGED_EVENT, onRankChange);
  }, []);

  const hasVisibleEmote = Boolean(
    snapshot?.players.some((p) => Boolean(p.activeEmote) || Boolean(p.pendingContagion))
  );

  useEffect(() => {
    if (!hasVisibleEmote) {
      setEmoteFrame(0);
      return;
    }
    const timerId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setEmoteFrame((prev) => (prev === 0 ? 1 : 0));
    }, 280);
    return () => window.clearInterval(timerId);
  }, [hasVisibleEmote]);

  useImperativeHandle(
    ref,
    () => ({
      updateProjections(bubbles: ProjectedSpiritBubble[]) {
        const seen = seenIdsRef.current;
        seen.clear();

        for (let i = 0; i < bubbles.length; i += 1) {
          const b = bubbles[i];
          seen.add(b.playerId);
          const el = nodeRefs.current.get(b.playerId);
          if (!el) continue;

          const vis = Boolean(b.visible && b.proximityFactor > 0.02);
          let prev = lastStyleRef.current.get(b.playerId);

          if (!vis) {
            if (!prev || prev.vis) {
              el.style.visibility = 'hidden';
              el.style.opacity = '0';
              if (prev) {
                prev.vis = false;
                prev.op = 0;
              } else {
                lastStyleRef.current.set(b.playerId, { x: 0, y: 0, op: 0, vis: false });
              }
            }
            continue;
          }

          let sx = Math.round(b.screenX);
          let sy = Math.round(b.screenY);
          const vp = viewportRef.current;
          if (vp.isMobile && vp.width > 0 && vp.height > 0) {
            const halfPadX = Math.min(86, Math.round(vp.width * 0.24));
            const minY = vp.isMobileLandscape ? 54 : 68;
            const maxY = vp.height - (vp.isMobileLandscape ? 54 : 84);
            sx = Math.max(halfPadX, Math.min(vp.width - halfPadX, sx));
            sy = Math.max(minY, Math.min(maxY, sy));
          }
          const op = Math.round(Math.max(0.18, Math.min(1, b.proximityFactor)) * 50) / 50;

          if (!prev) {
            el.style.visibility = 'visible';
            el.style.opacity = String(op);
            el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
            lastStyleRef.current.set(b.playerId, { x: sx, y: sy, op, vis: true });
            continue;
          }

          const wasVisible = prev.vis;
          if (!wasVisible) {
            el.style.visibility = 'visible';
            prev.vis = true;
          }
          if (prev.op !== op) {
            el.style.opacity = String(op);
            prev.op = op;
          }
          if (!wasVisible || prev.x !== sx || prev.y !== sy) {
            el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
            prev.x = sx;
            prev.y = sy;
          }
        }

        // Hide any stale player DOM nodes not in this projection batch
        for (const [id, el] of nodeRefs.current) {
          if (!seen.has(id)) {
            const prev = lastStyleRef.current.get(id);
            if (!prev || prev.vis) {
              el.style.visibility = 'hidden';
              el.style.opacity = '0';
              if (prev) {
                prev.vis = false;
                prev.op = 0;
              } else {
                lastStyleRef.current.set(id, { x: 0, y: 0, op: 0, vis: false });
              }
            }
          }
        }
      },
    }),
    []
  );

  const localPlayer: SpiritPlayerState | undefined = useMemo(
    () => snapshot?.players.find((p) => p.id === localPlayerId),
    [snapshot, localPlayerId]
  );

  const maxMountedBubbles = isMobile ? 14 : MAX_MOUNTED_BUBBLES;

  // Cap mounted DOM bubbles so 500+ players never flood the DOM or GPU compositor.
  // Always keeps local player, players with active chat/emote/statusSign, and nearest neighbors.
  const mountedPlayers = useMemo(() => {
    if (!snapshot) return [];
    const players = snapshot.players;
    if (players.length <= maxMountedBubbles) return players;

    const lx = localPlayer ? localPlayer.pos[0] : 0;
    const lz = localPlayer ? localPlayer.pos[2] : 0;

    const scored: Array<{ player: SpiritPlayerState; priority: number; distSq: number }> = [];
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      const isLocal = p.id === localPlayerId;
      const dx = p.pos[0] - lx;
      const dz = p.pos[2] - lz;
      const distSq = isLocal ? 0 : dx * dx + dz * dz;
      const hasActivity = Boolean(p.activeChat || p.activeEmote || p.accessories?.statusSign?.trim());

      if (!isLocal && !hasActivity && distSq > MAX_BUBBLE_DIST_SQ) {
        continue;
      }

      const priority = isLocal ? 0 : hasActivity ? 1 : 2;
      scored.push({ player: p, priority, distSq });
    }

    scored.sort((a, b) => (a.priority !== b.priority ? a.priority - b.priority : a.distSq - b.distSq));
    const limit = Math.min(scored.length, maxMountedBubbles);
    const result: SpiritPlayerState[] = new Array(limit);
    for (let i = 0; i < limit; i++) {
      result[i] = scored[i].player;
    }
    return result;
  }, [snapshot, localPlayer, localPlayerId, maxMountedBubbles]);

  if (!snapshot) return null;

  const incomingCombineOffers = localPlayerId
    ? snapshot.combineOffers.filter((offer) => offer.toId === localPlayerId)
    : [];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 25,
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{BUBBLE_KEYFRAMES}</style>

      {mountedPlayers.map((player) => {
        const isLocal = player.id === localPlayerId;
        const chat = player.activeChat;
        const emote = player.activeEmote;
        const statusSign = player.accessories?.statusSign?.trim() ?? '';

        return (
          <PlayerBubbleItem
            key={player.id}
            playerId={player.id}
            name={player.name}
            role={player.role}
            isBot={Boolean(player.isBot)}
            isLocal={isLocal}
            chatText={chat?.text ?? null}
            chatExpiresAt={chat?.expiresAt ?? 0}
            chatVoteTag={chat?.voteTag ?? null}
            rankTier={isLocal ? localRank.tier : undefined}
            activeTitleId={isLocal ? localRank.titleId : undefined}
            locale={locale}
            emoteId={emote?.id ?? null}
            emoteMagnified={Boolean(emote?.magnified)}
            emoteFrame={emote ? emoteFrame : 0}
            statusSign={statusSign}
            compactMobile={isMobile}
            nodeRef={getPlayerNodeRef(player.id)}
          />
        );
      })}

      {/* Floating Click-to-Decline Contagion Pill for Local Player */}
      {localPlayer?.pendingContagion && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            ...(isMobileLandscape
              ? { top: 'max(54px, calc(env(safe-area-inset-top) + 46px))' }
              : {
                  bottom:
                    keyboardInsetPx > 0
                      ? `${keyboardInsetPx + 66}px`
                      : isMobile
                        ? 'max(78px, calc(env(safe-area-inset-bottom) + 70px))'
                        : '122px',
                }),
            left: '50%',
            transform: 'translateX(-50%)',
            maxWidth: 'calc(100vw - 24px)',
            pointerEvents: 'auto',
            zIndex: 35,
            animation: 'spiritBubblePopIn 180ms ease-out forwards',
          }}
        >
          <button
            type="button"
            data-testid="decline-contagion-pill"
            onKeyDown={preventSpaceClick}
            onClick={(e) => {
              e.currentTarget.blur();
              onDeclineContagion();
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: isMobile ? 'wrap' : 'nowrap',
              gap: '0.5rem',
              padding: isTouch ? '0.58rem 0.95rem' : '0.48rem 0.95rem',
              minHeight: isTouch ? '44px' : undefined,
              maxWidth: '100%',
              borderRadius: isMobile ? '16px' : '999px',
              background: 'linear-gradient(135deg, rgba(220, 38, 38, 0.9), rgba(234, 88, 12, 0.9))',
              border: '1px solid rgba(254, 202, 202, 0.7)',
              color: '#ffffff',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 10px 28px rgba(220, 38, 38, 0.45)',
            }}
          >
            <img
              src={createPixelEmoteDataUrl(localPlayer.pendingContagion.emoteId, emoteFrame)}
              alt={localPlayer.pendingContagion.emoteId}
              style={{
                width: 22,
                height: 22,
                imageRendering: 'pixelated',
                objectFit: 'contain',
                display: 'block',
              }}
            />
            <span>{t.hud.dominoIncoming}</span>
            <span
              style={{
                padding: '0.16rem 0.48rem',
                borderRadius: '999px',
                background: 'rgba(255, 255, 255, 0.22)',
                fontSize: '0.72rem',
              }}
            >
              {t.hud.declineDomino}
            </span>
          </button>
        </div>
      )}

      {/* Non-intrusive Combine Offer Toast(s) targeting Local Player */}
      {incomingCombineOffers.length > 0 && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            ...(isMobileLandscape
              ? {
                  top: localPlayer?.pendingContagion
                    ? 'max(108px, calc(env(safe-area-inset-top) + 100px))'
                    : 'max(54px, calc(env(safe-area-inset-top) + 46px))',
                }
              : {
                  bottom:
                    keyboardInsetPx > 0
                      ? `${keyboardInsetPx + (localPlayer?.pendingContagion ? 124 : 66)}px`
                      : isMobile
                        ? localPlayer?.pendingContagion
                          ? 'max(134px, calc(env(safe-area-inset-bottom) + 126px))'
                          : 'max(78px, calc(env(safe-area-inset-bottom) + 70px))'
                        : localPlayer?.pendingContagion
                          ? '172px'
                          : '122px',
                }),
            left: '50%',
            transform: 'translateX(-50%)',
            maxWidth: 'calc(100vw - 24px)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
            pointerEvents: 'auto',
            zIndex: 36,
          }}
        >
          {incomingCombineOffers.map((offer) => (
            <div
              key={offer.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexWrap: isMobile ? 'wrap' : 'nowrap',
                gap: '0.5rem 0.6rem',
                padding: isMobile ? '0.55rem 0.85rem' : '0.48rem 0.85rem',
                borderRadius: isMobile ? '16px' : '999px',
                background: 'rgba(15, 23, 42, 0.9)',
                border: '1px solid rgba(192, 132, 252, 0.65)',
                backdropFilter: 'blur(12px)',
                color: '#f8fafc',
                fontSize: '0.78rem',
                textAlign: isMobile ? 'center' : 'left',
                boxShadow: '0 10px 28px rgba(88, 28, 135, 0.45)',
                animation: 'spiritBubblePopIn 180ms ease-out forwards',
              }}
            >
              <span>
                ✨ <strong>{offer.fromName}</strong> {t.hud.combineInvite}{' '}
                <strong style={{ color: '#e9d5ff' }}>
                  {t.options.combineForms[offer.formId]}
                </strong>
              </span>
              <button
                type="button"
                data-testid={`accept-combine-${offer.id}`}
                onKeyDown={preventSpaceClick}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onAcceptCombine(offer.id);
                }}
                style={{
                  padding: isTouch ? '0.45rem 0.85rem' : '0.26rem 0.68rem',
                  minHeight: isTouch ? '40px' : undefined,
                  borderRadius: '999px',
                  border: '1px solid rgba(216, 180, 254, 0.8)',
                  background: 'linear-gradient(135deg, #9333ea, #ec4899)',
                  color: '#ffffff',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {t.hud.acceptCombine}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
