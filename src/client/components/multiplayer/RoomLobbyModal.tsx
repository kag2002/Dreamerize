import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  KeyRound,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  acceptCommunityRules,
  hasAcceptedCommunityRules,
} from '../../../shared/data/communityRules';
import { CommunityRulesModal } from '../rules/CommunityRulesModal';
import {
  getCharacterById,
  PIXEL_CHARACTERS,
} from '../../../shared/data/pixelCharacters';
import { ROOM_DICTIONARY } from '../../../shared/i18n/roomI18n';
import type {
  CharacterCategory,
  CharacterId,
  Locale,
  PlayerRole,
  RoomSummary,
} from '../../../shared/types/multiplayer';
import { createCharacterPreviewDataUrl } from '../../scene/avatars/PixelSpriteBakery';
import { matchesDiscoveryQuery } from './discovery/discoveryPrefs';
import { useViewportProfile } from '../../hooks/useViewportProfile';

export interface RoomLobbyJoinPayload {
  mode: 'public' | 'private_create' | 'private_join';
  roomCode?: string;
  name: string;
  role: PlayerRole;
  characterId: CharacterId;
}

export interface RoomLobbyModalProps {
  isOpen: boolean;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  publicRooms: RoomSummary[];
  initialName?: string;
  initialRole?: PlayerRole;
  initialCharacterId?: CharacterId;
  initialRoomCode?: string;
  isInRoom?: boolean;
  onClose: () => void;
  onJoinRoom: (payload: RoomLobbyJoinPayload) => void;
  onSwitchCharacterOnly?: (characterId: CharacterId) => void;
  onRefreshRooms?: () => void;
}

type CategoryFilter = 'all' | CharacterCategory;

const CATEGORIES: CategoryFilter[] = ['all', 'meme', 'mythic', 'animal', 'elemental'];
const ROLES: PlayerRole[] = ['host', 'member', 'intern'];

interface LobbyPreviewSpriteProps {
  characterId: CharacterId;
  animateAction: boolean;
  alt: string;
}

/** Isolates the 280ms 2-frame preview ticker so the 58-character grid does not re-render on each frame flip. */
const LobbyPreviewSprite = React.memo<LobbyPreviewSpriteProps>(
  ({ characterId, animateAction, alt }) => {
    const [frameIndex, setFrameIndex] = useState<number>(0);

    useEffect(() => {
      let timer: number | null = null;

      const syncTimer = () => {
        const isHidden = typeof document !== 'undefined' && document.hidden;
        if (isHidden) {
          if (timer !== null) {
            window.clearInterval(timer);
            timer = null;
          }
          return;
        }
        if (timer === null) {
          timer = window.setInterval(() => {
            setFrameIndex((prev) => (prev === 0 ? 1 : 0));
          }, 280);
        }
      };

      syncTimer();
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', syncTimer);
      }

      return () => {
        if (timer !== null) {
          window.clearInterval(timer);
        }
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', syncTimer);
        }
      };
    }, []);

    const previewUrl = useMemo(
      () => createCharacterPreviewDataUrl(characterId, animateAction, frameIndex),
      [characterId, animateAction, frameIndex]
    );

    return (
      <img
        src={previewUrl}
        alt={alt}
        width={64}
        height={64}
        style={{
          width: '64px',
          height: '64px',
          imageRendering: 'pixelated',
          objectFit: 'contain',
        }}
      />
    );
  }
);

