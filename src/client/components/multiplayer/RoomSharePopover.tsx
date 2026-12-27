import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, QrCode, Share2, X } from 'lucide-react';
import { GLASS_POPOVER_STYLE, preventSpaceClick } from './roomHudPrimitives';

export function buildRoomShareUrl(origin: string, spaceSlug: string, roomCode: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}/space/${encodeURIComponent(spaceSlug)}?room=${encodeURIComponent(roomCode)}`;
}

export interface RoomShareButtonProps {
  isOpen: boolean;
  isTouch: boolean;
  isMobilePortrait: boolean;
  locale: 'vi' | 'en';
  onToggle: () => void;
}

export const RoomShareButton: React.FC<RoomShareButtonProps> = ({
  isOpen,
  isTouch,
  isMobilePortrait,
  locale,
  onToggle,
}) => {
  const label = locale === 'vi' ? 'Chia sẻ' : 'Share';
  return (
    <button
      type="button"
      data-testid="copy-room-link-btn"
      className="spirit-hud-btn"
      aria-expanded={isOpen}
      title={locale === 'vi' ? 'Chia sẻ link & mã QR phòng' : 'Share room link & QR code'}
      aria-label={locale === 'vi' ? 'Chia sẻ link & mã QR phòng' : 'Share room link & QR code'}
      onKeyDown={preventSpaceClick}
      onClick={(e) => {
        e.currentTarget.blur();
        onToggle();
      }}
      style={{
        height: isTouch ? '34px' : '26px',
        padding: isMobilePortrait ? '0 7px' : '0 8px',
        borderRadius: '999px',
        border: isOpen
          ? '1px solid rgba(56, 189, 248, 0.45)'
          : '1px solid rgba(255, 255, 255, 0.08)',
        background: isOpen ? 'rgba(56, 189, 248, 0.18)' : 'rgba(255, 255, 255, 0.05)',
        color: isOpen ? '#bae6fd' : '#d1d5db',
        fontSize: '0.72rem',
        fontWeight: 600,
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        flexShrink: 0,
        whiteSpace: 'nowrap',
      }}
    >
      <QrCode size={12} color={isOpen ? '#38bdf8' : '#9ca3af'} style={{ flexShrink: 0 }} />
      {!isMobilePortrait && <span>{label}</span>}
    </button>
  );
};

export interface RoomSharePopoverProps {
  open: boolean;
  locale: 'vi' | 'en';
  spaceSlug: string;
  roomCode: string;
  onClose: () => void;
}

export const RoomSharePopover: React.FC<RoomSharePopoverProps> = ({
  open,
  locale,
  spaceSlug,
  roomCode,
  onClose,
}) => {
  const isVi = locale === 'vi';
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const shareUrl =
    typeof window !== 'undefined'
      ? buildRoomShareUrl(window.location.origin, spaceSlug, roomCode)
      : '';

  useEffect(() => {
    if (!open || !shareUrl) {
      return;
    }
    let cancelled = false;
    setQrDataUrl(null);
    import('qrcode')
      .then((mod) =>
        mod.toDataURL(shareUrl, {
          width: 440,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: { dark: '#0f172a', light: '#ffffff' },
        })
      )
      .then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [open, shareUrl]);

  if (!open) return null;

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopyLink = () => {
    try {
      navigator.clipboard?.writeText(shareUrl).catch(() => {});
    } catch {}
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleCopyCode = () => {
    try {
      navigator.clipboard?.writeText(roomCode).catch(() => {});
    } catch {}
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleNativeShare = () => {
    if (!canNativeShare) {
      handleCopyLink();
      return;
    }
    navigator
      .share({
        title: `Dreamerize #${roomCode}`,
        url: shareUrl,
      })
      .catch(() => {});
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const img = new Image();
    img.onload = () => {
      const cardW = 520;
      const cardH = 600;
      const canvas = document.createElement('canvas');
      canvas.width = cardW;
      canvas.height = cardH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cardW, cardH);

      ctx.drawImage(img, 40, 36, 440, 440);

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 28px Inter, system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Dreamerize  #${roomCode}`, cardW / 2, 522);

      ctx.fillStyle = '#64748b';
      ctx.font = '500 18px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(
        isVi ? 'Quét mã để tham gia phòng' : 'Scan to join this room',
        cardW / 2,
        558
      );

      const link = document.createElement('a');
      link.download = `dreamerize-room-${roomCode}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = qrDataUrl;
  };

  return (
    <div
      data-testid="room-share-popover"
      data-hud-chrome="true"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        top: 'calc(max(10px, env(safe-area-inset-top)) + 52px)',
        right: 'max(10px, env(safe-area-inset-right))',
        width: 'min(292px, calc(100vw - 20px))',
        zIndex: 58,
        pointerEvents: 'auto',
        borderRadius: '16px',
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        ...GLASS_POPOVER_STYLE,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
          <QrCode size={14} color="#38bdf8" />
          <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#f3f4f6' }}>
            {isVi ? 'Chia sẻ phòng' : 'Share Room'}
          </span>
          <span
            style={{
              padding: '2px 6px',
              borderRadius: '999px',
              background: 'rgba(52, 211, 153, 0.14)',
              color: '#6ee7b7',
              fontSize: '0.68rem',
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            #{roomCode}
          </span>
        </div>
        <button
          type="button"
          className="spirit-hud-btn"
          aria-label={isVi ? 'Đóng bảng chia sẻ' : 'Close share dialog'}
          onClick={onClose}
          style={{
            width: '26px',
            height: '26px',
            borderRadius: '8px',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'rgba(255, 255, 255, 0.05)',
            color: '#9ca3af',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={13} />
        </button>
      </div>

      {/* QR frame */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '8px',
          padding: '12px',
          borderRadius: '14px',
          background: 'rgba(255, 255, 255, 0.04)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div
          style={{
            width: '184px',
            height: '184px',
            borderRadius: '12px',
            background: '#ffffff',
            padding: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
          }}
        >
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={isVi ? `Mã QR phòng ${roomCode}` : `QR code for room ${roomCode}`}
              style={{ width: '100%', height: '100%', display: 'block', borderRadius: '6px' }}
            />
          ) : (
            <span style={{ fontSize: '0.72rem', color: '#475569' }}>
              {isVi ? 'Đang tạo mã QR...' : 'Generating QR...'}
            </span>
          )}
        </div>
        <span style={{ fontSize: '0.7rem', color: '#9ca3af' }}>
          {isVi ? 'Quét mã để vào phòng ngay' : 'Scan to join this room'}
        </span>
      </div>

      {/* Link copy bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <input
          type="text"
          readOnly
          value={shareUrl}
          aria-label={isVi ? 'Đường dẫn phòng' : 'Room invite link'}
          onFocus={(e) => e.currentTarget.select()}
          style={{
            flex: 1,
            minWidth: 0,
            height: '32px',
            padding: '0 8px',
            borderRadius: '9px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            background: 'rgba(0, 0, 0, 0.28)',
            color: '#d1d5db',
            fontSize: '0.7rem',
            outline: 'none',
          }}
        />
        <button
          type="button"
          data-testid="room-share-copy-link"
          className="spirit-hud-btn"
          onClick={handleCopyLink}
          style={{
            height: '32px',
            padding: '0 10px',
            borderRadius: '9px',
            border: '1px solid rgba(56, 189, 248, 0.35)',
            background: copiedLink ? 'rgba(52, 211, 153, 0.2)' : 'rgba(56, 189, 248, 0.16)',
            color: copiedLink ? '#a7f3d0' : '#bae6fd',
            fontSize: '0.71rem',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          {copiedLink ? <Check size={12} /> : <Copy size={12} />}
          <span>{copiedLink ? (isVi ? 'Đã chép' : 'Copied') : isVi ? 'Chép link' : 'Copy'}</span>
        </button>
      </div>

      {/* Action buttons */}
      <div style={{ display: 'flex', gap: '6px' }}>
        <button
          type="button"
          data-testid="room-share-download-qr"
          className="spirit-hud-btn"
          disabled={!qrDataUrl}
          onClick={handleDownloadQr}
          style={{
            flex: 1,
            height: '32px',
            padding: '0 8px',
            borderRadius: '9px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            background: 'rgba(255, 255, 255, 0.06)',
            color: qrDataUrl ? '#e5e7eb' : '#6b7280',
            fontSize: '0.71rem',
            fontWeight: 600,
            cursor: qrDataUrl ? 'pointer' : 'not-allowed',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '5px',
          }}
        >
          <Download size={12} />
          <span>{isVi ? 'Tải QR' : 'Save QR'}</span>
        </button>

        <button
          type="button"
          className="spirit-hud-btn"
          onClick={handleCopyCode}
          style={{
            flex: 1,
            height: '32px',
            padding: '0 8px',
            borderRadius: '9px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            background: copiedCode ? 'rgba(52, 211, 153, 0.16)' : 'rgba(255, 255, 255, 0.06)',
            color: copiedCode ? '#a7f3d0' : '#e5e7eb',
            fontSize: '0.71rem',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '5px',
          }}
        >
          {copiedCode ? <Check size={12} /> : <Copy size={12} />}
          <span>{copiedCode ? (isVi ? 'Đã chép' : 'Copied') : isVi ? 'Mã phòng' : 'Code'}</span>
        </button>

        {canNativeShare && (
          <button
            type="button"
            className="spirit-hud-btn"
            aria-label={isVi ? 'Chia sẻ nhanh' : 'Native share'}
            onClick={handleNativeShare}
            style={{
              width: '34px',
              height: '32px',
              borderRadius: '9px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              background: 'rgba(255, 255, 255, 0.06)',
              color: '#e5e7eb',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Share2 size={13} />
          </button>
        )}
      </div>
    </div>
  );
};
