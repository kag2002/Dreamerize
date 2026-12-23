import * as THREE from 'three';
import { getVietnamPhotoTexture } from '../textures/vietnamPhotoPbrTextures';
import { CLOUD_SHADOW_GLSL } from './volumetricCloudShader';
import { clamp01, smoothstepJS } from '../vietnam/geometry/math';

export const VIETNAM_WATER_LEVEL = 0.0;

/**
 * Computes the curved centerline Z and deck elevation Y of Cầu Vàng (Golden Bridge)
 * at true 1:1 human scale (150m long, x in [-75, +75], ~23.8m above the Bà Nà gorge floor).
 */
export function getGoldenBridgeCurveAtX(x: number): { z: number; y: number; tangentYaw: number } {
  const halfSpan = 75.0;
  const clampedX = Math.max(-halfSpan, Math.min(halfSpan, x));
  const t = (clampedX + halfSpan) / (2.0 * halfSpan); // 0..1 from west to east
  const s = Math.sin(t * Math.PI);
  const c = Math.cos(t * Math.PI);
  const z = -145.0 - 15.0 * s;
  const y = 22.8 + 1.8 * s;
  const dzdx = (-15.0 * Math.PI / (2.0 * halfSpan)) * c;
  const tangentYaw = Math.atan2(dzdx, 1.0);
  return { z, y, tangentYaw };
}

/**
 * Smooth analytical terrain height function h(x, z) for "Việt Nam Kỳ Vĩ - Danh Thắng Di Sản".
 * Evaluates in O(1) deterministic time across the expanded 4800m × 4800m (wanderRadius: 1450m)
 * 1:1 Human-Scale 3-Region Vietnam Panorama (x, z in [-2400, +2400]):
 * - Inner Core (|x|, |z| < 520m): Hà Nội, Mù Cang Chải, Cầu Vàng, Hạ Long Bay, Huế, Hội An,
 *   Cầu Rồng, Sơn Đoòng, Tây Nguyên, Sài Gòn, Củ Chi, Mekong, Cà Mau, Phú Quốc, Côn Đảo.
 * - Outer Macro Cultural Sanctuary Ring (4800m × 4800m expansion): Tam Cốc Valley, Hội An Quarter & Hoài River,
 *   Huế Đại Nội Palace, Đại Liên Hoa Lotus Sanctuary, Đường Lâm Village, Long Vân Lacquer Valley,
 *   Đông Sơn Solar Plaza, Tây Nguyên Brocade Sanctuary, Đất Nước Heroic Canyon, Historical Filmstrip Colonnade,
 *   Trường Sơn Monsoon Gorge, Điện Biên Citadel Ridge, and Bạch Đằng Grand Armada Estuary.
 */
