import * as THREE from 'three';
import { ISpace, ISpawnPoint } from '../ISpace';
import { CameraController } from './CameraController';
import { normalizeBuiltInSlug } from '../framework/SpaceCatalog';

export const MAP_INTRO_MIN_GROUND_CLEARANCE = 1.8;

export interface MapIntroSpec {
  slug: string;
  durationSec: number;
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  epigraph?: string;
  accentColor: string;
  buildCurve: (
    spawn: ISpawnPoint,
    getGroundHeight: (x: number, z: number) => number
  ) => { posCurve: THREE.CatmullRomCurve3; lookCurve: THREE.CatmullRomCurve3 };
}

function clampPointAboveGround(
  point: THREE.Vector3,
  getGroundHeight: (x: number, z: number) => number,
  clearance = MAP_INTRO_MIN_GROUND_CLEARANCE
): THREE.Vector3 {
  const groundY = getGroundHeight(point.x, point.z);
  if (Number.isFinite(groundY)) {
    point.y = Math.max(point.y, groundY + clearance);
  }
  return point;
}

/**
 * Builds a smooth CatmullRom spline pair whose approach control points are clamped above
 * analytical terrain + 1.8m clearance and whose terminal point matches exact spawn pose.
 * Intermediate spline samples are also lifted if a concave dip would graze terrain.
 */
function buildGroundSafeIntroCurves(
  approachPoints: THREE.Vector3[],
  lookPoints: THREE.Vector3[],
  spawn: ISpawnPoint,
  getGroundHeight: (x: number, z: number) => number
): { posCurve: THREE.CatmullRomCurve3; lookCurve: THREE.CatmullRomCurve3 } {
  const clampedApproach = approachPoints.map((pt) =>
    clampPointAboveGround(pt.clone(), getGroundHeight, MAP_INTRO_MIN_GROUND_CLEARANCE)
  );
  const posPoints = [...clampedApproach, spawn.position.clone()];
  const fullLookPoints = [...lookPoints.map((pt) => pt.clone()), spawn.lookAt.clone()];

  const posCurve = new THREE.CatmullRomCurve3(posPoints, false, 'catmullrom', 0.5);

  // Guard against spline overshoot dipping below terrain between control points
  for (let pass = 0; pass < 2; pass++) {
    let adjusted = false;
    const sampleCount = 24;
    for (let i = 1; i < sampleCount - 1; i++) {
      const t = i / sampleCount;
      const sample = posCurve.getPoint(t);
      const groundY = getGroundHeight(sample.x, sample.z);
      if (!Number.isFinite(groundY)) continue;
      const minAllowed = groundY + MAP_INTRO_MIN_GROUND_CLEARANCE;
      if (sample.y < minAllowed) {
        const deficit = minAllowed - sample.y + 0.35;
        const nearestApproachIdx = Math.min(
          clampedApproach.length - 1,
          Math.max(0, Math.round(t * clampedApproach.length))
        );
        posPoints[nearestApproachIdx].y += deficit;
        adjusted = true;
      }
    }
    if (!adjusted) break;
  }

  return {
    posCurve: new THREE.CatmullRomCurve3(posPoints, false, 'catmullrom', 0.5),
    lookCurve: new THREE.CatmullRomCurve3(fullLookPoints, false, 'catmullrom', 0.5)
  };
}

function safeGround(
  getGroundHeight: (x: number, z: number) => number,
  x: number,
  z: number,
  fallbackY: number
): number {
  const h = getGroundHeight(x, z);
  return Number.isFinite(h) ? h : fallbackY;
}

