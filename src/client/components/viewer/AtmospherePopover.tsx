import React from 'react';
import { CloudSun } from 'lucide-react';
import type { ViewportProfile } from '../../hooks/useViewportProfile';
import type { AtmosphereWeather } from '../../scene/SpaceEngine';
import type { QualityTier } from '../../scene/framework/types';
import type {
  WorldMaterialControl,
  WorldThemeOption,
  WorldViewModeOption,
} from '../../scene/ISpace';
import {
  ATMOSPHERE_TIME_PRESETS,
  ATMOSPHERE_WEATHER_PRESETS,
  QUALITY_TIER_OPTIONS,
  renderTimePresetIcon,
  renderWeatherPresetIcon,
} from './spaceViewerHelpers';
import { HudSectionLabel, PopoverHeader, PopoverShell } from './hudPrimitives';
import { getSliderProgressStyle, HUD_COLORS } from './viewerHudTokens';

export interface AtmospherePopoverProps {
  vp: ViewportProfile;
  isTouchUi: boolean;
  isVi: boolean;
  atmosphereTime: number;
  atmosphereWeather: AtmosphereWeather;
  qualityTier: QualityTier;
  showTimeOfDay?: boolean;
  showWeather?: boolean;
  onSelectTimePreset: (hour: number) => void;
  onSelectWeatherPreset: (weather: AtmosphereWeather) => void;
  onSelectQualityTier: (tier: QualityTier) => void;
  worldThemeOptions?: readonly WorldThemeOption[];
  activeWorldThemeId?: string;
  onSelectWorldTheme?: (themeId: string) => void;
  viewModeOptions?: readonly WorldViewModeOption[];
  activeViewModeId?: string;
  onSelectViewMode?: (modeId: string) => void;
  symmetryOptions?: readonly number[];
  activeSymmetry?: number;
  onSelectSymmetry?: (folds: number) => void;
  materialControls?: readonly WorldMaterialControl[];
  onChangeMaterialControl?: (controlId: string, value: number) => void;
  onResetMaterialControls?: () => void;
  onClose: () => void;
}