export function getVietnamHeritageHeight(x: number, z: number): number {
  const absX = Math.abs(x);

  // 1. Base rolling countryside undulation
  const baseRoll =
    0.55 * Math.cos(x * 0.018) * Math.sin(z * 0.016) +
    0.28 * Math.sin(x * 0.035 + 0.5) +
    0.22 * Math.cos(z * 0.031 - 0.3);

  // 2. Gentle eastern rolling hills in the parkland gap between Hoàn Kiếm, Chùa Hương, Hội An & Cầu Rồng
  let eastHills = 0.0;
  if (x > 96.0 && x < 225.0 && z > -125.0 && z < 10.0) {
    let eastHillMask =
      smoothstepJS(96.0, 122.0, x) *
      (1.0 - smoothstepJS(195.0, 225.0, x)) *
      smoothstepJS(-125.0, -95.0, z) *
      (1.0 - smoothstepJS(-14.0, 8.0, z));
    // Carve open Chùa Hương & Suối Yến approach (x in [160, 230], z in [-130, -95])
    if (x > 158.0 && z < -92.0) {
      eastHillMask *= 1.0 - smoothstepJS(158.0, 174.0, x) * (1.0 - smoothstepJS(-104.0, -92.0, z));
    }
    // Carve open Tràng An Golden Rice & Thủy Đình basin around (135, -72)
    const dTrangAn = Math.hypot(x - 135.0, z + 72.0);
    if (dTrangAn < 56.0) {
      eastHillMask *= smoothstepJS(38.0, 56.0, dTrangAn);
    }
    eastHills =
      eastHillMask *
      (2.4 +
        3.6 * smoothstepJS(110.0, 165.0, x) * (1.0 - smoothstepJS(185.0, 220.0, x)) +
        1.1 * Math.sin(x * 0.026 + z * 0.022) +
        0.7 * Math.cos(x * 0.048 - z * 0.035));
  }

  let h = 1.20 + baseRoll + eastHills;

  // Flat valley floor for Tràng An Golden Rice & Thủy Đình at (135, -72) (y = 1.35m)
  if (x > 82.0 && x < 188.0 && z > -118.0 && z < -26.0) {
    const mxTA = smoothstepJS(82.0, 98.0, x) * (1.0 - smoothstepJS(172.0, 188.0, x));
    const mzTA = smoothstepJS(-118.0, -102.0, z) * (1.0 - smoothstepJS(-42.0, -26.0, z));
    const mTA = mxTA * mzTA;
    if (mTA > 0.0001) {
      h = h * (1.0 - mTA) + 1.35 * mTA;
    }
  }

  // 3. Ruộng bậc thang Mù Cang Chải: sweeping organic mountain terraced slopes (x in [-320, -110], z in [-115, -8])
  let sapaMask = 0.0;
  let sapaHeight = 0.0;
  if (x > -348.0 && x < -100.0 && z > -140.0 && z < 16.0) {
    const zWarp = 10.0 * Math.sin(x * 0.022 + 0.6);
    const sapaMaskX = smoothstepJS(-104.0, -124.0, x) * (1.0 - smoothstepJS(-302.0, -346.0, x));
    const sapaMaskZ = smoothstepJS(-128.0, -96.0, z + zWarp) * (1.0 - smoothstepJS(-26.0, -2.0, z + zWarp));
    const hueExcl = z > -24.0 ? smoothstepJS(50.0, 70.0, Math.hypot(x + 185.0, z - 52.0)) : 1.0;
    const mySonExcl = z < -86.0 && x < -268.0 ? smoothstepJS(42.0, 60.0, Math.hypot(x + 350.0, z + 155.0)) : 1.0;
    sapaMask = sapaMaskX * sapaMaskZ * hueExcl * mySonExcl;
    if (sapaMask > 0.0001) {
      const contour =
        8.0 * Math.sin(z * 0.024 + 0.4) +
        4.5 * Math.cos(z * 0.013 - 0.8) +
        1.8 * Math.sin(z * 0.058 + 1.2);
      const distUpSlope = Math.min(162.0, Math.max(0.0, (-116.0 - x) + contour * 0.65));
      const stepWidth = 9.0;
      const stepRise = 2.4;
      const phase = distUpSlope / stepWidth;
      const stepIdx = Math.floor(phase);
      const frac = phase - stepIdx;
      const smoothFrac = smoothstepJS(0.74, 0.98, frac);
      // Organic raised earthen bund lip (bờ ruộng) + subtle natural rim height variation per terrace
      const bundLip =
        frac > 0.62 && frac < 0.78
          ? 0.22 * Math.sin(((frac - 0.62) / 0.16) * Math.PI)
          : 0.0;
      const rimVar = 0.14 * Math.sin(stepIdx * 1.7 + z * 0.045);
      const crownWave = x < -270.0 ? smoothstepJS(-270.0, -320.0, x) * (2.6 * Math.sin(z * 0.038) + 1.4 * Math.cos(z * 0.072)) : 0.0;
      sapaHeight = (stepIdx + smoothFrac) * stepRise + 1.4 + bundLip + rimVar + crownWave;
    }
  }
  if (sapaMask > 0.0001) {
    h = h * (1.0 - sapaMask) + (sapaHeight + baseRoll * 0.16) * sapaMask;
  }

  // 4. Cầu Vàng (Bà Nà Hills Gorge) (z ~ -145, x in [-95, +95])
  if (z > -195.0 && z < -95.0 && absX < 120.0) {
    // Deep gorge saddle y ~ 2.2m in center (|x| < 22)
    const gorgeMask = (1.0 - smoothstepJS(18.0, 34.0, absX)) * (1.0 - smoothstepJS(16.0, 38.0, Math.abs(z + 150.0)));
    if (gorgeMask > 0.0001) {
      h = h * (1.0 - gorgeMask) + 2.2 * gorgeMask;
    }

    // Two cliff pedestals at (±32, -143) rising to y ~ 9.5m for the two 24m Giant Hands
    const dPedW = x < 4.0 ? Math.hypot(x + 32.0, z + 143.0) : 999.0;
    const dPedE = x > -4.0 ? Math.hypot(x - 32.0, z + 143.0) : 999.0;
    const mPedW = dPedW < 20.0 ? 1.0 - smoothstepJS(6.5, 20.0, dPedW) : 0.0;
    const mPedE = dPedE < 20.0 ? 1.0 - smoothstepJS(6.5, 20.0, dPedE) : 0.0;
    const mPed = Math.max(mPedW, mPedE);
    if (mPed > 0.0001) {
      h = h * (1.0 - mPed) + 9.5 * mPed;
    }

    // Two mountain bluffs at (±78, -145) rising smoothly to y = 23.0m (radius 14m) supporting both bridge ends
    const dBluffW = x < 0.0 ? Math.hypot(x + 78.0, z + 145.0) : 999.0;
    const dBluffE = x >= 0.0 ? Math.hypot(x - 78.0, z + 145.0) : 999.0;
    const mBluffW = dBluffW < 38.0 ? 1.0 - smoothstepJS(14.0, 38.0, dBluffW) : 0.0;
    const mBluffE = dBluffE < 38.0 ? 1.0 - smoothstepJS(14.0, 38.0, dBluffE) : 0.0;
    const mBluff = Math.max(mBluffW, mBluffE);
    if (mBluff > 0.0001) {
      h = h * (1.0 - mBluff) + 23.0 * mBluff;
    }
  }

  // 5. Spawn Promenade & Hanoi Core
  // Spawn Terrace (0, 58) [y = 0.50m, r = 16m], Central Causeway & Courtyard 1 Apron (|x| < 18, z in [-44, +56]), Khuê Văn Các Courtyard (0, 0) [r = 26m / |x| < 24.5, y = 1.45m]
  if (absX < 34.0 && z > -50.0 && z < 82.0) {
    const dSpawn = Math.hypot(x, z - 58.0);
    const spawnMask = dSpawn < 24.0 ? 1.0 - smoothstepJS(16.0, 24.0, dSpawn) : 0.0;

    const causewayXMask = 1.0 - smoothstepJS(17.5, 22.5, absX);
    const causewayZMask = smoothstepJS(-46.0, -35.0, z) * (1.0 - smoothstepJS(50.0, 60.0, z));
    const causewayMask = causewayXMask * causewayZMask;
    const causewayElev =
      z > 24.0
        ? 1.45 - 0.95 * smoothstepJS(26.0, 50.0, z)
        : 1.45 + 0.20 * (1.0 - smoothstepJS(-42.0, -24.0, z));

    const dCourtyard = Math.hypot(x, z);
    const radialCourtMask = dCourtyard < 33.0 ? 1.0 - smoothstepJS(26.0, 33.0, dCourtyard) : 0.0;
    const rectCourtMask =
      (1.0 - smoothstepJS(23.5, 28.0, absX)) *
      smoothstepJS(-48.0, -42.0, z) *
      (1.0 - smoothstepJS(24.0, 29.0, z));
    const courtyardMask = Math.max(radialCourtMask, rectCourtMask);

    const promenadeMask = Math.max(spawnMask, Math.max(causewayMask, courtyardMask));
    if (promenadeMask > 0.0001) {
      let targetPromH = causewayElev;
      if (courtyardMask > 0.001 || spawnMask > 0.001) {
        const wSpawn = spawnMask;
        const wCourt = courtyardMask;
        const wCause = causewayMask * (1.0 - Math.max(wSpawn, wCourt));
        const wSum = Math.max(1e-5, wSpawn + wCourt + wCause);
        targetPromH = (wSpawn * 0.50 + wCourt * 1.45 + wCause * causewayElev) / wSum;
      }
      h = h * (1.0 - promenadeMask) + targetPromH * promenadeMask;
    }

    // 5b. Giếng Thiên Quang (Well of Heavenly Clarity - 22m×22m sunken mirror pond at (0, -24), GTQ-01!)
    // Carves a true recessed basin wide enough for coarse terrain vertices (`wellDist < 14.8`, bed y = 0.18m > global water 0.0)
    // while the solid stone perimeter promenade & mossy brick embankment cover [10.7..13.9m] -> 0% green terrain poke-through!
    const wellDist = Math.max(absX, Math.abs(z + 24.0));
    if (wellDist < 14.8) {
      const wellMask = 1.0 - smoothstepJS(12.4, 14.7, wellDist);
      h = h * (1.0 - wellMask) + 0.18 * wellMask;
    }
  }

  // Hoàng Thành Thăng Long (0, -68..-118): spacious flat imperial plaza for Đoan Môn, expanded 46×28m Điện Kính Thiên & Cột Cờ Hà Nội (y = 1.65m)
  if (absX < 62.0 && z > -126.0 && z < -32.0) {
    const mx = 1.0 - smoothstepJS(50.0, 62.0, absX);
    const mz = smoothstepJS(-126.0, -116.0, z) * (1.0 - smoothstepJS(-42.0, -32.0, z));
    const mHT = mx * mz;
    if (mHT > 0.0001) {
      h = h * (1.0 - mHT) + 1.65 * mHT;
    }
  }

  // Chùa Một Cột - Hồ Linh Chiểu (-48, 22): formal square lotus pond basin (x in [-64, -32], z in [6, 38], bed y = -1.25m) + dry stone rim
  if (x > -74.0 && x < -22.0 && z > -4.0 && z < 48.0) {
    const rimMaskX = 1.0 - smoothstepJS(22.0, 26.0, Math.abs(x + 48.0));
    const rimMaskZ = 1.0 - smoothstepJS(22.0, 26.0, Math.abs(z - 22.0));
    const rimMask = rimMaskX * rimMaskZ;
    if (rimMask > 0.0001) {
      h = h * (1.0 - rimMask) + 0.85 * rimMask;
    }
    if (x > -66.0 && x < -30.0 && z > 4.0 && z < 40.0) {
      const basinX = 1.0 - smoothstepJS(14.5, 16.5, Math.abs(x + 48.0));
      const basinZ = 1.0 - smoothstepJS(14.5, 16.5, Math.abs(z - 22.0));
      const basinMask = basinX * basinZ;
      if (basinMask > 0.0001) {
        h = h * (1.0 - basinMask) + (-1.25) * basinMask;
      }
    }
  }

  // Hoàn Kiếm & Tháp Rùa (52, 22): expanded lake (x in [22, 102], z in [-18, 62], bed y = -1.25m) with Gò Rùa Islet (52, 22) & Đảo Ngọc / Đền Ngọc Sơn (78, 3)
  if (x > 16.0 && x < 112.0 && z > -26.0 && z < 70.0) {
    const dxL = Math.abs(x - 62.0) / 40.0;
    const dzL = Math.abs(z - 22.0) / 40.0;
    const dLake = Math.pow(Math.pow(dxL, 3.2) + Math.pow(dzL, 3.2), 1.0 / 3.2);
    const dCourt = Math.hypot(x, z);
    const courtProtect = dCourt < 25.0 ? 1.0 - smoothstepJS(21.5, 25.0, dCourt) : 0.0;
    // Level the lakeside stone promenade collar cleanly above water (y = 0.42m) so no green terrain humps poke into tiles
    if (dLake >= 0.96 && dLake <= 1.18) {
      const promRing =
        smoothstepJS(0.96, 1.00, dLake) *
        (1.0 - smoothstepJS(1.12, 1.18, dLake)) *
        (1.0 - courtProtect);
      if (promRing > 0.0001) {
        h = h * (1.0 - promRing) + 0.42 * promRing;
      }
    }
    if (dLake < 1.05) {
      const lakeMask = 1.0 - smoothstepJS(0.84, 1.04, dLake);
      // Keep Khuê Văn Các Courtyard core (r < 22) & Central Causeway cleanly dry
      const effectiveLake = lakeMask * (1.0 - courtProtect);
      if (effectiveLake > 0.0001) {
        h = h * (1.0 - effectiveLake) + (-1.25) * effectiveLake;
      }
    }
    const dIslet = Math.hypot(x - 52.0, z - 22.0);
    if (dIslet < 14.5) {
      const isletMask = 1.0 - smoothstepJS(7.5, 13.8, dIslet);
      if (isletMask > 0.0001) {
        const crown = 0.95 * (1.0 - smoothstepJS(6.5, 12.2, dIslet)) - 0.15 * smoothstepJS(8.5, 13.8, dIslet);
        h = h * (1.0 - isletMask) + Math.max(h, crown) * isletMask;
      }
    }
    // Đảo Ngọc (Ngọc Sơn Temple islet) at (78, 3)
    const dNgoc = Math.hypot(x - 78.0, z - 3.0);
    if (dNgoc < 13.5) {
      const ngocMask = 1.0 - smoothstepJS(7.2, 13.0, dNgoc);
      if (ngocMask > 0.0001) {
        const crown = 1.05 * (1.0 - smoothstepJS(6.2, 11.5, dNgoc));
        h = h * (1.0 - ngocMask) + Math.max(h, crown) * ngocMask;
      }
    }
  }

  // 6. Vịnh Hạ Long Bay Basin (z < -265, spanning full width, bed y = -2.2m)
  if (z < -240.0) {
    const coastZ = -265.0 + 14.0 * Math.sin(x * 0.014) * Math.cos(x * 0.006);
    const bayMask = smoothstepJS(coastZ + 8.0, coastZ - 16.0, z);
    if (bayMask > 0.0001) {
      h = h * (1.0 - bayMask) + (-2.2) * bayMask;
    }
  }

  // 7. Remaining Miền Bắc Peaks & Valleys (applied after Hạ Long so border peaks & cliffs rise cleanly)
  // Đền Hùng - Núi Nghĩa Lĩnh (-195, -210): forested hill y = 26.0m (flat inner summit r <= 20m + organic shoulder ridges r in [22..60m])
  if (x > -258.0 && x < -132.0 && z > -273.0 && z < -147.0) {
    const dDenHung = Math.hypot(x + 195.0, z + 210.0);
    if (dDenHung < 60.0) {
      const m = 1.0 - smoothstepJS(20.0, 60.0, dDenHung);
      const shoulderMask = smoothstepJS(22.0, 32.0, dDenHung) * (1.0 - smoothstepJS(48.0, 60.0, dDenHung));
      const dhAng = Math.atan2(z + 210.0, x + 195.0);
      const shoulderNoise =
        shoulderMask * (2.6 * Math.sin(dhAng * 3.0 + dDenHung * 0.09) + 1.5 * Math.cos(dhAng * 5.0 - dDenHung * 0.12));
      h = h * (1.0 - m) + 26.0 * m + shoulderNoise;
    }
  }

  // Chùa Hương & Suối Yến (195, -180): Limestone Grotto Hill (222, -195) y = 16m, level Thiên Trù terrace (230, -176) y = 13.0m & winding Suối Yến river (x in [168, 204], z in [-240, -110])
  if (x > 160.0 && x < 268.0 && z > -248.0 && z < -104.0) {
    if (x > 180.0 && z > -238.0 && z < -152.0) {
      const dGrotto = Math.hypot(x - 222.0, z + 195.0);
      if (dGrotto < 40.0) {
        const mHill = 1.0 - smoothstepJS(20.0, 40.0, dGrotto);
        h = h * (1.0 - mHill) + 16.0 * mHill;
      }
      // Level terrace around Chùa Thiên Trù & its front lion/elephant pedestals at (230, -176) so front steps & pedestals are 0% buried
      const dThienTru = Math.hypot(x - 230.0, z + 176.0);
      if (dThienTru < 20.0) {
        const mTT = 1.0 - smoothstepJS(14.0, 20.0, dThienTru);
        h = h * (1.0 - mTT) + 13.0 * mTT;
      }
    }
    if (x > 164.0 && x < 208.0 && z > -244.0 && z < -106.0) {
      const riverCx = 186.0 + 5.5 * Math.sin((z + 180.0) * 0.045);
      const mx = 1.0 - smoothstepJS(9.5, 14.5, Math.abs(x - riverCx));
      const mz = smoothstepJS(-242.0, -230.0, z) * (1.0 - smoothstepJS(-122.0, -108.0, z));
      const mSuoiYen = mx * mz;
      if (mSuoiYen > 0.0001) {
        h = h * (1.0 - mSuoiYen) + (-1.1) * mSuoiYen;
      }
    }
  }

  // Cột cờ Lũng Cú (-410, -360): Dragon Mountain peak y = 44.0m (flat inner summit r <= 18m + organic outer ridge undulation)
  if (x > -476.0 && x < -344.0 && z > -426.0 && z < -294.0) {
    const dLungCu = Math.hypot(x + 410.0, z + 360.0);
    if (dLungCu < 62.0) {
      const m = 1.0 - smoothstepJS(18.0, 62.0, dLungCu);
      const shoulderMask = smoothstepJS(20.0, 32.0, dLungCu) * (1.0 - smoothstepJS(48.0, 62.0, dLungCu));
      const lcAng = Math.atan2(z + 360.0, x + 410.0);
      const shoulderNoise =
        shoulderMask * (3.6 * Math.sin(lcAng * 3.0 + dLungCu * 0.08) + 2.0 * Math.cos(lcAng * 5.0 - dLungCu * 0.11));
      h = h * (1.0 - m) + 44.0 * m + shoulderNoise;
    }
  }

  // Đỉnh Fansipan (412, -360): Monumental Indochina peak y = 74.0m (expanded flat summit r = 38m for 21.5m Buddha + 11-tier Bảo Tháp + Pagoda, skirt r = 70m)
  if (x > 338.0 && x < 486.0 && z > -434.0 && z < -286.0) {
    const dFansipan = Math.hypot(x - 412.0, z + 360.0);
    if (dFansipan < 70.0) {
      const m = 1.0 - smoothstepJS(38.0, 70.0, dFansipan);
      h = h * (1.0 - m) + 74.0 * m;
    }
  }

  // 8. Miền Trung & Tây Nguyên
  // Cố đô Huế - Ngọ Môn 58m (-185, 52) + Core Điện Thái Hòa (-238, 52):
  // Extended flat imperial grounds (y = 1.55m) + Excavated Kim Thủy Moat in front of Ngọ Môn (world x in [-164.5..-145.5], z in [18..86], y = -0.35m)
  if (x > -268.0 && x < -124.0 && z > -4.0 && z < 108.0) {
    const mx = smoothstepJS(-268.0, -254.0, x) * (1.0 - smoothstepJS(-134.0, -124.0, x));
    const mz = 1.0 - smoothstepJS(44.0, 54.0, Math.abs(z - 52.0));
    const mHue = mx * mz;
    if (mHue > 0.0001) {
      h = h * (1.0 - mHue) + 1.55 * mHue;
    }
    // Kim Thủy Moat basin directly East (+X) of Ngọ Môn (local z in [20.5..39.5] -> world x in [-164.5..-145.5], carved down to -0.85m so 1.2m rubble bank rises above mirror water!)
    if (x > -166.0 && x < -144.0 && z > 16.0 && z < 88.0) {
      const moatX = smoothstepJS(-165.6, -163.6, x) * (1.0 - smoothstepJS(-146.4, -144.4, x));
      const moatZ = 1.0 - smoothstepJS(31.5, 34.5, Math.abs(z - 52.0));
      const mMoat = moatX * moatZ;
      if (mMoat > 0.0001) {
        h = h * (1.0 - mMoat) + (-0.85) * mMoat;
      }
    }
  }

  // Phố cổ Hội An (175, 45): 90×75m town terrace (y = 1.35m) bisected by Hoài River Canal (x in [167, 183], z in [8, 82], y = -1.1m)
  if (x > 118.0 && x < 232.0 && z > -4.0 && z < 94.0) {
    const mx = 1.0 - smoothstepJS(45.0, 55.0, Math.abs(x - 175.0));
    const mz = 1.0 - smoothstepJS(37.5, 47.5, Math.abs(z - 45.0));
    const mHoiAn = mx * mz;
    if (mHoiAn > 0.0001) {
      h = h * (1.0 - mHoiAn) + 1.35 * mHoiAn;
    }
    if (x > 165.0 && x < 185.0 && z > 6.0 && z < 84.0) {
      const cx = 1.0 - smoothstepJS(6.5, 8.8, Math.abs(x - 175.0));
      const cz = smoothstepJS(7.0, 12.0, z) * (1.0 - smoothstepJS(78.0, 83.0, z));
      const mCanal = cx * cz;
      if (mCanal > 0.0001) {
        h = h * (1.0 - mCanal) + (-1.1) * mCanal;
      }
    }
  }

  // Cầu Rồng Đà Nẵng (335, -35): wide Hàn River Estuary (x in [245, 425], z in [-68, -2], y = -1.6m) + level y = 2.0m riverbanks at x = 228 & x = 442
  if (x > 202.0 && x < 468.0 && z > -78.0 && z < 8.0) {
    const zBand = 1.0 - smoothstepJS(33.0, 42.0, Math.abs(z + 35.0));
    const mBankW = x < 252.0 ? (1.0 - smoothstepJS(13.0, 22.0, Math.abs(x - 228.0))) * zBand : 0.0;
    const mBankE = x > 418.0 ? (1.0 - smoothstepJS(13.0, 22.0, Math.abs(x - 442.0))) * zBand : 0.0;
    const mBanks = Math.max(mBankW, mBankE);
    if (mBanks > 0.0001) {
      h = h * (1.0 - mBanks) + 2.0 * mBanks;
    }
    if (x > 241.0 && x < 429.0 && z > -72.0 && z < 2.0) {
      const mx = 1.0 - smoothstepJS(85.0, 92.0, Math.abs(x - 335.0));
      const mz = 1.0 - smoothstepJS(29.0, 35.0, Math.abs(z + 35.0));
      const mHan = mx * mz;
      if (mHan > 0.0001) {
        h = h * (1.0 - mHan) + (-1.6) * mHan;
      }
    }
  }

  // Hang Sơn Đoòng (395, -185): sunken jungle cavern bowl (r = 48m, floor y = 3.0m) + towering karst rim (r = 50..74m, y = 38.0m)
  if (x > 316.0 && x < 474.0 && z > -264.0 && z < -106.0) {
    const dSonDoong = Math.hypot(x - 395.0, z + 185.0);
    if (dSonDoong < 76.0) {
      const outMask = 1.0 - smoothstepJS(62.0, 76.0, dSonDoong);
      const crag = 1.8 * Math.sin(x * 0.11 - z * 0.09) * smoothstepJS(48.0, 56.0, dSonDoong);
      let ridgeProfile = 3.0 + (35.0 + crag) * smoothstepJS(46.0, 55.0, dSonDoong);
      // SW walk-in canyon cut opening the entrance portal cleanly at floor y = 3.0m
      const sAng = Math.atan2(z + 185.0, x - 395.0);
      const diffP = Math.abs(Math.atan2(Math.sin(sAng - 2.7646), Math.cos(sAng - 2.7646)));
      if (diffP < 0.28 && dSonDoong > 42.0 && dSonDoong < 62.0) {
        const canyonMask = 1.0 - smoothstepJS(0.12, 0.28, diffP);
        ridgeProfile = ridgeProfile * (1.0 - canyonMask) + 3.0 * canyonMask;
      }
      h = h * (1.0 - outMask) + ridgeProfile * outMask;
    }
  }

  // Phong Nha - Kẻ Bàng (292, -268): wide emerald Sông Son inlet flanked far back by cliff walls at x = 250 & x = 330
  if (x > 240.0 && x < 342.0 && z > -322.0 && z < -208.0) {
    const zBand = smoothstepJS(-318.0, -304.0, z) * (1.0 - smoothstepJS(-262.0, -242.0, z));
    if (zBand > 0.0001) {
      const mCliffW = x < 268.0 ? (1.0 - smoothstepJS(5.0, 12.0, Math.abs(x - 250.0))) * zBand : 0.0;
      const mCliffE = x > 316.0 ? (1.0 - smoothstepJS(5.0, 12.0, Math.abs(x - 330.0))) * zBand : 0.0;
      const mCliffs = Math.max(mCliffW, mCliffE);
      if (mCliffs > 0.0001) {
        h = h * (1.0 - mCliffs) + 32.0 * mCliffs;
      }
    }
    if (x > 262.0 && x < 322.0 && z > -318.0 && z < -210.0) {
      const mx = 1.0 - smoothstepJS(22.0, 27.0, Math.abs(x - 292.0));
      const mz = smoothstepJS(-316.0, -304.0, z) * (1.0 - smoothstepJS(-222.0, -210.0, z));
      const mChan = mx * mz;
      if (mChan > 0.0001) {
        h = h * (1.0 - mChan) + (-1.6) * mChan;
      }
    }
  }

  // Thánh địa Mỹ Sơn (-350, -155): expanded sheltered flat emerald valley floor (r = 44m, y = 4.0m, skirt r = 60m)
  if (x > -414.0 && x < -286.0 && z > -219.0 && z < -91.0) {
    const dMySon = Math.hypot(x + 350.0, z + 155.0);
    if (dMySon < 60.0) {
      const m = 1.0 - smoothstepJS(44.0, 60.0, dMySon);
      h = h * (1.0 - m) + 4.0 * m;
    }
  }

  // Tháp Chàm Poshanư (435, 95): expanded coastal ochre sandstone headland bluff (r = 34m, y = 20.0m, skirt r = 58m)
  if (x > 374.0 && x < 496.0 && z > 34.0 && z < 156.0) {
    const dPoshanu = Math.hypot(x - 435.0, z - 95.0);
    if (dPoshanu < 58.0) {
      const m = 1.0 - smoothstepJS(34.0, 58.0, dPoshanu);
      h = h * (1.0 - m) + 20.0 * m;
    }
  }

  // Biển hồ T'Nưng (Pleiku) (-455, 42): 85m crater lake (r = 42m, bed y = -1.8m) + dark basalt pine rim (r = 45..74m, y = 14.0m, flat east ledge around (-405, 42))
  if (x > -535.0 && x < -375.0 && z > -38.0 && z < 122.0) {
    const dBienHo = Math.hypot(x + 455.0, z - 42.0);
    if (dBienHo < 78.0) {
      const outMask = 1.0 - smoothstepJS(60.0, 76.0, dBienHo);
      const craterProfile = -1.8 + 15.8 * smoothstepJS(39.0, 45.5, dBienHo);
      h = h * (1.0 - outMask) + craterProfile * outMask;
    }
  }

  // Thung lũng Tình Yêu / Đồi Langbiang (Đà Lạt) (-375, 165): expanded highland pine plateau (r = 44m, y = 34.0m, skirt out to r = 76m)
  if (x > -456.0 && x < -294.0 && z > 84.0 && z < 246.0) {
    const dDaLat = Math.hypot(x + 375.0, z - 165.0);
    if (dDaLat < 76.0) {
      const m = 1.0 - smoothstepJS(44.0, 76.0, dDaLat);
      h = h * (1.0 - m) + 34.0 * m;
    }
  }

  // 9. Miền Nam & Hải Đảo (z > +130 to +620)
  // Saigon Grand Heritage Park (z in [145, 318], x in [-260, +260], flat landscaped park y = 1.40m)
  if (z > 132.0 && z < 332.0 && absX < 276.0) {
    const sx = 1.0 - smoothstepJS(256.0, 276.0, absX);
    const sz = smoothstepJS(132.0, 145.0, z) * (1.0 - smoothstepJS(318.0, 332.0, z));
    const mSaigon = sx * sz;
    if (mSaigon > 0.0001) {
      h = h * (1.0 - mSaigon) + 1.40 * mSaigon;
    }
  }

  // Địa đạo Củ Chi (-255, 270): expanded red-laterite bamboo clearing (r = 42m, y = 3.0m) for 9-tier Bến Dược tower & trenches
  if (x > -315.0 && x < -195.0 && z > 210.0 && z < 330.0) {
    const dCuChi = Math.hypot(x + 255.0, z - 270.0);
    if (dCuChi < 56.0) {
      const m = 1.0 - smoothstepJS(42.0, 56.0, dCuChi);
      h = h * (1.0 - m) + 3.0 * m;
    }
  }

  // Tháp Bà Ponagar (Nha Trang) (+265, 275): granite Cù Lao hillock (expanded flat crown r = 30m, y = 17.5m, skirt r = 56m)
  if (x > 206.0 && x < 324.0 && z > 216.0 && z < 334.0) {
    const dPonagar = Math.hypot(x - 265.0, z - 275.0);
    if (dPonagar < 56.0) {
      const m = 1.0 - smoothstepJS(30.0, 56.0, dPonagar);
      h = h * (1.0 - m) + 17.5 * m;
    }
  }

  // Mekong Delta & Trà Sư Wetland Basin (z in [330, 440], x in [-340, +340])
  if (z > 316.0 && z < 458.0 && absX < 358.0) {
    const dxM = 1.0 - smoothstepJS(336.0, 358.0, absX);
    const dzM = smoothstepJS(322.0, 332.0, z) * (1.0 - smoothstepJS(436.0, 448.0, z));
    const mDelta = dxM * dzM;
    if (mDelta > 0.0001) {
      h = h * (1.0 - mDelta) + 0.80 * mDelta;
    }

    // Broad Mekong River channel (z ~ 365±24, x in [-210, -24], bed y = -1.5m) for Chợ nổi Cái Răng (-72, 365)
    if (x > -222.0 && x < -14.0 && z > 328.0 && z < 402.0) {
      const zCenter = 365.0 + 7.0 * Math.sin((x + 72.0) * 0.025);
      const mx = smoothstepJS(-218.0, -204.0, x) * (1.0 - smoothstepJS(-28.0, -16.0, x));
      const mz = 1.0 - smoothstepJS(20.0, 26.5, Math.abs(z - zCenter));
      const mMekong = mx * mz;
      if (mMekong > 0.0001) {
        h = h * (1.0 - mMekong) + (-1.5) * mMekong;
      }
    }

    // Flooded emerald wetland basin (-245, 395) (expanded r = 64m, bed y = -0.8m) for Rừng tràm Trà Sư
    if (x > -320.0 && x < -170.0 && z > 322.0 && z < 462.0) {
      const dTraSu = Math.hypot(x + 245.0, z - 395.0);
      if (dTraSu < 72.0) {
        const mTraSu = 1.0 - smoothstepJS(56.0, 68.0, dTraSu);
        h = h * (1.0 - mTraSu) + (-0.8) * mTraSu;
      }
    }

    // Broad south embankment highway (x in [-16, +16], z in [320, 455], y = 1.1m) leading down to Mũi Cà Mau
    if (absX < 20.0 && z > 318.0 && z < 458.0) {
      const mx = 1.0 - smoothstepJS(15.0, 20.0, absX);
      const mz = smoothstepJS(318.0, 326.0, z) * (1.0 - smoothstepJS(450.0, 458.0, z));
      const mPath = mx * mz;
      if (mPath > 0.0001) {
        h = h * (1.0 - mPath) + 1.1 * mPath;
      }
    }
  }

  // Southern Pearl Sea (z > 445, bed y = -2.2m) + 3 large real-scale coastal cape/islands
  if (z > 432.0) {
    const southCoastZ = 445.0 + 8.0 * Math.sin(x * 0.014) * Math.sin(x * 0.006);
    const southSeaMask = smoothstepJS(southCoastZ - 6.0, southCoastZ + 16.0, z);
    if (southSeaMask > 0.0001) {
      h = h * (1.0 - southSeaMask) + (-2.2) * southSeaMask;
    }

    // Mũi Cà Mau expanded dry cape headland (0, 485): x in [-34, +34], z in [440, 518], y = +0.95m (for GPS 0001, Con Tàu, Hanoi Flag Tower & mangroves)
    if (absX < 42.0 && z > 436.0 && z < 528.0) {
      const mx = 1.0 - smoothstepJS(32.0, 40.0, absX);
      const mz = smoothstepJS(436.0, 444.0, z) * (1.0 - smoothstepJS(514.0, 524.0, z));
      const mCape = mx * mz;
      if (mCape > 0.0001) {
        h = h * (1.0 - mCape) + 0.95 * mCape;
      }
    }

    // Phú Quốc - Đảo Ngọc (-335, 515): expanded r = 74m with flat northern resort & fish-sauce terrace (z < 508 -> y = 1.55m) rising smoothly to 11.5m southern ridge
    if (x > -416.0 && x < -254.0 && z > 434.0 && z < 596.0) {
      const dPQ = Math.hypot(x + 335.0, z - 515.0);
      if (dPQ < 78.0) {
        const mPQ = 1.0 - smoothstepJS(68.0, 78.0, dPQ);
        const dRidgePQ = Math.hypot(x + 335.0, z - 536.0);
        const hillRisePQ = (1.0 - smoothstepJS(10.0, 40.0, dRidgePQ)) * smoothstepJS(506.0, 524.0, z);
        const profile = 1.55 + 9.95 * hillRisePQ;
        h = h * (1.0 - mPQ) + profile * mPQ;
      }
    }

    // Côn Đảo (+335, 510): expanded r = 74m with flat northern colonial port & prison quarter (z < 504 -> y = 2.0m) rising smoothly to 17.5m southern granite ridge
    if (x > 254.0 && x < 416.0 && z > 429.0 && z < 591.0) {
      const dCD = Math.hypot(x - 335.0, z - 510.0);
      if (dCD < 78.0) {
        const mCD = 1.0 - smoothstepJS(68.0, 78.0, dCD);
        const dRidgeCD = Math.hypot(x - 335.0, z - 532.0);
        const hillRiseCD = (1.0 - smoothstepJS(10.0, 38.0, dRidgeCD)) * smoothstepJS(504.0, 522.0, z);
        const profile = 2.0 + 15.5 * hillRiseCD;
        h = h * (1.0 - mCD) + profile * mCD;
      }
    }
  }

  // 9b. Outer Macro Cultural Sanctuary Ring (4800m × 4800m expansion; fast-guarded outside inner core)
  if (absX > 450.0 || z < -268.0 || z > 270.0) {
    // M1: TamCocMacroKarstValley (680, -320) - 420×320m golden rice plain + Ngô Đồng river canal
    if (x > 468.0 && x < 905.0 && z > -445.0 && z < -158.0) {
      const mx = smoothstepJS(468.0, 492.0, x) * (1.0 - smoothstepJS(880.0, 905.0, x));
      const mz = smoothstepJS(-445.0, -420.0, z) * (1.0 - smoothstepJS(-182.0, -158.0, z));
      const mTamCoc = mx * mz;
      if (mTamCoc > 0.0001) {
        h = h * (1.0 - mTamCoc) + 1.25 * mTamCoc;
        const canalCenterZ = -308.0 + 18.0 * Math.sin((x - 680.0) * 0.016);
        const mCanal =
          (1.0 - smoothstepJS(7.5, 13.0, Math.abs(z - canalCenterZ))) *
          smoothstepJS(495.0, 520.0, x) *
          (1.0 - smoothstepJS(845.0, 875.0, x));
        if (mCanal > 0.0001) {
          h = h * (1.0 - mCanal) + (-1.15) * mCanal;
        }
      }
    }

    // M2: HoiAnGrandLanternQuarter pulled inward to (475, 55) - town plaza (y = 1.35m)
    if (x > 345.0 && x < 610.0 && z > -50.0 && z < 160.0) {
      const mx = smoothstepJS(345.0, 365.0, x) * (1.0 - smoothstepJS(590.0, 610.0, x));
      const mz = smoothstepJS(-50.0, -32.0, z) * (1.0 - smoothstepJS(142.0, 160.0, z));
      const mHoiAnQ = mx * mz;
      if (mHoiAnQ > 0.0001) {
        h = h * (1.0 - mHoiAnQ) + 1.35 * mHoiAnQ;
      }
    }

    // M3: HoaiRiverNightPromenade pulled inward to (560, 125) - banks (y = 1.35m) + river channel (y = -1.35m)
    if (x > 400.0 && x < 725.0 && z > 78.0 && z < 252.0) {
      const mx = smoothstepJS(400.0, 422.0, x) * (1.0 - smoothstepJS(703.0, 725.0, x));
      const mz = smoothstepJS(78.0, 96.0, z) * (1.0 - smoothstepJS(232.0, 252.0, z));
      const mProm = mx * mz;
      if (mProm > 0.0001) {
        h = h * (1.0 - mProm) + 1.35 * mProm;
        const mRiver =
          smoothstepJS(418.0, 440.0, x) *
          (1.0 - smoothstepJS(684.0, 706.0, x)) *
          smoothstepJS(104.0, 118.0, z) *
          (1.0 - smoothstepJS(182.0, 196.0, z));
        if (mRiver > 0.0001) {
          h = h * (1.0 - mRiver) + (-1.35) * mRiver;
        }
      }
    }

    // N8: SaigonModernSkylineComplex (560, 320) - Landmark 81 & Bến Bạch Đằng park (1.85m) + Sông Sài Gòn channel (-2.2m)
    if (x > 498.0 && x < 614.0 && z > 252.0 && z < 402.0) {
      const mzSG = smoothstepJS(252.0, 266.0, z) * (1.0 - smoothstepJS(388.0, 402.0, z));
      if (x < 582.0) {
        const mxBank = smoothstepJS(498.0, 514.0, x) * (1.0 - smoothstepJS(575.0, 581.0, x));
        const mBank = mxBank * mzSG;
        if (mBank > 0.0001) {
          h = h * (1.0 - mBank) + 1.85 * mBank;
        }
      }
      if (x > 576.0 && x < 612.0) {
        const mxChan = smoothstepJS(576.0, 581.0, x) * (1.0 - smoothstepJS(604.0, 611.0, x));
        const mChan = mxChan * mzSG;
        if (mChan > 0.0001) {
          h = h * (1.0 - mChan) + (-2.2) * mChan;
        }
      }
    }

    // M4: HueGrandImperialPalace (-682, 80) - full walled Hoàng Cung Huế compound plateau (y = 1.65m)
    if (x > -784.0 && x < -540.0 && z > -32.0 && z < 196.0) {
      const mx = smoothstepJS(-784.0, -772.0, x) * (1.0 - smoothstepJS(-558.0, -540.0, x));
      const mz = smoothstepJS(-32.0, -16.0, z) * (1.0 - smoothstepJS(180.0, 196.0, z));
      const mHueP = mx * mz;
      if (mHueP > 0.0001) {
        h = h * (1.0 - mHueP) + 1.65 * mHueP;
      }
    }

    // M9: TayNguyenBrocade Vista Plateau (-840, 120) - kept cleanly East of x = -892 so Chùa Thiên Mụ (-960, 120) sits at river level!
    if (x > -892.0 && x < -784.0 && z > 8.0 && z < 258.0) {
      const mx = smoothstepJS(-892.0, -874.0, x) * (1.0 - smoothstepJS(-804.0, -784.0, x));
      const mz = smoothstepJS(8.0, 38.0, z) * (1.0 - smoothstepJS(228.0, 258.0, z));
      const mTN = mx * mz;
      if (mTN > 0.0001) {
        h = h * (1.0 - mTN) + 14.0 * mTN;
      }
    }

    // N5: ThienMuPagodaHueComplex (-960, 120) - Hà Khê Hill north bank (1.35m..5.4m) + Sông Hương river basin (-2.2m)
    if (x > -1022.0 && x < -896.0 && z > 48.0 && z < 216.0) {
      const mxTM = smoothstepJS(-1022.0, -1006.0, x) * (1.0 - smoothstepJS(-912.0, -896.0, x));
      if (z < 162.0) {
        const mzHill = smoothstepJS(48.0, 62.0, z) * (1.0 - smoothstepJS(154.0, 161.0, z));
        const mHill = mxTM * mzHill;
        if (mHill > 0.0001) {
          const hillRise = 1.35 + 4.05 * (1.0 - smoothstepJS(68.0, 154.0, z));
          h = h * (1.0 - mHill) + hillRise * mHill;
        }
      }
      if (z > 156.0) {
        const mzRiv = smoothstepJS(156.5, 162.0, z) * (1.0 - smoothstepJS(204.0, 215.0, z));
        const mRiv = mxTM * mzRiv;
        if (mRiv > 0.0001) {
          h = h * (1.0 - mRiv) + (-2.2) * mRiv;
        }
      }
    }

    // M5: DaiLienHoaLotusSanctuary (0, -560) - circular marble lotus island (r < 54m basin -1.25m, r=54..92m marble esplanade 1.45m)
    if (absX < 114.0 && z > -674.0 && z < -446.0) {
      const dLotus = Math.hypot(x, z + 560.0);
      if (dLotus < 112.0) {
        const islandMask = 1.0 - smoothstepJS(88.0, 112.0, dLotus);
        const basinMask = 1.0 - smoothstepJS(46.0, 56.0, dLotus);
        const lotusElev = 1.45 * (1.0 - basinMask) + (-1.25) * basinMask;
        h = h * (1.0 - islandMask) + lotusElev * islandMask;
      }
    }

    // M6: DuongLamAncientVillageMacro (-640, -180) - 320×280m Red River Delta courtyard (y = 2.2m)
    if (x > -805.0 && x < -480.0 && z > -318.0 && z < -45.0) {
      const mx = smoothstepJS(-805.0, -780.0, x) * (1.0 - smoothstepJS(-505.0, -480.0, x));
      const mz = smoothstepJS(-318.0, -295.0, z) * (1.0 - smoothstepJS(-68.0, -45.0, z));
      const mDL = mx * mz;
      if (mDL > 0.0001) {
        h = h * (1.0 - mDL) + 2.2 * mDL;
      }
    }

    // M7: LongVanLacquerValleyMacro (820, -80) - 360×300m lacquer valley floor (y = 2.0m)
    if (x > 635.0 && x < 1005.0 && z > -225.0 && z < 65.0) {
      const mx = smoothstepJS(635.0, 662.0, x) * (1.0 - smoothstepJS(978.0, 1005.0, x));
      const mz = smoothstepJS(-225.0, -200.0, z) * (1.0 - smoothstepJS(40.0, 65.0, z));
      const mLV = mx * mz;
      if (mLV > 0.0001) {
        h = h * (1.0 - mLV) + 2.0 * mLV;
      }
    }

    // M8: DongSonSunSanctuaryMacro (-680, 420) - 340×300m solar plaza terrace (y = 1.8m)
    if (x > -855.0 && x < -505.0 && z > 265.0 && z < 575.0) {
      const mx = smoothstepJS(-855.0, -826.0, x) * (1.0 - smoothstepJS(-534.0, -505.0, x));
      const mz = smoothstepJS(265.0, 294.0, z) * (1.0 - smoothstepJS(546.0, 575.0, z));
      const mDS = mx * mz;
      if (mDS > 0.0001) {
        h = h * (1.0 - mDS) + 1.8 * mDS;
      }
    }

    // M10: DatNuocHeroicCanyonMacro (-560, -640) - canyon amphitheater floor (18m) & carved horseshoe cliff rim (42m)
    if (x > -755.0 && x < -365.0 && z > -775.0 && z < -505.0) {
      const mx = smoothstepJS(-755.0, -720.0, x) * (1.0 - smoothstepJS(-400.0, -365.0, x));
      const mz = smoothstepJS(-775.0, -740.0, z) * (1.0 - smoothstepJS(-535.0, -505.0, z));
      const mCanyon = mx * mz;
      if (mCanyon > 0.0001) {
        const dRimX = smoothstepJS(88.0, 130.0, Math.abs(x + 560.0));
        const dRimZ = 1.0 - smoothstepJS(-748.0, -712.0, z);
        const rimFactor = Math.max(dRimX, dRimZ);
        const rimCrag = rimFactor * (6.5 * Math.sin(x * 0.028 + z * 0.022) + 3.8 * Math.cos(x * 0.055 - z * 0.044));
        const canyonElev = 18.0 + 24.0 * rimFactor + rimCrag;
        h = h * (1.0 - mCanyon) + canyonElev * mCanyon;
      }
    }

    // M11: HistoricalMemoryColonnadeMacro (0, -320) - basalt promenade (z in [-342, -274]) keeping (0, -360) < -1.0!
    if (absX < 138.0 && z > -352.0 && z < -266.0) {
      const mx = 1.0 - smoothstepJS(116.0, 138.0, absX);
      const mz = smoothstepJS(-352.0, -338.0, z) * (1.0 - smoothstepJS(-280.0, -266.0, z));
      const mMem = mx * mz;
      if (mMem > 0.0001) {
        h = h * (1.0 - mMem) + 1.65 * mMem;
      }
    }

    // M13: TruongSonMonsoonJungleGorge (740, -560) - jungle gorge floor (2.4m) & towering side karst ridges (34m)
    if (x > 525.0 && x < 955.0 && z > -735.0 && z < -445.0) {
      const mx = smoothstepJS(525.0, 560.0, x) * (1.0 - smoothstepJS(920.0, 955.0, x));
      const mz = smoothstepJS(-735.0, -700.0, z) * (1.0 - smoothstepJS(-475.0, -445.0, z));
      const mGorge = mx * mz;
      if (mGorge > 0.0001) {
        const wallX = smoothstepJS(58.0, 94.0, Math.abs(x - 740.0));
        const wallZ = 1.0 - smoothstepJS(-678.0, -636.0, z);
        const gorgeElev = 2.4 + 31.6 * Math.max(wallX, wallZ);
        h = h * (1.0 - mGorge) + gorgeElev * mGorge;
      }
    }

    // M14: DienBienHighlandCitadelMacro (-820, -520) - bastion hill (28m) & sweeping organic jagged mountain crag arc
    if (x > -1025.0 && x < -615.0 && z > -695.0 && z < -345.0) {
      const mx = smoothstepJS(-1025.0, -990.0, x) * (1.0 - smoothstepJS(-650.0, -615.0, x));
      const mz = smoothstepJS(-695.0, -660.0, z) * (1.0 - smoothstepJS(-380.0, -345.0, z));
      const mDB = mx * mz;
      if (mDB > 0.0001) {
        const ridgeBack = 1.0 - smoothstepJS(-618.0, -568.0, z);
        const ridgeSide = smoothstepJS(88.0, 132.0, Math.abs(x + 820.0));
        // FIX HV10-3: Carve genuine -4.5m deep A1 Hill explosive crater depression at (-798, -504, r=16m)
        const dCrater = Math.hypot(x + 798.0, z + 504.0);
        const craterDip = (1.0 - smoothstepJS(2.0, 16.0, dCrater)) * 4.5;
        const ridgeArc = Math.max(ridgeBack, ridgeSide);
        const dbCrag = ridgeArc * (9.5 * Math.sin(x * 0.022 + z * 0.019) + 5.2 * Math.cos(x * 0.048 - z * 0.037));
        const dbElev = 28.0 + 32.0 * ridgeArc + dbCrag - craterDip;
        h = h * (1.0 - mDB) + dbElev * mDB;
      }
    }

    // M15: BachDangGrandArmadaMacro (-240, -760) - wide river estuary (-2.2m) & forested flank riverbanks (2.6m)
    if (x > -478.0 && x < -6.0 && z > -945.0 && z < -585.0) {
      const mWestBank =
        smoothstepJS(-478.0, -460.0, x) *
        (1.0 - smoothstepJS(-430.0, -412.0, x)) *
        smoothstepJS(-920.0, -895.0, z) *
        (1.0 - smoothstepJS(-670.0, -645.0, z));
      const mEastBank =
        smoothstepJS(-55.0, -42.0, x) *
        (1.0 - smoothstepJS(-20.0, -6.0, x)) *
        smoothstepJS(-925.0, -900.0, z) *
        (1.0 - smoothstepJS(-715.0, -695.0, z));
      const mBanks = Math.max(mWestBank, mEastBank);
      if (mBanks > 0.0001) {
        h = h * (1.0 - mBanks) + 2.6 * mBanks;
      }
    }

    // N1: BaDinhMausoleumComplex (-940, -120) - ceremonial Ba Đình Plaza, Phủ Chủ Tịch & Nhà Sàn Bác Hồ terrace (2.2m)
    if (x > -1036.0 && x < -832.0 && z > -205.0 && z < -35.0) {
      const mxBD = smoothstepJS(-1036.0, -1014.0, x) * (1.0 - smoothstepJS(-854.0, -832.0, x));
      const mzBD = smoothstepJS(-205.0, -185.0, z) * (1.0 - smoothstepJS(-55.0, -35.0, z));
      const mBD = mxBD * mzBD;
      if (mBD > 0.0001) {
        h = h * (1.0 - mBD) + 2.2 * mBD;
      }
    }

    // N2: HanoiOperaLongBienComplex (1040, -240) - Opera House Square (2.4m) + Sông Hồng channel (-1.8m) + Gia Lâm bank (2.2m)
    if (x > 942.0 && x < 1132.0 && z > -332.0 && z < -148.0) {
      const mzLB = smoothstepJS(-332.0, -314.0, z) * (1.0 - smoothstepJS(-166.0, -148.0, z));
      if (x < 1042.0) {
        const mxOp = smoothstepJS(942.0, 960.0, x) * (1.0 - smoothstepJS(1034.0, 1041.0, x));
        const mOp = mxOp * mzLB;
        if (mOp > 0.0001) {
          h = h * (1.0 - mOp) + 2.4 * mOp;
        }
      }
      if (x > 1036.0 && x < 1104.0) {
        const mxRiv = smoothstepJS(1036.0, 1042.0, x) * (1.0 - smoothstepJS(1096.0, 1103.0, x));
        const mRiv = mxRiv * mzLB;
        if (mRiv > 0.0001) {
          h = h * (1.0 - mRiv) + (-1.8) * mRiv;
        }
      }
      if (x > 1098.0) {
        const mxEast = smoothstepJS(1098.0, 1105.0, x) * (1.0 - smoothstepJS(1120.0, 1132.0, x));
        const mEast = mxEast * mzLB;
        if (mEast > 0.0001) {
          h = h * (1.0 - mEast) + 2.2 * mEast;
        }
      }
    }

    // N3: BaiDinhHoaLuComplex (460, -640) - dry Ninh Bình sanctuary hillside (2.4m..6.2m) overriding Hạ Long sea!
    if (x > 372.0 && x < 532.0 && z > -718.0 && z < -556.0) {
      const mxBDH = smoothstepJS(372.0, 390.0, x) * (1.0 - smoothstepJS(514.0, 532.0, x));
      const mzBDH = smoothstepJS(-718.0, -700.0, z) * (1.0 - smoothstepJS(-574.0, -556.0, z));
      const mBDH = mxBDH * mzBDH;
      if (mBDH > 0.0001) {
        const slopeRise = 2.4 + 3.8 * (1.0 - smoothstepJS(-692.0, -590.0, z)) * smoothstepJS(425.0, 448.0, x);
        h = h * (1.0 - mBDH) + slopeRise * mBDH;
      }
    }

    // N4: YenTuSacredMountainComplex (240, -780) - forested sacred mountain base (2.8m..14.0m) overriding Hạ Long sea!
    if (x > 165.0 && x < 315.0 && z > -852.0 && z < -698.0) {
      const mxYT = smoothstepJS(165.0, 188.0, x) * (1.0 - smoothstepJS(292.0, 315.0, x));
      const mzYT = smoothstepJS(-852.0, -830.0, z) * (1.0 - smoothstepJS(-718.0, -698.0, z));
      const mYT = mxYT * mzYT;
      if (mYT > 0.0001) {
        const ytRise = 2.8 + 11.2 * (1.0 - smoothstepJS(-816.0, -732.0, z)) * (1.0 - smoothstepJS(32.0, 62.0, Math.abs(x - 240.0)));
        h = h * (1.0 - mYT) + ytRise * mYT;
      }
    }

    // N6: ThanhNhaHoCitadelComplex (-1120, -360) - dry UNESCO Tây Đô limestone plain (2.4m) overriding northern bay water!
    if (x > -1218.0 && x < -1024.0 && z > -446.0 && z < -238.0) {
      const mxTNH = smoothstepJS(-1218.0, -1194.0, x) * (1.0 - smoothstepJS(-1046.0, -1024.0, x));
      const mzTNH = smoothstepJS(-446.0, -422.0, z) * (1.0 - smoothstepJS(-260.0, -238.0, z));
      const mTNH = mxTNH * mzTNH;
      if (mTNH > 0.0001) {
        h = h * (1.0 - mTNH) + 2.4 * mTNH;
      }
    }

    // N7: Biển Đông Sovereign Ocean Basin (x > 935, z > 72 -> -3.8m) for Hoàng Sa (1060, 160), Trường Sa (955, 555) & DK1 (1045, 582)
    if (x > 935.0 && z > 72.0) {
      const mEastSea = smoothstepJS(935.0, 968.0, x) * smoothstepJS(72.0, 104.0, z);
      if (mEastSea > 0.0001) {
        h = h * (1.0 - mEastSea) + (-3.8) * mEastSea;
      }
    }

    // N9: TayNinhSacredComplex (-540, 680) - dry Tây Ninh plain (2.0m) overriding Southern Sea for Núi Bà Đen & Tòa Thánh Cao Đài!
    if (x > -662.0 && x < -418.0 && z > 574.0 && z < 796.0) {
      const mxTN = smoothstepJS(-662.0, -636.0, x) * (1.0 - smoothstepJS(-444.0, -418.0, x));
      const mzTN = smoothstepJS(574.0, 598.0, z) * (1.0 - smoothstepJS(772.0, 796.0, z));
      const mTNS = mxTN * mzTN;
      if (mTNS > 0.0001) {
        h = h * (1.0 - mTNS) + 2.0 * mTNS;
      }
    }
  }

  // 10. Outer Mountain Border Ring pushed outside |x| > 1650 or z > 1580 (fades smoothly north of Hạ Long Bay)
  const rimDist = Math.max(0.0, Math.max(absX - 1650.0, z - 1580.0));
  if (rimDist > 0.0 && z > -620.0) {
    const rimRise = Math.min(96.0, rimDist * 0.24) * (0.75 + 0.25 * Math.sin(x * 0.015 + z * 0.014));
    h += rimRise * smoothstepJS(-620.0, -420.0, z);
  }

  return h;
}

