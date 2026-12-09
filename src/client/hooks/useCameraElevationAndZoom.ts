import { useState, type MutableRefObject } from 'react';
import type React from 'react';
import type { AudioManager } from '../scene/audio/AudioManager';
import type { CameraController } from '../scene/camera/CameraController';
import type { ISpace } from '../scene/ISpace';

export interface UseCameraElevationAndZoomOptions {
  audioMgrRef: MutableRefObject<AudioManager | null>;
  cameraCtrlRef: MutableRefObject<CameraController | null>;
  activeSpace: ISpace | null;
}

export function useCameraElevationAndZoom({
  audioMgrRef,
  cameraCtrlRef,
  activeSpace,
}: UseCameraElevationAndZoomOptions) {
  const [elevationOffsetMeters, setElevationOffsetMeters] = useState(0);
  const [activeElevateDir, setActiveElevateDir] = useState<-1 | 0 | 1>(0);
  const [zoomPercent, setZoomPercent] = useState(100);

  const handleElevateStart = (dir: 1 | -1, e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore pointer capture failures on synthetic events
    }
    audioMgrRef.current?.resume();
    setActiveElevateDir(dir);
    cameraCtrlRef.current?.nudgeElevation(dir * 0.5, activeSpace ?? undefined);
    cameraCtrlRef.current?.setVerticalControl(dir);
  };

  const handleElevateStop = () => {
    setActiveElevateDir(0);
    cameraCtrlRef.current?.setVerticalControl(0);
  };

  const handleResetElevation = () => {
    audioMgrRef.current?.resume();
    setActiveElevateDir(0);
    cameraCtrlRef.current?.resetElevation();
    setElevationOffsetMeters(0);
  };

  const handleZoomBy = (deltaFov: number) => {
    audioMgrRef.current?.resume();
    const ctrl = cameraCtrlRef.current;
    if (!ctrl) return;
    ctrl.zoomBy(deltaFov);
    setZoomPercent(ctrl.getZoomPercent());
  };

  const handleResetZoom = () => {
    audioMgrRef.current?.resume();
    const ctrl = cameraCtrlRef.current;
    if (!ctrl) return;
    ctrl.resetZoom();
    setZoomPercent(ctrl.getZoomPercent());
  };

  return {
    elevationOffsetMeters,
    setElevationOffsetMeters,
    activeElevateDir,
    setActiveElevateDir,
    zoomPercent,
    setZoomPercent,
    handleElevateStart,
    handleElevateStop,
    handleResetElevation,
    handleZoomBy,
    handleResetZoom,
  };
}