const BUILT_IN_INTRO_SPECS: Record<string, MapIntroSpec> = {
  'starry-night': {
    slug: 'starry-night',
    durationSec: 6.2,
    titleVi: 'Đêm Đầy Sao',
    titleEn: 'The Starry Night',
    subtitleVi: 'Saint-Rémy 1889 · Rừng Bách & Bầu Trời Xoáy Sao',
    subtitleEn: 'Saint-Rémy 1889 · Cypress Ridge & Swirling Sky',
    epigraph: 'Vincent van Gogh · Nocturne',
    accentColor: '#fbbf24',
    buildCurve: (spawn, getGroundHeight) => {
      const sx = spawn.position.x;
      const sz = spawn.position.z;
      const p0x = sx + 26;
      const p0z = sz + 28;
      const p1x = sx + 14;
      const p1z = sz + 18;
      const p2x = sx + 4;
      const p2z = sz + 7;
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(p0x, safeGround(getGroundHeight, p0x, p0z, spawn.position.y) + 20.0, p0z),
          new THREE.Vector3(p1x, safeGround(getGroundHeight, p1x, p1z, spawn.position.y) + 12.0, p1z),
          new THREE.Vector3(p2x, safeGround(getGroundHeight, p2x, p2z, spawn.position.y) + 5.2, p2z)
        ],
        [
          new THREE.Vector3(12, 22.0, -52),
          new THREE.Vector3(-4, 15.5, -38),
          new THREE.Vector3(0.5, 11.5, -28)
        ],
        spawn,
        getGroundHeight
      );
    }
  },

  'cosmic-blackhole': {
    slug: 'cosmic-blackhole',
    durationSec: 6.4,
    titleVi: 'Vũ Trụ Hố Đen & Mặt Trời',
    titleEn: 'Singularity & Solar Corona',
    subtitleVi: 'Đài Quan Sát Mặt Trăng · Chân Trời Sự Kiện',
    subtitleEn: 'Lunar Observatory · Edge of the Event Horizon',
    epigraph: 'Schwarzschild Lens · Quantum Stargate',
    accentColor: '#c084fc',
    buildCurve: (spawn, getGroundHeight) => {
      const sx = spawn.position.x;
      const sz = spawn.position.z;
      const p0x = sx - 24;
      const p0z = sz + 42;
      const p1x = sx - 12;
      const p1z = sz + 26;
      const p2x = sx - 3;
      const p2z = sz + 10;
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(p0x, safeGround(getGroundHeight, p0x, p0z, spawn.position.y) + 26.0, p0z),
          new THREE.Vector3(p1x, safeGround(getGroundHeight, p1x, p1z, spawn.position.y) + 15.0, p1z),
          new THREE.Vector3(p2x, safeGround(getGroundHeight, p2x, p2z, spawn.position.y) + 6.5, p2z)
        ],
        [
          new THREE.Vector3(-22, 36.0, -145),
          new THREE.Vector3(-12, 27.0, -130),
          new THREE.Vector3(-7, 22.0, -118)
        ],
        spawn,
        getGroundHeight
      );
    }
  },

  'misty-forest': {
    slug: 'misty-forest',
    durationSec: 6.0,
    titleVi: 'Thung Lũng Núi Rừng Sương Sớm',
    titleEn: 'Misty Alpine Pine Valley',
    subtitleVi: 'Suối Nguồn Róc Rách · Thác Nước Đỉnh Tuyết',
    subtitleEn: 'Whispering Stream · Twin-Horn Cascade',
    epigraph: 'Dawn Mist · Evergreen Sanctuary',
    accentColor: '#4ade80',
    buildCurve: (spawn, getGroundHeight) => {
      const sx = spawn.position.x;
      const sz = spawn.position.z;
      const p0x = sx + 2.5;
      const p0z = sz + 36;
      const p1x = sx + 1.2;
      const p1z = sz + 22;
      const p2x = sx + 0.4;
      const p2z = sz + 9;
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(p0x, safeGround(getGroundHeight, p0x, p0z, spawn.position.y) + 22.0, p0z),
          new THREE.Vector3(p1x, safeGround(getGroundHeight, p1x, p1z, spawn.position.y) + 11.5, p1z),
          new THREE.Vector3(p2x, safeGround(getGroundHeight, p2x, p2z, spawn.position.y) + 4.8, p2z)
        ],
        [
          new THREE.Vector3(-5.0, 18.0, -95),
          new THREE.Vector3(-3.0, 10.5, -68),
          new THREE.Vector3(-2.0, 6.8, -50)
        ],
        spawn,
        getGroundHeight
      );
    }
  },

  'paradise-sanctuary': {
    slug: 'paradise-sanctuary',
    durationSec: 6.2,
    titleVi: 'Thánh Địa Thiên Đường',
    titleEn: 'Celestial Paradise Sanctuary',
    subtitleVi: 'Đền Cẩm Thạch · Cầu Vồng Cực Quang & Biển Mây',
    subtitleEn: 'Marble Rotunda · Aurora Halo & Sea of Clouds',
    epigraph: 'Carrara Sanctum · Heaven Horizon',
    accentColor: '#fcd34d',
    buildCurve: (spawn, getGroundHeight) => {
      const sx = spawn.position.x;
      const sz = spawn.position.z;
      const p0x = sx - 12;
      const p0z = sz + 40;
      const p1x = sx - 5;
      const p1z = sz + 24;
      const p2x = sx;
      const p2z = sz + 10;
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(p0x, safeGround(getGroundHeight, p0x, p0z, spawn.position.y) + 19.0, p0z),
          new THREE.Vector3(p1x, safeGround(getGroundHeight, p1x, p1z, spawn.position.y) + 11.0, p1z),
          new THREE.Vector3(p2x, safeGround(getGroundHeight, p2x, p2z, spawn.position.y) + 5.2, p2z)
        ],
        [
          new THREE.Vector3(0, 9.0, -14),
          new THREE.Vector3(0, 6.5, -8),
          new THREE.Vector3(0, 5.0, 0)
        ],
        spawn,
        getGroundHeight
      );
    }
  },

  'ghibli-valley': {
    slug: 'ghibli-valley',
    durationSec: 6.0,
    titleVi: 'Thung Lũng Gió Thoảng Ghibli',
    titleEn: 'Ghibli Coastal Valley',
    subtitleVi: 'Đồi Hoa Cối Xay Gió · Vịnh Ngọc Lam & Tàu Biển',
    subtitleEn: 'Windmill Bakery · Flower Hills & Sea Train',
    epigraph: 'Summer Breeze · Coastal Meadow',
    accentColor: '#2dd4bf',
    buildCurve: (spawn, getGroundHeight) => {
      const sx = spawn.position.x;
      const sz = spawn.position.z;
      const p0x = sx + 18;
      const p0z = sz + 38;
      const p1x = sx + 9;
      const p1z = sz + 22;
      const p2x = sx + 2;
      const p2z = sz + 8;
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(p0x, safeGround(getGroundHeight, p0x, p0z, spawn.position.y) + 18.0, p0z),
          new THREE.Vector3(p1x, safeGround(getGroundHeight, p1x, p1z, spawn.position.y) + 10.5, p1z),
          new THREE.Vector3(p2x, safeGround(getGroundHeight, p2x, p2z, spawn.position.y) + 4.5, p2z)
        ],
        [
          new THREE.Vector3(-4.0, 6.5, -24),
          new THREE.Vector3(-1.0, 5.2, -22),
          new THREE.Vector3(0.0, 4.6, -22)
        ],
        spawn,
        getGroundHeight
      );
    }
  },

  'vietnam-heritage': {
    slug: 'vietnam-heritage',
    durationSec: 6.4,
    titleVi: 'Việt Nam Kỳ Vĩ',
    titleEn: 'Majestic Vietnam Heritage',
    subtitleVi: 'Khuê Văn Các · Chùa Một Cột · Cầu Vàng & Vịnh Hạ Long',
    subtitleEn: 'Khue Van Cac · One Pillar Pagoda · Golden Bridge & Ha Long',
    epigraph: 'Di Sản Ngàn Năm · Bắc · Trung · Nam',
    accentColor: '#f43f5e',
    buildCurve: (spawn, getGroundHeight) => {
      const sx = spawn.position.x;
      const sz = spawn.position.z;
      const p0x = sx - 16;
      const p0z = sz + 46;
      const p1x = sx - 6;
      const p1z = sz + 28;
      const p2x = sx;
      const p2z = sz + 12;
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(p0x, safeGround(getGroundHeight, p0x, p0z, spawn.position.y) + 24.0, p0z),
          new THREE.Vector3(p1x, safeGround(getGroundHeight, p1x, p1z, spawn.position.y) + 14.0, p1z),
          new THREE.Vector3(p2x, safeGround(getGroundHeight, p2x, p2z, spawn.position.y) + 5.8, p2z)
        ],
        [
          new THREE.Vector3(0, 10.5, -28),
          new THREE.Vector3(0, 8.2, -20),
          new THREE.Vector3(0, 6.8, -14)
        ],
        spawn,
        getGroundHeight
      );
    }
  },

  'lantern-night': {
    slug: 'lantern-night',
    durationSec: 6.2,
    titleVi: 'Đêm Hoa Đăng & Đèn Trời',
    titleEn: 'Lantern Night Sanctuary',
    subtitleVi: 'Biển Gương Đêm Đen · Trăm Hoa Đăng & Ngàn Đèn Trời',
    subtitleEn: 'Obsidian Mirror Water · Floating Lotus & Sky Lanterns',
    epigraph: 'Thả Ước Nguyện Theo Dòng Ánh Sáng',
    accentColor: '#f59e0b',
    buildCurve: (spawn, getGroundHeight) => {
      const sx = spawn.position.x;
      const sz = spawn.position.z;
      const p0x = sx + 12;
      const p0z = sz + 38;
      const p1x = sx + 5;
      const p1z = sz + 24;
      const p2x = sx;
      const p2z = sz + 10;
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(p0x, safeGround(getGroundHeight, p0x, p0z, spawn.position.y) + 17.0, p0z),
          new THREE.Vector3(p1x, safeGround(getGroundHeight, p1x, p1z, spawn.position.y) + 9.5, p1z),
          new THREE.Vector3(p2x, safeGround(getGroundHeight, p2x, p2z, spawn.position.y) + 4.4, p2z)
        ],
        [
          new THREE.Vector3(0, 12.0, -36),
          new THREE.Vector3(0, 8.5, -34),
          new THREE.Vector3(0, 6.2, -32)
        ],
        spawn,
        getGroundHeight
      );
    }
  },

  'wind-chime-sanctuary': {
    slug: 'wind-chime-sanctuary',
    durationSec: 6.5,
    titleVi: 'Vườn Chuông Gió Thanh Tịnh',
    titleEn: 'Wind Chime Sanctuary',
    subtitleVi: 'Đường Hầm Furin · Hồ Gương Anh Đào & Chùa Cổ',
    subtitleEn: 'Furin Tunnel · Mirror Pond & Ancient Pagoda',
    epigraph: '風鈴 · Thanh Âm Giữa Ngàn Cánh Hoa',
    accentColor: '#f472b6',
    buildCurve: (spawn, getGroundHeight) => {
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(0, 18.0, 86),
          new THREE.Vector3(0, 9.5, 62),
          new THREE.Vector3(0, 4.2, 50)
        ],
        [
          new THREE.Vector3(0, 10.5, -24),
          new THREE.Vector3(0, 8.0, -24),
          new THREE.Vector3(0, 6.8, -24)
        ],
        spawn,
        getGroundHeight
      );
    }
  },
  'infinity-castle': {
    slug: 'infinity-castle',
    durationSec: 6.4,
    titleVi: 'Vô Hạn Thành',
    titleEn: 'Infinity Castle',
    subtitleVi: 'Không Gian Phi Hình Học · Sân Khấu Tỳ Bà & Vực Thẳm Shoji',
    subtitleEn: 'Non-Euclidean Abyss · Biwa Tatami Stage & Inverted Shoji Towers',
    epigraph: 'Mugenjo · Nakime Biwa',
    accentColor: '#f59e0b',
    buildCurve: (spawn, getGroundHeight) => {
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(27, 342, -126),
          new THREE.Vector3(-126, 198, -54),
          new THREE.Vector3(-108, 90, 18)
        ],
        [
          new THREE.Vector3(0, -162, -36),
          new THREE.Vector3(0, -18, 108),
          new THREE.Vector3(0, 9, 216)
        ],
        spawn,
        getGroundHeight
      );
    }
  },
  'van-gogh-sunflower': {
    slug: 'van-gogh-sunflower',
    durationSec: 6.4,
    titleVi: 'Cánh Đồng Hoa Hướng Dương',
    titleEn: "Van Gogh's Sunflower Field",
    subtitleVi: 'Arles 1888 · Biển Hoa Sơn Dầu Impasto, Cầu Langlois, Làng Arles & Nhà Thờ Tháp Nhọn',
    subtitleEn: 'Arles 1888 · Impasto Sunflower Sea, Langlois Bridge, Arles Village & Spire Church',
    epigraph: 'Arles · Provence 1888',
    accentColor: '#eab308',
    buildCurve: (spawn, getGroundHeight) => {
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(-34, 24, -4),
          new THREE.Vector3(-18, 12.5, 14),
          new THREE.Vector3(-6.5, 6.2, 26.5)
        ],
        [
          new THREE.Vector3(10.0, 9.5, -2.0),
          new THREE.Vector3(6.5, 8.8, 7.5),
          new THREE.Vector3(3.0, 7.2, 8.2)
        ],
        spawn,
        getGroundHeight
      );
    }
  },
  'ink-wash-sanctuary': {
    slug: 'ink-wash-sanctuary',
    durationSec: 6.2,
    titleVi: 'Sơn Thủy Mặc',
    titleEn: 'Living Ink-Wash World',
    subtitleVi: 'Cuộn Tranh Thủy Mặc Sống · Nét Mực Loang Trên Giấy Dó',
    subtitleEn: 'Living Ink-Wash Scroll · Xuan Paper Valley & Dragon Gate',
    epigraph: 'Thủy Mặc · Lưu Bạch',
    accentColor: '#c8231c',
    buildCurve: (spawn, getGroundHeight) => {
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(14, 52, 132),
          new THREE.Vector3(24, 28, 114),
          new THREE.Vector3(27, 13, 98)
        ],
        [
          new THREE.Vector3(0, 18, -32),
          new THREE.Vector3(2, 12, -28),
          new THREE.Vector3(4, 9.5, -24)
        ],
        spawn,
        getGroundHeight
      );
    }
  },
  'kaleidoscope-sanctuary': {
    slug: 'kaleidoscope-sanctuary',
    durationSec: 6.2,
    titleVi: 'Kính Vạn Hoa',
    titleEn: 'Kaleidoscope Sanctuary',
    subtitleVi: 'Thánh Đường Gương Vô Cực · Lõi Hắc Diện Thạch & Pha Lê',
    subtitleEn: 'Infinity Mirror Chamber · Obsidian Core & Dichroic Crystals',
    epigraph: 'Optics · Symmetry',
    accentColor: '#F3D08B',
    buildCurve: (spawn, getGroundHeight) => {
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(24, 34, 86),
          new THREE.Vector3(14, 16, 62),
          new THREE.Vector3(4, 6.5, 46)
        ],
        [
          new THREE.Vector3(0, 12, 0),
          new THREE.Vector3(0, 9.5, 0),
          new THREE.Vector3(0, 8.2, 0)
        ],
        spawn,
        getGroundHeight
      );
    }
  },
  'celestial-piano-sanctuary': {
    slug: 'celestial-piano-sanctuary',
    durationSec: 6.4,
    titleVi: 'Đại Dương Cầm',
    titleEn: 'Celestial Piano Sanctuary',
    subtitleVi: 'Cây Cầu Đàn 88 Phím · Nốt Nhạc Rơi & Dàn Giao Hưởng Linh Khí',
    subtitleEn: '88-Key Water Bridge · Falling Notes & Symphonic Spirit Lake',
    epigraph: 'Resonance · Aether',
    accentColor: '#7DD3FC',
    buildCurve: (spawn, getGroundHeight) => {
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(140, 180, 420),
          new THREE.Vector3(65, 130, 345),
          new THREE.Vector3(18, 100, 305)
        ],
        [
          new THREE.Vector3(0, 62, -40),
          new THREE.Vector3(0, 54, -52),
          new THREE.Vector3(0, 48, -60)
        ],
        spawn,
        getGroundHeight
      );
    }
  },
  'infinity-sea': {
    slug: 'infinity-sea',
    durationSec: 6.0,
    titleVi: 'Biển Vô Cực',
    titleEn: 'Infinity Sea',
    subtitleVi: 'Mặt Gương Biển Muối · Sao Chổi & Khí Quyển Bầu Trời',
    subtitleEn: 'Mirror Salt Flat · Comet Horizon & Rippling Reflections',
    epigraph: 'Horizon · Reflection',
    accentColor: '#FFB36B',
    buildCurve: (spawn, getGroundHeight) => {
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(-18, 12, 54),
          new THREE.Vector3(-8, 6.5, 34),
          new THREE.Vector3(-2, 3.2, 23)
        ],
        [
          new THREE.Vector3(0, 8.0, -56),
          new THREE.Vector3(0, 5.2, -52),
          new THREE.Vector3(0, 3.2, -48)
        ],
        spawn,
        getGroundHeight
      );
    }
  },
  'ceramic-world': {
    slug: 'ceramic-world',
    durationSec: 6.3,
    titleVi: 'Thế Giới Gốm Sứ Việt',
    titleEn: 'Vietnamese Ceramic World',
    subtitleVi: 'Bốn Miền Chất Men · Chu Đậu, Bát Tràng, Phù Lãng & Bàu Trúc',
    subtitleEn: 'Four Glaze Realms · Chu Dau, Bat Trang, Phu Lang & Bau Truc',
    epigraph: 'Đất · Lửa · Men',
    accentColor: '#25528A',
    buildCurve: (spawn, getGroundHeight) => {
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(38, 32, 62),
          new THREE.Vector3(24, 18, 42),
          new THREE.Vector3(15, 10.5, 29)
        ],
        [
          new THREE.Vector3(0, 12.0, -4),
          new THREE.Vector3(0, 8.5, -3),
          new THREE.Vector3(0, 6.2, -2.5)
        ],
        spawn,
        getGroundHeight
      );
    }
  },
  'mother-of-pearl-world': {
    slug: 'mother-of-pearl-world',
    durationSec: 6.3,
    titleVi: 'Khảm Trai & Sơn Thếp',
    titleEn: 'Mother of Pearl Sanctuary',
    subtitleVi: '20 Phân Khu Hoàng Kim · Ốc Xà Cừ Ngũ Sắc & Sơn Mài',
    subtitleEn: 'Gilded Lacquer & Pearl · 20 Heritage Realms Under Moonlight',
    epigraph: 'Xà Cừ · Hoàng Kim',
    accentColor: '#d4a238',
    buildCurve: (spawn, getGroundHeight) => {
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(-24, 28, 92),
          new THREE.Vector3(-12, 14, 72),
          new THREE.Vector3(-4, 5.5, 58)
        ],
        [
          new THREE.Vector3(0, 8.5, 4),
          new THREE.Vector3(0, 6.0, 9),
          new THREE.Vector3(0, 4.4, 12)
        ],
        spawn,
        getGroundHeight
      );
    }
  },
  'dong-ho-world': {
    slug: 'dong-ho-world',
    durationSec: 6.2,
    titleVi: 'Hồn Mộc Bản Đông Hồ',
    titleEn: 'Dong Ho Woodblock World',
    subtitleVi: '200 Tranh Dân Gian Giấy Dó Quét Điệp · Làng Tranh Sống',
    subtitleEn: '200 Folk Woodblock Prints · Living Village & Scallop-Shell Paper',
    epigraph: 'Giấy Dó · Nét Khắc',
    accentColor: '#c8231c',
    buildCurve: (spawn, getGroundHeight) => {
      return buildGroundSafeIntroCurves(
        [
          new THREE.Vector3(28, 30, 142),
          new THREE.Vector3(14, 16, 118),
          new THREE.Vector3(4, 7.5, 100)
        ],
        [
          new THREE.Vector3(0, 10.0, 8),
          new THREE.Vector3(0, 7.0, 14),
          new THREE.Vector3(0, 5.0, 20)
        ],
        spawn,
        getGroundHeight
      );
    }
  }
};

