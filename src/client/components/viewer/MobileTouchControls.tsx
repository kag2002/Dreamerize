import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Feather, Sparkles, Wind } from 'lucide-react';
import type { CameraMode } from '../../../shared/types/space';
import { useViewportProfile } from '../../hooks/useViewportProfile';
import {
  HUD_COLORS,
  HUD_FONT_FAMILY,
  HUD_GLASS_PILL_STYLE,
  HUD_SAFE_AREAS,
  useViewerHudStyles,
} from './viewerHudTokens';

export interface MobileTouchControlsProps {
  cameraMode: CameraMode;
  inSpiritRoom: boolean;
  isFlying: boolean;
  locale: 'vi' | 'en';
  bottomOffsetPx?: number;
  onMoveVector: (right: number, forward: number, sprint: boolean) => void;
  onVerticalHold: (dir: -1 | 0 | 1) => void;
  onJumpOrFlyTap?: () => void;
  onToggleFlight?: () => void;
  onAvatarAction?: () => void;
  onSprintToggle?: (sprinting: boolean) => void;
}

export interface JoystickComputation {
  right: number;
  forward: number;
  sprint: boolean;
  knobX: number;
  knobY: number;
  normalizedDistance: number;
}

const DEADZONE_RATIO = 0.12;
const SPRINT_THRESHOLD_RATIO = 0.85;

/**
 * Computes normalized movement vector, clamped knob offset, and outer-ring sprint state
 * from raw pointer displacement relative to joystick center.
 */
