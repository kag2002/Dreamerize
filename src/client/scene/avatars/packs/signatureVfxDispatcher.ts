import { SignatureVfxType } from '../../../../shared/types/multiplayer';
import { VfxEmitterApi } from '../vfxTypes';
import { triggerVfxBatch1 } from './vfxBatch1';
import { triggerVfxBatch2 } from './vfxBatch2';
import { triggerVfxBatch3 } from './vfxBatch3';
import { triggerVfxBatch4 } from './vfxBatch4';
import { triggerVfxBatch5 } from './vfxBatch5';
import { triggerVfxBatch6 } from './vfxBatch6';
import { triggerVfxBatch7 } from './vfxBatch7';
import { triggerVfxBatch8 } from './vfxBatch8';
import { triggerVfxBatch9 } from './vfxBatch9';
import { triggerVfxCore } from './vfxCorePack';

/**
 * Single source of truth for all 58 Signature VFX bursts.
 * Pure, Three.js-free, and strictly zero heap allocations so both the 3D scene pool
 * and the Discovery HUD live preview render identical effects.
 */
export function emitSignatureVfx(
  type: SignatureVfxType,
  x: number,
  y: number,
  z: number,
  groundY: number,
  facing: -1 | 1,
  api: VfxEmitterApi
): boolean {
  if (triggerVfxCore(type, x, y, z, groundY, facing, api)) return true;
  if (triggerVfxBatch1(type, x, y, z, groundY, facing, api)) return true;
  if (triggerVfxBatch2(type, x, y, z, groundY, facing, api)) return true;
  if (triggerVfxBatch3(type, x, y, z, groundY, facing, api)) return true;
  if (triggerVfxBatch4(type, x, y, z, groundY, facing, api)) return true;
  if (triggerVfxBatch5(type, x, y, z, groundY, facing, api)) return true;
  if (triggerVfxBatch6(type, x, y, z, groundY, facing, api)) return true;
  if (triggerVfxBatch7(type, x, y, z, groundY, facing, api)) return true;
  if (triggerVfxBatch8(type, x, y, z, groundY, facing, api)) return true;
  if (triggerVfxBatch9(type, x, y, z, groundY, facing, api)) return true;
  return false;
}