export const AtmospherePopover: React.FC<AtmospherePopoverProps> = ({
  vp,
  isTouchUi,
  isVi,
  atmosphereTime,
  atmosphereWeather,
  qualityTier,
  showTimeOfDay = true,
  showWeather = true,
  onSelectTimePreset,
  onSelectWeatherPreset,
  onSelectQualityTier,
  worldThemeOptions,
  activeWorldThemeId,
  onSelectWorldTheme,
  viewModeOptions,
  activeViewModeId,
  onSelectViewMode,
  symmetryOptions,
  activeSymmetry,
  onSelectSymmetry,
  materialControls,
  onChangeMaterialControl,
  onResetMaterialControls,
  onClose,
}) => {
  const pillStyle = (active: boolean, centered = false): React.CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: centered ? 'center' : undefined,
    gap: '6px',
    minHeight: isTouchUi ? (vp.isMobileLandscape ? '36px' : '42px') : undefined,
    padding: isTouchUi ? '8px 9px' : '6px 9px',
    borderRadius: '9px',
    border: active
      ? `1px solid ${HUD_COLORS.controlActiveBorder}`
      : `1px solid ${HUD_COLORS.hairline}`,
    background: active ? HUD_COLORS.controlActive : HUD_COLORS.controlSubtle,
    color: active ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
    fontSize: '0.73rem',
    fontWeight: active ? 600 : 500,
    cursor: 'pointer',
  });

  return (
    <PopoverShell testId="atmosphere-popover" vp={vp} width="304px" fontSize="0.78rem">
      <PopoverHeader
        vp={vp}
        isTouchUi={isTouchUi}
        icon={<CloudSun size={15} color={HUD_COLORS.textSecondary} />}
        title={
          showTimeOfDay && showWeather
            ? isVi
              ? 'Thời gian & Thời tiết'
              : 'Atmosphere & Quality'
            : showWeather
              ? isVi
                ? 'Thời tiết & Đồ họa'
                : 'Weather & Quality'
              : isVi
                ? 'Đồ họa & Tùy biến'
                : 'Quality & Style'
        }
        closeAriaLabel={isVi ? 'Đóng bảng không khí' : 'Close atmosphere panel'}
        onClose={onClose}
      />

      {showTimeOfDay && (
        <div>
          <HudSectionLabel>{isVi ? 'Thời gian' : 'Time of Day'}</HudSectionLabel>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
            {ATMOSPHERE_TIME_PRESETS.map((preset) => {
              const active = Math.abs(atmosphereTime - preset.hour) < 0.1;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`atmosphere-time-${preset.id}`}
                  className="hud-ctrl-btn"
                  onClick={() => onSelectTimePreset(preset.hour)}
                  style={pillStyle(active)}
                >
                  <span style={{ color: active ? '#fbbf24' : HUD_COLORS.textSecondary, display: 'inline-flex' }}>
                    {renderTimePresetIcon(preset.id)}
                  </span>
                  <span>{isVi ? preset.label : preset.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {showWeather && (
        <div>
          <HudSectionLabel>{isVi ? 'Thời tiết' : 'Weather'}</HudSectionLabel>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
            {ATMOSPHERE_WEATHER_PRESETS.map((preset) => {
              const active = atmosphereWeather === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`atmosphere-weather-${preset.id}`}
                  className="hud-ctrl-btn"
                  onClick={() => onSelectWeatherPreset(preset.id)}
                  style={pillStyle(active)}
                >
                  <span style={{ color: active ? '#38bdf8' : HUD_COLORS.textSecondary, display: 'inline-flex' }}>
                    {renderWeatherPresetIcon(preset.id)}
                  </span>
                  <span>{isVi ? preset.label : preset.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <HudSectionLabel>{isVi ? 'Chất lượng đồ họa' : 'Graphics Quality'}</HudSectionLabel>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
          {QUALITY_TIER_OPTIONS.map((opt) => {
            const active = qualityTier === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`quality-tier-${opt.id}`}
                className="hud-ctrl-btn"
                onClick={() => onSelectQualityTier(opt.id)}
                style={pillStyle(active, true)}
              >
                {active && (
                  <span
                    style={{
                      width: '5px',
                      height: '5px',
                      borderRadius: '999px',
                      background: '#34d399',
                    }}
                  />
                )}
                <span>{isVi ? opt.label : opt.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {worldThemeOptions && worldThemeOptions.length > 0 && onSelectWorldTheme && (
        <div>
          <HudSectionLabel>{isVi ? 'Chủ đề không gian' : 'World Theme'}</HudSectionLabel>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
            {worldThemeOptions.map((theme) => {
              const active = activeWorldThemeId === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  data-testid={`world-theme-${theme.id}`}
                  className="hud-ctrl-btn"
                  onClick={() => onSelectWorldTheme(theme.id)}
                  style={pillStyle(active)}
                >
                  {theme.swatches && theme.swatches.length > 0 && (
                    <span style={{ display: 'inline-flex', gap: '2px', flexShrink: 0 }}>
                      {theme.swatches.slice(0, 3).map((hex, i) => (
                        <span
                          key={`${theme.id}-${i}`}
                          style={{
                            width: '6px',
                            height: '6px',
                            borderRadius: '999px',
                            background: hex,
                            border: '1px solid rgba(255,255,255,0.25)',
                          }}
                        />
                      ))}
                    </span>
                  )}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {isVi ? theme.labelVi : theme.labelEn}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {viewModeOptions && viewModeOptions.length > 0 && onSelectViewMode && (
        <div>
          <HudSectionLabel>{isVi ? 'Chế độ quang học' : 'Optical View'}</HudSectionLabel>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
            {viewModeOptions.map((mode) => {
              const active = activeViewModeId === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  data-testid={`world-viewmode-${mode.id}`}
                  className="hud-ctrl-btn"
                  onClick={() => onSelectViewMode(mode.id)}
                  style={{ ...pillStyle(active, true), padding: isTouchUi ? '8px 6px' : '6px 6px', fontSize: '0.69rem' }}
                >
                  <span>{isVi ? mode.labelVi : mode.labelEn}</span>
                </button>
              );
            })}
          </div>
          {symmetryOptions && symmetryOptions.length > 0 && onSelectSymmetry && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '6px', gap: '6px' }}>
              <span style={{ fontSize: '0.7rem', color: HUD_COLORS.textSecondary }}>
                {isVi ? 'Số cạnh đối xứng' : 'Symmetry'}
              </span>
              <div style={{ display: 'inline-flex', gap: '4px' }}>
                {symmetryOptions.map((folds) => {
                  const active = activeSymmetry === folds;
                  return (
                    <button
                      key={folds}
                      type="button"
                      data-testid={`world-symmetry-${folds}`}
                      className="hud-ctrl-btn"
                      onClick={() => onSelectSymmetry(folds)}
                      style={{ ...pillStyle(active, true), padding: '3px 9px', minHeight: '24px', fontVariantNumeric: 'tabular-nums' }}
                    >
                      {folds}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {materialControls && materialControls.length > 0 && onChangeMaterialControl && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
            <HudSectionLabel>{isVi ? 'Chất liệu sơn & xà cừ' : 'Craft Finish'}</HudSectionLabel>
            {onResetMaterialControls && (
              <button
                type="button"
                data-testid="world-material-reset"
                className="hud-ctrl-btn"
                onClick={onResetMaterialControls}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: HUD_COLORS.textSecondary,
                  fontSize: '0.67rem',
                  cursor: 'pointer',
                  padding: '0 2px',
                }}
              >
                {isVi ? 'Đặt lại' : 'Reset'}
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {materialControls.map((ctrl) => (
              <label
                key={ctrl.id}
                style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '0.71rem', color: HUD_COLORS.textSecondary }}
              >
                <span style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>{isVi ? ctrl.labelVi : ctrl.labelEn}</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums', color: HUD_COLORS.textPrimary }}>
                    {ctrl.value.toFixed(2)}
                  </span>
                </span>
                <input
                  type="range"
                  data-testid={`world-material-${ctrl.id}`}
                  className="hud-slim-slider"
                  min={ctrl.min}
                  max={ctrl.max}
                  step={ctrl.step}
                  value={ctrl.value}
                  onChange={(e) => onChangeMaterialControl(ctrl.id, Number(e.target.value))}
                  style={getSliderProgressStyle(ctrl.value, ctrl.min, ctrl.max)}
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </PopoverShell>
  );
};
