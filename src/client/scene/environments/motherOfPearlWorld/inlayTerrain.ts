import * as THREE from 'three';
import { clamp01, lerp, smoothstepJS } from '../../framework/math';
import { fbm2D } from './mopTypes';
import type { ResourceScope } from '../../framework/ResourceScope';

export const POND_CENTER_X = 0;
export const POND_CENTER_Z = 6;
export const POND_RADIUS = 17.5;
export const WATER_LEVEL_Y = -0.32;

export const PALACE_CENTER_X = 0;
export const PALACE_CENTER_Z = -32;
export const PALACE_TERRACE_Y = 1.9;

export const GARDEN_CENTER_X = 34;
export const GARDEN_CENTER_Z = 4;

export const MOON_HILL_CENTER_X = -34;
export const MOON_HILL_CENTER_Z = -4;

// --- EXPANDED OUTER REALMS (ZONES 6..9) ---
export const PAGODA_CENTER_X = 74;
export const PAGODA_CENTER_Z = -58;
export const PAGODA_TERRACE_Y = 2.6;

export const CRAFT_VILLAGE_CENTER_X = 72;
export const CRAFT_VILLAGE_CENTER_Z = 54;
export const CRAFT_VILLAGE_Y = 1.15;

export const COVE_CENTER_X = -68;
export const COVE_CENTER_Z = 54;
export const COVE_RADIUS = 17.5;

export const KHUE_VAN_CENTER_X = -72;
export const KHUE_VAN_CENTER_Z = -56;
export const KHUE_VAN_TERRACE_Y = 2.0;

// --- EXPANDED CARDINAL OUTER REALMS (ZONES 10..12) ---
export const CITADEL_CENTER_X = 0;
export const CITADEL_CENTER_Z = -96;
export const CITADEL_TERRACE_Y = 3.2;

export const OLD_QUARTER_CENTER_X = 100;
export const OLD_QUARTER_CENTER_Z = 0;
export const OLD_QUARTER_Y = 1.4;
export const PUPPET_POND_X = 84;
export const PUPPET_POND_Z = -14;
export const PUPPET_POND_RADIUS = 11.5;

export const ZEN_TEMPLE_CENTER_X = -100;
export const ZEN_TEMPLE_CENTER_Z = 0;
export const ZEN_TEMPLE_Y = 2.8;

// --- EXPANDED SOUTHERN HARBOR REALM (ZONE 13) ---
export const HARBOR_CENTER_X = 0;
export const HARBOR_CENTER_Z = 98;
export const HARBOR_PROMENADE_Y = 0.85;
export const HARBOR_BASIN_Z = 104;
export const HARBOR_BASIN_RADIUS = 18.5;
export const HARBOR_LIGHTHOUSE_X = -24;
export const HARBOR_LIGHTHOUSE_Z = 98;
export const HARBOR_LIGHTHOUSE_Y = 2.35;
export const HARBOR_WHARF_X = 24;
export const HARBOR_WHARF_Z = 96;
export const HARBOR_WHARF_Y = 1.15;

// --- EXPANDED OUTER REALMS (ZONES 14..15) ---
export const HIGHLAND_CENTER_X = 114;
export const HIGHLAND_CENTER_Z = -92;
export const HIGHLAND_Y = 4.2;

export const CERAMIC_COURT_X = 114;
export const CERAMIC_COURT_Z = 92;
export const CERAMIC_COURT_Y = 1.6;

// --- EXPANDED WESTERN OUTER REALMS (ZONES 16..17) ---
export const ACADEMY_CENTER_X = -114;
export const ACADEMY_CENTER_Z = -92;
export const ACADEMY_Y = 3.2;

export const MEKONG_CENTER_X = -114;
export const MEKONG_CENTER_Z = 92;
export const MEKONG_Y = 1.25;
export const MEKONG_CANAL_X = -104;
export const MEKONG_CANAL_Z = 108;
export const MEKONG_CANAL_RADIUS = 13.0;

// --- EXPANDED FAR-EAST & FAR-WEST HERITAGE REALMS (ZONES 18..19) ---
export const CHAM_CENTER_X = 166;
export const CHAM_CENTER_Z = 0;
export const CHAM_Y = 3.0;

export const NORTHWEST_CENTER_X = -166;
export const NORTHWEST_CENTER_Z = 0;
export const NORTHWEST_Y = 3.6;