function buildGenericIntroSpec(slug: string, customTitle?: string): MapIntroSpec {
  const cleanTitle = (customTitle || slug || 'Dreamerize Space').trim();
  return {
    slug: slug || 'custom-space',
    durationSec: 5.5,
    titleVi: cleanTitle,
    titleEn: cleanTitle,
    subtitleVi: 'Không gian 3D tương tác · Nhấn phím hoặc chạm để tự do khám phá',
    subtitleEn: 'Interactive 3D Sanctuary · Press any key or click to explore',
    accentColor: '#94a3b8',
    buildCurve: (spawn, getGroundHeight) => {
      const back = new THREE.Vector3(
        spawn.position.x - spawn.lookAt.x,
        0,
        spawn.position.z - spawn.lookAt.z
      );
      if (back.lengthSq() < 1e-4) {
        back.set(0, 0, 1);
      } else {
        back.normalize();
      }
      const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), back).normalize();

      const p0 = spawn.position
        .clone()
        .addScaledVector(back, 26)
        .addScaledVector(right, 8)
        .add(new THREE.Vector3(0, 12.5, 0));
      const p1 = spawn.position
        .clone()
        .addScaledVector(back, 14)
        .addScaledVector(right, 3.5)
        .add(new THREE.Vector3(0, 6.5, 0));
      const p2 = spawn.position
        .clone()
        .addScaledVector(back, 5)
        .add(new THREE.Vector3(0, 2.5, 0));

      const lookMid = spawn.lookAt.clone().add(new THREE.Vector3(0, 2.5, 0));
      const lookHigh = spawn.lookAt.clone().add(new THREE.Vector3(0, 5.0, 0));

      return buildGroundSafeIntroCurves(
        [p0, p1, p2],
        [lookHigh, lookMid, spawn.lookAt.clone()],
        spawn,
        getGroundHeight
      );
    }
  };
}