export function computeJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number
): JoystickComputation {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(maxRadius) || maxRadius <= 0) {
    return { right: 0, forward: 0, sprint: false, knobX: 0, knobY: 0, normalizedDistance: 0 };
  }

  const rawDist = Math.hypot(dx, dy);
  if (rawDist <= 1e-4) {
    return { right: 0, forward: 0, sprint: false, knobX: 0, knobY: 0, normalizedDistance: 0 };
  }

  const clampedDist = Math.min(rawDist, maxRadius);
  const ux = dx / rawDist;
  const uy = dy / rawDist;
  const knobX = ux * clampedDist;
  const knobY = uy * clampedDist;
  const normalizedDistance = Math.min(1, rawDist / maxRadius);

  if (normalizedDistance <= DEADZONE_RATIO) {
    return { right: 0, forward: 0, sprint: false, knobX, knobY, normalizedDistance };
  }

  const rescaled = Math.min(
    1,
    (normalizedDistance - DEADZONE_RATIO) / (1 - DEADZONE_RATIO)
  );
  const sprint = normalizedDistance > SPRINT_THRESHOLD_RATIO;

  return {
    right: ux * rescaled,
    forward: -uy * rescaled,
    sprint,
    knobX,
    knobY,
    normalizedDistance,
  };
}

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = ({
  cameraMode,
  inSpiritRoom,
  isFlying,
  locale,
  bottomOffsetPx = 76,
  onMoveVector,
  onVerticalHold,
  onJumpOrFlyTap,
  onToggleFlight,
  onAvatarAction,
  onSprintToggle,
}) => {
  useViewerHudStyles();
  const viewport = useViewportProfile();

  const joystickSize = viewport.isMobileLandscape ? 96 : 112;
  const knobSize = viewport.isMobileLandscape ? 38 : 44;
  const maxRadius = Math.round(joystickSize * 0.38);

  const joystickRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const activeVerticalDirRef = useRef<-1 | 0 | 1>(0);
  const activeVerticalPointerIdRef = useRef<number | null>(null);
  const lastSprintRef = useRef<boolean>(false);
  const jumpPointerDownAtRef = useRef<number>(0);
  const flyPointerDownAtRef = useRef<number>(0);
  const actionPointerDownAtRef = useRef<number>(0);

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isJoystickActive, setIsJoystickActive] = useState(false);
  const [isSprinting, setIsSprinting] = useState(false);
  const [heldVerticalDir, setHeldVerticalDir] = useState<-1 | 0 | 1>(0);

  const showJoystick = cameraMode === 'first_person' || cameraMode === 'third_person';
  const showElevationButtons =
    cameraMode === 'first_person' ||
    cameraMode === 'auto_wander' ||
    (cameraMode === 'third_person' && isFlying);
  const showThirdPersonActions = cameraMode === 'third_person';

  const onMoveVectorRef = useRef(onMoveVector);
  onMoveVectorRef.current = onMoveVector;
  const onVerticalHoldRef = useRef(onVerticalHold);
  onVerticalHoldRef.current = onVerticalHold;
  const onSprintToggleRef = useRef(onSprintToggle);
  onSprintToggleRef.current = onSprintToggle;

  const resetJoystick = useCallback(() => {
    activePointerIdRef.current = null;
    setIsJoystickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    if (lastSprintRef.current) {
      lastSprintRef.current = false;
      onSprintToggleRef.current?.(false);
    }
    setIsSprinting(false);
    onMoveVectorRef.current(0, 0, false);
  }, []);

  const releaseVerticalHold = useCallback(() => {
    activeVerticalPointerIdRef.current = null;
    if (activeVerticalDirRef.current !== 0) {
      activeVerticalDirRef.current = 0;
      setHeldVerticalDir(0);
      onVerticalHoldRef.current(0);
    }
  }, []);

  useEffect(() => {
    if (!showJoystick) {
      resetJoystick();
    }
  }, [showJoystick, resetJoystick]);

  useEffect(() => {
    if (!showElevationButtons) {
      releaseVerticalHold();
    }
  }, [showElevationButtons, releaseVerticalHold]);

  useEffect(() => {
    return () => {
      onMoveVectorRef.current(0, 0, false);
      onVerticalHoldRef.current(0);
    };
  }, []);

  const updateJoystickFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const el = joystickRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const result = computeJoystickVector(clientX - centerX, clientY - centerY, maxRadius);
      setKnobOffset({ x: result.knobX, y: result.knobY });
      setIsSprinting(result.sprint);
      if (result.sprint !== lastSprintRef.current) {
        lastSprintRef.current = result.sprint;
        onSprintToggleRef.current?.(result.sprint);
      }
      onMoveVectorRef.current(result.right, result.forward, result.sprint);
    },
    [maxRadius]
  );

  const stopBubble = useCallback((e: React.SyntheticEvent) => {
    e.stopPropagation();
  }, []);

  const handleJoystickPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      if (activePointerIdRef.current !== null) return;
      activePointerIdRef.current = e.pointerId;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore in synthetic environments without pointer capture
      }
      setIsJoystickActive(true);
      updateJoystickFromClientPoint(e.clientX, e.clientY);
    },
    [updateJoystickFromClientPoint]
  );

  const handleJoystickPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      if (activePointerIdRef.current !== e.pointerId) return;
      updateJoystickFromClientPoint(e.clientX, e.clientY);
    },
    [updateJoystickFromClientPoint]
  );

  const handleJoystickPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      if (activePointerIdRef.current !== e.pointerId) return;
      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      resetJoystick();
    },
    [resetJoystick]
  );

  const handleVerticalPointerDown = useCallback(
    (dir: -1 | 1, e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      activeVerticalPointerIdRef.current = e.pointerId;
      activeVerticalDirRef.current = dir;
      setHeldVerticalDir(dir);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      onVerticalHold(dir);
    },
    [onVerticalHold]
  );

  const handleVerticalPointerUp = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (
        activeVerticalPointerIdRef.current !== null &&
        activeVerticalPointerIdRef.current !== e.pointerId
      ) {
        return;
      }
      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      releaseVerticalHold();
    },
    [releaseVerticalHold]
  );

  if (!viewport.isCoarsePointer || cameraMode === 'focus_window') {
    return null;
  }

  const labels =
    locale === 'vi'
      ? {
          joystick: 'Điều khiển di chuyển',
          sprint: 'Chạy nhanh',
          up: isFlying ? 'Bay lên' : 'Nâng góc nhìn lên',
          down: isFlying ? 'Hạ xuống' : 'Hạ góc nhìn xuống',
          jump: 'Nhảy (chạm 2 lần để bay)',
          fly: isFlying ? 'Hạ cánh' : 'Bay lượn',
          action: 'Hành động đặc biệt',
        }
      : {
          joystick: 'Move joystick',
          sprint: 'Sprint',
          up: isFlying ? 'Fly up' : 'Elevate up',
          down: isFlying ? 'Fly down' : 'Elevate down',
          jump: 'Jump (double-tap to fly)',
          fly: isFlying ? 'Land' : 'Toggle flight',
          action: 'Avatar action',
        };

  const bottomCss = `calc(${HUD_SAFE_AREAS.bottom} + ${Math.max(0, Math.round(bottomOffsetPx))}px)`;
  const leftCss = `max(14px, calc(${HUD_SAFE_AREAS.left} + 10px))`;
  const rightCss = `max(14px, calc(${HUD_SAFE_AREAS.right} + 10px))`;

  const actionBtnBase: React.CSSProperties = {
    ...HUD_GLASS_PILL_STYLE,
    width: viewport.isMobileLandscape ? 40 : 44,
    height: viewport.isMobileLandscape ? 40 : 44,
    borderRadius: 999,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    cursor: 'pointer',
    touchAction: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    WebkitTouchCallout: 'none',
    flexShrink: 0,
  };

  return (
    <div
      data-testid="mobile-touch-controls"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 28,
        fontFamily: HUD_FONT_FAMILY,
      }}
    >
      {/* Left Virtual Joystick */}
      {showJoystick && (
        <div
          ref={joystickRef}
          data-testid="mobile-joystick"
          role="application"
          aria-label={labels.joystick}
          onPointerDown={handleJoystickPointerDown}
          onPointerMove={handleJoystickPointerMove}
          onPointerUp={handleJoystickPointerUp}
          onPointerCancel={handleJoystickPointerUp}
          onLostPointerCapture={handleJoystickPointerUp}
          onTouchStart={stopBubble}
          onTouchMove={stopBubble}
          onTouchEnd={stopBubble}
          onTouchCancel={stopBubble}
          onClick={stopBubble}
          style={{
            ...HUD_GLASS_PILL_STYLE,
            position: 'fixed',
            left: leftCss,
            bottom: bottomCss,
            width: joystickSize,
            height: joystickSize,
            borderRadius: '999px',
            pointerEvents: 'auto',
            touchAction: 'none',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            WebkitTouchCallout: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: isJoystickActive ? 0.98 : 0.78,
            border: isSprinting
              ? '1.5px solid rgba(251, 191, 36, 0.72)'
              : isJoystickActive
                ? '1px solid rgba(255, 255, 255, 0.24)'
                : '1px solid rgba(255, 255, 255, 0.11)',
            boxShadow: isSprinting
              ? '0 0 22px rgba(251, 191, 36, 0.28), inset 0 0 14px rgba(251, 191, 36, 0.16), 0 10px 28px rgba(0, 0, 0, 0.45)'
              : HUD_GLASS_PILL_STYLE.boxShadow,
            transition: 'opacity 140ms ease, border-color 140ms ease, box-shadow 140ms ease',
          }}
        >
          {/* Outer 85% Sprint Threshold Ring */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: Math.round(joystickSize * 0.08),
              borderRadius: '999px',
              border: isSprinting
                ? '1px dashed rgba(251, 191, 36, 0.75)'
                : '1px dashed rgba(255, 255, 255, 0.12)',
              pointerEvents: 'none',
              transition: 'border-color 140ms ease',
            }}
          />

          {/* Subtle Sprint Badge when outer ring is engaged */}
          {isSprinting && (
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: -20,
                left: '50%',
                transform: 'translateX(-50%)',
                fontSize: 10,
                fontWeight: 600,
                letterSpacing: '0.04em',
                color: '#fde68a',
                background: 'rgba(12, 14, 18, 0.82)',
                border: '1px solid rgba(251, 191, 36, 0.35)',
                borderRadius: 999,
                padding: '1px 7px',
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
              }}
            >
              {labels.sprint}
            </span>
          )}

          {/* Thumb Knob */}
          <div
            data-testid="mobile-joystick-knob"
            aria-hidden="true"
            style={{
              width: knobSize,
              height: knobSize,
              borderRadius: '999px',
              transform: `translate3d(${knobOffset.x.toFixed(1)}px, ${knobOffset.y.toFixed(1)}px, 0)`,
              background: isSprinting
                ? 'radial-gradient(circle at 35% 30%, rgba(254, 240, 138, 0.92), rgba(245, 158, 11, 0.72))'
                : isJoystickActive
                  ? 'radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.92), rgba(203, 213, 225, 0.65))'
                  : 'radial-gradient(circle at 35% 30%, rgba(243, 244, 246, 0.62), rgba(148, 163, 184, 0.34))',
              border: '1px solid rgba(255, 255, 255, 0.45)',
              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.45)',
              transition: isJoystickActive ? 'none' : 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
              pointerEvents: 'none',
            }}
          />
        </div>
      )}

      {/* Right Action / Elevation Controls */}
      {(showElevationButtons || showThirdPersonActions) && (
        <div
          onTouchStart={stopBubble}
          onTouchMove={stopBubble}
          onTouchEnd={stopBubble}
          onTouchCancel={stopBubble}
          onPointerDown={stopBubble}
          onClick={stopBubble}
          style={{
            position: 'fixed',
            right: rightCss,
            bottom: bottomCss,
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: 10,
            pointerEvents: 'auto',
            touchAction: 'none',
          }}
        >
          {/* Vertical Elevation Hold Stack (FPV / Auto Wander / 3P Flying) */}
          {showElevationButtons && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <button
                type="button"
                data-testid="mobile-btn-up"
                className="hud-ctrl-btn hud-touch-btn"
                aria-label={labels.up}
                title={labels.up}
                onPointerDown={(e) => handleVerticalPointerDown(1, e)}
                onPointerUp={handleVerticalPointerUp}
                onPointerCancel={handleVerticalPointerUp}
                onLostPointerCapture={handleVerticalPointerUp}
                style={{
                  ...actionBtnBase,
                  background:
                    heldVerticalDir === 1
                      ? HUD_COLORS.controlActive
                      : HUD_GLASS_PILL_STYLE.background,
                  borderColor:
                    heldVerticalDir === 1
                      ? 'rgba(255, 255, 255, 0.34)'
                      : HUD_COLORS.hairline,
                }}
              >
                <ArrowUp size={18} strokeWidth={2.1} />
              </button>
              <button
                type="button"
                data-testid="mobile-btn-down"
                className="hud-ctrl-btn hud-touch-btn"
                aria-label={labels.down}
                title={labels.down}
                onPointerDown={(e) => handleVerticalPointerDown(-1, e)}
                onPointerUp={handleVerticalPointerUp}
                onPointerCancel={handleVerticalPointerUp}
                onLostPointerCapture={handleVerticalPointerUp}
                style={{
                  ...actionBtnBase,
                  background:
                    heldVerticalDir === -1
                      ? HUD_COLORS.controlActive
                      : HUD_GLASS_PILL_STYLE.background,
                  borderColor:
                    heldVerticalDir === -1
                      ? 'rgba(255, 255, 255, 0.34)'
                      : HUD_COLORS.hairline,
                }}
              >
                <ArrowDown size={18} strokeWidth={2.1} />
              </button>
            </div>
          )}

          {/* Third-Person Avatar Action Stack */}
          {showThirdPersonActions && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {(inSpiritRoom || onAvatarAction) && (
                <button
                  type="button"
                  data-testid="mobile-btn-action"
                  className="hud-ctrl-btn hud-touch-btn"
                  aria-label={labels.action}
                  title={labels.action}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    actionPointerDownAtRef.current = Date.now();
                    onAvatarAction?.();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (Date.now() - actionPointerDownAtRef.current < 450) {
                      actionPointerDownAtRef.current = 0;
                      return;
                    }
                    onAvatarAction?.();
                  }}
                  style={{
                    ...actionBtnBase,
                    borderColor: 'rgba(192, 132, 252, 0.38)',
                    color: '#f5d0fe',
                  }}
                >
                  <Sparkles size={18} strokeWidth={2} />
                </button>
              )}

              {onToggleFlight && (
                <button
                  type="button"
                  data-testid="mobile-btn-fly"
                  className="hud-ctrl-btn hud-touch-btn"
                  aria-label={labels.fly}
                  aria-pressed={isFlying}
                  title={labels.fly}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    flyPointerDownAtRef.current = Date.now();
                    onToggleFlight();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (Date.now() - flyPointerDownAtRef.current < 450) {
                      flyPointerDownAtRef.current = 0;
                      return;
                    }
                    onToggleFlight();
                  }}
                  style={{
                    ...actionBtnBase,
                    background: isFlying
                      ? 'rgba(56, 189, 248, 0.24)'
                      : HUD_GLASS_PILL_STYLE.background,
                    borderColor: isFlying
                      ? 'rgba(56, 189, 248, 0.55)'
                      : HUD_COLORS.hairline,
                    color: isFlying ? '#bae6fd' : HUD_COLORS.textPrimary,
                  }}
                >
                  <Feather size={18} strokeWidth={2} />
                </button>
              )}

              {onJumpOrFlyTap && (
                <button
                  type="button"
                  data-testid="mobile-btn-jump"
                  className="hud-ctrl-btn hud-touch-btn"
                  aria-label={labels.jump}
                  title={labels.jump}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    jumpPointerDownAtRef.current = Date.now();
                    onJumpOrFlyTap();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (Date.now() - jumpPointerDownAtRef.current < 450) {
                      jumpPointerDownAtRef.current = 0;
                      return;
                    }
                    onJumpOrFlyTap();
                  }}
                  style={{
                    ...actionBtnBase,
                    width: viewport.isMobileLandscape ? 44 : 50,
                    height: viewport.isMobileLandscape ? 44 : 50,
                    borderColor: 'rgba(255, 255, 255, 0.2)',
                  }}
                >
                  <Wind size={20} strokeWidth={2} />
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