// --- EXPANDED FAR-NORTH IMPERIAL SUMMIT REALM (ZONE 20 - 400TH WORK CLIMAX) ---
export const SUMMIT_CENTER_X = 0;
export const SUMMIT_CENTER_Z = -164;
export const SUMMIT_Y = 5.2;

/**
 * Single Source of Truth for all walkable bridge decks & water pavilions across
 * both the inner Mirror Pond and outer Thanh Long & Thanh Toan waterways.
 */
export function getBridgeDeckHeight(x: number, z: number): number | null {
  // 1. Zone 2: Central Water Pavilion & South/North arched bridges
  if (Math.abs(x) <= 2.35) {
    const distPavilion = Math.hypot(x - POND_CENTER_X, z - POND_CENTER_Z);
    if (distPavilion <= 5.9) {
      return 0.85;
    }

    if (z >= 11.2 && z <= 23.4) {
      const t = clamp01((z - 11.2) / (23.4 - 11.2));
      const endY = lerp(0.85, 0.06, t);
      const arch = Math.sin(t * Math.PI) * 1.15;
      return endY + arch;
    }

    if (z >= -11.6 && z <= 0.8) {
      const t = clamp01((z - -11.6) / (0.8 - -11.6));
      const endY = lerp(0.28, 0.85, t);
      const arch = Math.sin(t * Math.PI) * 1.15;
      return endY + arch;
    }
  }

  // 2. Zone 8: Cau Ngoi Thanh Toan covered bridge spanning East-West over the SW Lotus Cove
  if (Math.abs(z - COVE_CENTER_Z) <= 2.4 && x >= COVE_CENTER_X - 10.5 && x <= COVE_CENTER_X + 10.5) {
    const t = clamp01((x - (COVE_CENTER_X - 10.5)) / 21.0);
    return 0.38 + Math.sin(t * Math.PI) * 1.12;
  }

  // 3. Zone 6: Cau Da Thanh Long arched stone bridge leading to the 9-tier Lotus Pagoda
  const dx6 = x - 52;
  const dz6 = z - -40;
  // Oriented diagonally along (-1, 1) -> (1, -1)
  const along6 = (dx6 - dz6) * Math.SQRT1_2;
  const across6 = (dx6 + dz6) * Math.SQRT1_2;
  if (Math.abs(across6) <= 2.4 && Math.abs(along6) <= 7.2) {
    const t = clamp01((along6 + 7.2) / 14.4);
    return lerp(0.9, 2.25, t) + Math.sin(t * Math.PI) * 1.05;
  }

  // 4. Flanking Night Lantern Lake Cultural Islets & Connecting Curved Walkways
  const distWestIslet = Math.hypot(x - -18.5, z - 27.0);
  const distEastIslet = Math.hypot(x - 18.5, z - 27.0);
  if (distWestIslet <= 4.7 || distEastIslet <= 4.7) {
    return 0.44;
  }
  const absX = Math.abs(x);
  if (absX >= 9.2 && absX <= 15.6 && z >= 26.5 && z <= 34.8) {
    const t = clamp01((absX - 9.6) / 5.2);
    const expectedZ = lerp(33.4, 28.0, t);
    if (Math.abs(z - expectedZ) <= 1.25) {
      return 0.14 + Math.sin(t * Math.PI) * 0.24;
    }
  }

  return null;
}

/**
 * Single Source of Truth for ground terrain elevation across the expanded
 * 440m x 440m twelve-realm sanctuary.
 */
