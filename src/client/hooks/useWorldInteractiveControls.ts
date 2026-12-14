import { useCallback, useEffect, useState } from 'react';
import type { InspectedArtworkInfo, ISpace, WorldMaterialControl } from '../scene/ISpace';

export function useWorldInteractiveControls(activeSpace: ISpace | null) {
  const [worldThemeId, setWorldThemeId] = useState<string>('');
  const [viewModeId, setViewModeId] = useState<string>('');
  const [symmetryFolds, setSymmetryFolds] = useState<number>(6);
  const [materialControls, setMaterialControls] = useState<readonly WorldMaterialControl[]>([]);
  const [inspectedArtwork, setInspectedArtwork] = useState<InspectedArtworkInfo | null>(null);

  useEffect(() => {
    setWorldThemeId(activeSpace?.getActiveThemeId?.() ?? '');
    setViewModeId(activeSpace?.getActiveViewModeId?.() ?? '');
    setSymmetryFolds(activeSpace?.getActiveSymmetry?.() ?? 6);
    setMaterialControls(activeSpace?.getMaterialControls?.() ?? []);
    setInspectedArtwork(null);
  }, [activeSpace]);

  useEffect(() => {
    if (!inspectedArtwork) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectedArtwork(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectedArtwork]);

  const handleSelectWorldTheme = useCallback(
    (id: string) => {
      activeSpace?.setThemeId?.(id);
      setWorldThemeId(id);
    },
    [activeSpace]
  );

  const handleSelectViewMode = useCallback(
    (id: string) => {
      activeSpace?.setViewModeId?.(id);
      setViewModeId(id);
    },
    [activeSpace]
  );

  const handleSelectSymmetry = useCallback(
    (folds: number) => {
      activeSpace?.setSymmetry?.(folds);
      setSymmetryFolds(folds);
    },
    [activeSpace]
  );

  const handleChangeMaterialControl = useCallback(
    (controlId: string, value: number) => {
      activeSpace?.setMaterialControl?.(controlId, value);
      setMaterialControls(activeSpace?.getMaterialControls?.() ?? []);
    },
    [activeSpace]
  );

  const handleResetMaterialControls = useCallback(() => {
    activeSpace?.resetMaterialControls?.();
    setMaterialControls(activeSpace?.getMaterialControls?.() ?? []);
  }, [activeSpace]);

  const handlePickArtwork = useCallback(
    (ndcX: number, ndcY: number): boolean => {
      const info = activeSpace?.pickArtworkAtScreenPoint?.(ndcX, ndcY) ?? null;
      if (info) {
        setInspectedArtwork(info);
        return true;
      }
      return false;
    },
    [activeSpace]
  );

  const handleChangeArtworkScale = useCallback(
    (scale: number) => {
      if (!activeSpace || !inspectedArtwork) return;
      activeSpace.setArtworkScale?.(inspectedArtwork.id, scale);
      setInspectedArtwork((prev) => (prev ? { ...prev, scale } : null));
    },
    [activeSpace, inspectedArtwork]
  );

  const handleChangeGlobalArtworkScale = useCallback(
    (globalScale: number) => {
      if (!activeSpace) return;
      activeSpace.setGlobalArtworkScale?.(globalScale);
      setInspectedArtwork((prev) => (prev ? { ...prev, globalScale } : null));
    },
    [activeSpace]
  );

  const handleResetArtworkScales = useCallback(() => {
    if (!activeSpace) return;
    activeSpace.resetArtworkScales?.();
    setInspectedArtwork((prev) => (prev ? { ...prev, scale: 1.0, globalScale: 1.0 } : null));
  }, [activeSpace]);

  const dismissInspectedArtwork = useCallback(() => {
    setInspectedArtwork(null);
  }, []);

  return {
    worldThemeId,
    viewModeId,
    symmetryFolds,
    materialControls,
    inspectedArtwork,
    handleSelectWorldTheme,
    handleSelectViewMode,
    handleSelectSymmetry,
    handleChangeMaterialControl,
    handleResetMaterialControls,
    handlePickArtwork,
    handleChangeArtworkScale,
    handleChangeGlobalArtworkScale,
    handleResetArtworkScales,
    dismissInspectedArtwork,
    atmosphereWorldProps: {
      worldThemeOptions: activeSpace?.getThemeOptions?.(),
      activeWorldThemeId: worldThemeId || activeSpace?.getActiveThemeId?.(),
      onSelectWorldTheme: handleSelectWorldTheme,
      viewModeOptions: activeSpace?.getViewModeOptions?.(),
      activeViewModeId: viewModeId || activeSpace?.getActiveViewModeId?.(),
      onSelectViewMode: handleSelectViewMode,
      symmetryOptions: activeSpace?.getSymmetryOptions?.(),
      activeSymmetry: symmetryFolds,
      onSelectSymmetry: handleSelectSymmetry,
      materialControls,
      onChangeMaterialControl: handleChangeMaterialControl,
      onResetMaterialControls: handleResetMaterialControls,
    },
    inspectorProps: inspectedArtwork
      ? {
          artwork: inspectedArtwork,
          onChangeScale: handleChangeArtworkScale,
          onChangeGlobalScale: handleChangeGlobalArtworkScale,
          onResetScales: handleResetArtworkScales,
          onClose: dismissInspectedArtwork,
        }
      : null,
  };
}