export function getAllBuiltInIntroSpecs(): readonly MapIntroSpec[] {
  return Object.values(BUILT_IN_INTRO_SPECS);
}

export function getMapIntroSpec(slug: string, customTitle?: string): MapIntroSpec {
  const normalized = normalizeBuiltInSlug(slug);
  // normalizeBuiltInSlug falls back to 'starry-night' for unknown slugs, so verify exact/alias match first
  const rawLower = (slug || '').trim().toLowerCase();
  if (BUILT_IN_INTRO_SPECS[rawLower]) {
    return BUILT_IN_INTRO_SPECS[rawLower];
  }
  const knownAliases = new Set([
    'starry-night',
    'space-starry-night',
    'cosmic-blackhole',
    'space-cosmic-blackhole',
    'misty-forest',
    'space-misty-forest',
    'paradise-sanctuary',
    'space-paradise-sanctuary',
    'ghibli-valley',
    'space-ghibli-valley',
    'breezy-meadow',
    'space-breezy-meadow',
    'vietnam-heritage',
    'space-vietnam-heritage',
    'lantern-night',
    'space-lantern-night',
    'wind-chime-sanctuary',
    'space-wind-chime-sanctuary',
    'vuon-chuong-gio',
    'infinity-castle',
    'space-infinity-castle',
    'vo-han-thanh',
    'van-gogh-sunflower',
    'space-van-gogh-sunflower',
    'sunflower-field',
    'arles-sunflower',
    'canh-dong-hoa-huong-duong',
    'ink-wash-sanctuary',
    'space-ink-wash-sanctuary',
    'son-thuy-mac',
    'tranh-thuy-mac',
    'kaleidoscope-sanctuary',
    'space-kaleidoscope-sanctuary',
    'kinh-van-hoa',
    'celestial-piano-sanctuary',
    'space-celestial-piano-sanctuary',
    'dai-duong-cam',
    'infinity-sea',
    'space-infinity-sea',
    'bien-vo-cuc',
    'ceramic-world',
    'space-ceramic-world',
    'gom-su-viet',
    'bon-mien-chat-men',
    'mother-of-pearl-world',
    'space-mother-of-pearl-world',
    'kham-trai',
    'son-thep',
    'dong-ho-world',
    'space-dong-ho-world',
    'tranh-dong-ho',
    'hon-moc-ban'
  ]);
  if (knownAliases.has(rawLower) && BUILT_IN_INTRO_SPECS[normalized]) {
    return BUILT_IN_INTRO_SPECS[normalized];
  }
  if (!rawLower) {
    return BUILT_IN_INTRO_SPECS['starry-night'];
  }
  return buildGenericIntroSpec(slug, customTitle);
}

