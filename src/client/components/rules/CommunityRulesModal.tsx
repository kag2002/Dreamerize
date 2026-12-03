import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Eye,
  Gavel,
  Globe,
  HeartHandshake,
  MessageSquare,
  Scale,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  UserCheck,
  X,
} from 'lucide-react';
import {
  acceptCommunityRules,
  COMMUNITY_RULES_CONTENT,
  CommunityRulesLocale,
  CommunityRulesTab,
  hasAcceptedCommunityRules,
} from '../../../shared/data/communityRules';

export interface CommunityRulesModalProps {
  isOpen: boolean;
  mode: 'gate' | 'view';
  locale?: 'vi' | 'en';
  targetSpaceName?: string;
  onAccept?: () => void;
  onClose: () => void;
}

const RULE_ICONS: Record<string, React.ReactNode> = {
  'respect-serenity': <HeartHandshake size={15} strokeWidth={1.85} />,
  'safe-communication': <MessageSquare size={15} strokeWidth={1.85} />,
  'mindful-interaction': <Sparkles size={15} strokeWidth={1.85} />,
  'creative-copyright': <UploadCloud size={15} strokeWidth={1.85} />,
  'accounts-guests': <UserCheck size={15} strokeWidth={1.85} />,
  'data-privacy': <Database size={15} strokeWidth={1.85} />,
  'visual-audio-comfort': <Eye size={15} strokeWidth={1.85} />,
  'enforcement-updates': <Gavel size={15} strokeWidth={1.85} />,
};

const MODAL_SURFACE_STYLE: React.CSSProperties = {
  background: 'rgba(14, 16, 22, 0.88)',
  backdropFilter: 'blur(20px) saturate(140%)',
  WebkitBackdropFilter: 'blur(20px) saturate(140%)',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  boxShadow: '0 12px 36px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.07)',
};

const PILL_SURFACE_STYLE: React.CSSProperties = {
  background: 'rgba(12, 14, 18, 0.66)',
  backdropFilter: 'blur(20px) saturate(140%)',
  WebkitBackdropFilter: 'blur(20px) saturate(140%)',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.07)',
};