/**
 * Evaluates smooth surface normal of the Vietnam Heritage terrain in O(1) time.
 */
export function getVietnamHeritageNormal(
  x: number,
  z: number,
  target = new THREE.Vector3()
): THREE.Vector3 {
  const eps = 0.12;
  const hL = getVietnamHeritageHeight(x - eps, z);
  const hR = getVietnamHeritageHeight(x + eps, z);
  const hD = getVietnamHeritageHeight(x, z - eps);
  const hU = getVietnamHeritageHeight(x, z + eps);
  return target.set(hL - hR, 2.0 * eps, hD - hU).normalize();
}

/**
 * Generates an intricate procedural Trống Đồng Đông Sơn (Đông Sơn Bronze Drum)
 * circular plaza medallion texture (albedo + normal + roughness) using pure Uint8Array DataTextures.
 */
export function createDongSonBronzeTextures(
  size = 512,
  renderer?: THREE.WebGLRenderer
): {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
} {
  const colorData = new Uint8Array(size * size * 4);
  const heightBuf = new Float32Array(size * size);
  const roughData = new Uint8Array(size * size * 4);

  const clampB = (v: number) => (v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0);

  for (let py = 0; py < size; py++) {
    const ny = (py / size - 0.5) * 2.0;
    for (let px = 0; px < size; px++) {
      const nx = (px / size - 0.5) * 2.0;
      const r = Math.hypot(nx, ny);
      const ang = Math.atan2(ny, nx);
      const idx = py * size + px;
      const cIdx = idx * 4;

      // Subtle brushed bronze / carved stone micro-grain
      const grain = Math.sin(nx * 97.0 + ny * 53.0) * Math.cos(nx * 41.0 - ny * 89.0) * 0.5 + 0.5;

      // FIX HV01-1: Concentric Ngọc Lũ Heger I bronze drum bands (authentic proportions per ref 38)
      let relief = 0.22 + grain * 0.04;
      let isGoldBronze = false;

      if (r < 0.23) {
        // Prominent 14-pointed central Sun Star (r = 0.23) with raised center boss (r = 0.065) & peacock-feather fillers
        if (r < 0.065) {
          relief = 0.94 - r * 1.4;
          isGoldBronze = true;
        } else {
          const sector = ((((ang / (Math.PI * 2)) % 1) + 1) % 1) * 14.0;
          const frac = Math.abs((sector % 1.0) - 0.5) * 2.0; // 0 at gap center, 1 at ray tip
          const starHalfWidth = Math.max(0.0, (0.228 - r) * 4.8);
          if (frac > 1.0 - Math.min(0.96, starHalfWidth)) {
            relief = 0.92 - r * 0.9;
            isGoldBronze = true;
          } else {
            // Inter-ray triangular peacock-feather (lông công) chevrons + dotted eye
            const eyeDist = Math.hypot((frac - 0.0) * 0.06, r - 0.165);
            const feather =
              eyeDist < 0.014 || (r > 0.095 && r < 0.215 && frac < 0.52 - (r - 0.095) * 2.2)
                ? 0.72
                : 0.22;
            relief = feather;
            isGoldBronze = feather > 0.5;
          }
        }
      } else if (r < 0.30) {
        // Band 1: Double-ring, comb-teeth & 42 tangent-linked dotted circles
        const bandT = (r - 0.23) / 0.07;
        const border = bandT < 0.15 || bandT > 0.85;
        const cellAngle = (Math.PI * 2.0) / 42.0;
        const localA = ((((ang % cellAngle) + cellAngle) % cellAngle) - cellAngle * 0.5) * 0.265;
        const localR = r - 0.265;
        const dCircle = Math.hypot(localA, localR);
        const isCircle = Math.abs(dCircle - 0.018) < 0.004 || dCircle < 0.0055;
        relief = border ? 0.86 : isCircle ? 0.78 : 0.24;
        isGoldBronze = relief > 0.52;
      } else if (r < 0.45) {
        // Band 2: Stilt houses with boat-shaped roofs, feathered dancers & rice pounders
        const bandT = (r - 0.30) / 0.15;
        const border = bandT < 0.08 || bandT > 0.92;
        const u = ((((ang / (Math.PI * 2)) % 1) + 1) % 1) * 12.0;
        const slot = u % 1.0;
        const idxSlot = Math.floor(u);
        if (border) {
          relief = 0.85;
          isGoldBronze = true;
        } else if (idxSlot % 6 === 0) {
          const houseW = Math.abs(slot - 0.5) < 0.34;
          const roofCurve = Math.abs(bandT - (0.58 + Math.pow((slot - 0.5) * 2.2, 2.0) * 0.16)) < 0.09;
          const pillars = Math.abs(slot - 0.32) < 0.05 || Math.abs(slot - 0.68) < 0.05;
          const motif = houseW && (roofCurve || (pillars && bandT < 0.58));
          relief = motif ? 0.82 : 0.23;
          isGoldBronze = motif;
        } else {
          const body = Math.abs(slot - 0.5) < 0.11 && bandT > 0.20 && bandT < 0.72;
          const plume = bandT >= 0.72 && bandT < 0.88 && Math.abs(slot - (0.5 + (bandT - 0.72) * 0.9)) < 0.10;
          const arms = bandT > 0.44 && bandT < 0.56 && Math.abs(slot - 0.5) < 0.28;
          relief = body || plume || arms ? 0.78 : 0.23;
          isGoldBronze = relief > 0.52;
        }
      } else if (r < 0.57) {
        // Band 3 (NEW): 10 Stylized Deer alternating with 10 Standing Lạc Birds
        const bandT = (r - 0.45) / 0.12;
        const border = bandT < 0.10 || bandT > 0.90;
        const u = ((((ang / (Math.PI * 2)) % 1) + 1) % 1) * 20.0;
        const slot = u % 1.0;
        const isDeer = Math.floor(u) % 2 === 0;
        if (border) {
          relief = 0.84;
          isGoldBronze = true;
        } else if (isDeer) {
          const torso = Math.abs(slot - 0.5) < 0.22 && Math.abs(bandT - 0.48) < 0.11;
          const legs = (Math.abs(slot - 0.34) < 0.05 || Math.abs(slot - 0.66) < 0.05) && bandT > 0.16 && bandT < 0.46;
          const neckHead = Math.abs(slot - 0.72) < 0.07 && bandT > 0.48 && bandT < 0.78;
          const antlers = slot > 0.55 && slot < 0.82 && Math.abs(bandT - 0.80) < 0.05;
          relief = torso || legs || neckHead || antlers ? 0.80 : 0.23;
          isGoldBronze = relief > 0.52;
        } else {
          const body = Math.abs(slot - 0.50) < 0.14 && Math.abs(bandT - 0.48) < 0.10;
          const beak = slot > 0.62 && slot < 0.86 && Math.abs(bandT - 0.56) < 0.05;
          const legs = Math.abs(slot - 0.48) < 0.04 && bandT > 0.18 && bandT < 0.42;
          relief = body || beak || legs ? 0.78 : 0.23;
          isGoldBronze = relief > 0.52;
        }
      } else if (r < 0.75) {
        // Band 4: 36 Crisp Counter-Clockwise Flying Lạc Birds (chim Lạc mỏ dài cánh mảnh)
        const bandT = (r - 0.57) / 0.18;
        const border = bandT < 0.08 || bandT > 0.92;
        const u = ((((ang / (Math.PI * 2)) % 1) + 1) % 1) * 36.0;
        const slot = u % 1.0;
        const torso = Math.abs(slot - 0.50) < 0.15 && Math.abs(bandT - 0.48) < 0.10;
        const beak =
          slot > 0.60 &&
          slot < 0.94 &&
          Math.abs(bandT - (0.50 + (slot - 0.60) * 0.14)) < (0.96 - slot) * 0.14;
        const crest =
          slot > 0.14 &&
          slot < 0.46 &&
          Math.abs(bandT - (0.58 + (0.46 - slot) * 0.52)) < 0.05;
        const wingUp = Math.abs(slot - 0.46) < 0.08 && bandT > 0.54 && bandT < 0.86;
        const wingDown = Math.abs(slot - 0.52) < 0.08 && bandT > 0.14 && bandT < 0.42;
        const tail = slot > 0.10 && slot < 0.36 && Math.abs(bandT - 0.36) < 0.055;
        relief = border ? 0.86 : torso || beak || crest || wingUp || wingDown || tail ? 0.86 : 0.22;
        isGoldBronze = relief > 0.52;
      } else if (r < 0.89) {
        // Band 5: Sawtooth triangles, comb hatches & concentric dotted rings
        const bandT = (r - 0.75) / 0.14;
        const border = bandT < 0.10 || bandT > 0.90;
        const teeth = Math.abs(((ang * 64.0) / Math.PI) % 2.0 - 1.0) > 0.50;
        const hatches = Math.sin(ang * 96.0) > 0.15;
        relief = border ? 0.86 : bandT < 0.5 ? (teeth ? 0.74 : 0.24) : hatches ? 0.72 : 0.24;
        isGoldBronze = relief > 0.52;
      } else if (r < 0.96) {
        // Band 6: Solid burnished bronze outer lip
        relief = 0.88;
        isGoldBronze = true;
      } else {
        relief = 0.20;
      }

      heightBuf[idx] = relief;

      if (r > 0.95) {
        // Stone border
        colorData[cIdx] = clampB(156 + grain * 18);
        colorData[cIdx + 1] = clampB(148 + grain * 16);
        colorData[cIdx + 2] = clampB(134 + grain * 14);
        roughData[cIdx] = 205;
      } else if (isGoldBronze) {
        // Polished fresh Đông Sơn bronze highlights (#A9773A)
        colorData[cIdx] = clampB(172 + relief * 48 + grain * 12);
        colorData[cIdx + 1] = clampB(120 + relief * 40 + grain * 10);
        colorData[cIdx + 2] = clampB(56 + relief * 18);
        roughData[cIdx] = clampB(86 - relief * 24);
      } else {
        // Verdigris-patina dark bronze recess (#4F6B5A)
        colorData[cIdx] = clampB(68 + relief * 22 + grain * 10);
        colorData[cIdx + 1] = clampB(96 + relief * 24 + grain * 12);
        colorData[cIdx + 2] = clampB(78 + relief * 18 + grain * 8);
        roughData[cIdx] = 158;
      }
      colorData[cIdx + 3] = 255;
      roughData[cIdx + 1] = roughData[cIdx];
      roughData[cIdx + 2] = roughData[cIdx];
      roughData[cIdx + 3] = 255;
    }
  }

  // Sobel normal map from heightBuf
  const normData = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    const py0 = (py - 1 + size) % size;
    const py1 = (py + 1) % size;
    for (let px = 0; px < size; px++) {
      const px0 = (px - 1 + size) % size;
      const px1 = (px + 1) % size;
      const dx = (heightBuf[py * size + px1] - heightBuf[py * size + px0]) * 5.2;
      const dy = (heightBuf[py1 * size + px] - heightBuf[py0 * size + px]) * 5.2;
      const invLen = 1.0 / Math.hypot(dx, dy, 1.0);
      const cIdx = (py * size + px) * 4;
      normData[cIdx] = clampB((-dx * invLen * 0.5 + 0.5) * 255);
      normData[cIdx + 1] = clampB((-dy * invLen * 0.5 + 0.5) * 255);
      normData[cIdx + 2] = clampB((invLen * 0.5 + 0.5) * 255);
      normData[cIdx + 3] = 255;
    }
  }

  const maxAniso =
    renderer && renderer.capabilities?.getMaxAnisotropy
      ? Math.min(8, renderer.capabilities.getMaxAnisotropy())
      : 1;

  const map = new THREE.DataTexture(colorData, size, size, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.needsUpdate = true;

  const normalMap = new THREE.DataTexture(normData, size, size, THREE.RGBAFormat);
  normalMap.anisotropy = maxAniso;
  normalMap.generateMipmaps = true;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat);
  roughnessMap.anisotropy = maxAniso;
  roughnessMap.generateMipmaps = true;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.needsUpdate = true;

  return { map, normalMap, roughnessMap };
}

