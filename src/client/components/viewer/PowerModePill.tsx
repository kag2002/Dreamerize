import React, { useEffect, useState } from 'react';
import { BatteryCharging, BatteryLow, Zap } from 'lucide-react';
import type { Locale } from '../../../shared/types/multiplayer';
import {
  BatterySnapshot,
  PowerMode,
  readStoredPowerMode,
  savePowerMode,
  watchBatteryStatus,
} from '../../scene/power/BatteryPowerManager';

export interface PowerModePillProps {
  locale: Locale;
  onModeChange: (mode: PowerMode) => void;
}

const MODE_ORDER: readonly PowerMode[] = ['performance', 'eco', 'ultra-eco'];

function getModeLabel(mode: PowerMode, locale: Locale): string {
  const isVi = locale === 'vi';
  if (mode === 'performance') return isVi ? 'Mượt 60Hz' : '60Hz Smooth';
  if (mode === 'eco') return isVi ? 'Tiết kiệm pin' : 'Eco 24Hz';
  return isVi ? 'Siêu tiết kiệm' : 'Ultra Eco';
}

/**
 * Compact 3-mode battery switcher (`performance` -> `eco` -> `ultra-eco`)
 * with automatic low-battery detection via `navigator.getBattery()`.
 */
export const PowerModePill: React.FC<PowerModePillProps> = ({ locale, onModeChange }) => {
  const [mode, setMode] = useState<PowerMode>(() => readStoredPowerMode());
  const [battery, setBattery] = useState<BatterySnapshot | null>(null);
  const [autoSwitchedNotice, setAutoSwitchedNotice] = useState(false);

  useEffect(() => {
    onModeChange(mode);
  }, [mode, onModeChange]);

  useEffect(() => {
    return watchBatteryStatus((snap) => {
      setBattery(snap);
      if (snap.isLowBattery) {
        setMode((prev) => {
          if (prev === 'performance') {
            savePowerMode('eco');
            setAutoSwitchedNotice(true);
            return 'eco';
          }
          return prev;
        });
      }
    });
  }, []);

  const cycleMode = () => {
    const nextIdx = (MODE_ORDER.indexOf(mode) + 1) % MODE_ORDER.length;
    const next = MODE_ORDER[nextIdx];
    setMode(next);
    savePowerMode(next);
    setAutoSwitchedNotice(false);
  };

  const isVi = locale === 'vi';
  const isEco = mode !== 'performance';

  return (
    <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2">
      {autoSwitchedNotice && (
        <span className="rounded-full border border-amber-300/30 bg-slate-950/85 px-3 py-1 text-[11px] text-amber-100 shadow-lg backdrop-blur-md">
          {isVi ? 'Pin yếu (<25%): đã tự bật Tiết kiệm pin' : 'Low battery (<25%): switched to Eco mode'}
        </span>
      )}
      <button
        type="button"
        onClick={cycleMode}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur-md transition ${
          isEco
            ? 'border-emerald-300/40 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
            : 'border-white/15 bg-slate-950/75 text-white/85 hover:bg-white/10'
        }`}
        title={
          isVi
            ? 'Đổi chế độ pin: Mượt 60Hz / Tiết kiệm pin (24Hz, DPR 1.0, shadow tĩnh) / Siêu tiết kiệm (15Hz)'
            : 'Switch power mode: 60Hz Smooth / Eco (24Hz, DPR 1.0, static shadows) / Ultra Eco (15Hz)'
        }
      >
        {battery?.isLowBattery ? (
          <BatteryLow className="h-3.5 w-3.5 text-amber-300" />
        ) : isEco ? (
          <BatteryCharging className="h-3.5 w-3.5 text-emerald-300" />
        ) : (
          <Zap className="h-3.5 w-3.5 text-sky-300" />
        )}
        <span>{getModeLabel(mode, locale)}</span>
        {battery && (
          <span className="text-[11px] opacity-70">{Math.round(battery.level * 100)}%</span>
        )}
      </button>
    </div>
  );
};