export const CommunityRulesModal: React.FC<CommunityRulesModalProps> = ({
  isOpen,
  mode,
  locale,
  targetSpaceName,
  onAccept,
  onClose,
}) => {
  const [activeLocale, setActiveLocale] = useState<CommunityRulesLocale>(locale ?? 'vi');
  const [activeTab, setActiveTab] = useState<CommunityRulesTab>('guidelines');
  const [agreed, setAgreed] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setActiveLocale(locale ?? 'vi');
      setActiveTab('guidelines');
      setAgreed(false);
    }
  }, [isOpen, locale]);

  if (!isOpen) return null;

  const content = COMMUNITY_RULES_CONTENT[activeLocale];
  const currentTab = content.tabs[activeTab];
  const alreadyAccepted = hasAcceptedCommunityRules();

  const handleConfirmAccept = () => {
    if (!agreed) return;
    acceptCommunityRules(activeLocale);
    onAccept?.();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="community-rules-modal-title"
      data-testid="community-rules-modal"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 140,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        background: 'rgba(6, 8, 12, 0.72)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          ...MODAL_SURFACE_STYLE,
          width: '100%',
          maxWidth: '680px',
          maxHeight: '88vh',
          borderRadius: '20px',
          color: '#f3f4f6',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '1.15rem 1.35rem 1rem',
            borderBottom: '1px solid rgba(255, 255, 255, 0.09)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.8rem', minWidth: 0 }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                flexShrink: 0,
                borderRadius: '11px',
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.07)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#f3f4f6',
              }}
            >
              <ShieldCheck size={16} strokeWidth={1.9} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <h2
                  id="community-rules-modal-title"
                  style={{
                    margin: 0,
                    fontSize: '1.08rem',
                    fontWeight: 650,
                    letterSpacing: '-0.015em',
                    color: '#f3f4f6',
                  }}
                >
                  {content.modalTitle}
                </h2>
                <span
                  style={{
                    padding: '0.16rem 0.5rem',
                    borderRadius: '999px',
                    background: 'rgba(255, 255, 255, 0.06)',
                    border: '1px solid rgba(255, 255, 255, 0.09)',
                    color: '#9ca3af',
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    letterSpacing: '0.02em',
                  }}
                >
                  {content.versionBadge}
                </span>
              </div>
              <p
                style={{
                  margin: '0.28rem 0 0',
                  fontSize: '0.81rem',
                  color: '#9ca3af',
                  lineHeight: 1.45,
                }}
              >
                {mode === 'gate' && targetSpaceName ? (
                  <>
                    <span style={{ color: '#e5e7eb', fontWeight: 500 }}>
                      {content.gateContextPrefix} {targetSpaceName}
                    </span>
                    {' — '}
                    {content.modalSubtitle}
                  </>
                ) : (
                  content.modalSubtitle
                )}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
            {/* VI / EN Segmented Locale Toggle */}
            <div
              role="group"
              aria-label="Language"
              style={{
                ...PILL_SURFACE_STYLE,
                display: 'inline-flex',
                alignItems: 'center',
                padding: '3px',
                borderRadius: '10px',
                gap: '2px',
              }}
            >
              <Globe size={14} style={{ color: '#6b7280', margin: '0 4px 0 5px' }} />
              {(['vi', 'en'] as const).map((loc) => {
                const isSelected = activeLocale === loc;
                return (
                  <button
                    key={loc}
                    type="button"
                    data-testid={`community-rules-locale-${loc}`}
                    onClick={() => setActiveLocale(loc)}
                    style={{
                      padding: '0.24rem 0.52rem',
                      borderRadius: '7px',
                      border: 'none',
                      background: isSelected ? 'rgba(255, 255, 255, 0.14)' : 'transparent',
                      color: isSelected ? '#f3f4f6' : '#9ca3af',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      letterSpacing: '0.04em',
                      cursor: 'pointer',
                      transition: 'background 140ms ease, color 140ms ease',
                    }}
                  >
                    {loc.toUpperCase()}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="community-rules-close-btn"
              aria-label={content.closeBtn}
              onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '10px',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                background: 'rgba(255, 255, 255, 0.04)',
                color: '#9ca3af',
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

        {/* Tab Bar */}
        <div
          style={{
            padding: '0.75rem 1.35rem 0',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <div
            role="tablist"
            style={{
              ...PILL_SURFACE_STYLE,
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              width: '100%',
              padding: '4px',
              borderRadius: '12px',
              gap: '4px',
            }}
          >
            {(
              [
                { id: 'guidelines' as const, icon: <ShieldCheck size={15} strokeWidth={1.85} /> },
                { id: 'terms' as const, icon: <Scale size={15} strokeWidth={1.85} /> },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`community-rules-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    padding: '0.52rem 0.85rem',
                    borderRadius: '9px',
                    border: selected
                      ? '1px solid rgba(255, 255, 255, 0.12)'
                      : '1px solid transparent',
                    background: selected ? 'rgba(255, 255, 255, 0.14)' : 'transparent',
                    color: selected ? '#f3f4f6' : '#9ca3af',
                    fontSize: '0.82rem',
                    fontWeight: selected ? 600 : 500,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.48rem',
                    transition: 'background 140ms ease, color 140ms ease',
                  }}
                >
                  {selected && (
                    <span
                      style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '999px',
                        background: '#93c5fd',
                        flexShrink: 0,
                      }}
                    />
                  )}
                  {tab.icon}
                  <span>{content.tabs[tab.id].label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Reading Area */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '0.9rem 1.35rem 1.1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.72rem',
          }}
        >
          <p
            style={{
              margin: '0 0 0.15rem',
              fontSize: '0.82rem',
              color: '#9ca3af',
              lineHeight: 1.55,
            }}
          >
            {currentTab.intro}
          </p>

          {currentTab.items.map((item) => (
            <div
              key={item.id}
              style={{
                borderRadius: '14px',
                background: 'rgba(12, 14, 18, 0.66)',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.05)',
                padding: '0.88rem 1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      color: '#6b7280',
                      fontVariantNumeric: 'tabular-nums',
                      letterSpacing: '0.04em',
                    }}
                  >
                    {item.number}
                  </span>
                  <span
                    style={{
                      color: '#d1d5db',
                      display: 'inline-flex',
                      alignItems: 'center',
                    }}
                  >
                    {RULE_ICONS[item.id] ?? <ShieldCheck size={15} />}
                  </span>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: '0.9rem',
                      fontWeight: 600,
                      color: '#f3f4f6',
                      letterSpacing: '-0.01em',
                    }}
                  >
                    {item.title}
                  </h3>
                </div>

                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 500,
                    color: '#6b7280',
                    padding: '0.14rem 0.48rem',
                    borderRadius: '999px',
                    border: '1px solid rgba(255, 255, 255, 0.07)',
                    background: 'rgba(255, 255, 255, 0.03)',
                  }}
                >
                  {item.referenceTag}
                </span>
              </div>

              <p
                style={{
                  margin: 0,
                  fontSize: '0.8rem',
                  color: '#d1d5db',
                  lineHeight: 1.5,
                }}
              >
                {item.summary}
              </p>

              <ul
                style={{
                  margin: '0.1rem 0 0',
                  paddingLeft: '1.1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.26rem',
                }}
              >
                {item.points.map((point) => (
                  <li
                    key={point}
                    style={{
                      fontSize: '0.78rem',
                      color: '#9ca3af',
                      lineHeight: 1.48,
                    }}
                  >
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div
            style={{
              marginTop: '0.15rem',
              padding: '0.55rem 0.75rem',
              borderRadius: '10px',
              background: 'rgba(255, 255, 255, 0.025)',
              border: '1px solid rgba(255, 255, 255, 0.06)',
              fontSize: '0.72rem',
              color: '#6b7280',
              lineHeight: 1.45,
            }}
          >
            {content.standardsFootnote}
          </div>
        </div>

        {/* Footer / Consent Action Bar */}
        <div
          style={{
            padding: '0.95rem 1.35rem 1.1rem',
            borderTop: '1px solid rgba(255, 255, 255, 0.09)',
            background: 'rgba(12, 14, 18, 0.66)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
          }}
        >
          {mode === 'gate' ? (
            <>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.62rem',
                  cursor: 'pointer',
                  userSelect: 'none',
                  fontSize: '0.82rem',
                  color: '#e5e7eb',
                  lineHeight: 1.45,
                }}
              >
                <input
                  type="checkbox"
                  data-testid="community-rules-checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  style={{
                    marginTop: '0.16rem',
                    width: '16px',
                    height: '16px',
                    accentColor: '#93c5fd',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                />
                <span>{content.checkboxLabel}</span>
              </label>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: '0.6rem',
                  flexWrap: 'wrap',
                }}
              >
                <button
                  type="button"
                  onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
                  style={{
                    padding: '0.54rem 0.95rem',
                    borderRadius: '10px',
                    border: '1px solid rgba(255, 255, 255, 0.09)',
                    background: 'rgba(255, 255, 255, 0.04)',
                    color: '#9ca3af',
                    fontSize: '0.82rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  {content.cancelBtn}
                </button>
                <button
                  type="button"
                  data-testid="community-rules-accept-btn"
                  disabled={!agreed}
                  onClick={handleConfirmAccept}
                  style={{
                    padding: '0.56rem 1.15rem',
                    borderRadius: '10px',
                    border: agreed
                      ? '1px solid rgba(255, 255, 255, 0.22)'
                      : '1px solid rgba(255, 255, 255, 0.06)',
                    background: agreed
                      ? 'rgba(255, 255, 255, 0.16)'
                      : 'rgba(255, 255, 255, 0.04)',
                    color: agreed ? '#f3f4f6' : '#6b7280',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    cursor: agreed ? 'pointer' : 'not-allowed',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    boxShadow: agreed ? 'inset 0 1px 0 rgba(255, 255, 255, 0.14)' : 'none',
                    transition: 'background 140ms ease, color 140ms ease, border-color 140ms ease',
                  }}
                >
                  <span>{content.acceptAndEnterBtn}</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </>
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.42rem', fontSize: '0.76rem', color: '#9ca3af' }}>
                {alreadyAccepted ? (
                  <>
                    <CheckCircle2 size={15} style={{ color: '#93c5fd' }} />
                    <span>{content.acceptedBadge}</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={15} style={{ color: '#6b7280' }} />
                    <span>{content.versionBadge}</span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
                style={{
                  padding: '0.52rem 1.05rem',
                  borderRadius: '10px',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  background: 'rgba(255, 255, 255, 0.14)',
                  color: '#f3f4f6',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
                }}
              >
                {content.closeBtn}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