/**
 * Generates brushed champagne-gold anodized PBR normal & roughness maps for Cầu Vàng (Golden Bridge).
 */
export function createGoldenBridgeMetalPbrTextures(
  size = 256,
  renderer?: THREE.WebGLRenderer
): {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
} {
  const colorData = new Uint8Array(size * size * 4);
  const normData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);

  const clampB = (v: number) => (v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const panelSeam = Math.abs((v * 4.0) % 1.0 - 0.5) > 0.485 ? 1.0 : 0.0;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const brush =
        Math.sin(u * 190.0 + Math.sin(v * 23.0) * 1.5) * 0.5 +
        Math.cos(v * 42.0 + u * 11.0) * 0.25;
      const seamX = Math.abs((u * 4.0) % 1.0 - 0.5) > 0.488 ? 1.0 : 0.0;
      const seam = Math.max(panelSeam, seamX);

      const idx = (y * size + x) * 4;
      const shade = 1.0 - seam * 0.22 + brush * 0.04;
      colorData[idx] = clampB(234 * shade);
      colorData[idx + 1] = clampB(184 * shade);
      colorData[idx + 2] = clampB(72 * shade);
      colorData[idx + 3] = 255;

      const nx = brush * 0.14 + seamX * 0.28;
      const ny = seam * 0.34;
      const inv = 1.0 / Math.hypot(nx, ny, 1.0);
      normData[idx] = clampB((-nx * inv * 0.5 + 0.5) * 255);
      normData[idx + 1] = clampB((-ny * inv * 0.5 + 0.5) * 255);
      normData[idx + 2] = clampB((inv * 0.5 + 0.5) * 255);
      normData[idx + 3] = 255;

      const rough = clampB((0.22 + Math.abs(brush) * 0.08 + seam * 0.28) * 255);
      roughData[idx] = rough;
      roughData[idx + 1] = rough;
      roughData[idx + 2] = rough;
      roughData[idx + 3] = 255;
    }
  }

  const maxAniso =
    renderer && renderer.capabilities?.getMaxAnisotropy
      ? Math.min(8, renderer.capabilities.getMaxAnisotropy())
      : 1;

  const makeTex = (data: Uint8Array, srgb: boolean) => {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 2);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: makeTex(colorData, true),
    normalMap: makeTex(normData, false),
    roughnessMap: makeTex(roughData, false)
  };
}

/**
 * Generates scarlet-crimson bamboo-battened Đại Việt war-junk sail texture
 * bearing the royal-blue circular crest with golden sun/moon wings (Ref 15: Bạch Đằng Armada).
 */