export function getTerrainHeight(x: number, z: number): number {
  const distOrigin = Math.hypot(x, z);

  // Subtle ambient earth undulation
  let y = fbm2D(x * 0.024, z * 0.024, 3, 777) * 0.65;

  // Zone 1: Flat Rosewood Avenue corridor (z: 22..56, x: -9..9)
  if (z >= 18 && z <= 60 && Math.abs(x) <= 13) {
    const xBlend = 1 - smoothstepJS(6.5, 13.0, Math.abs(x));
    const zBlend =
      smoothstepJS(18.0, 23.0, z) * (1 - smoothstepJS(54.0, 60.0, z));
    y = lerp(y, 0.0, xBlend * zBlend);
  }

  // Flanking Night Lantern Lakes (Ho Dem Hoa Dang West & East of Avenue)
  // Carefully stays outside |x| <= 11.0 so Zone 1 Avenue, screens & obelisks stay grounded
  if (Math.abs(x) > 10.6 && z >= 19.0 && z <= 55.0) {
    const side = x < 0 ? -1 : 1;
    const lx = (x - side * 24.5) / 14.0;
    const lz = (z - 37.0) / 16.0;
    const ellipDist = Math.hypot(lx, lz);
    if (ellipDist < 1.15) {
      const avenueGuard = smoothstepJS(10.6, 12.6, Math.abs(x));
      const lakeFactor = (1 - smoothstepJS(0.76, 1.12, ellipDist)) * avenueGuard;
      y = lerp(y, -1.52, lakeFactor);
    }
  }

  // Zone 2: Mirror Pond basin depression
  const distPond = Math.hypot(x - POND_CENTER_X, z - POND_CENTER_Z);
  if (distPond < POND_RADIUS + 4.5) {
    const basinFactor = 1 - smoothstepJS(POND_RADIUS - 3.5, POND_RADIUS + 3.2, distPond);
    y = lerp(y, -1.95, basinFactor);
  }

  // Zone 3: Elevated Imperial Gilded Palace Terrace (north)
  const dxPalace = Math.abs(x - PALACE_CENTER_X);
  const dzPalace = Math.abs(z - PALACE_CENTER_Z);
  const palaceBoxDist = Math.max(dxPalace - 16.5, dzPalace - 13.5);
  if (palaceBoxDist < 10) {
    const terraceFactor = 1 - smoothstepJS(0, 9.0, Math.max(0, palaceBoxDist));
    y = lerp(y, PALACE_TERRACE_Y, terraceFactor);
  }

  // Smooth ceremonial ramp from north bridge landing (z = -11.5) to palace forecourt (z = -19.5)
  if (Math.abs(x) <= 5.5 && z <= -10.5 && z >= -20.5) {
    const rampX = 1 - smoothstepJS(3.2, 5.5, Math.abs(x));
    const rampT = smoothstepJS(-11.2, -19.2, z);
    const rampY = lerp(0.15, PALACE_TERRACE_Y, rampT);
    y = lerp(y, rampY, rampX);
  }

  // Zone 4: East Four Seasons Garden (gentle sculpted mound y ~ 0.9..2.0)
  const distGarden = Math.hypot(x - GARDEN_CENTER_X, z - GARDEN_CENTER_Z);
  if (distGarden < 26) {
    const gFactor = 1 - smoothstepJS(6, 25, distGarden);
    const mound = 1.15 + Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.35;
    y = lerp(y, mound, gFactor * 0.85);
  }

  // Zone 5: West Moon Hill terraced rise (summit y ~ 3.85)
  const distMoon = Math.hypot(x - MOON_HILL_CENTER_X, z - MOON_HILL_CENTER_Z);
  if (distMoon < 28) {
    const summitFlat = 1 - smoothstepJS(8.0, 24.0, distMoon);
    const hillHeight = 3.85 * summitFlat;
    y = Math.max(y, hillHeight);
  }

  // Zone 6: Northeast 9-Tier Lotus Pagoda Plateau (flat elevated terrace y = 2.6)
  const distPagoda = Math.hypot(x - PAGODA_CENTER_X, z - PAGODA_CENTER_Z);
  if (distPagoda < 32) {
    const pFactor = 1 - smoothstepJS(16.0, 31.0, distPagoda);
    y = lerp(y, PAGODA_TERRACE_Y, pFactor);
  }
  // Thanh Long Canal depression beneath the stone bridge at (52, -40)
  const distCanal6 = Math.hypot(x - 52, z - -40);
  if (distCanal6 < 11.5) {
    const cFactor = 1 - smoothstepJS(4.5, 11.2, distCanal6);
    y = lerp(y, -1.65, cFactor);
  }

  // Zone 7: Southeast Chuon Ngo Craft Village & Bell Tower Plaza (flat y = 1.15)
  const distCraft = Math.hypot(x - CRAFT_VILLAGE_CENTER_X, z - CRAFT_VILLAGE_CENTER_Z);
  if (distCraft < 34) {
    const vFactor = 1 - smoothstepJS(18.0, 33.0, distCraft);
    y = lerp(y, CRAFT_VILLAGE_Y, vFactor);
  }

  // Zone 8: Southwest Lotus Cove water basin & riverside promenades
  const distCove = Math.hypot(x - COVE_CENTER_X, z - COVE_CENTER_Z);
  if (distCove < COVE_RADIUS + 18) {
    const promenadeFactor = 1 - smoothstepJS(COVE_RADIUS + 5, COVE_RADIUS + 17, distCove);
    y = lerp(y, 0.35, promenadeFactor);
    if (distCove < COVE_RADIUS + 3.5) {
      const coveBasin = 1 - smoothstepJS(COVE_RADIUS - 3.5, COVE_RADIUS + 3.2, distCove);
      y = lerp(y, -1.85, coveBasin);
    }
  }

  // Zone 9: Northwest Khue Van Cac & Scholars Courtyard (flat elevated terrace y = 2.0)
  const distKhue = Math.hypot(x - KHUE_VAN_CENTER_X, z - KHUE_VAN_CENTER_Z);
  if (distKhue < 34) {
    const kFactor = 1 - smoothstepJS(18.0, 33.0, distKhue);
    y = lerp(y, KHUE_VAN_TERRACE_Y, kFactor);
  }

  // Zone 10: North Imperial Citadel & Flag Tower Terrace (flat y = 3.2)
  const distCitadel = Math.hypot(x - CITADEL_CENTER_X, z - CITADEL_CENTER_Z);
  if (distCitadel < 34) {
    const ctFactor = 1 - smoothstepJS(19.0, 33.0, distCitadel);
    y = lerp(y, CITADEL_TERRACE_Y, ctFactor);
  }

  // Zone 11: East Old Quarter Assembly Hall & Water Puppet Stage Pond
  const distOldQ = Math.hypot(x - OLD_QUARTER_CENTER_X, z - OLD_QUARTER_CENTER_Z);
  if (distOldQ < 34) {
    const oqFactor = 1 - smoothstepJS(18.0, 33.0, distOldQ);
    y = lerp(y, OLD_QUARTER_Y, oqFactor);
  }
  const distPuppetPond = Math.hypot(x - PUPPET_POND_X, z - PUPPET_POND_Z);
  if (distPuppetPond < PUPPET_POND_RADIUS + 3.5) {
    const ppFactor = 1 - smoothstepJS(PUPPET_POND_RADIUS - 3.0, PUPPET_POND_RADIUS + 3.0, distPuppetPond);
    y = lerp(y, -1.7, ppFactor);
  }

  // Zone 12: West Doctor Stele Courtyard & Truc Lam Zen Temple Terrace (flat y = 2.8)
  const distZen = Math.hypot(x - ZEN_TEMPLE_CENTER_X, z - ZEN_TEMPLE_CENTER_Z);
  if (distZen < 34) {
    const zFactor = 1 - smoothstepJS(19.0, 33.0, distZen);
    y = lerp(y, ZEN_TEMPLE_Y, zFactor);
  }

  // Zone 13: South Grand Imperial Harbor, Sea Gate Promenade, Lighthouse Cliff & Mirror Basin
  const distHarborPlaza = Math.hypot(x - HARBOR_CENTER_X, z - (HARBOR_CENTER_Z - 14));
  if (distHarborPlaza < 36) {
    const hpFactor = 1 - smoothstepJS(18.0, 35.0, distHarborPlaza);
    y = lerp(y, HARBOR_PROMENADE_Y, hpFactor);
  }
  const distLighthouse = Math.hypot(x - HARBOR_LIGHTHOUSE_X, z - HARBOR_LIGHTHOUSE_Z);
  if (distLighthouse < 18) {
    const lhFactor = 1 - smoothstepJS(7.5, 17.0, distLighthouse);
    y = lerp(y, HARBOR_LIGHTHOUSE_Y, lhFactor);
  }
  const distWharf = Math.hypot(x - HARBOR_WHARF_X, z - HARBOR_WHARF_Z);
  if (distWharf < 18) {
    const whFactor = 1 - smoothstepJS(8.0, 17.0, distWharf);
    y = lerp(y, HARBOR_WHARF_Y, whFactor);
  }
  const distHarborBasin = Math.hypot(x - HARBOR_CENTER_X, z - HARBOR_BASIN_Z);
  if (distHarborBasin < HARBOR_BASIN_RADIUS + 4.5) {
    const hbFactor = 1 - smoothstepJS(HARBOR_BASIN_RADIUS - 3.5, HARBOR_BASIN_RADIUS + 3.5, distHarborBasin);
    y = lerp(y, -1.95, hbFactor);
  }

  // Zone 14: Northeast Highland Sanctuary (Yen Tu Bronze Temple & Central Highlands Rong House)
  const distHighland = Math.hypot(x - HIGHLAND_CENTER_X, z - HIGHLAND_CENTER_Z);
  if (distHighland < 38) {
    const hlFactor = 1 - smoothstepJS(22.0, 37.0, distHighland);
    y = lerp(y, HIGHLAND_Y, hlFactor);
  }

  // Zone 15: Southeast Bat Trang Ceramic Kiln & Imperial Botanical Conservatory
  const distCeramic = Math.hypot(x - CERAMIC_COURT_X, z - CERAMIC_COURT_Z);
  if (distCeramic < 38) {
    const ccFactor = 1 - smoothstepJS(22.0, 37.0, distCeramic);
    y = lerp(y, CERAMIC_COURT_Y, ccFactor);
  }

  // Zone 16: Northwest Imperial Academy Gate (Dai Thanh Mon) & Pen Tower (Thap But)
  const distAcademy = Math.hypot(x - ACADEMY_CENTER_X, z - ACADEMY_CENTER_Z);
  if (distAcademy < 38) {
    const acFactor = 1 - smoothstepJS(22.0, 37.0, distAcademy);
    y = lerp(y, ACADEMY_Y, acFactor);
  }

  // Zone 17: Southwest Mekong Floating Market Wharf, Canal Basin & Golden Spire Temple
  const distMekong = Math.hypot(x - MEKONG_CENTER_X, z - MEKONG_CENTER_Z);
  if (distMekong < 38) {
    const mkFactor = 1 - smoothstepJS(22.0, 37.0, distMekong);
    y = lerp(y, MEKONG_Y, mkFactor);
  }
  const distMekongCanal = Math.hypot(x - MEKONG_CANAL_X, z - MEKONG_CANAL_Z);
  if (distMekongCanal < MEKONG_CANAL_RADIUS + 4.0) {
    const mcFactor =
      1 - smoothstepJS(MEKONG_CANAL_RADIUS - 3.2, MEKONG_CANAL_RADIUS + 3.2, distMekongCanal);
    y = lerp(y, -1.85, mcFactor);
  }

  // Zone 18: Far-East Cham Pa Sanctuary & Hoi An Lantern Trading Court
  const distCham = Math.hypot(x - CHAM_CENTER_X, z - CHAM_CENTER_Z);
  if (distCham < 36) {
    const chFactor = 1 - smoothstepJS(21.0, 35.0, distCham);
    y = lerp(y, CHAM_Y, chFactor);
  }

  // Zone 19: Far-West Imperial Tomb Stele Court & Northwest Highland Stilt Sanctuary
  const distNW = Math.hypot(x - NORTHWEST_CENTER_X, z - NORTHWEST_CENTER_Z);
  if (distNW < 36) {
    const nwFactor = 1 - smoothstepJS(21.0, 35.0, distNW);
    y = lerp(y, NORTHWEST_Y, nwFactor);
  }

  // Zone 20: Far-North Thang Long Imperial Summit (Dien Kinh Thien & Nine-Dragon Crown Spire)
  const distSummit = Math.hypot(x - SUMMIT_CENTER_X, z - SUMMIT_CENTER_Z);
  if (distSummit < 38) {
    const smFactor = 1 - smoothstepJS(23.0, 37.0, distSummit);
    y = lerp(y, SUMMIT_Y, smFactor);
  }

  // Natural outer mountain perimeter rim beyond expanded 206m playable radius
  if (distOrigin > 206) {
    const rimT = smoothstepJS(206, 292, distOrigin);
    const ridgeNoise = 0.65 + 0.35 * fbm2D(x * 0.032, z * 0.032, 3, 909);
    y += rimT * rimT * 44.0 * ridgeNoise;
  }

  return y;
}