export const RoomLobbyModal: React.FC<RoomLobbyModalProps> = ({
  isOpen,
  locale,
  onLocaleChange,
  publicRooms,
  initialName = '',
  initialRole = 'member',
  initialCharacterId = 'meo-huh',
  initialRoomCode = '',
  isInRoom = false,
  onClose,
  onJoinRoom,
  onSwitchCharacterOnly,
  onRefreshRooms,
}) => {
  const { width, isMobile, isMobilePortrait, isMobileLandscape, isCoarsePointer, keyboardInsetPx } =
    useViewportProfile();
  const isTouch = isMobile || isCoarsePointer;
  const isStacked = width < 768;
  const t = ROOM_DICTIONARY[locale];
  const enDict = ROOM_DICTIONARY.en;
  const viDict = ROOM_DICTIONARY.vi;
  const [activeTab, setActiveTab] = useState<'public' | 'private'>('public');
  const [name, setName] = useState<string>(initialName || 'Spirit_Guest');
  const [role, setRole] = useState<PlayerRole>(initialRole);
  const [roomCodeInput, setRoomCodeInput] = useState<string>('');
  const [selectedCharId, setSelectedCharId] = useState<CharacterId>(initialCharacterId);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [spiritQuery, setSpiritQuery] = useState<string>('');
  const [previewAction, setPreviewAction] = useState<boolean>(false);
  const [rulesAccepted, setRulesAccepted] = useState<boolean>(() => hasAcceptedCommunityRules());
  const [lobbyRulesChecked, setLobbyRulesChecked] = useState<boolean>(() =>
    hasAcceptedCommunityRules()
  );
  const [rulesWarning, setRulesWarning] = useState<boolean>(false);
  const [rulesModalOpen, setRulesModalOpen] = useState<boolean>(false);
  const [rulesModalMode, setRulesModalMode] = useState<'gate' | 'view'>('view');
  const [pendingJoinPayload, setPendingJoinPayload] = useState<RoomLobbyJoinPayload | null>(null);

  useEffect(() => {
    if (isOpen) {
      const accepted = hasAcceptedCommunityRules();
      setRulesAccepted(accepted);
      setLobbyRulesChecked(accepted);
      setRulesWarning(false);
      setPendingJoinPayload(null);
      if (initialRoomCode) {
        setRoomCodeInput(initialRoomCode);
        setActiveTab('private');
      }
    }
  }, [isOpen, initialRoomCode]);

  useEffect(() => {
    if (initialName) setName(initialName);
  }, [initialName]);

  useEffect(() => {
    setRole(initialRole);
  }, [initialRole]);

  useEffect(() => {
    setSelectedCharId(initialCharacterId);
  }, [initialCharacterId]);

  const filteredCharacters = useMemo(() => {
    if (!isOpen) return [];
    return PIXEL_CHARACTERS.filter((c) => {
      if (categoryFilter !== 'all' && c.category !== categoryFilter) {
        return false;
      }
      return matchesDiscoveryQuery(
        spiritQuery,
        c.id,
        c.category,
        enDict.characters[c.id].name,
        enDict.characters[c.id].tagline,
        enDict.characters[c.id].actionName,
        viDict.characters[c.id].name,
        viDict.characters[c.id].tagline,
        viDict.characters[c.id].actionName
      );
    });
  }, [isOpen, categoryFilter, spiritQuery, enDict, viDict]);

  // Lazy-bake frame previews only when modal is open
  const gridThumbnails = useMemo(() => {
    const map = new Map<CharacterId, string>();
    if (!isOpen) return map;
    for (const c of PIXEL_CHARACTERS) {
      map.set(c.id, createCharacterPreviewDataUrl(c.id, false, 0));
    }
    return map;
  }, [isOpen]);

  if (!isOpen) return null;

  const selectedSpec = getCharacterById(selectedCharId);
  const selectedText = t.characters[selectedCharId];
  const resolvedName =
    name
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .trim()
      .slice(0, 20) || 'Spirit_Guest';

  const attemptJoinWithRules = (payload: RoomLobbyJoinPayload) => {
    if (!hasAcceptedCommunityRules()) {
      if (lobbyRulesChecked) {
        acceptCommunityRules(locale);
        setRulesAccepted(true);
        setRulesWarning(false);
        onJoinRoom(payload);
        return;
      }
      setRulesWarning(true);
      setPendingJoinPayload(payload);
      setRulesModalMode('gate');
      setRulesModalOpen(true);
      return;
    }
    onJoinRoom(payload);
  };

  const handleJoinPublic = (roomCode?: string) => {
    attemptJoinWithRules({
      mode: 'public',
      roomCode,
      name: resolvedName,
      role,
      characterId: selectedCharId,
    });
  };

  const handleCreatePrivate = () => {
    attemptJoinWithRules({
      mode: 'private_create',
      name: resolvedName,
      role,
      characterId: selectedCharId,
    });
  };

  const handleJoinPrivateCode = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = roomCodeInput
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 32);
    if (!cleaned) {
      handleCreatePrivate();
      return;
    }
    attemptJoinWithRules({
      mode: 'private_join',
      roomCode: cleaned,
      name: resolvedName,
      role,
      characterId: selectedCharId,
    });
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.lobby.title}
        onClick={onClose}
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape' && !rulesModalOpen) {
            e.preventDefault();
            (document.activeElement as HTMLElement | null)?.blur();
            onClose();
          }
        }}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 120,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: isMobile ? 'max(0.5rem, env(safe-area-inset-top))' : '1rem',
          paddingLeft: isMobile ? 'max(0.5rem, env(safe-area-inset-left))' : '1rem',
          paddingRight: isMobile ? 'max(0.5rem, env(safe-area-inset-right))' : '1rem',
          paddingBottom:
            keyboardInsetPx > 0
              ? `${keyboardInsetPx + 8}px`
              : isMobile
                ? 'max(0.5rem, env(safe-area-inset-bottom))'
                : '1rem',
          background: 'rgba(2, 6, 23, 0.78)',
          backdropFilter: 'blur(14px)',
        }}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            width: '100%',
            maxWidth: '940px',
            maxHeight:
              keyboardInsetPx > 0
                ? `calc(100dvh - ${keyboardInsetPx + 16}px)`
                : isMobile
                  ? '94dvh'
                  : '92dvh',
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            borderRadius: isMobile ? '18px' : '22px',
            background: 'linear-gradient(155deg, rgba(15, 23, 42, 0.94), rgba(6, 10, 24, 0.96))',
            border: '1px solid rgba(148, 163, 184, 0.24)',
            boxShadow: '0 28px 80px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255,255,255,0.08)',
            color: '#f8fafc',
            padding: isMobile ? '0.95rem 1rem' : '1.35rem 1.5rem',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            gap: isMobile ? '0.85rem' : '1.1rem',
          }}
        >
        {/* Top Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            flexWrap: isMobilePortrait ? 'wrap' : 'nowrap',
            gap: isMobile ? '0.6rem' : '1rem',
            borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
            paddingBottom: isMobile ? '0.7rem' : '0.9rem',
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 200px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <span
                style={{
                  width: '30px',
                  height: '30px',
                  flexShrink: 0,
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.25), rgba(168, 85, 247, 0.28))',
                  border: '1px solid rgba(125, 211, 252, 0.35)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#7dd3fc',
                }}
              >
                <Sparkles size={16} />
              </span>
              <h2 style={{ margin: 0, fontSize: isMobile ? '1.08rem' : '1.22rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
                {t.lobby.title}
              </h2>
            </div>
            <p style={{ margin: '0.32rem 0 0', fontSize: isMobile ? '0.76rem' : '0.82rem', color: '#94a3b8' }}>
              {t.lobby.subtitle}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0, marginLeft: 'auto' }}>
            <button
              type="button"
              data-testid="lobby-locale-toggle"
              onClick={() => onLocaleChange(locale === 'en' ? 'vi' : 'en')}
              style={{
                padding: isTouch ? '0.45rem 0.78rem' : '0.38rem 0.68rem',
                minHeight: isTouch ? '44px' : undefined,
                borderRadius: '999px',
                border: '1px solid rgba(148, 163, 184, 0.28)',
                background: 'rgba(255, 255, 255, 0.06)',
                color: '#e2e8f0',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer',
                letterSpacing: '0.04em',
              }}
            >
              {locale === 'en' ? 'EN | vi' : 'en | VI'}
            </button>
            <button
              type="button"
              aria-label={t.lobby.close}
              onClick={onClose}
              style={{
                width: isTouch ? '44px' : '32px',
                height: isTouch ? '44px' : '32px',
                borderRadius: '10px',
                border: '1px solid rgba(148, 163, 184, 0.22)',
                background: 'rgba(255, 255, 255, 0.05)',
                color: '#cbd5e1',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Main 2-column grid (stacks cleanly to 1 column below 768px) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isStacked
              ? '1fr'
              : isMobileLandscape
                ? 'minmax(260px, 1fr) minmax(280px, 1.25fr)'
                : 'minmax(290px, 1fr) minmax(320px, 1.35fr)',
            gap: isMobile ? '0.95rem' : '1.2rem',
            alignItems: 'start',
          }}
        >
          {/* Left Column: Identity, Tabs & Preview Card */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', minWidth: 0 }}>
            {/* Name & Role */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: width < 400 ? '1fr' : '1.15fr 1fr',
                gap: '0.6rem',
              }}
            >
              <div>
                <label
                  htmlFor="lobby-display-name"
                  style={{
                    display: 'block',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    color: '#94a3b8',
                    marginBottom: '0.3rem',
                  }}
                >
                  {t.lobby.displayName}
                </label>
                <input
                  id="lobby-display-name"
                  type="text"
                  maxLength={20}
                  value={name}
                  placeholder={t.lobby.displayNamePlaceholder}
                  onChange={(e) => setName(e.target.value)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: isTouch ? '0.6rem 0.72rem' : '0.52rem 0.72rem',
                    minHeight: isTouch ? '44px' : undefined,
                    borderRadius: '10px',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    background: 'rgba(15, 23, 42, 0.85)',
                    color: '#f8fafc',
                    fontSize: isTouch ? '16px' : '0.84rem',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="lobby-role-select"
                  style={{
                    display: 'block',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    color: '#94a3b8',
                    marginBottom: '0.3rem',
                  }}
                >
                  {t.lobby.roleLabel}
                </label>
                <select
                  id="lobby-role-select"
                  value={role}
                  onChange={(e) => setRole(e.target.value as PlayerRole)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: isTouch ? '0.6rem 0.65rem' : '0.52rem 0.6rem',
                    minHeight: isTouch ? '44px' : undefined,
                    borderRadius: '10px',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    background: 'rgba(15, 23, 42, 0.92)',
                    color: '#f8fafc',
                    fontSize: isTouch ? '16px' : '0.82rem',
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {t.lobby.roles[r]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Live Animated Pixel Preview Card */}
            <div
              style={{
                borderRadius: '16px',
                padding: '0.85rem 0.95rem',
                background: `radial-gradient(circle at 20% 20%, ${selectedSpec.accentColor}26, rgba(15, 23, 42, 0.72))`,
                border: `1px solid ${selectedSpec.accentColor}55`,
                display: 'flex',
                alignItems: 'center',
                gap: '0.9rem',
              }}
            >
              <div
                style={{
                  width: '84px',
                  height: '84px',
                  flexShrink: 0,
                  borderRadius: '14px',
                  background: 'rgba(2, 6, 23, 0.65)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                }}
              >
                <LobbyPreviewSprite
                  characterId={selectedCharId}
                  animateAction={previewAction}
                  alt={selectedText.name}
                />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.96rem', fontWeight: 700, color: '#f8fafc' }}>
                    {selectedText.name}
                  </span>
                  <span
                    style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.45rem',
                      borderRadius: '999px',
                      background: `${selectedSpec.accentColor}24`,
                      border: `1px solid ${selectedSpec.accentColor}66`,
                      color: '#f8fafc',
                    }}
                  >
                    {selectedText.actionName}
                  </span>
                </div>
                <p style={{ margin: '0.25rem 0 0.55rem', fontSize: '0.75rem', color: '#cbd5e1', lineHeight: 1.35 }}>
                  {selectedText.tagline}
                </p>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => setPreviewAction(false)}
                    style={{
                      padding: isTouch ? '0.45rem 0.7rem' : '0.26rem 0.56rem',
                      minHeight: isTouch ? '36px' : undefined,
                      borderRadius: '8px',
                      border: !previewAction
                        ? '1px solid rgba(125, 211, 252, 0.7)'
                        : '1px solid rgba(148, 163, 184, 0.22)',
                      background: !previewAction ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                      color: !previewAction ? '#bae6fd' : '#cbd5e1',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {t.lobby.previewIdle}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewAction(true)}
                    style={{
                      padding: isTouch ? '0.45rem 0.7rem' : '0.26rem 0.56rem',
                      minHeight: isTouch ? '36px' : undefined,
                      borderRadius: '8px',
                      border: previewAction
                        ? '1px solid rgba(251, 191, 36, 0.75)'
                        : '1px solid rgba(148, 163, 184, 0.22)',
                      background: previewAction ? 'rgba(251, 191, 36, 0.22)' : 'rgba(255, 255, 255, 0.05)',
                      color: previewAction ? '#fde68a' : '#cbd5e1',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.28rem',
                    }}
                  >
                    <Play size={11} />
                    {t.lobby.previewAction}
                  </button>

                  {isInRoom && onSwitchCharacterOnly && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSwitchCharacterOnly(selectedCharId);
                        onClose();
                      }}
                      style={{
                        marginLeft: 'auto',
                        padding: isTouch ? '0.45rem 0.75rem' : '0.28rem 0.65rem',
                        minHeight: isTouch ? '36px' : undefined,
                        borderRadius: '8px',
                        border: '1px solid rgba(52, 211, 153, 0.65)',
                        background: 'rgba(16, 185, 129, 0.24)',
                        color: '#a7f3d0',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {t.hud.switchSpirit}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Room Mode Tabs */}
            <div
              style={{
                borderRadius: '16px',
                background: 'rgba(15, 23, 42, 0.62)',
                border: '1px solid rgba(148, 163, 184, 0.18)',
                padding: '0.85rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
              }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
                <button
                  type="button"
                  onClick={() => setActiveTab('public')}
                  style={{
                    padding: '0.48rem 0.65rem',
                    borderRadius: '10px',
                    border:
                      activeTab === 'public'
                        ? '1px solid rgba(56, 189, 248, 0.65)'
                        : '1px solid rgba(148, 163, 184, 0.16)',
                    background:
                      activeTab === 'public'
                        ? 'rgba(56, 189, 248, 0.2)'
                        : 'rgba(255, 255, 255, 0.03)',
                    color: activeTab === 'public' ? '#bae6fd' : '#94a3b8',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <Globe size={14} />
                  {t.lobby.tabPublic}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('private')}
                  style={{
                    padding: '0.48rem 0.65rem',
                    borderRadius: '10px',
                    border:
                      activeTab === 'private'
                        ? '1px solid rgba(192, 132, 252, 0.65)'
                        : '1px solid rgba(148, 163, 184, 0.16)',
                    background:
                      activeTab === 'private'
                        ? 'rgba(168, 85, 247, 0.2)'
                        : 'rgba(255, 255, 255, 0.03)',
                    color: activeTab === 'private' ? '#e9d5ff' : '#94a3b8',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <Lock size={14} />
                  {t.lobby.tabPrivate}
                </button>
              </div>

              {activeTab === 'public' ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#94a3b8' }}>
                      {t.lobby.activePublicRooms}
                    </span>
                    {onRefreshRooms && (
                      <button
                        type="button"
                        onClick={onRefreshRooms}
                        title="Refresh"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#7dd3fc',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '0.15rem',
                        }}
                      >
                        <RefreshCw size={13} />
                      </button>
                    )}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.4rem',
                      maxHeight: '132px',
                      overflowY: 'auto',
                    }}
                  >
                    {publicRooms.length === 0 ? (
                      <div
                        style={{
                          fontSize: '0.76rem',
                          color: '#94a3b8',
                          padding: '0.6rem 0.7rem',
                          borderRadius: '10px',
                          background: 'rgba(2, 6, 23, 0.45)',
                          border: '1px dashed rgba(148, 163, 184, 0.2)',
                        }}
                      >
                        {t.lobby.noPublicRooms}
                      </div>
                    ) : (
                      publicRooms.map((room) => (
                        <div
                          key={room.roomCode}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '0.45rem 0.65rem',
                            borderRadius: '10px',
                            background: 'rgba(2, 6, 23, 0.55)',
                            border: '1px solid rgba(148, 163, 184, 0.18)',
                          }}
                        >
                          <div>
                            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#f8fafc' }}>
                              #{room.roomCode}
                            </div>
                            <div
                              style={{
                                fontSize: '0.68rem',
                                color: '#94a3b8',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                              }}
                            >
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                                <Users size={11} />
                                {room.playerCount}/{room.maxPlayers} {t.lobby.playersOnline}
                              </span>
                              <span>• Vibe {room.vibeScore}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleJoinPublic(room.roomCode)}
                            style={{
                              padding: '0.32rem 0.72rem',
                              borderRadius: '8px',
                              border: '1px solid rgba(56, 189, 248, 0.5)',
                              background: 'rgba(56, 189, 248, 0.22)',
                              color: '#bae6fd',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            {t.lobby.enterRoom}
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <button
                    type="button"
                    data-testid="lobby-quick-join-btn"
                    onClick={() => handleJoinPublic()}
                    style={{
                      width: '100%',
                      padding: '0.66rem 0.9rem',
                      minHeight: isTouch ? '44px' : undefined,
                      borderRadius: '12px',
                      border: '1px solid rgba(56, 189, 248, 0.6)',
                      background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.85), rgba(99, 102, 241, 0.85))',
                      color: '#ffffff',
                      fontSize: '0.86rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: '0 8px 24px rgba(14, 165, 233, 0.28)',
                    }}
                  >
                    {t.lobby.joinPublicRoom}
                  </button>
                </>
              ) : (
                <form
                  onSubmit={handleJoinPrivateCode}
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}
                >
                  <label
                    htmlFor="lobby-room-code"
                    style={{ fontSize: '0.72rem', fontWeight: 600, color: '#94a3b8' }}
                  >
                    {t.lobby.roomCodeLabel}
                  </label>
                  <input
                    id="lobby-room-code"
                    type="text"
                    maxLength={16}
                    value={roomCodeInput}
                    placeholder={t.lobby.roomCodePlaceholder}
                    onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      padding: isTouch ? '0.62rem 0.75rem' : '0.56rem 0.75rem',
                      minHeight: isTouch ? '44px' : undefined,
                      borderRadius: '10px',
                      border: '1px solid rgba(192, 132, 252, 0.35)',
                      background: 'rgba(2, 6, 23, 0.72)',
                      color: '#f8fafc',
                      fontSize: isTouch ? '16px' : '0.88rem',
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      outline: 'none',
                    }}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                    <button
                      type="submit"
                      style={{
                        padding: '0.58rem 0.7rem',
                        minHeight: isTouch ? '44px' : undefined,
                        borderRadius: '10px',
                        border: '1px solid rgba(192, 132, 252, 0.6)',
                        background: 'rgba(168, 85, 247, 0.3)',
                        color: '#f3e8ff',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <KeyRound size={14} />
                      {t.lobby.joinByCode}
                    </button>
                    <button
                      type="button"
                      onClick={handleCreatePrivate}
                      style={{
                        padding: '0.58rem 0.7rem',
                        minHeight: isTouch ? '44px' : undefined,
                        borderRadius: '10px',
                        border: '1px solid rgba(52, 211, 153, 0.55)',
                        background: 'rgba(16, 185, 129, 0.24)',
                        color: '#d1fae5',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <Plus size={14} />
                      {t.lobby.createNewRoom}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Community Rules Consent / Verified Review Link */}
            {!rulesAccepted ? (
              <div
                data-testid="lobby-rules-consent-box"
                style={{
                  borderRadius: '14px',
                  background: 'rgba(12, 14, 18, 0.66)',
                  backdropFilter: 'blur(20px) saturate(140%)',
                  border: rulesWarning
                    ? '1px solid rgba(248, 113, 113, 0.55)'
                    : '1px solid rgba(255, 255, 255, 0.09)',
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.07)',
                  padding: '0.72rem 0.85rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.48rem',
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.55rem',
                    cursor: 'pointer',
                    fontSize: '0.76rem',
                    color: '#f3f4f6',
                    lineHeight: 1.45,
                    userSelect: 'none',
                  }}
                >
                  <input
                    type="checkbox"
                    data-testid="lobby-rules-checkbox"
                    checked={lobbyRulesChecked}
                    onChange={(e) => {
                      setLobbyRulesChecked(e.target.checked);
                      if (e.target.checked) setRulesWarning(false);
                    }}
                    style={{
                      marginTop: '0.15rem',
                      width: isTouch ? '20px' : '15px',
                      height: isTouch ? '20px' : '15px',
                      accentColor: '#93c5fd',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  />
                  <span>
                    {locale === 'vi'
                      ? 'Tôi đã đọc và đồng ý với Quy tắc Cộng đồng & Điều khoản Sử dụng'
                      : 'I have read and agree to the Community Rules & Terms of Use'}
                  </span>
                </label>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    paddingLeft: '1.45rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="button"
                    data-testid="lobby-view-rules-btn"
                    onClick={() => {
                      setPendingJoinPayload(null);
                      setRulesModalMode('gate');
                      setRulesModalOpen(true);
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      color: '#93c5fd',
                      fontSize: '0.74rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.32rem',
                      textDecoration: 'underline',
                      textUnderlineOffset: '3px',
                    }}
                  >
                    <ShieldCheck size={14} />
                    <span>
                      {locale === 'vi' ? 'Xem Quy tắc & Điều khoản' : 'View Rules & Terms'}
                    </span>
                  </button>

                  {rulesWarning && (
                    <span style={{ fontSize: '0.71rem', color: '#fca5a5' }}>
                      {locale === 'vi'
                        ? 'Cần đồng ý trước khi vào phòng'
                        : 'Acceptance required before joining'}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                <button
                  type="button"
                  data-testid="lobby-verified-rules-btn"
                  onClick={() => {
                    setPendingJoinPayload(null);
                    setRulesModalMode('view');
                    setRulesModalOpen(true);
                  }}
                  style={{
                    padding: '0.36rem 0.68rem',
                    borderRadius: '999px',
                    border: '1px solid rgba(255, 255, 255, 0.09)',
                    background: 'rgba(12, 14, 18, 0.66)',
                    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.07)',
                    color: '#9ca3af',
                    fontSize: '0.73rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.38rem',
                  }}
                >
                  <ShieldCheck size={14} style={{ color: '#9ca3af' }} />
                  <span>{locale === 'vi' ? 'Quy tắc cộng đồng' : 'Community Rules'}</span>
                  <CheckCircle2 size={13} style={{ color: '#93c5fd' }} />
                </button>
              </div>
            )}
          </div>

          {/* Right Column: 58-Character Pixel Grid + Search + Category Filter */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.62rem', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.45rem' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#e2e8f0' }}>
                {t.lobby.chooseSpirit} ({filteredCharacters.length})
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                {CATEGORIES.map((cat) => {
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      style={{
                        padding: isTouch ? '0.42rem 0.65rem' : '0.26rem 0.55rem',
                        minHeight: isTouch ? '36px' : undefined,
                        borderRadius: '999px',
                        border: active
                          ? '1px solid rgba(56, 189, 248, 0.65)'
                          : '1px solid rgba(148, 163, 184, 0.2)',
                        background: active ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 255, 255, 0.04)',
                        color: active ? '#bae6fd' : '#94a3b8',
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {t.lobby.categories[cat]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: isTouch ? '0.48rem 0.72rem' : '0.36rem 0.62rem',
                minHeight: isTouch ? '44px' : undefined,
                boxSizing: 'border-box',
                borderRadius: '10px',
                background: 'rgba(2, 6, 23, 0.65)',
                border: '1px solid rgba(148, 163, 184, 0.22)',
              }}
            >
              <Search size={13} color="#7dd3fc" />
              <input
                type="text"
                data-testid="lobby-spirit-search"
                value={spiritQuery}
                onChange={(e) => setSpiritQuery(e.target.value)}
                placeholder={t.discovery.searchPlaceholder}
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#f8fafc',
                  fontSize: isTouch ? '16px' : '0.76rem',
                }}
              />
              {spiritQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSpiritQuery('')}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    padding: isTouch ? '0.35rem' : 0,
                    display: 'inline-flex',
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  width < 360 ? 'repeat(2, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))',
                gap: '0.52rem',
                maxHeight: isStacked ? 'none' : isMobileLandscape ? '240px' : '480px',
                overflowY: isStacked ? 'visible' : 'auto',
                WebkitOverflowScrolling: 'touch',
                paddingRight: isStacked ? 0 : '0.25rem',
                alignContent: 'start',
              }}
            >
              {filteredCharacters.length === 0 ? (
                <div
                  style={{
                    gridColumn: '1 / -1',
                    padding: '2rem 1rem',
                    textAlign: 'center',
                    color: '#94a3b8',
                    fontSize: '0.78rem',
                  }}
                >
                  {t.discovery.emptyState}
                </div>
              ) : null}
              {filteredCharacters.map((charSpec) => {
                const selected = charSpec.id === selectedCharId;
                const charInfo = t.characters[charSpec.id];
                const thumb = gridThumbnails.get(charSpec.id) ?? '';
                return (
                  <button
                    key={charSpec.id}
                    type="button"
                    data-testid={`spirit-card-${charSpec.id}`}
                    onClick={() => setSelectedCharId(charSpec.id)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.32rem',
                      padding: '0.55rem 0.4rem',
                      borderRadius: '13px',
                      border: selected
                        ? `1.5px solid ${charSpec.accentColor}`
                        : '1px solid rgba(148, 163, 184, 0.16)',
                      background: selected
                        ? `linear-gradient(160deg, ${charSpec.accentColor}26, rgba(15, 23, 42, 0.85))`
                        : 'rgba(15, 23, 42, 0.55)',
                      color: '#f8fafc',
                      cursor: 'pointer',
                      textAlign: 'center',
                      boxShadow: selected ? `0 0 18px ${charSpec.accentColor}33` : 'none',
                      transition: 'transform 120ms ease, border-color 120ms ease',
                    }}
                  >
                    <img
                      src={thumb}
                      alt={charInfo.name}
                      width={42}
                      height={42}
                      style={{
                        width: '42px',
                        height: '42px',
                        imageRendering: 'pixelated',
                        objectFit: 'contain',
                      }}
                    />
                    <div
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        color: selected ? '#ffffff' : '#e2e8f0',
                        lineHeight: 1.2,
                      }}
                    >
                      {charInfo.name}
                    </div>
                    <div
                      style={{
                        fontSize: '0.64rem',
                        color: '#94a3b8',
                        lineHeight: 1.15,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        maxWidth: '100%',
                      }}
                    >
                      {charInfo.actionName}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>

      <CommunityRulesModal
        isOpen={rulesModalOpen}
        mode={rulesModalMode}
        locale={locale}
        onAccept={() => {
          setRulesAccepted(true);
          setLobbyRulesChecked(true);
          setRulesWarning(false);
          setRulesModalOpen(false);
          const pending = pendingJoinPayload;
          setPendingJoinPayload(null);
          if (pending) {
            onJoinRoom(pending);
          }
        }}
        onClose={() => {
          setRulesModalOpen(false);
          setPendingJoinPayload(null);
        }}
      />
    </>
  );
};