export function createRedEmblemSailTexture(size = 256, renderer?: THREE.WebGLRenderer): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const clampB = (v: number) => (v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0);

  for (let py = 0; py < size; py++) {
    const v = py / size;
    const battenDist = Math.abs(((v * 9.0) % 1.0) - 0.5);
    const isBatten = battenDist > 0.445;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const dx = u - 0.5;
      const dy = v - 0.62;
      const dist = Math.hypot(dx, dy);
      const isOuterGoldHalo = Math.abs(dist - 0.165) < 0.018;
      const isBlueCrest = dist < 0.15;
      const isCrescentGold =
        isBlueCrest &&
        Math.hypot(dx, dy - 0.01) < 0.095 &&
        Math.hypot(dx, dy + 0.026) > 0.072;
      const isWingFlare =
        isBlueCrest &&
        Math.abs(dx) > 0.045 &&
        Math.abs(dx) < 0.125 &&
        Math.abs(dy - Math.abs(dx) * 0.55) < 0.022;
      const isCenterStar = isBlueCrest && Math.hypot(dx, dy - 0.045) < 0.032;

      const weave = 0.93 + 0.07 * Math.sin(u * 135.0) * Math.cos(v * 135.0);
      const idx = (py * size + px) * 4;
      if (isBatten) {
        data[idx] = 66;
        data[idx + 1] = 30;
        data[idx + 2] = 18;
      } else if (isOuterGoldHalo || isCrescentGold || isWingFlare || isCenterStar) {
        data[idx] = clampB(224 * weave);
        data[idx + 1] = clampB(174 * weave);
        data[idx + 2] = clampB(62 * weave);
      } else if (isBlueCrest) {
        data[idx] = clampB(26 * weave);
        data[idx + 1] = clampB(64 * weave);
        data[idx + 2] = clampB(168 * weave);
      } else {
        const sunBleach = 0.92 + 0.10 * Math.sin(u * Math.PI);
        data[idx] = clampB(204 * sunBleach * weave);
        data[idx + 1] = clampB(58 * sunBleach * weave);
        data[idx + 2] = clampB(40 * sunBleach * weave);
      }
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  if (renderer && renderer.capabilities?.getMaxAnisotropy) {
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates traditional ochre ribbed canvas sail texture (*cánh dơi* bat-wing sail)
 * with horizontal bamboo batten ribs and weathered linen grain for Hạ Long junk boats.
 */
export function createBatWingSailTexture(size = 256, renderer?: THREE.WebGLRenderer): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const clampB = (v: number) => (v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    // 8 bamboo batten ribs across vertical sail span
    const battenDist = Math.abs(((v * 8.0) % 1.0) - 0.5);
    const isBatten = battenDist > 0.45;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const weave =
        Math.sin(u * 140.0) * 0.04 +
        Math.cos(v * 140.0) * 0.04 +
        Math.sin(u * 17.0 + v * 13.0) * 0.06;
      const sunBleach = 0.92 + 0.14 * Math.sin(u * Math.PI) * (1.0 - v * 0.35);

      const idx = (y * size + x) * 4;
      if (isBatten) {
        data[idx] = clampB(110 + weave * 70);
        data[idx + 1] = clampB(68 + weave * 45);
        data[idx + 2] = clampB(31 + weave * 28);
      } else {
        // FIX HL-03: Sunlit golden-honey Hạ Long bat-wing sail canvas (#c98c3a) instead of dark muddy brown!
        data[idx] = clampB((208 * sunBleach + weave * 80));
        data[idx + 1] = clampB((146 * sunBleach + weave * 56));
        data[idx + 2] = clampB((62 * sunBleach + weave * 30));
      }
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  if (renderer && renderer.capabilities?.getMaxAnisotropy) {
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Golden-hour Vietnamese SkyDome shader with Physical Rayleigh + Mie atmospheric
 * scattering, deep cobalt zenith, warm amber-gold solar corona, and subtle
 * sunlit cirrus wisps behind the VolumetricCloudDome.
 */
export function createVietnamSkyMaterial(customUniforms?: Partial<{
  topColor: string | THREE.Color;
  bottomColor: string | THREE.Color;
  horizonColor: string | THREE.Color;
  sunDirection: [number, number, number] | THREE.Vector3;
  cloudSpeed: number;
  cloudCoverage: number;
}>): THREE.ShaderMaterial {
  let sunDir: THREE.Vector3;
  if (customUniforms?.sunDirection instanceof THREE.Vector3) {
    sunDir = customUniforms.sunDirection.clone().normalize();
  } else if (Array.isArray(customUniforms?.sunDirection)) {
    sunDir = new THREE.Vector3(
      customUniforms.sunDirection[0],
      customUniforms.sunDirection[1],
      customUniforms.sunDirection[2]
    ).normalize();
  } else {
    sunDir = new THREE.Vector3(60, 42, -84).normalize();
  }

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uTopColor: {
        value: customUniforms?.topColor instanceof THREE.Color
          ? customUniforms.topColor
          : new THREE.Color(customUniforms?.topColor ?? '#0d3278')
      },
      uBottomColor: {
        value: customUniforms?.bottomColor instanceof THREE.Color
          ? customUniforms.bottomColor
          : new THREE.Color(customUniforms?.bottomColor ?? '#d98a4b')
      },
      uHorizonColor: {
        value: customUniforms?.horizonColor instanceof THREE.Color
          ? customUniforms.horizonColor
          : new THREE.Color(customUniforms?.horizonColor ?? '#f5b56c')
      },
      uSunDirection: { value: sunDir },
      uCloudSpeed: { value: customUniforms?.cloudSpeed ?? 0.55 },
      uCloudCoverage: { value: customUniforms?.cloudCoverage ?? 0.48 },
      uBassEnergy: { value: 0.0 },
      uNightFactor: { value: 0.0 },
      uDuskFactor: { value: 0.25 }
    },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDirection;
      void main() {
        vWorldDirection = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDirection;
      uniform float uCloudSpeed;
      uniform float uCloudCoverage;
      uniform float uBassEnergy;
      uniform float uNightFactor;
      uniform float uDuskFactor;

      varying vec3 vWorldDirection;

      float vhHash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float vhNoise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(vhHash3(i + vec3(0,0,0)), vhHash3(i + vec3(1,0,0)), f.x),
              mix(vhHash3(i + vec3(0,1,0)), vhHash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(vhHash3(i + vec3(0,0,1)), vhHash3(i + vec3(1,0,1)), f.x),
              mix(vhHash3(i + vec3(0,1,1)), vhHash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float vhFbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * vhNoise3(p);
          p = p * 2.04 + vec3(5.3, 9.7, 4.1);
          a *= 0.5;
        }
        return v;
      }

      float miePhaseHG(float cosTheta, float g) {
        float g2 = g * g;
        float denom = max(1.0 + g2 - 2.0 * g * cosTheta, 0.002);
        return (1.0 - g2) / (4.0 * 3.14159265 * pow(denom, 1.5));
      }

      void main() {
        vec3 dir = normalize(vWorldDirection);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 sunDir = normalize(uSunDirection);
        float sunDot = dot(dir, sunDir);
        float sunCos = max(sunDot, 0.0);

        // Physical Rayleigh optical air mass: deep cobalt zenith -> azure mid -> warm amber horizon
        float airMass = 1.0 / (h + 0.11);
        float rayleighWeight = exp(-airMass * 0.24);
        vec3 zenithCol = mix(uTopColor, vec3(0.035, 0.055, 0.13), uNightFactor);
        vec3 midCol = mix(uBottomColor, vec3(0.11, 0.14, 0.25), uNightFactor);
        vec3 horizCol = mix(uHorizonColor, vec3(0.18, 0.16, 0.24), uNightFactor);

        vec3 sky = mix(horizCol, midCol, smoothstep(0.0, 0.16, h));
        sky = mix(sky, zenithCol, smoothstep(0.08, 0.72, rayleighWeight));

        // Rayleigh directional scattering boost away from milky washout
        float rayleighPhase = 0.75 * (1.0 + sunDot * sunDot);
        sky *= mix(0.92, 1.10, clamp(rayleighPhase * 0.65, 0.0, 1.0));

        // Physical Henyey-Greenstein Mie forward scattering (warm amber-gold solar corona)
        float mieTight = miePhaseHG(sunDot, 0.78);
        float mieBroad = miePhaseHG(sunDot, 0.40);
        float horizonBand = exp(-abs(dir.y) * 6.5);
        vec2 dirXZ = normalize(dir.xz + vec2(1e-4));
        vec2 sunXZ = normalize(sunDir.xz + vec2(1e-4));
        float sunAzimuth = pow(max(dot(dirXZ, sunXZ) * 0.5 + 0.5, 0.0), 3.2);

        float dayVis = 1.0 - smoothstep(0.45, 0.95, uNightFactor);
        vec3 mieGlowCol = mix(vec3(1.0, 0.72, 0.34), vec3(1.0, 0.54, 0.24), uDuskFactor);
        sky += mieGlowCol * horizonBand * (0.08 + 0.36 * sunAzimuth) * dayVis;
        sky += mieGlowCol * (mieTight * 0.14 + mieBroad * 0.26) * (0.85 + 0.18 * uBassEnergy) * dayVis;

        // Layered Photographic Sunset Cirrus & Sculpted Cumulus Scattering
        if (h > 0.02 && uCloudCoverage > 0.01) {
          float planeT = 1.0 / max(h, 0.06);
          vec2 skyXZ = dir.xz * min(planeT, 12.0);
          float drift = uTime * 0.005 * max(0.1, uCloudSpeed);
          vec2 baseUv = skyXZ * 0.34 + vec2(drift, -drift * 0.42);

          // Layer 1: High-altitude wispy sunset cirrus mares' tails (stretched domain-warped filaments)
          vec2 warp = vec2(
            vhFbm3(vec3(baseUv * 0.85, 2.1)),
            vhFbm3(vec3(baseUv * 0.85 + vec2(4.7, 1.9), 5.3))
          );
          vec2 cirrusUv = baseUv * vec2(0.55, 2.25) + warp * 0.95;
          float cirrusStreak = vhFbm3(vec3(cirrusUv * 1.65, 1.4));
          float cirrusDetail = vhFbm3(vec3(cirrusUv * 4.4 + warp * 0.6, 3.8));
          float cirrusDens = smoothstep(0.50, 0.80, cirrusStreak * 0.68 + cirrusDetail * 0.32);
          float cirrusHorizon = smoothstep(0.03, 0.16, h) * (1.0 - smoothstep(0.60, 0.95, h));
          vec3 cirrusWarm = mix(vec3(0.72, 0.50, 0.56), vec3(1.0, 0.78, 0.54), pow(sunCos, 1.4));
          cirrusWarm = mix(cirrusWarm, vec3(0.22, 0.27, 0.42), uNightFactor);
          sky = mix(sky, cirrusWarm, clamp(cirrusDens * cirrusHorizon * 0.42, 0.0, 0.65));

          // Layer 2: Sculpted mid-altitude sunset cumulus / altocumulus banks with 2-tap sun self-shadowing
          vec2 cumUv = baseUv * 1.05 + warp * 0.45;
          float cMacro = vhFbm3(vec3(cumUv * 0.92, 7.1));
          float cBillow = vhFbm3(vec3(cumUv * 2.45 + vec2(2.3, 6.1), 9.4));
          float cMicro = vhNoise3(vec3(cumUv * 6.8, 4.2));
          float density = cMacro * 0.58 + cBillow * 0.30 + cMicro * 0.12;

          float threshold = mix(0.64, 0.46, clamp(uCloudCoverage, 0.0, 1.0));
          float horizonFade = smoothstep(0.025, 0.13, h) * (1.0 - smoothstep(0.62, 0.92, h));
          float cloudAlpha = smoothstep(threshold, threshold + 0.18, density) * horizonFade;

          vec2 sunOff = sunXZ * 0.18;
          float sMacro = vhFbm3(vec3((cumUv + sunOff) * 0.92, 7.1));
          float sBillow = vhFbm3(vec3((cumUv + sunOff) * 2.45 + vec2(2.3, 6.1), 9.4));
          float shadowSamp = sMacro * 0.62 + sBillow * 0.38;
          float directSun = clamp(1.0 - smoothstep(threshold - 0.05, threshold + 0.22, shadowSamp) * 0.78, 0.18, 1.0);
          directSun = mix(directSun, 1.0, smoothstep(threshold + 0.10, threshold + 0.34, density) * 0.45);

          float silverLining = pow(sunCos, 6.0) * (1.0 - smoothstep(threshold, threshold + 0.14, density)) * dayVis;
          float moonRim = pow(max(dot(dir, -sunDir), 0.0), 3.5) * (1.0 - smoothstep(threshold, threshold + 0.12, density)) * uNightFactor * 0.65;

          vec3 cumBelly = mix(vec3(0.32, 0.33, 0.48), vec3(0.08, 0.10, 0.18), uNightFactor);
          vec3 cumCoral = mix(vec3(0.92, 0.58, 0.44), vec3(0.18, 0.22, 0.34), uNightFactor);
          vec3 cumSunlit = mix(vec3(1.0, 0.82, 0.58), vec3(0.28, 0.32, 0.44), uNightFactor);
          vec3 cumCol = mix(cumBelly, cumCoral, smoothstep(0.18, 0.65, directSun) * (0.55 + 0.45 * uDuskFactor));
          cumCol = mix(cumCol, cumSunlit, smoothstep(0.52, 0.96, directSun));
          cumCol += vec3(1.0, 0.86, 0.62) * silverLining * 1.45;
          cumCol += vec3(0.75, 0.85, 1.0) * moonRim * 0.85;

          sky = mix(sky, cumCol, clamp(cloudAlpha * 0.72, 0.0, 0.82));
        }

        // Crisp solar disc & radiant amber corona
        float sunDisc = smoothstep(0.9987, 0.9997, sunDot) * 2.4 * dayVis;
        float sunCorona = (pow(sunCos, 64.0) * 0.62 + pow(sunCos, 12.0) * 0.16) * dayVis;
        sky += vec3(1.0, 0.86, 0.56) * (sunDisc + sunCorona);

        // Delicate twilight/night stars when uNightFactor > 0.25
        if (uNightFactor > 0.25 && h > 0.05) {
          vec3 starCell = floor(dir * 260.0);
          float starSeed = vhHash3(starCell);
          if (starSeed > 0.992) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + starSeed * 90.0);
            float starMask = smoothstep(0.25, 0.85, uNightFactor) * smoothstep(0.05, 0.28, h);
            sky += vec3(0.92, 0.95, 1.0) * twinkle * starMask * 0.85;
          }
        }

        if (dir.y < 0.0) {
          sky = mix(sky, horizCol * 0.78, 1.0 - smoothstep(-0.25, 0.0, dir.y));
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });
}

/**
 * Multi-biome photorealistic terrain shader for Vietnam Heritage Sanctuary (2200m × 2200m, 1:1 human scale):
 * - Ceremonial carved Thanh Hóa sandstone promenade & Khuê Văn Các plaza (~1.5m paving slabs)
 * - Stepped Mù Cang Chải / Sapa terraced rice fields with mirror-water flooded steps & emerald/golden paddies
 * - Stratified limestone mountain cliffs, basalt crater rims & coastal ochre headlands
 * - Saigon Grand Heritage Park plazas, Củ Chi red laterite, Phú Quốc / Côn Đảo sandy beaches & seabed
 */
export function createVietnamTerrainMaterial(sunDir: THREE.Vector3): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uSunDirection: { value: sunDir.clone().normalize() },
      uSunColor: { value: new THREE.Color(1.18, 0.90, 0.60) },
      uAmbientScale: { value: 1.0 },
      uWindSpeed: { value: 2.0 },
      uWindDirection: { value: new THREE.Vector2(0.85, 0.45).normalize() },
      uBassEnergy: { value: 0.0 },
      uCloudCoverage: { value: 0.48 },
      uMistIntensity: { value: 0.40 },
      uMistColor: { value: new THREE.Color('#e2ba91') },
      uTerrainPhotoMap: { value: getVietnamPhotoTexture('highlandTerrain', 1, 1) },
      uKarstPhotoMap: { value: getVietnamPhotoTexture('karstLimestone', 1, 1) },
      fogColor: { value: new THREE.Color('#d9ae89') },
      fogDensity: { value: 0.00024 }
    },
    fog: true,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>

      uniform float uTime;
      uniform vec3 uSunDirection;
      uniform vec3 uSunColor;
      uniform float uAmbientScale;
      uniform float uWindSpeed;
      uniform vec2 uWindDirection;
      uniform float uBassEnergy;
      uniform float uCloudCoverage;
      uniform float uMistIntensity;
      uniform vec3 uMistColor;
      uniform sampler2D uTerrainPhotoMap;
      uniform sampler2D uKarstPhotoMap;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      ${CLOUD_SHADOW_GLSL}

      float vtHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.56);
        return fract(p.x * p.y);
      }

      float vtNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(vtHash(i), vtHash(i + vec2(1.0, 0.0)), u.x),
          mix(vtHash(i + vec2(0.0, 1.0)), vtHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float vtFbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * vtNoise(p);
          p = rot * p * 2.06 + vec2(11.3, 17.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec2 xz = vWorldPos.xz;
        float y = vWorldPos.y;
        float slope = 1.0 - clamp(N.y, 0.0, 1.0);

        float fbmLarge = vtFbm(xz * 0.018);
        float fbmMid = vtFbm(xz * 0.14);
        float fbmFine = vtNoise(xz * 1.4);

        // 1. Deep saturated tropical emerald, sunlit meadow jade, deep jungle moss & warm highland laterite
        vec3 lushEmerald = vec3(0.055, 0.235, 0.068);
        vec3 sunlitChartreuse = vec3(0.145, 0.335, 0.088);
        vec3 deepJungleMoss = vec3(0.032, 0.148, 0.055);
        vec3 tropicalLaterite = vec3(0.34, 0.155, 0.085);
        vec3 dryEarth = vec3(0.24, 0.16, 0.10);
        vec3 limestoneRock = vec3(0.24, 0.23, 0.21);

        vec3 albedo = mix(lushEmerald, sunlitChartreuse, smoothstep(0.26, 0.70, fbmLarge));
        albedo = mix(albedo, deepJungleMoss, smoothstep(0.38, 0.76, vtFbm(xz * 0.055 + 3.1)) * 0.52);
        albedo = mix(albedo, vec3(0.11, 0.22, 0.06), smoothstep(0.44, 0.74, vtFbm(xz * 0.095 + 6.7)) * 0.40);
        // Subtle clover/fern dappled canopy shade variation on flat park lawns (closing bare olive expanse)
        float lawnDapple = smoothstep(0.35, 0.78, vtFbm(xz * 0.19 + 2.4));
        albedo *= mix(0.78, 1.14, lawnDapple) * (0.86 + 0.28 * fbmFine);
        float meadowFleck = smoothstep(0.78, 0.95, vtNoise(xz * 2.4 + 1.9)) * (1.0 - smoothstep(0.12, 0.28, slope));
        albedo = mix(albedo, vec3(0.38, 0.42, 0.14), meadowFleck * 0.36);
        float slopeScree = smoothstep(0.14, 0.36, slope) * smoothstep(0.62, 0.88, fbmFine);
        albedo = mix(albedo, vec3(0.28, 0.26, 0.20), slopeScree * 0.30);
        float lateritePatch = smoothstep(0.56, 0.84, fbmMid) * smoothstep(2.6, 18.0, y);
        albedo = mix(albedo, mix(dryEarth, tropicalLaterite, fbmLarge), lateritePatch * 0.44);
        // Organic forested canopy mottling across elevated hills (softens distant bare clay slopes)
        float hillCanopy = smoothstep(4.2, 14.0, y) * (1.0 - smoothstep(0.45, 0.72, slope));
        vec3 hillForest = mix(vec3(0.065, 0.165, 0.055), vec3(0.145, 0.245, 0.082), vtFbm(xz * 0.075 + 4.2));
        albedo = mix(albedo, hillForest * (0.85 + 0.30 * fbmMid), hillCanopy * 0.58);
        float roughness = 0.86;

        // 2. Stratified limestone cliff faces with subtle natural rock variation & lush tropical moss ledges
        float cliffMask = smoothstep(0.42, 0.78, slope);
        float strata = sin(y * 0.45 + fbmMid * 2.6 + fbmLarge * 1.8) * 0.5 + 0.5;
        vec3 rockCol = mix(limestoneRock * 0.90, limestoneRock * 1.04, strata) * (0.90 + 0.20 * fbmFine);
        float mossCatch = smoothstep(0.42, 0.78, N.y + fbmFine * 0.26 + (fbmMid - 0.5) * 0.18);
        rockCol = mix(rockCol, vec3(0.08, 0.21, 0.068), mossCatch * 0.74);
        albedo = mix(albedo, rockCol, cliffMask);
        roughness = mix(roughness, 0.90, cliffMask);

        // 3. Mù Cang Chải / Hoàng Su Phì Terraced Rice Fields (x in [-320, -110], curved organic slopes)
        float zWarpSapa = 10.0 * sin(xz.x * 0.022 + 0.6);
        float sapaX = (1.0 - smoothstep(-124.0, -104.0, xz.x)) * smoothstep(-346.0, -302.0, xz.x);
        float sapaZ = smoothstep(-128.0, -96.0, xz.y + zWarpSapa) * (1.0 - smoothstep(-26.0, -2.0, xz.y + zWarpSapa));
        float hueExcl = smoothstep(50.0, 70.0, length(xz - vec2(-185.0, 52.0)));
        float mySonExcl = smoothstep(42.0, 60.0, length(xz - vec2(-350.0, -155.0)));
        float sapaMask = sapaX * sapaZ * hueExcl * mySonExcl;
        float sapaWaterMask = 0.0;
        if (sapaMask > 0.01) {
          float contour = 8.0 * sin(xz.y * 0.024 + 0.4) + 4.5 * cos(xz.y * 0.013 - 0.8) + 1.8 * sin(xz.y * 0.058 + 1.2);
          float distUp = clamp((-116.0 - xz.x) + contour * 0.65, 0.0, 162.0);
          float stepIdx = floor(distUp / 9.0);
          float frac = fract(distUp / 9.0);
          // Golden harvest Mù Cang Chải season: continuous sweeping golden rice ribbons (no grey canal cuts)
          float isMirrorWaterStep = 0.0;

          // Luminous Mù Cang Chải golden harvest ripeness across terraces
          float ripeness = clamp(fract(stepIdx * 0.618 + 0.17) * 0.55 + fbmLarge * 0.45, 0.0, 1.0);
          float treadMask = 1.0 - smoothstep(0.60, 0.70, frac);
          float bundLipMask = smoothstep(0.58, 0.67, frac) * (1.0 - smoothstep(0.73, 0.82, frac));
          float wetMudInner = smoothstep(0.68, 0.78, frac) * (1.0 - smoothstep(0.84, 0.94, frac));

          vec3 oliveGold = vec3(0.38, 0.44, 0.055);
          vec3 harvestAmber = vec3(0.54, 0.38, 0.042);
          vec3 harvestGoldRich = vec3(0.68, 0.52, 0.045);
          vec3 harvestGoldSun = vec3(0.78, 0.65, 0.062);

          vec3 paddyCol = mix(oliveGold, harvestAmber, smoothstep(0.0, 0.25, ripeness));
          paddyCol = mix(paddyCol, harvestGoldRich, smoothstep(0.22, 0.62, ripeness));
          paddyCol = mix(paddyCol, harvestGoldSun, smoothstep(0.58, 1.0, ripeness));
          // Fine organic rice-canopy grain (zero artificial corrugated stripes)
          paddyCol *= mix(0.90, 1.10, fbmMid * 0.65 + fbmFine * 0.35);

          // Wind wave shimmer across golden rice paddies
          float windWave = sin(dot(xz, uWindDirection) * 0.32 - uTime * uWindSpeed * 1.45 + fbmMid * 3.2);
          paddyCol *= (0.93 + 0.10 * windWave);

          vec3 terraceSurf = paddyCol;

          // High-contrast graphic rhythm: deep reddish-brown earth riser + dark olive-moss grass rim along bund
          vec3 riserEarth = mix(vec3(0.14, 0.075, 0.036), vec3(0.21, 0.115, 0.052), smoothstep(0.25, 0.78, fbmMid));
          vec3 bundGrass = mix(vec3(0.12, 0.19, 0.042), vec3(0.19, 0.26, 0.052), fbmFine);
          vec3 sapaCol = mix(riserEarth, terraceSurf, treadMask);
          sapaCol = mix(sapaCol, vec3(0.09, 0.052, 0.026), wetMudInner * 0.55);
          sapaCol = mix(sapaCol, bundGrass, bundLipMask * 0.88);

          albedo = mix(albedo, sapaCol, sapaMask);
          sapaWaterMask = 0.0;
          roughness = mix(roughness, 0.86, sapaMask);
        }

        // 3b. Saigon Grand Heritage Park Lawn (z in [145, 318], x in [-260, +260]) & Củ Chi red laterite (-255, 270)
        float saigonX = 1.0 - smoothstep(252.0, 272.0, abs(xz.x));
        float saigonZ = smoothstep(140.0, 152.0, xz.y) * (1.0 - smoothstep(314.0, 328.0, xz.y));
        float saigonMask = saigonX * saigonZ * (1.0 - smoothstep(0.15, 0.35, slope));
        if (saigonMask > 0.01) {
          vec3 gardenLawn = mix(vec3(0.105, 0.285, 0.075), vec3(0.165, 0.345, 0.095), fbmLarge);
          albedo = mix(albedo, gardenLawn, saigonMask * 0.82);
        }
        float cuChiMask = 1.0 - smoothstep(20.0, 34.0, length(xz - vec2(-255.0, 270.0)));
        if (cuChiMask > 0.01) {
          vec3 laterite = mix(vec3(0.34, 0.19, 0.11), vec3(0.24, 0.15, 0.09), fbmMid);
          albedo = mix(albedo, laterite, cuChiMask * 0.78);
        }

        // 3c. FIX BH-03: Lush Highland Pine-Green & Red Basalt Crater Rim (Biển hồ T'Nưng -455, 42 - NOT dark charcoal!) & Coastal Red-Ochre Headlands (Poshanư 435, 95 / Ponagar 265, 275)
        float bienHoDist = length(xz - vec2(-455.0, 42.0));
        if (bienHoDist < 78.0) {
          float rimMask = smoothstep(38.0, 46.0, bienHoDist) * (1.0 - smoothstep(64.0, 76.0, bienHoDist));
          vec3 pineForestCol = mix(vec3(0.095, 0.235, 0.085), vec3(0.165, 0.29, 0.115), fbmMid);
          vec3 highlandRedSoil = mix(vec3(0.29, 0.16, 0.095), pineForestCol, smoothstep(0.28, 0.62, fbmLarge));
          albedo = mix(albedo, highlandRedSoil, rimMask * 0.72);
        }
        float ochreMask = max(
          1.0 - smoothstep(18.0, 40.0, length(xz - vec2(435.0, 95.0))),
          1.0 - smoothstep(18.0, 40.0, length(xz - vec2(265.0, 275.0)))
        );
        if (ochreMask > 0.01) {
          vec3 ochreRock = mix(vec3(0.42, 0.24, 0.14), vec3(0.32, 0.21, 0.13), fbmMid);
          albedo = mix(albedo, ochreRock, ochreMask * cliffMask * 0.75);
        }

        // 4. Ceremonial Thanh Hóa Sandstone Promenade, Heritage Courtyards & Saigon Plazas (~1.5m paving slabs)
        float spawnMask = 1.0 - smoothstep(15.5, 20.5, length(xz - vec2(0.0, 58.0)));
        float causeMask = (1.0 - smoothstep(17.5, 21.0, abs(xz.x))) *
                          smoothstep(-46.0, -36.0, xz.y) * (1.0 - smoothstep(50.0, 58.0, xz.y));
        float rectCourt = (1.0 - smoothstep(23.5, 26.8, abs(xz.x))) *
                          smoothstep(-48.0, -44.0, xz.y) * (1.0 - smoothstep(24.0, 28.0, xz.y));
        float courtMask = max(1.0 - smoothstep(24.0, 28.5, length(xz)), rectCourt) * smoothstep(0.15, 0.55, y);
        float lotusRimMask = (1.0 - smoothstep(19.5, 22.5, abs(xz.x + 48.0))) *
                             (1.0 - smoothstep(19.5, 22.5, abs(xz.y - 22.0))) * smoothstep(0.15, 0.55, y);
        float hoangThanhMask = (1.0 - smoothstep(40.0, 46.0, abs(xz.x))) *
                               smoothstep(-98.0, -92.0, xz.y) * (1.0 - smoothstep(-46.0, -38.0, xz.y));
        float hueCourtMask = (1.0 - smoothstep(42.0, 48.0, abs(xz.x + 185.0))) *
                             (1.0 - smoothstep(39.0, 45.0, abs(xz.y - 42.0))) * smoothstep(0.15, 0.55, y);
        float hoiAnMask = (1.0 - smoothstep(41.0, 47.0, abs(xz.x - 175.0))) *
                          (1.0 - smoothstep(34.0, 40.0, abs(xz.y - 45.0))) * smoothstep(0.15, 0.55, y);
        float cauRongBankMask = max(
          1.0 - smoothstep(11.0, 17.0, abs(xz.x - 228.0)),
          1.0 - smoothstep(11.0, 17.0, abs(xz.x - 442.0))
        ) * (1.0 - smoothstep(30.0, 38.0, abs(xz.y + 35.0))) * smoothstep(0.25, 0.70, y);

        float saigonAvenueMask = (1.0 - smoothstep(10.0, 14.0, abs(xz.x))) *
                                 smoothstep(162.0, 170.0, xz.y) * (1.0 - smoothstep(244.0, 254.0, xz.y));
        // North-South Grand Heritage Boulevard connecting Văn Miếu / Spawn (0, 58) -> Saigon Grand Park (0, 170)
        float northSouthBlvd = (1.0 - smoothstep(6.2, 8.8, abs(xz.x))) *
                               smoothstep(54.0, 62.0, xz.y) * (1.0 - smoothstep(166.0, 174.0, xz.y));
        // Saigon East-West Grand Boulevard connecting Bến Thành (-108, 190) <-> Central Axis <-> Dinh Độc Lập (108, 190)
        float saigonEastWestBlvd = (1.0 - smoothstep(5.8, 8.4, abs(xz.y - 190.0))) *
                                   smoothstep(-114.0, -104.0, xz.x) * (1.0 - smoothstep(104.0, 114.0, xz.x));
        // Hoàn Kiếm (98, 32) -> Hội An (175, 45) curved heritage avenue
        float hkHoiAnT = clamp((xz.x - 98.0) / 77.0, 0.0, 1.0);
        float hkHoiAnZ = mix(32.0, 45.0, hkHoiAnT) + 4.5 * sin(hkHoiAnT * 3.14159);
        float hkHoiAnRoad = (1.0 - smoothstep(4.2, 6.6, abs(xz.y - hkHoiAnZ))) *
                            smoothstep(94.0, 102.0, xz.x) * (1.0 - smoothstep(168.0, 178.0, xz.x));
        // Hội An (175, 45) -> Cầu Rồng West Bank (228, -35) curved coastal road
        float haCrT = clamp((xz.x - 175.0) / 53.0, 0.0, 1.0);
        float haCrZ = mix(45.0, -35.0, haCrT) + 6.0 * sin(haCrT * 3.14159);
        float haCrRoad = (1.0 - smoothstep(4.2, 6.6, abs(xz.y - haCrZ))) *
                         smoothstep(172.0, 180.0, xz.x) * (1.0 - smoothstep(224.0, 232.0, xz.x));
        // Văn Miếu / One Pillar (-48, 32) -> Huế Imperial Citadel (-185, 42) curved heritage avenue
        float vmHueT = clamp((-48.0 - xz.x) / 137.0, 0.0, 1.0);
        float vmHueZ = mix(32.0, 42.0, vmHueT) + 5.0 * sin(vmHueT * 3.14159);
        float vmHueRoad = (1.0 - smoothstep(4.4, 6.8, abs(xz.y - vmHueZ))) *
                          smoothstep(-188.0, -178.0, xz.x) * (1.0 - smoothstep(-52.0, -44.0, xz.x));
        float regionalBoulevards = max(
          max(northSouthBlvd, saigonEastWestBlvd),
          max(max(hkHoiAnRoad, haCrRoad), vmHueRoad)
        ) * smoothstep(0.15, 0.55, y);

        float saigonPlazaMask = max(
          max(
            1.0 - smoothstep(22.0, 30.0, length(xz - vec2(-108.0, 190.0))),
            1.0 - smoothstep(28.0, 38.0, length(xz - vec2(0.0, 250.0)))
          ),
          max(
            1.0 - smoothstep(22.0, 30.0, length(xz - vec2(108.0, 190.0))),
            max(saigonAvenueMask, regionalBoulevards)
          )
        );

        // Hồ Hoàn Kiếm sandstone lakeside promenade ring & 3 connecting ceremonial footpaths
        vec2 hkDelta = abs(xz - vec2(62.0, 22.0)) / 40.0;
        float dLakeTerrain = pow(pow(hkDelta.x, 3.2) + pow(hkDelta.y, 3.2), 1.0 / 3.2);
        float hoanKiemPromenadeMask = smoothstep(0.975, 1.01, dLakeTerrain) * (1.0 - smoothstep(1.11, 1.155, dLakeTerrain)) * smoothstep(0.08, 0.35, y);
        float vmOnePillarPath = (1.0 - smoothstep(2.4, 3.8, abs(xz.y - 22.0))) * smoothstep(-32.0, -28.0, xz.x) * (1.0 - smoothstep(-16.0, -12.0, xz.x));
        float vmHoanKiemPath = (1.0 - smoothstep(2.4, 3.8, abs(xz.y - 22.0))) * smoothstep(12.0, 16.0, xz.x) * (1.0 - smoothstep(26.0, 30.0, xz.x));
        float spawnHoanKiemPath = (1.0 - smoothstep(2.2, 3.5, abs(xz.y - 58.0))) * smoothstep(12.0, 16.0, xz.x) * (1.0 - smoothstep(42.0, 48.0, xz.x));
        // Winding West Valley cobblestone footpath from 18 Hoàng Diệu (-56, -68) -> Memory Gallery (-84, -44) -> Sapa foothill stream (-124, -42)
        float westPathCenterZ = mix(-68.0, -44.0, clamp((-56.0 - xz.x) / 28.0, 0.0, 1.0)) + 2.6 * sin(xz.x * 0.09);
        float westValleyPath = (1.0 - smoothstep(1.25, 2.35, abs(xz.y - westPathCenterZ))) *
                               smoothstep(-126.0, -120.0, xz.x) * (1.0 - smoothstep(-58.0, -52.0, xz.x));
        float lakeLinksMask = max(max(max(hoanKiemPromenadeMask, vmOnePillarPath), max(vmHoanKiemPath, spawnHoanKiemPath)), westValleyPath);

        float giengCut = 1.0 - smoothstep(9.8, 11.1, max(abs(xz.x), abs(xz.y + 24.0)));
        float rawStoneMask = max(
          max(
            max(max(spawnMask, causeMask), max(courtMask, lotusRimMask)),
            max(max(hoangThanhMask, hueCourtMask), max(max(hoiAnMask, cauRongBankMask), saigonPlazaMask))
          ),
          lakeLinksMask
        );
        float stoneMask = rawStoneMask * (1.0 - smoothstep(0.55, 0.84, slope)) * (1.0 - giengCut);

        // 4b. Outer Macro Cultural Sanctuary Ground & Paving Masks (synced with pulled-in landmarks)
        if (abs(xz.x) > 330.0 || xz.y < -268.0 || xz.y > 240.0) {
          float hueMacroMask = (1.0 - smoothstep(68.0, 92.0, abs(xz.x + 450.0))) *
                               (1.0 - smoothstep(78.0, 102.0, abs(xz.y - 65.0)));
          float hoiAnMacroMask = (1.0 - smoothstep(82.0, 106.0, abs(xz.x - 475.0))) *
                                 (1.0 - smoothstep(62.0, 84.0, abs(xz.y - 55.0)));
          float dongSonMacroMask = (1.0 - smoothstep(105.0, 136.0, abs(xz.x + 470.0))) *
                                   (1.0 - smoothstep(95.0, 124.0, abs(xz.y - 310.0)));
          float lotusEsplanade = smoothstep(50.0, 56.0, length(xz - vec2(0.0, -425.0))) *
                                 (1.0 - smoothstep(86.0, 98.0, length(xz - vec2(0.0, -425.0))));
          float memMacroMask = (1.0 - smoothstep(96.0, 126.0, abs(xz.x))) *
                               smoothstep(-344.0, -334.0, xz.y) * (1.0 - smoothstep(-282.0, -270.0, xz.y));
          float canyonFloorMask = (1.0 - smoothstep(75.0, 102.0, abs(xz.x + 400.0))) *
                                  smoothstep(-485.0, -455.0, xz.y) * (1.0 - smoothstep(-345.0, -325.0, xz.y));
          // Saigon (108, 190) -> Landmark 81 & Bitexco (545, 315) coastal avenue
          float sgLmT = clamp((xz.x - 108.0) / 437.0, 0.0, 1.0);
          float sgLmZ = mix(190.0, 315.0, sgLmT) + 8.0 * sin(sgLmT * 3.14159);
          float sgLmLink = (1.0 - smoothstep(5.0, 8.0, abs(xz.y - sgLmZ))) *
                           smoothstep(104.0, 118.0, xz.x) * (1.0 - smoothstep(535.0, 550.0, xz.x));
          // Connecting Grand Heritage Causeways bridging Inner Core <-> Outer Macro Sanctuaries
          float westHueLink = (1.0 - smoothstep(5.5, 8.5, abs(xz.y - 62.0))) *
                              smoothstep(-455.0, -440.0, xz.x) * (1.0 - smoothstep(-215.0, -195.0, xz.x));
          float eastHoiAnLink = (1.0 - smoothstep(5.5, 8.5, abs(xz.y - 55.0))) *
                                smoothstep(205.0, 225.0, xz.x) * (1.0 - smoothstep(465.0, 480.0, xz.x));
          float westDuongLamLink = (1.0 - smoothstep(5.0, 8.0, abs(xz.x + 450.0))) *
                                   smoothstep(-145.0, -130.0, xz.y) * (1.0 - smoothstep(55.0, 70.0, xz.y));
          float westDongSonLink = (1.0 - smoothstep(5.0, 8.0, abs(xz.x + 465.0))) *
                                  smoothstep(65.0, 80.0, xz.y) * (1.0 - smoothstep(300.0, 315.0, xz.y));
          float outerCauseways = max(max(max(westHueLink, eastHoiAnLink), sgLmLink), max(westDuongLamLink, westDongSonLink));
          stoneMask = max(stoneMask, max(max(hueMacroMask, hoiAnMacroMask), max(dongSonMacroMask, max(lotusEsplanade, max(canyonFloorMask, outerCauseways)))) * (1.0 - smoothstep(0.18, 0.36, slope)));

          // Dark honed basalt promenade at HistoricalMemoryColonnadeMacro
          if (memMacroMask > 0.01) {
            vec3 basaltCol = mix(vec3(0.11, 0.10, 0.095), vec3(0.17, 0.145, 0.13), fbmMid);
            albedo = mix(albedo, basaltCol, memMacroMask * 0.90);
            roughness = mix(roughness, 0.28, memMacroMask);
          }

          // Tam Cốc lush patchwork paddy floor with organic FBM-warped boundary (no sharp rectangular cut)
          float tcWarp = (fbmLarge - 0.5) * 48.0;
          float tamCocSoil = (1.0 - smoothstep(145.0, 205.0, abs(xz.x - 680.0) + tcWarp)) *
                             (1.0 - smoothstep(110.0, 170.0, abs(xz.y + 305.0) - tcWarp * 0.7)) *
                             (1.0 - smoothstep(0.18, 0.36, slope));
          if (tamCocSoil > 0.01) {
            float tcPlotX = floor((xz.x - 540.0) / 40.0);
            float tcPlotZ = floor((xz.y + 392.0) / 36.0);
            float tcPatch = 0.5 + 0.5 * sin(tcPlotX * 2.17 + tcPlotZ * 3.41 + 0.6);
            vec3 emeraldPaddy = mix(vec3(0.032, 0.075, 0.020), vec3(0.055, 0.105, 0.028), fbmMid);
            vec3 goldenPaddy = mix(vec3(0.095, 0.105, 0.028), vec3(0.145, 0.135, 0.036), fbmMid);
            vec3 paddyCol = mix(emeraldPaddy, goldenPaddy, smoothstep(0.35, 0.78, tcPatch));
            albedo = mix(albedo, paddyCol, tamCocSoil * 0.86);
          }

          // Đường Lâm laterite & brick yard around (-640, -180)
          float duongLamMask = (1.0 - smoothstep(115.0, 145.0, abs(xz.x + 640.0))) *
                               (1.0 - smoothstep(95.0, 125.0, abs(xz.y + 180.0)));
          if (duongLamMask > 0.01) {
            vec3 lateriteYard = mix(vec3(0.35, 0.20, 0.13), vec3(0.26, 0.16, 0.10), fbmMid);
            albedo = mix(albedo, lateriteYard, duongLamMask * 0.78);
          }
        }

        if (stoneMask > 0.01) {
          // Finer weathered 0.72m Hanoi flagstones across Văn Miếu courtyard vs 1.5m plazas elsewhere (GTQ-15)
          float isVanMieu = (1.0 - smoothstep(28.0, 34.0, abs(xz.x))) * smoothstep(-58.0, -52.0, xz.y) * (1.0 - smoothstep(60.0, 66.0, xz.y));
          vec2 tileUv = xz / mix(1.5, 0.72, isVanMieu);
          vec2 tileF = fract(tileUv);
          float edgeDist = min(min(tileF.x, 1.0 - tileF.x), min(tileF.y, 1.0 - tileF.y));
          float jointX = 1.0 - smoothstep(0.0, 0.088, min(tileF.x, 1.0 - tileF.x));
          float jointY = 1.0 - smoothstep(0.0, 0.088, min(tileF.y, 1.0 - tileF.y));
          float joint = clamp(jointX + jointY, 0.0, 1.0);
          float bevelAO = mix(0.76, 1.03, smoothstep(0.04, 0.22, edgeDist));
          float slabVar = vtHash(floor(tileUv));
          float warmVar = vtHash(floor(tileUv) + vec2(17.3, 9.1));
          // Ceremonial warm Thanh Hóa sandstone runner along central Thần Đạo axis (|x| < 3.6m)
          float runner = (1.0 - smoothstep(3.1, 3.6, abs(xz.x))) * causeMask;
          float runnerBorder = smoothstep(3.25, 3.45, abs(xz.x)) * (1.0 - smoothstep(3.70, 3.90, abs(xz.x))) * causeMask;
          vec3 stoneCol = mix(vec3(0.34, 0.30, 0.25), vec3(0.48, 0.42, 0.35), slabVar);
          // Multi-scale weathered granite & moss patina breaking up uniform repeating tiles in Văn Miếu
          float macroWeather = vtFbm(xz * 0.11 + vec2(5.2, -3.4));
          float microStain = vtFbm(xz * 0.38 + vec2(-2.1, 7.8));
          vec3 vmCoolGranite = mix(vec3(0.18, 0.18, 0.18), vec3(0.32, 0.305, 0.28), slabVar);
          vec3 vmWarmBuff = mix(vec3(0.28, 0.23, 0.175), vec3(0.42, 0.355, 0.275), slabVar);
          vec3 vmAgedMossTint = vec3(0.16, 0.21, 0.14);
          vec3 vmStoneCol = mix(vmCoolGranite, vmWarmBuff, warmVar * 0.68 + macroWeather * 0.28);
          vmStoneCol = mix(vmStoneCol, vmAgedMossTint, smoothstep(0.56, 0.82, microStain) * smoothstep(3.5, 14.0, abs(xz.x)) * 0.34);
          vmStoneCol *= mix(0.84, 1.12, macroWeather);

          // Ceremonial carved concentric stone apron & radial inlay around Trống Đồng Đông Sơn (0, 16)
          float drumDist = length(xz - vec2(0.0, 16.0));
          float drumApron = smoothstep(6.9, 7.3, drumDist) * (1.0 - smoothstep(10.8, 11.4, drumDist)) * isVanMieu;
          float drumRingGroove = (1.0 - smoothstep(0.0, 0.14, abs(fract(drumDist * 0.65) - 0.5))) * drumApron;
          float drumAngle = atan(xz.y - 16.0, xz.x);
          float drumRay = (1.0 - smoothstep(0.0, 0.10, abs(fract(drumAngle / 0.392699) - 0.5))) * drumApron;
          vmStoneCol = mix(vmStoneCol, vec3(0.34, 0.28, 0.21), drumApron * 0.52);
          vmStoneCol = mix(vmStoneCol, vec3(0.14, 0.13, 0.12), clamp(drumRingGroove + drumRay * 0.7, 0.0, 1.0) * 0.55);

          stoneCol = mix(stoneCol, vmStoneCol, isVanMieu * 0.94);
          stoneCol = mix(stoneCol, vec3(0.48, 0.36, 0.24), runner * 0.58);
          stoneCol = mix(stoneCol, vec3(0.18, 0.16, 0.15), runnerBorder * 0.54);

          // Recessed dark mortar grout AO & subtle moss in outer shaded joints
          float mossCreep = smoothstep(0.42, 0.76, fbmMid) * smoothstep(5.0, 12.5, abs(xz.x));
          vec3 mortarCol = vec3(0.055, 0.052, 0.048);
          vec3 mossJointCol = vec3(0.075, 0.165, 0.060);
          vec3 jointCol = mix(mortarCol, mossJointCol, mossCreep * 0.70);
          stoneCol *= bevelAO;
          stoneCol = mix(stoneCol, jointCol, joint * 0.92);

          // Subtle damp/wet-stone pockets across foreground pavers catching low golden-hour specular sheen
          float wetPaver = smoothstep(0.50, 0.76, vtFbm(xz * 0.24 + vec2(3.7, 1.9))) * isVanMieu;
          stoneCol = mix(stoneCol, stoneCol * vec3(0.66, 0.68, 0.70), wetPaver * 0.54);
          stoneCol *= 0.88 + 0.18 * fbmFine;
          albedo = mix(albedo, stoneCol, stoneMask);
          float paverRough = mix(mix(0.58, 0.72, isVanMieu), 0.16, wetPaver * 0.88);
          roughness = mix(roughness, paverRough, stoneMask);
        }

        // 5. Natural Coastal Sandy-Beach Tint (organic shoreline sand along Southern Pearl Sea & Northern Bay coasts)
        if ((xz.y > 410.0 || xz.y < -235.0) && y > -0.30 && y < 3.6) {
          float coastWarp = (fbmLarge - 0.5) * 26.0;
          float southBeachZone = smoothstep(418.0, 446.0, xz.y + coastWarp) * smoothstep(20.0, 44.0, abs(xz.x));
          float northBeachZone = (1.0 - smoothstep(-272.0, -242.0, xz.y + coastWarp)) * (1.0 - smoothstep(0.28, 0.55, slope));
          float beachZone = max(southBeachZone, northBeachZone * 0.85);
          float beachElev = smoothstep(-0.25, 0.30, y) * (1.0 - smoothstep(1.6, 3.4, y));
          float sandMask = beachZone * beachElev;
          if (sandMask > 0.01) {
            float isPQ = 1.0 - smoothstep(75.0, 115.0, length(xz - vec2(-335.0, 495.0)));
            vec3 warmSand = mix(vec3(0.72, 0.62, 0.44), vec3(0.82, 0.72, 0.52), fbmFine);
            vec3 pqCreamSand = mix(vec3(0.88, 0.86, 0.80), vec3(0.94, 0.92, 0.86), fbmFine);
            vec3 beachSand = mix(warmSand, pqCreamSand, isPQ);
            albedo = mix(albedo, beachSand, sandMask * 0.92);
            roughness = mix(roughness, 0.78, sandMask);
          }
        }

        // 6. Shoreline wetness & underwater sandy-jade lake/sea bed
        float wetBand = 1.0 - smoothstep(-0.15, 0.38, y);
        albedo = mix(albedo, albedo * vec3(0.56, 0.54, 0.48), wetBand * 0.65);
        if (y < 0.0) {
          vec3 seabed = mix(vec3(0.14, 0.22, 0.19), vec3(0.26, 0.28, 0.22), fbmMid);
          albedo = mix(albedo, seabed, 1.0 - smoothstep(-0.5, 0.0, y));
        }
        roughness = mix(roughness, 0.26, wetBand * 0.65);

        // Micro-bump perturbation faded by screen-space pixel footprint (zero crinkled-foil shimmer at distance)
        float bumpFootprintFade = 1.0 - smoothstep(0.6, 2.8, fwidth(vWorldPos.x) + fwidth(vWorldPos.z));
        vec3 perturbN = normalize(N + vec3((fbmFine - 0.5) * 0.16, 0.0, (vtNoise(xz * 1.6 + 7.3) - 0.5) * 0.16) * bumpFootprintFade);

        // Cloud shadow modulation synced with VolumetricCloudDome (crisp sunlight pools vs cool shadows)
        float cloudSun = mix(0.42, 1.0, sampleCloudShadowAtXZ(xz.x, xz.y, uTime, uCloudCoverage, 0.65));

        // Golden-hour physically inspired lighting with cool twilight sky shadow fill
        float NdotL = max(dot(perturbN, L), 0.0) * cloudSun;
        vec3 sunColor = uSunColor * 1.08;
        vec3 skyAmbient = mix(vec3(0.05, 0.09, 0.19), vec3(0.13, 0.20, 0.34), clamp(N.y * 0.5 + 0.5, 0.0, 1.0)) * uAmbientScale;
        vec3 bounceLight = vec3(0.05, 0.06, 0.05) * max(0.0, -N.y * 0.5 + 0.5) * uAmbientScale;

        vec3 H = normalize(L + V);
        float shininess = mix(180.0, 12.0, roughness);
        float rawSpec = pow(max(dot(perturbN, H), 0.0), shininess) * mix(0.95, 0.04, roughness) * cloudSun;
        // Soft-knee specular cap + grazing N.V damp (zero white firefly glints on wet pavers/terraces)
        float spec = rawSpec / (1.0 + rawSpec / 3.2);
        spec *= mix(0.35, 1.0, smoothstep(0.04, 0.28, max(dot(perturbN, V), 0.0)));

        // Specular golden sky reflection strictly on flooded Sapa water terraces (grazing Fresnel only)
        vec3 R = reflect(-V, perturbN);
        float skyFresnel = pow(1.0 - max(dot(perturbN, V), 0.0), 3.4);
        vec3 skyRefl = mix(vec3(0.95, 0.72, 0.42), vec3(0.26, 0.46, 0.74), clamp(R.y * 1.3, 0.0, 1.0));

        // Real-photo triplanar micro-detail blend (eliminates smooth plastic hills & slopes)
        float photoFade = 1.0 - smoothstep(420.0, 1150.0, length(cameraPosition - vWorldPos));
        float naturalMask = clamp((1.0 - stoneMask) * (1.0 - sapaWaterMask) * photoFade, 0.0, 1.0);
        if (naturalMask > 0.01) {
          vec3 triW = abs(N);
          triW = pow(triW, vec3(3.0));
          triW /= max(0.001, triW.x + triW.y + triW.z);

          vec3 grassDetailA = texture2D(uTerrainPhotoMap, xz * 0.055).rgb;
          vec3 grassDetailB = texture2D(uTerrainPhotoMap, xz * 0.017 + vec2(0.37, 0.71)).rgb;
          vec3 grassPhoto = mix(grassDetailA, grassDetailB, 0.42);

          vec3 rockX = texture2D(uKarstPhotoMap, vWorldPos.zy * 0.036).rgb;
          vec3 rockZ = texture2D(uKarstPhotoMap, vWorldPos.xy * 0.036).rgb;
          vec3 rockPhoto = rockX * triW.x + rockZ * triW.z + grassPhoto * triW.y;

          float slopeAmt = smoothstep(0.92, 0.48, N.y);
          vec3 photoSample = mix(grassPhoto, rockPhoto, slopeAmt);
          // Overlay-style luminance & detail modulation preserving biome palette
          vec3 detailFactor = mix(vec3(1.0), photoSample * 1.48, (0.42 + slopeAmt * 0.34) * naturalMask);
          albedo *= detailFactor;
        }

        vec3 color = albedo * (skyAmbient + bounceLight + sunColor * NdotL * 1.24);
        color += sunColor * spec * (1.0 + uBassEnergy * 0.15);
        color = mix(color, skyRefl * 0.78, clamp(sapaWaterMask * (0.14 + 0.72 * skyFresnel), 0.0, 0.80));

        // Warm golden lantern & pavilion bounce spill across Thần Đạo & Khuê Văn Các courtyard stones
        if (stoneMask > 0.01) {
          float portalGlow = exp(-dot(xz - vec2(0.0, 50.2), xz - vec2(0.0, 50.2)) * 0.020);
          float dtmGlow = exp(-dot(xz - vec2(0.0, 44.5), xz - vec2(0.0, 44.5)) * 0.020);
          float kvcGlow = exp(-dot(xz - vec2(0.0, 0.0), xz - vec2(0.0, 0.0)) * 0.012);
          float drumLanternGlow = exp(-dot(xz - vec2(0.0, 16.0), xz - vec2(0.0, 16.0)) * 0.016);
          float lanternSpill = (portalGlow * 0.48 + dtmGlow * 0.42 + kvcGlow * 0.65 + drumLanternGlow * 0.24) * stoneMask;
          color += vec3(1.0, 0.65, 0.25) * albedo * lanternSpill;
        }

        // Directional aerial perspective (warm tropical sunlit haze, zero icy-grey blanket from aerial views)
        float camDist = length(cameraPosition - vWorldPos);
        vec3 viewDirToFrag = normalize(vWorldPos - cameraPosition);
        float sunAlign = clamp(dot(viewDirToFrag, L), 0.0, 1.0);
        vec3 awayHazeCol = vec3(0.62, 0.72, 0.78);
        vec3 towardSunHazeCol = mix(vec3(0.96, 0.80, 0.58), uMistColor, 0.35);
        vec3 dirHazeCol = mix(awayHazeCol, towardSunHazeCol, 0.25 + 0.75 * sunAlign * sunAlign);

        float basinHeight = exp(-max(0.0, y - 1.5) * 0.11);
        float mistWisp = 0.74 + 0.26 * vtFbm(xz * 0.025 + vec2(uTime * 0.02, -uTime * 0.015));
        float valleyMist = smoothstep(240.0, 760.0, camDist) * basinHeight * mistWisp * (uMistIntensity * 0.45);
        color = mix(color, dirHazeCol, clamp(valleyMist, 0.0, 0.18));

        // Subtle far aerial veil so mid-ground & distant karsts keep rich tropical color and contrast
        float aerialVeil = smoothstep(380.0, 1200.0, camDist) * 0.16;
        color = mix(color, dirHazeCol, aerialVeil);

        // Clamp pre-MSAA luminance to 14.0 to eliminate single-pixel firefly glints
        color = min(color, vec3(14.0));
        gl_FragColor = vec4(color, 1.0);
        #include <fog_fragment>
      }
    `
  });
}

/**
 * Vast Fresnel crystal water shader covering Hồ Linh Chiểu, Hoàn Kiếm, northern Hạ Long Bay (z < -265),
 * central crater lakes & estuaries (Biển Hồ T'Nưng, Suối Yến, Huế moat, Hoài, Hàn), Mekong Delta & Trà Sư,
 * and the Southern Pearl Sea (z > 445) at y = 0.0 with animated swells, golden-hour sky reflections, and foam.
 */
export function createVietnamBayWaterMaterial(sunDir: THREE.Vector3): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uSunDirection: { value: sunDir.clone().normalize() },
      uSunColor: { value: new THREE.Color(1.4, 0.96, 0.54) },
      uHorizonColor: { value: new THREE.Color('#f5b56c') },
      uSkyTopColor: { value: new THREE.Color('#0d3278') },
      uMistIntensity: { value: 0.36 },
      uMistColor: { value: new THREE.Color('#e2ba91') },
      uBassEnergy: { value: 0.0 },
      uTrebleEnergy: { value: 0.0 },
      fogColor: { value: new THREE.Color('#d9ae89') },
      fogDensity: { value: 0.00024 }
    },
    transparent: true,
    depthWrite: true,
    fog: true,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      varying vec3 vWorldPos;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        // Animated ocean swell in open Northern Hạ Long Bay (z < -265), Southern Pearl Sea (z > 445) & Biển Đông (x > 935, z > 72)
        float northBayAmp = 1.0 - smoothstep(-295.0, -245.0, worldPos.z);
        float southSeaAmp = smoothstep(438.0, 475.0, worldPos.z);
        float eastSeaAmp = smoothstep(935.0, 975.0, worldPos.x) * smoothstep(75.0, 115.0, worldPos.z);
        float bayAmp = max(max(northBayAmp, southSeaAmp), eastSeaAmp);
        float swell = sin(worldPos.x * 0.08 + uTime * 0.9) * cos(worldPos.z * 0.065 - uTime * 0.7) * 0.075 * bayAmp;
        worldPos.y += swell;
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uSunDirection;
      uniform vec3 uSunColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSkyTopColor;
      uniform float uMistIntensity;
      uniform vec3 uMistColor;
      uniform sampler2D uTerrainPhotoMap;
      uniform sampler2D uKarstPhotoMap;
      uniform float uBassEnergy;
      uniform float uTrebleEnergy;

      varying vec3 vWorldPos;

      float vwHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.56);
        return fract(p.x * p.y);
      }

      float vwNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(vwHash(i), vwHash(i + vec2(1.0, 0.0)), u.x),
          mix(vwHash(i + vec2(0.0, 1.0)), vwHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        float t = uTime;

        // Dual-scroll multi-octave directional ripple normals (reads crisply up-close & top-down)
        float r1 = vwNoise(xz * 0.42 + vec2(t * 0.28, -t * 0.22));
        float r2 = vwNoise(xz * 1.25 + vec2(-t * 0.42, t * 0.34));
        float r3 = vwNoise(xz * 2.95 + vec2(t * 0.54, t * 0.41));
        float r4 = vwNoise(xz * 5.80 + vec2(-t * 0.65, -t * 0.48));
        float hC = r1 * 0.42 + r2 * 0.30 + r3 * 0.18 + r4 * 0.10;

        float eps = 0.22;
        float hX = vwNoise((xz + vec2(eps, 0.0)) * 0.42 + vec2(t * 0.28, -t * 0.22)) * 0.42
                 + vwNoise((xz + vec2(eps, 0.0)) * 1.25 + vec2(-t * 0.42, t * 0.34)) * 0.30
                 + vwNoise((xz + vec2(eps, 0.0)) * 2.95 + vec2(t * 0.54, t * 0.41)) * 0.18;
        float hZ = vwNoise((xz + vec2(0.0, eps)) * 0.42 + vec2(t * 0.28, -t * 0.22)) * 0.42
                 + vwNoise((xz + vec2(0.0, eps)) * 1.25 + vec2(-t * 0.42, t * 0.34)) * 0.30
                 + vwNoise((xz + vec2(0.0, eps)) * 2.95 + vec2(t * 0.54, t * 0.41)) * 0.18;

        vec2 hkWDelta = abs(xz - vec2(62.0, 22.0)) / 40.0;
        float dHoanKiem = pow(pow(hkWDelta.x, 3.2) + pow(hkWDelta.y, 3.2), 1.0 / 3.2);
        float isHoanKiem = 1.0 - smoothstep(0.95, 1.06, dHoanKiem);
        float rippleAmp = (0.28 + uBassEnergy * 0.08) * mix(1.0, 0.82, isHoanKiem);
        vec3 N = normalize(vec3((hC - hX) * rippleAmp / eps, 1.0, (hC - hZ) * rippleAmp / eps));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDirection);

        // Distinguish Northern Hạ Long Bay, Southern Pearl Sea, Mekong/Trà Sư, Biển Hồ T'Nưng & Central Lakes/Estuaries
        float isNorthBay = 1.0 - smoothstep(-280.0, -245.0, xz.y);
        float isSouthSea = smoothstep(438.0, 465.0, xz.y);
        float isEastSea = smoothstep(935.0, 975.0, xz.x) * smoothstep(75.0, 115.0, xz.y);
        float isMekong = smoothstep(325.0, 345.0, xz.y) * (1.0 - smoothstep(425.0, 445.0, xz.y));
        float isCraterLake = 1.0 - smoothstep(38.0, 50.0, length(xz - vec2(-455.0, 42.0)));
        float isEstuary = 1.0 - smoothstep(70.0, 105.0, length(xz - vec2(335.0, -35.0)));
        float isHoiAnCanal = (1.0 - smoothstep(10.0, 18.0, abs(xz.x - 175.0))) *
                             (1.0 - smoothstep(32.0, 42.0, abs(xz.y - 45.0)));
        float isCaiRang = (1.0 - smoothstep(75.0, 115.0, abs(xz.x + 115.0))) *
                          (1.0 - smoothstep(32.0, 48.0, abs(xz.y - 368.0)));
        float isTraSu = 1.0 - smoothstep(48.0, 72.0, length(xz - vec2(-245.0, 395.0)));
        float isCaMau = (1.0 - smoothstep(48.0, 82.0, abs(xz.x))) *
                        smoothstep(436.0, 452.0, xz.y) * (1.0 - smoothstep(520.0, 550.0, xz.y));
        float isPQBay = 1.0 - smoothstep(60.0, 120.0, length(xz - vec2(-335.0, 445.0)));
        float isTamCoc = (1.0 - smoothstep(130.0, 180.0, abs(xz.x - 680.0))) *
                         (1.0 - smoothstep(75.0, 115.0, abs(xz.y + 308.0)));
        float isPhongNhaRiver = (1.0 - smoothstep(38.0, 62.0, abs(xz.x - 292.0))) *
                                (1.0 - smoothstep(45.0, 72.0, abs(xz.y + 236.0)));
        float isHueMoatWater = (1.0 - smoothstep(65.0, 95.0, abs(xz.x + 115.0))) *
                               (1.0 - smoothstep(55.0, 85.0, abs(xz.y - 48.0)));
        float isSuoiYen = (1.0 - smoothstep(16.0, 28.0, abs(xz.x - 186.0))) *
                          (1.0 - smoothstep(45.0, 62.0, abs(xz.y + 175.0)));
        float isLinhChieu = 1.0 - smoothstep(14.5, 18.5, max(abs(xz.x + 48.0), abs(xz.y - 22.0)));
        float isOpenSea = max(max(isNorthBay, isSouthSea), isEastSea);

        // FIX HK-05, HL-05, TA-04, CH-06 & CMC-04: Natural deep regional river & bay waters (no glowing neon turquoise!)
        vec3 lakeColor = vec3(0.016, 0.095, 0.072);
        vec3 bayColor = vec3(0.014, 0.165, 0.145);
        vec3 southSeaColor = vec3(0.012, 0.165, 0.235);
        vec3 pqTurquoise = vec3(0.08, 0.36, 0.35);
        vec3 mekongColor = vec3(0.032, 0.165, 0.145);
        vec3 caiRangAlluvial = vec3(0.095, 0.18, 0.13);
        vec3 traSuTeaPeat = vec3(0.05, 0.10, 0.065);
        vec3 caMauAlluvial = vec3(0.11, 0.18, 0.14);
        vec3 tamCocOlive = vec3(0.025, 0.068, 0.032);
        vec3 phongNhaEmerald = vec3(0.016, 0.068, 0.050);
        vec3 hueJadeMoat = vec3(0.016, 0.056, 0.038);
        vec3 suoiYenMoss = vec3(0.05, 0.15, 0.10);
        vec3 linhChieuOlive = vec3(0.012, 0.082, 0.054);
        vec3 craterColor = vec3(0.015, 0.14, 0.20);

        vec3 deepBody = mix(lakeColor, bayColor, isNorthBay);
        deepBody = mix(deepBody, tamCocOlive, isTamCoc * 0.96);
        deepBody = mix(deepBody, phongNhaEmerald, isPhongNhaRiver * 0.96);
        deepBody = mix(deepBody, hueJadeMoat, isHueMoatWater * 0.96);
        deepBody = mix(deepBody, suoiYenMoss, isSuoiYen * 0.86);
        deepBody = mix(deepBody, linhChieuOlive, isLinhChieu * 0.95);
        deepBody = mix(deepBody, mekongColor, isMekong * 0.88);
        deepBody = mix(deepBody, caiRangAlluvial, isCaiRang * 0.92);
        deepBody = mix(deepBody, traSuTeaPeat, isTraSu * 0.94);
        deepBody = mix(deepBody, southSeaColor, max(isSouthSea, isEastSea));
        deepBody = mix(deepBody, caMauAlluvial, isCaMau * 0.88);
        deepBody = mix(deepBody, pqTurquoise, isPQBay * 0.86);
        deepBody = mix(deepBody, craterColor, isCraterLake);
        deepBody = mix(deepBody, vec3(0.025, 0.21, 0.22), isEstuary * 0.65);

        // Rich dark-jade Hoàn Kiếm water with turbidity patterns, shoreline wet-stone darkening & Fresnel tree/pagoda/sky reflections
        float hkTurb = vwNoise(xz * 0.11 + vec2(1.3, 4.7)) * 0.65 + r1 * 0.35;
        vec3 hkDeepJade = mix(vec3(0.006, 0.056, 0.042), vec3(0.014, 0.095, 0.068), hkTurb);
        float hkRimDark = mix(0.50, 1.04, 1.0 - smoothstep(0.68, 0.99, dHoanKiem));
        float dGoRua = length(xz - vec2(52.0, 22.0));
        float dDaoNgoc = length(xz - vec2(78.0, 3.0));
        float hkIsletDark = min(smoothstep(7.5, 15.0, dGoRua), smoothstep(7.0, 14.5, dDaoNgoc));
        vec3 hoanKiemCol = hkDeepJade * hkRimDark * mix(0.58, 1.0, hkIsletDark);
        deepBody = mix(deepBody, hoanKiemCol, isHoanKiem);

        // Realistic Schlick Fresnel reflection (rich dark mirror depth at steep angles, crisp reflections at grazing angles)
        float cosTheta = max(dot(N, V), 0.0);
        float fresnel = 0.03 + 0.74 * pow(1.0 - cosTheta, 4.6);

        vec3 R = reflect(-V, N);
        float sunReflAngle = max(dot(R, L), 0.0);
        vec3 horizReflCol = mix(uHorizonColor * 0.50, vec3(0.10, 0.17, 0.21), 0.52);
        vec3 skyRefl = mix(horizReflCol, uSkyTopColor * 0.72, clamp(R.y * 2.4 + 0.15, 0.0, 1.0));
        // Reflected sunset cloud bands in water
        float reflCloud = vwNoise(R.xz / max(0.14, abs(R.y) + 0.14) * 0.85 + vec2(t * 0.02, -t * 0.015));
        skyRefl = mix(skyRefl, mix(vec3(0.52, 0.34, 0.26), uHorizonColor * 0.65, 0.55), smoothstep(0.52, 0.80, reflCloud) * 0.34 * (1.0 - smoothstep(0.15, 0.65, R.y)));

        // Reflected shoreline tree canopy & pagoda silhouettes around Hoàn Kiếm & Hồ Linh Chiểu
        float pondMask = max(isHoanKiem, isLinhChieu);
        if (pondMask > 0.01) {
          float treeBand = smoothstep(0.0, 0.05, R.y) * (1.0 - smoothstep(0.12, 0.36, R.y));
          float canopyRipple = vwNoise(vec2(atan(R.z, R.x) * 4.5 + xz.x * 0.08, R.y * 12.0 + r2 * 2.5));
          float bankProximity = max(smoothstep(0.45, 0.96, dHoanKiem), 1.0 - hkIsletDark);
          float canopyReflMask = treeBand * smoothstep(0.28, 0.66, canopyRipple) * mix(0.52, 0.94, bankProximity);
          skyRefl = mix(skyRefl, vec3(0.015, 0.055, 0.026), canopyReflMask * pondMask);

          // Subtle warm pagoda reflection column beneath Tháp Rùa & Đảo Ngọc & Chùa Một Cột
          float trRefl = exp(-abs(xz.x - 52.0) * 0.16) * smoothstep(22.0, 38.0, xz.y) * (1.0 - smoothstep(38.0, 48.0, xz.y));
          float dnRefl = exp(-abs(xz.x - 78.0) * 0.15) * smoothstep(3.0, 22.0, xz.y) * (1.0 - smoothstep(22.0, 34.0, xz.y));
          float cmcRefl = exp(-abs(xz.x + 48.0) * 0.18) * smoothstep(22.0, 34.0, xz.y) * isLinhChieu;
          float pagSil = clamp(trRefl + dnRefl + cmcRefl, 0.0, 1.0) * (0.55 + 0.45 * sin(r3 * 6.0));
          skyRefl = mix(skyRefl, vec3(0.22, 0.17, 0.12), pagSil * 0.45);
        }

        // Crisp golden solar reflection ribbon + fine capillary sparkle
        vec3 sunGlint = uSunColor * pow(sunReflAngle, 180.0) * (1.55 + uTrebleEnergy * 0.45);
        vec3 sunBroad = uSunColor * 0.65 * pow(sunReflAngle, 20.0) * 0.32;

        vec3 waterCol = mix(deepBody, skyRefl, clamp(fresnel, 0.04, 0.72)) + sunGlint + sunBroad;

        // Shoreline wet-stone meniscus & delicate ripple highlight along Hoàn Kiếm bank + islets
        if (isHoanKiem > 0.01) {
          float bankEdge = smoothstep(0.92, 0.99, dHoanKiem);
          float isletEdge = max(1.0 - smoothstep(9.2, 11.4, dGoRua), 1.0 - smoothstep(8.2, 10.6, dDaoNgoc));
          float shoreLine = max(bankEdge, isletEdge);
          waterCol = mix(waterCol, waterCol * 0.62, shoreLine * 0.65);
          float meniscus = smoothstep(0.62, 0.88, r3) * shoreLine;
          waterCol += vec3(0.18, 0.25, 0.22) * meniscus * 0.22;
        }

        // Warm Cầu Thê Húc crimson-gold + Đảo Ngọc / Tháp Rùa glow reflection shimmer on Hồ Hoàn Kiếm
        if (isHoanKiem > 0.01) {
          float theHucMask = (1.0 - smoothstep(7.0, 14.5, abs(xz.x - 90.0))) * (1.0 - smoothstep(2.5, 6.2, abs(xz.y - 3.0)));
          float theHucRipple = pow(0.5 + 0.5 * sin(xz.x * 1.1 + r2 * 4.5 - t * 1.3), 2.5);
          waterCol += vec3(0.95, 0.32, 0.14) * theHucMask * theHucRipple * 0.40;
          float thapRuaGlow = exp(-dGoRua * 0.095) * 0.16;
          float daoNgocGlow = exp(-dDaoNgoc * 0.10) * 0.15;
          waterCol += vec3(1.0, 0.72, 0.32) * (thapRuaGlow + daoNgocGlow) * (0.65 + 0.35 * r2);
        }

        // Warm silk lantern reflection shimmer on Hội An Hoài River canal
        if (isHoiAnCanal > 0.01) {
          float lanternShimmer = pow(0.5 + 0.5 * sin(xz.y * 0.9 + r2 * 5.0 - t * 1.4), 3.0);
          waterCol += vec3(1.0, 0.56, 0.22) * lanternShimmer * isHoiAnCanal * 0.34;
        }

        // Subtle shoreline / caustic sparkle along open bay & ocean edges
        float foamNoise = smoothstep(0.68, 0.84, r2 * 0.6 + r3 * 0.4);
        waterCol += vec3(0.28, 0.32, 0.30) * foamNoise * 0.14 * isOpenSea;

        // Subtle cool teal sea-mist haze so distant water keeps vivid marine depth instead of beige washout
        float camDist = length(cameraPosition - vWorldPos);
        float seaMist = smoothstep(90.0, 360.0, camDist) * (0.7 + 0.3 * r1) * uMistIntensity;
        vec3 waterMistTint = mix(uMistColor, vec3(0.24, 0.44, 0.50), 0.74);
        waterCol = mix(waterCol, waterMistTint, clamp(seaMist * 0.24, 0.0, 0.12));

        float alpha = mix(0.92, 0.99, clamp(fresnel + isOpenSea * 0.45, 0.0, 1.0));
        gl_FragColor = vec4(waterCol, alpha);
        #ifdef USE_FOG
          float wFogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth * 0.32);
          vec3 waterFogCol = mix(fogColor, vec3(0.28, 0.56, 0.62), 0.45);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, waterFogCol, clamp(wFogFactor, 0.0, 0.42));
        #endif
      }
    `
  });
}