/**
 * Walkable height used by Walk Mode: follows bridge decks, water pavilion floor,
 * and terrain height seamlessly across all 13 realms.
 */
export function getWalkableGroundHeight(x: number, z: number): number {
  const bridgeY = getBridgeDeckHeight(x, z);
  const terrainY = getTerrainHeight(x, z);
  if (bridgeY !== null) {
    return Math.max(bridgeY, terrainY);
  }
  return Math.max(terrainY, WATER_LEVEL_Y + 0.05);
}

/**
 * Builds the continuous 600m x 600m terrain mesh with warm dark lacquer-earth
 * and gilded terrace biome vertex coloration across all 19 realms.
 */
export function createSanctuaryTerrainMesh(
  scope: ResourceScope,
  customMaterial?: THREE.Material,
): THREE.Mesh {
  const size = 600;
  const segments = 180;
  const geo = scope.trackGeometry(new THREE.PlaneGeometry(size, size, segments, segments));
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const soilDark = new THREE.Color(0x140c0a);
  const rosewoodEarth = new THREE.Color(0x36170d);
  const palaceSlate = new THREE.Color(0x2c1610);
  const pondBed = new THREE.Color(0x0b0706);
  const gardenMoss = new THREE.Color(0x21140d);
  const pagodaGoldEarth = new THREE.Color(0x2f190e);
  const scholarSlate = new THREE.Color(0x241614);
  const citadelCrimsonEarth = new THREE.Color(0x341511);
  const zenMountainSlate = new THREE.Color(0x1f1715);
  const highlandGoldSlate = new THREE.Color(0x2b1d12);
  const ceramicWarmEarth = new THREE.Color(0x311912);
  const chamTerracottaEarth = new THREE.Color(0x3b1a10);
  const northwestSlateEarth = new THREE.Color(0x251a14);
  const imperialSummitEarth = new THREE.Color(0x3a1810);
  const rimPeak = new THREE.Color(0x28130c);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const vy = getTerrainHeight(vx, vz);
    pos.setY(i, vy);

    tmpColor.copy(soilDark);

    const distPond = Math.hypot(vx - POND_CENTER_X, vz - POND_CENTER_Z);
    const distCove = Math.hypot(vx - COVE_CENTER_X, vz - COVE_CENTER_Z);
    const distPuppetPond = Math.hypot(vx - PUPPET_POND_X, vz - PUPPET_POND_Z);
    const distGarden = Math.hypot(vx - GARDEN_CENTER_X, vz - GARDEN_CENTER_Z);
    const distMoon = Math.hypot(vx - MOON_HILL_CENTER_X, vz - MOON_HILL_CENTER_Z);
    const distPalace = Math.hypot(vx - PALACE_CENTER_X, vz - PALACE_CENTER_Z);
    const distPagoda = Math.hypot(vx - PAGODA_CENTER_X, vz - PAGODA_CENTER_Z);
    const distCraft = Math.hypot(vx - CRAFT_VILLAGE_CENTER_X, vz - CRAFT_VILLAGE_CENTER_Z);
    const distKhue = Math.hypot(vx - KHUE_VAN_CENTER_X, vz - KHUE_VAN_CENTER_Z);
    const distCitadel = Math.hypot(vx - CITADEL_CENTER_X, vz - CITADEL_CENTER_Z);
    const distOldQ = Math.hypot(vx - OLD_QUARTER_CENTER_X, vz - OLD_QUARTER_CENTER_Z);
    const distZen = Math.hypot(vx - ZEN_TEMPLE_CENTER_X, vz - ZEN_TEMPLE_CENTER_Z);
    const distHighland = Math.hypot(vx - HIGHLAND_CENTER_X, vz - HIGHLAND_CENTER_Z);
    const distCeramic = Math.hypot(vx - CERAMIC_COURT_X, vz - CERAMIC_COURT_Z);
    const distAcademy = Math.hypot(vx - ACADEMY_CENTER_X, vz - ACADEMY_CENTER_Z);
    const distMekong = Math.hypot(vx - MEKONG_CENTER_X, vz - MEKONG_CENTER_Z);
    const distMekongCanal = Math.hypot(vx - MEKONG_CANAL_X, vz - MEKONG_CANAL_Z);
    const distCham = Math.hypot(vx - CHAM_CENTER_X, vz - CHAM_CENTER_Z);
    const distNW = Math.hypot(vx - NORTHWEST_CENTER_X, vz - NORTHWEST_CENTER_Z);
    const distSummit = Math.hypot(vx - SUMMIT_CENTER_X, vz - SUMMIT_CENTER_Z);
    const distOrigin = Math.hypot(vx, vz);

    const inWestLanternLake =
      vx < -11.0 && Math.hypot((vx + 24.5) / 14.0, (vz - 37.0) / 16.0) < 1.02;
    const inEastLanternLake =
      vx > 11.0 && Math.hypot((vx - 24.5) / 14.0, (vz - 37.0) / 16.0) < 1.02;

    if (
      distPond < POND_RADIUS + 2 ||
      distCove < COVE_RADIUS + 2 ||
      distPuppetPond < PUPPET_POND_RADIUS + 1.5 ||
      distMekongCanal < MEKONG_CANAL_RADIUS + 1.5 ||
      inWestLanternLake ||
      inEastLanternLake
    ) {
      tmpColor.lerp(pondBed, 0.88);
    } else if (distGarden < 24) {
      const t = 1 - smoothstepJS(5, 24, distGarden);
      tmpColor.lerp(gardenMoss, t * 0.72);
    } else if (distMoon < 24) {
      const t = 1 - smoothstepJS(6, 24, distMoon);
      tmpColor.lerp(rosewoodEarth, t * 0.8);
    } else if (distPalace < 24) {
      const t = 1 - smoothstepJS(8, 24, distPalace);
      tmpColor.lerp(palaceSlate, t * 0.75);
    } else if (distPagoda < 28) {
      const t = 1 - smoothstepJS(8, 28, distPagoda);
      tmpColor.lerp(pagodaGoldEarth, t * 0.82);
    } else if (distCraft < 28) {
      const t = 1 - smoothstepJS(8, 28, distCraft);
      tmpColor.lerp(rosewoodEarth, t * 0.72);
    } else if (distKhue < 28) {
      const t = 1 - smoothstepJS(8, 28, distKhue);
      tmpColor.lerp(scholarSlate, t * 0.8);
    } else if (distCitadel < 30) {
      const t = 1 - smoothstepJS(8, 30, distCitadel);
      tmpColor.lerp(citadelCrimsonEarth, t * 0.85);
    } else if (distOldQ < 30) {
      const t = 1 - smoothstepJS(8, 30, distOldQ);
      tmpColor.lerp(rosewoodEarth, t * 0.78);
    } else if (distZen < 30) {
      const t = 1 - smoothstepJS(8, 30, distZen);
      tmpColor.lerp(zenMountainSlate, t * 0.82);
    } else if (distHighland < 34) {
      const t = 1 - smoothstepJS(10, 34, distHighland);
      tmpColor.lerp(highlandGoldSlate, t * 0.84);
    } else if (distCeramic < 34) {
      const t = 1 - smoothstepJS(10, 34, distCeramic);
      tmpColor.lerp(ceramicWarmEarth, t * 0.82);
    } else if (distAcademy < 34) {
      const t = 1 - smoothstepJS(10, 34, distAcademy);
      tmpColor.lerp(scholarSlate, t * 0.84);
    } else if (distMekong < 34) {
      const t = 1 - smoothstepJS(10, 34, distMekong);
      tmpColor.lerp(gardenMoss, t * 0.8);
    } else if (distCham < 34) {
      const t = 1 - smoothstepJS(10, 34, distCham);
      tmpColor.lerp(chamTerracottaEarth, t * 0.86);
    } else if (distNW < 34) {
      const t = 1 - smoothstepJS(10, 34, distNW);
      tmpColor.lerp(northwestSlateEarth, t * 0.84);
    } else if (distSummit < 36) {
      const t = 1 - smoothstepJS(10, 36, distSummit);
      tmpColor.lerp(imperialSummitEarth, t * 0.88);
    }

    if (distOrigin > 198) {
      const rimT = smoothstepJS(198, 278, distOrigin);
      tmpColor.lerp(rimPeak, rimT);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat =
    customMaterial ??
    scope.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.72,
        metalness: 0.08,
        clearcoat: 0.28,
        clearcoatRoughness: 0.35,
      }),
    );

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'SanctuaryTerrain';
  mesh.receiveShadow = true;
  return mesh;
}
