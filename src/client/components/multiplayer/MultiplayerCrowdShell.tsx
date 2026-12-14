import React, { useEffect, useState } from 'react';
import type { Locale, QueueStatusPayload } from '../../../shared/types/multiplayer';
import type { RoomClient, RoomConnectionStatus } from '../../network/RoomClient';
import { CrowdQueueOverlay } from './CrowdQueueOverlay';
import { StudyDelightBanner } from './StudyDelightBanner';
import { PowerModePill } from '../viewer/PowerModePill';
import type { PowerMode } from '../../scene/power/BatteryPowerManager';

export interface MultiplayerCrowdShellProps {
  roomClient: RoomClient | null;
  spaceSlug?: string;
  locale: Locale;
  isCleanEmbedMode?: boolean;
  onSwitchQuieterMap?: () => void;
  onPowerModeChange?: (mode: PowerMode) => void;
}

/**
 * Self-contained shell that mounts CrowdQueueOverlay + StudyDelightBanner
 * by subscribing directly to RoomClient queue and connection state.
 */
export const MultiplayerCrowdShell: React.FC<MultiplayerCrowdShellProps> = ({
  roomClient,
  spaceSlug,
  locale,
  isCleanEmbedMode = false,
  onSwitchQuieterMap,
  onPowerModeChange,
}) => {
  const [queueStatus, setQueueStatus] = useState<QueueStatusPayload | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<RoomConnectionStatus>('disconnected');

  useEffect(() => {
    if (!roomClient) return;
    if (spaceSlug) {
      roomClient.autoRejoinIfPersisted(spaceSlug);
    }
    const unsubQueue = roomClient.onQueueStatus((q) => setQueueStatus(q));
    const unsubConn = roomClient.onConnectionChange((status) => setConnectionStatus(status));
    return () => {
      unsubQueue();
      unsubConn();
    };
  }, [roomClient]);

  if (isCleanEmbedMode) return null;

  return (
    <>
      <CrowdQueueOverlay
        locale={locale}
        connectionStatus={connectionStatus}
        queueStatus={queueStatus}
        onLeaveQueue={() => roomClient?.leaveQueue()}
        onSwitchQuieterMap={onSwitchQuieterMap}
        onRetryConnect={() => roomClient?.connect()}
      />
      <StudyDelightBanner locale={locale} />
      {onPowerModeChange && (
        <PowerModePill locale={locale} onModeChange={onPowerModeChange} />
      )}
    </>
  );
};