/**
 * Animated flapping white egrets (*Đàn cò trắng*) gliding over Vietnam's rice fields & bay.
 */
export function createEgretMaterial(sunDir: THREE.Vector3): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uSunDirection: { value: sunDir.clone().normalize() },
      fogColor: { value: new THREE.Color('#f4d6b0') },
      fogDensity: { value: 0.00016 }
    },
    side: THREE.DoubleSide,
    fog: true,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float span = abs(uv.x - 0.5) * 2.0; // 0 at body, 1 at wingtips

        vec3 anchor = vec3(0.0);
        #ifdef USE_INSTANCING
        anchor = vec3(instanceMatrix[3].xyz);
        #endif
        float phase = fract(sin(dot(anchor.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.28318;
        float flap = sin(uTime * 5.8 + phase);
        pos.y += flap * pow(span, 1.35) * 0.34;

        #ifdef USE_INSTANCING
        vec4 worldPos = instanceMatrix * vec4(pos, 1.0);
        vNormal = normalize((instanceMatrix * vec4(normal, 0.0)).xyz);
        #else
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        #endif

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 uSunDirection;
      varying vec2 vUv;
      varying vec3 vNormal;

      void main() {
        vec3 N = normalize(vNormal);
        float NdotL = dot(N, normalize(uSunDirection)) * 0.5 + 0.5;
        float span = abs(vUv.x - 0.5) * 2.0;
        vec3 plumage = mix(vec3(0.56, 0.50, 0.48), vec3(0.94, 0.85, 0.72), NdotL);
        // Subtle slate-charcoal primary wingtip feather tone so birds blend organically in golden-hour skies
        plumage = mix(plumage, vec3(0.38, 0.37, 0.38), smoothstep(0.66, 1.0, span) * 0.62);
        gl_FragColor = vec4(plumage, 1.0);
        #include <fog_fragment>
      }
    `
  });
}

/**
 * Drifting golden incense & lantern light motes material with audio-reactive radiance.
 */
export function createVietnamGoldenMotesMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uRadiance: { value: 1.0 }
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aPhase;
      attribute float aSize;
      varying float vAlpha;

      void main() {
        vec3 pos = position;
        pos.y += mod(uTime * 0.45 + aPhase * 2.0, 6.0) - 2.5;
        pos.x += sin(uTime * 0.6 + aPhase * 6.28) * 0.85;
        pos.z += cos(uTime * 0.5 + aPhase * 5.1) * 0.85;

        float twinkle = 0.45 + 0.55 * sin(uTime * 2.2 + aPhase * 12.0);
        vAlpha = twinkle;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp(aSize * (165.0 / max(1.0, -mvPosition.z)), 1.5, 8.5);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uRadiance;
      varying float vAlpha;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float glow = exp(-d * d * 18.0);
        vec3 col = vec3(1.0, 0.78, 0.34) * uRadiance;
        gl_FragColor = vec4(col, glow * vAlpha * 0.44);
      }
    `
  });
}

