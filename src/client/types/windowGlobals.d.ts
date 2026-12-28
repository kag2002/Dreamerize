import type { ISpace } from '../scene/ISpace';

declare global {
  interface Window {
    __currentUserRole?: string | null;
    __threeResourceDisposerInvoked?: boolean;
    __isRenderLoopRunning?: boolean;
    __spaceEngineDisposed?: boolean;
    __audioReactivityActive?: boolean;
    __flowShaderTime?: number;
    __dreamerizeUserGesture?: boolean;
    __dreamerizeSharedAudioCtx?: AudioContext | null;
    currentSpace?: ISpace | null;
    webkitAudioContext?: typeof AudioContext;
  }
}

export {};