export function cubicEaseInOut(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

/**
 * Orchestrates curated cubic-eased CatmullRomCurve3 camera fly-in intros for all built-in
 * and custom Dreamerize spaces, guaranteeing ground clearance and seamless handoff to CameraController.
 */
export class MapIntroDirector {
  private active = false;
  private elapsed = 0;
  private activeSpec: MapIntroSpec | null = null;
  private posCurve: THREE.CatmullRomCurve3 | null = null;
  private lookCurve: THREE.CatmullRomCurve3 | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private cameraController: CameraController | null = null;
  private activeSpace: ISpace | null = null;
  private spawn: ISpawnPoint | null = null;
  private groundFn: ((x: number, z: number) => number) | null = null;

  private readonly scratchPos = new THREE.Vector3();
  private readonly scratchLook = new THREE.Vector3();

  public start(
    space: ISpace,
    camera: THREE.PerspectiveCamera,
    cameraController?: CameraController | null
  ): MapIntroSpec {
    const spec = getMapIntroSpec(space.slug, space.name);
    const spawn = space.getSpawnPoint();
    const groundFn = (x: number, z: number): number => space.getGroundHeight(x, z);
    const { posCurve, lookCurve } = spec.buildCurve(spawn, groundFn);

    this.activeSpec = spec;
    this.posCurve = posCurve;
    this.lookCurve = lookCurve;
    this.camera = camera;
    this.cameraController = cameraController ?? null;
    this.activeSpace = space;
    this.spawn = {
      position: spawn.position.clone(),
      lookAt: spawn.lookAt.clone()
    };
    this.groundFn = groundFn;
    this.elapsed = 0;
    this.active = true;

    // Position camera cleanly at the intro start pose so there is zero frame-0 snap
    this.posCurve.getPoint(0, this.scratchPos);
    this.lookCurve.getPoint(0, this.scratchLook);
    this.applySafeCameraPose(0);

    return spec;
  }

  public update(deltaTime: number): boolean {
    if (!this.active || !this.activeSpec || !this.posCurve || !this.lookCurve || !this.camera) {
      return false;
    }

    const dt = Number.isFinite(deltaTime) ? Math.min(Math.max(0, deltaTime), 0.05) : 0;
    this.elapsed += dt;

    const duration = Math.max(0.1, this.activeSpec.durationSec);
    const rawT = Math.min(1.0, this.elapsed / duration);
    const easedT = cubicEaseInOut(rawT);

    this.posCurve.getPoint(easedT, this.scratchPos);
    this.lookCurve.getPoint(easedT, this.scratchLook);
    this.applySafeCameraPose(easedT);

    if (rawT >= 1.0) {
      this.finishToSpawn(false);
      return false;
    }

    return true;
  }

  public skip(options?: { skipTeleport?: boolean }): void {
    if (!this.active) return;
    this.finishToSpawn(Boolean(options?.skipTeleport));
  }

  public isActive(): boolean {
    return this.active;
  }

  public getActiveSpec(): MapIntroSpec | null {
    return this.active ? this.activeSpec : null;
  }

  private applySafeCameraPose(easedT: number): void {
    if (!this.camera) return;

    if (this.groundFn && this.spawn) {
      const groundY = this.groundFn(this.scratchPos.x, this.scratchPos.z);
      if (Number.isFinite(groundY)) {
        const minSafeY = groundY + MAP_INTRO_MIN_GROUND_CLEARANCE;
        if (easedT < 0.94) {
          this.scratchPos.y = Math.max(this.scratchPos.y, minSafeY);
        } else {
          // Smoothly blend to exact spawn.position.y over the final 6% so arrival never steps
          const blend = Math.max(0, Math.min(1, (easedT - 0.94) / 0.06));
          const targetMin = THREE.MathUtils.lerp(minSafeY, this.spawn.position.y, blend);
          this.scratchPos.y = Math.max(this.scratchPos.y, targetMin);
        }
      }
    }

    this.camera.position.copy(this.scratchPos);
    this.camera.rotation.order = 'YXZ';
    this.camera.lookAt(this.scratchLook);
    this.camera.updateMatrixWorld(true);
  }

  private finishToSpawn(skipTeleport: boolean): void {
    const spawn = this.spawn;
    const camera = this.camera;
    const ctrl = this.cameraController;
    const space = this.activeSpace;

    this.active = false;
    this.elapsed = this.activeSpec?.durationSec ?? 0;
    this.activeSpec = null;
    this.posCurve = null;
    this.lookCurve = null;
    this.camera = null;
    this.cameraController = null;
    this.activeSpace = null;
    this.spawn = null;
    this.groundFn = null;

    if (skipTeleport || !spawn) return;

    if (ctrl) {
      ctrl.teleportTo(spawn.position, spawn.lookAt, { preservePerch: false });
      if (space && typeof space.getGroundHeight === 'function') {
        const groundH = space.getGroundHeight(spawn.position.x, spawn.position.z);
        const fpv = ctrl.getFPVController();
        const aerialOffset = spawn.position.y - (groundH + fpv.eyeHeight);
        if (aerialOffset > 0.5) {
          fpv.setElevationOffset(aerialOffset, space);
        }
      }
    } else if (camera) {
      camera.position.copy(spawn.position);
      camera.rotation.order = 'YXZ';
      camera.lookAt(spawn.lookAt);
      camera.updateMatrixWorld(true);
    }
  }
}