/**
 * Refined soft-curling incense smoke wisp shader replacing cotton-blob puffs
 * with slender translucent helical fragrance filaments.
 */
export function createRefinedIncenseWispMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: {
    uTime: { value: number };
    uWindDir: { value: THREE.Vector2 };
    uWindSpeed: { value: number };
  };
} {
  const uniforms = {
    uTime: { value: 0.0 },
    uWindDir: { value: new THREE.Vector2(0.85, 0.45).normalize() },
    uWindSpeed: { value: 2.0 }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 aOrigin;
      attribute vec2 aSeed;

      uniform float uTime;
      uniform vec2 uWindDir;
      uniform float uWindSpeed;

      varying vec2 vUv;
      varying float vAlpha;
      varying float vPhase;
      varying float vLife;

      void main() {
        vUv = uv;
        float life = fract(aSeed.x + uTime * 0.12);
        vLife = life;
        vPhase = aSeed.y;
        float riseH = (3.4 + 0.9 * sin(aSeed.y)) * aOrigin.w;
        float y = aOrigin.y + life * riseH;

        float driftAmt = pow(life, 1.4) * (0.70 + 0.28 * clamp(uWindSpeed, 0.2, 4.0)) * aOrigin.w;
        float curlX = sin(life * 9.0 + uTime * 1.6 + aSeed.y) * 0.16 * (0.2 + life) * aOrigin.w;
        float curlZ = cos(life * 7.8 + uTime * 1.3 + aSeed.y * 1.4) * 0.16 * (0.2 + life) * aOrigin.w;

        vec3 center = vec3(
          aOrigin.x + uWindDir.x * driftAmt + curlX,
          y,
          aOrigin.z + uWindDir.y * driftAmt + curlZ
        );

        float width = (0.09 + life * 0.30) * aOrigin.w;
        float height = (0.22 + life * 0.56) * aOrigin.w;
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 worldPos = center + camRight * (position.x * width) + camUp * (position.y * height);

        vAlpha = smoothstep(0.0, 0.18, life) * (1.0 - smoothstep(0.42, 1.0, life));
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vAlpha;
      varying float vPhase;
      varying float vLife;

      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        // Slender curling double-filament ribbon inside each wisp card
        float ribbonCenter = sin(c.y * 3.4 + vPhase + vLife * 6.0) * 0.26;
        float distRib = abs(c.x - ribbonCenter);
        float filament = exp(-distRib * distRib * 12.0) * (1.0 - smoothstep(0.35, 1.0, r2));
        float softHalo = exp(-r2 * 4.6) * 0.28;
        float wisp = filament * 0.85 + softHalo;
        vec3 smokeCol = mix(vec3(0.92, 0.90, 0.86), vec3(0.76, 0.80, 0.86), vLife * 0.45);
        float a = wisp * vAlpha * 0.19;
        if (a <= 0.002) discard;
        gl_FragColor = vec4(smokeCol, a);
      }
    `
  });

  return { material, uniforms };
}
