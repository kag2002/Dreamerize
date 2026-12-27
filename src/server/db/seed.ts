import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { getDatabase } from './connection';
import { runMigrations } from './migrations';
import { hashPassword } from '../services/authService';
import { SpaceConfig } from '../../shared/types/space';

function buildMusicAudioTracks(folder: string, fallbackUrl: string): { sourceUrl: string; playlist: string[] } {
  const dir = path.resolve(process.cwd(), 'public/music', folder);
  try {
    if (fs.existsSync(dir)) {
      const files = fs
        .readdirSync(dir)
        .filter((f) => /\.(m4a|mp3|ogg|wav)$/i.test(f))
        .sort();
      if (files.length > 0) {
        const playlist = files.map((f) => `/music/${folder}/${f}`);
        return { sourceUrl: playlist[0], playlist };
      }
    }
  } catch {
    // fallback if directory unreadable
  }
  return { sourceUrl: fallbackUrl, playlist: [fallbackUrl] };
}

export const DEFAULT_STARRY_NIGHT_CONFIG: SpaceConfig = {
  fog: {
    type: 'exp2',
    color: '#070b19',
    density: 0.012
  },
  sky: {
    type: 'starry_night_flow',
    topColor: '#081542',
    bottomColor: '#1f3e78',
    horizonColor: '#285249',
    swirlSpeed: 1.2,
    starDensity: 500,
    moonGlow: 0.95
  },
  wind: {
    speed: 1.5,
    direction: [0.8, 0.1, 0.5],
    gustiness: 0.35,
    swayIntensity: 0.4
  },
  lighting: {
    ambient: { color: '#14213d', intensity: 0.45 },
    directional: {
      color: '#fefcd7',
      intensity: 0.85,
      position: [30, 45, -25],
      castShadow: true
    },
    pointLights: [
      { color: '#ffb703', intensity: 1.5, distance: 20, position: [0, 3, 0] },
      { color: '#fb8500', intensity: 1.0, distance: 15, position: [15, 2, -10] }
    ]
  },
  shaders: {
    swirlFlow: { frequency: 2.2, amplitude: 0.75, timeScale: 1.1 }
  },
  audio: {
    trackId: 'starry-night-ambient',
    name: 'StarryNight Horizon',
    sourceUrl: '/music/starry-night-horizon.mp3',
    defaultVolume: 0.7,
    loop: true,
    ambientType: 'audio_buffer',
    reverb: { decay: 2.5, wet: 0.3 }
  },
  camera: {
    spawnPosition: [0, 1.7, 12],
    lookAt: [0, 12.5, -26],
    fov: 60,
    moveSpeed: 3.8,
    wanderSpeed: 1.0,
    wanderRadius: 70,
    wanderWaypoints: [
      [0, 2.5, 12],
      [10, 4.0, -5],
      [-8, 3.5, -15],
      [2, 6.0, 0]
    ],
    heightOffset: 1.7
  }
};

export const DEFAULT_BREEZY_MEADOW_CONFIG: SpaceConfig = {
  fog: {
    type: 'exp2',
    color: '#e0f2fe',
    density: 0.0055
  },
  sky: {
    type: 'procedural_clouds',
    topColor: '#2563eb',
    bottomColor: '#8ec5fc',
    horizonColor: '#e0f2fe',
    swirlSpeed: 0.0,
    starDensity: 0,
    cloudCoverage: 0.5,
    cloudSpeed: 0.75
  },
  wind: {
    speed: 2.4,
    direction: [1.0, 0.0, 0.3],
    gustiness: 0.65,
    swayIntensity: 0.9
  },
  lighting: {
    ambient: { color: '#f8fafc', intensity: 0.85 },
    directional: {
      color: '#fffbeb',
      intensity: 1.35,
      position: [40, 60, 30],
      castShadow: true
    },
    pointLights: []
  },
  shaders: {
    grassSway: { stiffness: 0.45, windInfluence: 0.95, noiseScale: 0.25 },
    flowerFlutter: { frequency: 2.8, amplitude: 0.4 }
  },
  audio: {
    trackId: 'breezy-meadow-ambient',
    name: 'Windy Hill',
    sourceUrl: '/music/windy-hill.mp3',
    defaultVolume: 0.65,
    loop: true,
    ambientType: 'audio_buffer',
    reverb: { decay: 1.8, wet: 0.2 }
  },
  camera: {
    spawnPosition: [0, 1.7, 10],
    lookAt: [0, 6.8, -32],
    fov: 60,
    moveSpeed: 4.2,
    wanderSpeed: 1.3,
    wanderRadius: 90,
    wanderWaypoints: [
      [0, 2.0, 8],
      [15, 3.8, 0],
      [4, 4.5, -25],
      [-12, 3.0, -10]
    ],
    heightOffset: 1.7
  }
};

export const DEFAULT_COSMIC_BLACKHOLE_CONFIG: SpaceConfig = {
  fog: {
    type: 'exp2',
    color: '#070916',
    density: 0.0028
  },
  sky: {
    type: 'cosmic_nebula',
    topColor: '#03020b',
    bottomColor: '#1a0c38',
    horizonColor: '#0c2342',
    swirlSpeed: 1.0,
    starDensity: 2400
  },
  wind: {
    speed: 1.2,
    direction: [1.0, 0.2, 0.4],
    gustiness: 0.3,
    swayIntensity: 0.5
  },
  lighting: {
    ambient: { color: '#5b6f9a', intensity: 0.38 },
    directional: {
      color: '#ffebd0',
      intensity: 1.35,
      position: [132, 42, -210],
      castShadow: false
    },
    pointLights: []
  },
  shaders: {
    swirlFlow: { frequency: 1.5, amplitude: 0.8, timeScale: 1.0 }
  },
  audio: {
    trackId: 'cosmic-blackhole-ambient',
    name: "Gravity's Edge",
    sourceUrl: '/music/gravitys-edge.mp3',
    defaultVolume: 0.7,
    loop: true,
    ambientType: 'audio_buffer',
    reverb: { decay: 3.5, wet: 0.4 }
  },
  camera: {
    spawnPosition: [0, 2.2, 22],
    lookAt: [-14, 24, -120],
    fov: 60,
    moveSpeed: 4.5,
    wanderSpeed: 1.2,
    wanderRadius: 124,
    wanderWaypoints: [
      [0, 3.0, 16],
      [-16, 4.5, -10],
      [18, 4.5, -12],
      [0, 6.0, 4]
    ],
    heightOffset: 1.7
  }
};

export const DEFAULT_MISTY_FOREST_CONFIG: SpaceConfig = {
  fog: {
    type: 'exp2',
    color: '#cce5df',
    density: 0.0095
  },
  sky: {
    type: 'misty_mountain',
    topColor: '#3b82b6',
    bottomColor: '#a7d7d5',
    horizonColor: '#e6f2ec',
    swirlSpeed: 0.4,
    starDensity: 0
  },
  wind: {
    speed: 1.8,
    direction: [0.8, 0.0, 0.5],
    gustiness: 0.45,
    swayIntensity: 0.55
  },
  lighting: {
    ambient: { color: '#d9f0ea', intensity: 0.85 },
    directional: {
      color: '#fff5d6',
      intensity: 1.35,
      position: [45, 55, -60],
      castShadow: false
    },
    pointLights: []
  },
  shaders: {
    grassSway: { stiffness: 0.5, windInfluence: 0.75 }
  },
  audio: {
    trackId: 'misty-forest-ambient',
    name: 'Forest',
    sourceUrl: '/music/forest-1.mp3',
    defaultVolume: 0.7,
    loop: true,
    ambientType: 'audio_buffer',
    reverb: { decay: 2.6, wet: 0.3 }
  },
  camera: {
    spawnPosition: [-4, 1.7, 14],
    lookAt: [2, 6, -45],
    fov: 60,
    moveSpeed: 4.0,
    wanderSpeed: 1.15,
    wanderRadius: 124,
    wanderWaypoints: [
      [-4, 2.5, 14],
      [10, 4.0, -5],
      [-12, 4.5, -20],
      [4, 5.5, 5]
    ],
    heightOffset: 1.7
  }
};

export const DEFAULT_PARADISE_CONFIG: SpaceConfig = {
  fog: {
    type: 'exp2',
    color: '#e6d8cc',
    density: 0.0021
  },
  sky: {
    type: 'paradise_sky',
    topColor: '#1e64c8',
    bottomColor: '#d495b8',
    horizonColor: '#f6d4a6',
    swirlSpeed: 0.5,
    starDensity: 0,
    cloudCoverage: 0.65,
    cloudSpeed: 0.45,
    moonGlow: 0.85
  },
  wind: {
    speed: 1.6,
    direction: [0.85, 0.0, 0.45],
    gustiness: 0.38,
    swayIntensity: 0.55
  },
  lighting: {
    ambient: { color: '#f2e8df', intensity: 0.72 },
    directional: {
      color: '#ffedd0',
      intensity: 1.35,
      position: [38, 44, -90],
      castShadow: false
    },
    pointLights: [
      { color: '#ffd470', intensity: 1.4, distance: 26, position: [0, 4.2, -14] }
    ]
  },
  shaders: {
    grassSway: { stiffness: 0.5, windInfluence: 0.72 },
    flowerFlutter: { frequency: 2.2, amplitude: 0.35 }
  },
  audio: {
    trackId: 'paradise-sanctuary-ambient',
    name: 'Heaven Horizon',
    sourceUrl: '/music/heaven-horizon.mp3',
    defaultVolume: 0.7,
    loop: true,
    ambientType: 'audio_buffer',
    reverb: { decay: 3.4, wet: 0.38 }
  },
  camera: {
    spawnPosition: [0, 1.7, 21],
    lookAt: [0, 5.5, -14],
    fov: 60,
    moveSpeed: 4.0,
    wanderSpeed: 1.1,
    wanderRadius: 120,
    wanderWaypoints: [
      [0, 2.5, 21],
      [0, 3.2, -8],
      [28, 3.5, -14],
      [-22, 3.0, 6]
    ],
    heightOffset: 1.7
  }
};

export const DEFAULT_GHIBLI_VALLEY_CONFIG: SpaceConfig = {
  fog: {
    type: 'exp2',
    color: '#a6dbfa',
    density: 0.0019
  },
  sky: {
    type: 'ghibli_coastal',
    topColor: '#1256cc',
    bottomColor: '#4da3f0',
    horizonColor: '#bce4fc',
    swirlSpeed: 0.0,
    starDensity: 0,
    cloudCoverage: 0.65,
    cloudSpeed: 0.65
  },
  wind: {
    speed: 2.2,
    direction: [0.85, 0.0, 0.45],
    gustiness: 0.55,
    swayIntensity: 0.85
  },
  lighting: {
    ambient: { color: '#f4f6ee', intensity: 0.55 },
    directional: {
      color: '#fff5da',
      intensity: 1.75,
      position: [48, 66, 36],
      castShadow: false
    },
    pointLights: []
  },
  shaders: {
    grassSway: { stiffness: 0.48, windInfluence: 0.88, noiseScale: 0.25 },
    flowerFlutter: { frequency: 2.6, amplitude: 0.35 }
  },
  audio: {
    trackId: 'ghibli-valley-ambient',
    name: 'Ghibli Hill',
    sourceUrl: '/music/ghibli-hill.mp3',
    defaultVolume: 0.65,
    loop: true,
    ambientType: 'audio_buffer',
    reverb: { decay: 2.1, wet: 0.25 }
  },
  camera: {
    spawnPosition: [1.5, 1.7, 15.0],
    lookAt: [-1.5, 4.4, -24.0],
    fov: 60,
    moveSpeed: 4.2,
    wanderSpeed: 1.2,
    wanderRadius: 128,
    wanderWaypoints: [
      [1.5, 7.6, 15.0],
      [7.5, 5.2, -7.0],
      [-2.0, 3.6, -24.5],
      [-11.0, 6.2, -10.0]
    ],
    heightOffset: 1.7
  }
};

export const DEFAULT_VIETNAM_HERITAGE_CONFIG: SpaceConfig = {
  fog: {
    type: 'exp2',
    color: '#eab780',
    density: 0.000085
  },
  sky: {
    type: 'vietnam_heritage',
    topColor: '#134294',
    bottomColor: '#d98a4b',
    horizonColor: '#f2be7e',
    swirlSpeed: 0.0,
    starDensity: 0,
    cloudCoverage: 0.62,
    cloudSpeed: 0.55
  },
  wind: {
    speed: 2.0,
    direction: [0.85, 0.0, 0.45],
    gustiness: 0.52,
    swayIntensity: 0.85
  },
  lighting: {
    ambient: { color: '#ffe9cf', intensity: 0.48 },
    directional: {
      color: '#ffdfb0',
      intensity: 2.45,
      position: [62, 34, -85],
      castShadow: true
    },
    pointLights: [
      { color: '#ff9e44', intensity: 1.5, distance: 26, position: [0, 6, 0] }
    ]
  },
  shaders: {
    grassSway: { stiffness: 0.5, windInfluence: 0.85, noiseScale: 0.24 },
    flowerFlutter: { frequency: 2.2, amplitude: 0.3 }
  },
  audio: {
    trackId: 'vietnam-heritage-ambient',
    name: 'Việt Nam',
    sourceUrl: '/music/vietnam-1.mp3',
    defaultVolume: 0.72,
    loop: true,
    ambientType: 'audio_buffer',
    reverb: { decay: 2.4, wet: 0.28 }
  },
  camera: {
    spawnPosition: [0, 2.2, 58],
    lookAt: [0, 5.2, -12],
    fov: 60,
    moveSpeed: 24.0,
    wanderSpeed: 6.4,
    wanderRadius: 1450,
    wanderWaypoints: [
      [0, 3.8, 58],
      [0, 6.0, 22],
      [-32, 6.0, 22],
      [35, 6.0, 22],
      [0, 12.0, -40],
      [0, 26.0, -96],
      [-158, 22.0, -172],
      [-355, 52.0, -310],
      [380, 82.0, -308],
      [178, 12.0, -138],
      [-132, 12.0, 42],
      [175, 10.0, 88],
      [335, 18.0, 28],
      [-108, 12.0, 132],
      [0, 14.0, 178],
      [108, 16.0, 130],
      [-72, 10.0, 330],
      [18, 12.0, 445],
      [305, 16.0, 462],
      [680, 12.0, -175],
      [640, 8.0, 206],
      [705, 8.0, 318],
      [-646, 8.0, 80],
      [0, 10.0, -494],
      [-640, 10.0, -108],
      [820, 14.0, 42],
      [-680, 12.0, 438],
      [-840, 20.0, 198],
      [-560, 28.0, -562],
      [0, 10.0, -274],
      [740, 16.0, -432],
      [-820, 38.0, -422],
      [-240, 14.0, -618]
    ],
    heightOffset: 1.7
  }
};

export const DEFAULT_WIND_CHIME_SANCTUARY_CONFIG: SpaceConfig = {
  fog: {
    type: 'exp2',
    color: '#d8eef8',
    density: 0.00042
  },
  sky: {
    type: 'wind_chime_sky',
    topColor: '#2473db',
    bottomColor: '#73bff5',
    horizonColor: '#d6ebf7',
    swirlSpeed: 0.0,
    starDensity: 0,
    cloudCoverage: 0.48,
    cloudSpeed: 0.5
  },
  wind: {
    speed: 1.9,
    direction: [0.85, 0.05, 0.45],
    gustiness: 0.4,
    swayIntensity: 0.75
  },
  lighting: {
    ambient: { color: '#eef6ff', intensity: 0.78 },
    directional: {
      color: '#fff5df',
      intensity: 1.45,
      position: [220, 290, -340],
      castShadow: false
    },
    pointLights: []
  },
  shaders: {},
  audio: {
    trackId: 'wind-chime-sanctuary-ambient',
    name: 'Vườn Chuông Gió - Playlist Thiền Định (4 bài)',
    sourceUrl: '/music/wind-chime-sanctuary/garden-at-dawn.mp3',
    playlist: [
      '/music/wind-chime-sanctuary/garden-at-dawn.mp3',
      '/music/wind-chime-sanctuary/sunlight-on-the-floor.mp3',
      '/music/wind-chime-sanctuary/water-over-stone.mp3',
      '/music/wind-chime-sanctuary/water-over-worn-stone.mp3'
    ],
    shuffle: true,
    defaultVolume: 0.74,
    loop: true,
    ambientType: 'audio_buffer',
    reverb: { decay: 3.4, wet: 0.38 }
  },
  camera: {
    spawnPosition: [0, 2.05, 56],
    lookAt: [0, 7.5, -24],
    fov: 60,
    moveSpeed: 18.0,
    wanderSpeed: 4.8,
    wanderRadius: 1150,
    wanderWaypoints: [
      [0, 6.0, 56],
      [0, 10.0, -390],
      [460, 8.0, -40],
      [-460, 8.0, -40],
      [0, 9.0, 460]
    ],
    heightOffset: 1.7
  }
};

export const DEFAULT_3DGS_COASTAL_SANCTUARY_CONFIG: SpaceConfig = {
  fog: {
    type: 'exp2',
    color: '#bde0fe',
    density: 0.0022
  },
  sky: {
    type: 'custom_asset',
    topColor: '#1d4ed8',
    bottomColor: '#60a5fa',
    horizonColor: '#dbeafe',
    swirlSpeed: 0.0,
    starDensity: 0,
    cloudCoverage: 0.4,
    cloudSpeed: 0.45
  },
  wind: {
    speed: 1.6,
    direction: [0.85, 0.0, 0.45],
    gustiness: 0.35,
    swayIntensity: 0.4
  },
  lighting: {
    ambient: { color: '#f8fafc', intensity: 0.78 },
    directional: {
      color: '#fff7ed',
      intensity: 1.35,
      position: [36, 48, 28],
      castShadow: false
    },
    pointLights: []
  },
  shaders: {},
  audio: {
    trackId: '3dgs-coastal-sanctuary-ambient',
    name: 'Coastal Sanctuary Piano & Gentle Breeze',
    sourceUrl: '/audio/3dgs-coastal-sanctuary-ambient.ogg',
    defaultVolume: 0.65,
    loop: true,
    ambientType: 'procedural_synth',
    reverb: { decay: 2.2, wet: 0.28 }
  },
  camera: {
    spawnPosition: [0, 1.7, 10],
    lookAt: [0, 1.5, 0],
    fov: 60,
    moveSpeed: 3.8,
    wanderSpeed: 1.0,
    wanderRadius: 24,
    wanderWaypoints: [
      [0, 2.0, 10],
      [8, 2.5, 4],
      [0, 2.2, -8],
      [-8, 2.5, 4]
    ],
    heightOffset: 1.7
  },
  assetFormat: 'splat',
  assetUrl: '/samples/coastal-garden.splat'
};

export function seedDatabase(dbInstance?: DatabaseSync): void {
  const db = dbInstance || getDatabase();
  runMigrations(db);

  const now = new Date().toISOString();

  // 1. Seed Users (skip expensive synchronous scrypt hashing if default accounts already exist)
  const existingUserCheck = db.prepare('SELECT 1 FROM users WHERE id = ? LIMIT 1');
  const userStmt = db.prepare(`
    INSERT OR IGNORE INTO users (id, username, email, password_hash, role, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    if (!existingUserCheck.get('user-creator-admin')) {
      userStmt.run(
        'user-creator-admin',
        'admin',
        'admin@dreamerize.local',
        hashPassword('AdminPass123!'),
        'creator',
        now,
        now
      );
    }

    if (!existingUserCheck.get('user-visitor-default')) {
      userStmt.run(
        'user-visitor-default',
        'visitor',
        'visitor@dreamerize.local',
        hashPassword('VisitorPass123!'),
        'visitor',
        now,
        now
      );
    }

  // 2. Seed Built-in Spaces (upsert defaults so existing DBs receive updated 2x wanderRadius & new spaces)
  const spaceStmt = db.prepare(`
    INSERT INTO spaces (id, slug, name, description, thumbnail_url, creator_id, is_published, config, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      slug = excluded.slug,
      name = excluded.name,
      description = excluded.description,
      thumbnail_url = excluded.thumbnail_url,
      config = excluded.config,
      updated_at = excluded.updated_at
  `);

  spaceStmt.run(
    'space-starry-night',
    'starry-night',
    'The Starry Night',
    'Kiệt tác Vincent van Gogh tái hiện dưới góc nhìn 3D siêu thực với dòng chảy xoáy sao chuyển động không ngừng, mặt đất đồi sơn dầu lối mòn đá cuội ánh đèn làng cổ và bóng cây bách rực lửa.',
    '/thumbnails/starry-night.jpg',
    'user-creator-admin',
    1,
    JSON.stringify(DEFAULT_STARRY_NIGHT_CONFIG),
    now,
    now
  );

  spaceStmt.run(
    'space-cosmic-blackhole',
    'cosmic-blackhole',
    'Vũ trụ Hố đen & Mặt trời siêu thực',
    'Bề mặt Mặt Trăng phủ hố thiên thạch bạc mịn dưới bầu trời hố đen thấu kính hấp dẫn, mặt trời rực cháy, trạm nghiên cứu mặt trăng, xe tự hành rover, cổng dịch chuyển lượng tử và vành đai tiểu hành tinh bay lượn.',
    '/thumbnails/cosmic-blackhole.jpg',
    'user-creator-admin',
    1,
    JSON.stringify(DEFAULT_COSMIC_BLACKHOLE_CONFIG),
    now,
    now
  );

  spaceStmt.run(
    'space-misty-forest',
    'misty-forest',
    'Không gian Núi rừng',
    'Thung lũng rừng thông sương sớm ẩn hiện giữa những dãy núi trùng điệp, dòng suối trong veo róc rách, tiếng chim rừng và nhạc thiền học tập tĩnh tại.',
    '/thumbnails/misty-forest.jpg',
    'user-creator-admin',
    1,
    JSON.stringify(DEFAULT_MISTY_FOREST_CONFIG),
    now,
    now
  );

  spaceStmt.run(
    'space-paradise-sanctuary',
    'paradise-sanctuary',
    'Thiên đường',
    'Thánh địa Thiên đường bồng bềnh trên biển mây ngọc trai với đền cẩm thạch vàng, cầu vồng cực quang, thác nước thiên giới, vườn hoa đào tiên cảnh và đàn chim bồ câu trắng bay lượn.',
    '/thumbnails/paradise-sanctuary.jpg',
    'user-creator-admin',
    1,
    JSON.stringify(DEFAULT_PARADISE_CONFIG),
    now,
    now
  );

  spaceStmt.run(
    'space-ghibli-valley',
    'ghibli-valley',
    'Thế giới Ghibli',
    'Thung lũng ven biển & đồi hoa cỏ gió thoảng đậm chất Ghibli rực nắng với tiệm bánh cối xay gió xoay êm đềm, thảm hoa dại dập dờn trong gió, cây cổ thụ linh hồn, vịnh biển ngọc lam lấp lánh và chuyến tàu ven biển lướt qua chân trời mây.',
    '/thumbnails/ghibli-valley.jpg',
    'user-creator-admin',
    1,
    JSON.stringify(DEFAULT_GHIBLI_VALLEY_CONFIG),
    now,
    now
  );

  spaceStmt.run(
    'space-vietnam-heritage',
    'vietnam-heritage',
    'Việt Nam Kỳ Vĩ - Danh Thắng Di Sản',
    'Hành trình kỳ vĩ quy tụ 30 danh thắng di sản ba miền Tổ quốc: Miền Bắc (Vịnh Hạ Long, Lũng Cú, Fansipan, Hoàng Thành Thăng Long, Khuê Văn Các, Chùa Một Cột, Tháp Rùa, Chùa Hương, Đền Hùng, Mù Cang Chải), Miền Trung & Tây Nguyên (Kinh Thành Huế, Hội An, Cầu Rồng, Cầu Vàng, Sơn Đoòng, Phong Nha, Mỹ Sơn, Poshanư, Đà Lạt, Biển Hồ Nhà Rông) và Miền Nam & Hải Đảo (Chợ Bến Thành, Dinh Độc Lập, Nhà Thờ Đức Bà, Củ Chi, Ponagar, Chợ Nổi Cái Răng, Rừng Tràm Trà Sư, Mũi Cà Mau, Phú Quốc, Côn Đảo).',
    '/thumbnails/vietnam-heritage.jpg',
    'user-creator-admin',
    1,
    JSON.stringify(DEFAULT_VIETNAM_HERITAGE_CONFIG),
    now,
    now
  );

  spaceStmt.run(
    'space-lantern-night',
    'lantern-night',
    'Đêm Hoa Đăng & Đèn Trời',
    'Không gian đêm tối đen như mực nơi mặt nước không màu hòa làm một với bầu trời, bên dưới là hàng trăm đèn hoa đăng trôi êm kèm những gợn sóng vàng ấm, trên cao là biển đèn lồng sáng lung linh bay lên và chiếu bóng lung linh xuống mặt nước.',
    '/thumbnails/lantern-night.jpg',
    'user-creator-admin',
    1,
    JSON.stringify({
      fog: { type: 'exp2', color: '#010103', density: 0.0046 },
      sky: {
        type: 'lantern_ink_night',
        topColor: '#000002',
        bottomColor: '#010103',
        horizonColor: '#0d0602',
        swirlSpeed: 0.6,
        starDensity: 0
      },
      wind: { speed: 0.8, direction: [0.6, 0.2, -0.4], gustiness: 0.2, swayIntensity: 0.65 },
      lighting: {
        ambient: { color: '#1a0e06', intensity: 0.25 },
        directional: { color: '#ffb347', intensity: 0.22, position: [0, 35, -60], castShadow: false },
        pointLights: [
          { color: '#ff9e2c', intensity: 2.2, distance: 28, position: [0, 2.2, 16] },
          { color: '#ff7b1c', intensity: 1.8, distance: 32, position: [-10, 4.5, -18] },
          { color: '#ffaa3b', intensity: 1.8, distance: 32, position: [12, 5.5, -24] }
        ]
      },
      shaders: {},
      audio: {
        trackId: 'lantern-night-ambient',
        name: 'Đêm Hoa Đăng',
        sourceUrl: '/music/starry-night-horizon.mp3',
        defaultVolume: 0.68,
        loop: true,
        ambientType: 'audio_buffer',
        reverb: { decay: 3.2, wet: 0.36 }
      },
      camera: {
        spawnPosition: [0, 2.15, 22],
        lookAt: [0, 5.2, -32],
        fov: 60,
        moveSpeed: 5.5,
        wanderSpeed: 1.4,
        wanderRadius: 95,
        wanderWaypoints: [
          [0, 2.2, 22],
          [-16, 1.8, 4],
          [18, 3.2, -16],
          [0, 7.5, -36]
        ],
        heightOffset: 1.65
      }
    }),
    now,
    now
  );

  spaceStmt.run(
    'space-wind-chime-sanctuary',
    'wind-chime-sanctuary',
    'Vườn Chuông Gió Thanh Tịnh',
    'Quần thể vườn chuông gió thanh tịnh rộng lớn (3000m×3000m, sức chứa 100.000+ người) quy tụ 5 phân khu độc đáo: Quảng trường Chuông Gió Furin Nhật Bản, Chùa Cổ Ngũ Tầng với chuông đồng Rồng, Rừng Tre suối sen với chuông ống tre & bồ câu trắng, Vườn Hoa Anh Đào rợp bóng và Công Viên Đại Cảnh.',
    '/thumbnails/misty-forest.jpg',
    'user-creator-admin',
    1,
    JSON.stringify(DEFAULT_WIND_CHIME_SANCTUARY_CONFIG),
    now,
    now
  );

  spaceStmt.run(
    'space-infinity-castle',
    'infinity-castle',
    'Vô Hạn Thành - Infinity Castle',
    'Pháo đài Vô Hạn Thành phi hình học kéo dài vô tận trong vực thẳm đỏ thẫm, quy tụ các tháp shoji đảo ngược trọng lực, sân khấu tỳ bà vàng Nakime, cầu thang liên thông, hoa tử đằng phát sáng và những nhịp chuyển dịch kiến trúc theo tiếng đàn Biwa.',
    '/thumbnails/lantern-night.jpg',
    'user-creator-admin',
    1,
    JSON.stringify({
      fog: { type: 'exp2', color: '#2a0a0c', density: 0.00025 },
      sky: {
        type: 'infinity_castle_abyss',
        topColor: '#160607',
        bottomColor: '#160607',
        horizonColor: '#3a0d0a',
        swirlSpeed: 0.4,
        starDensity: 0
      },
      wind: { speed: 0.6, direction: [0.2, 0.8, 0.1], gustiness: 0.25, swayIntensity: 0.4 },
      lighting: {
        ambient: { color: '#ffb56b', intensity: 0.95 },
        directional: { color: '#ffba66', intensity: 1.65, position: [35, 68, 42], castShadow: false },
        pointLights: [
          { color: '#ff9a3d', intensity: 260, distance: 115, position: [0, 52, -4] },
          { color: '#ffb85c', intensity: 290, distance: 125, position: [0, 4, -4] },
          { color: '#ff5a1f', intensity: 280, distance: 125, position: [0, -48, -4] }
        ]
      },
      shaders: {},
      audio: {
        trackId: 'infinity-castle-ambient',
        name: 'Vô Hạn Thành - Playlist (10 bài)',
        sourceUrl: '/music/infinity-castle/The_Shifting_Walls.mp3',
        playlist: [
          '/music/infinity-castle/The_Shifting_Walls.mp3',
          '/music/infinity-castle/Before_the_Blade_Falls.mp3',
          '/music/infinity-castle/Beneath_the_Floating_Hall.mp3',
          '/music/infinity-castle/Blade_Against_The_Storm.mp3',
          '/music/infinity-castle/Breath_Before_the_Strike.mp3',
          '/music/infinity-castle/Castle_of_Black_Bamboo.mp3',
          '/music/infinity-castle/Dance_of_the_Iron_Gate.mp3',
          '/music/infinity-castle/Dawn_at_the_Gates.mp3',
          '/music/infinity-castle/Gate_of_Iron_Petals.mp3',
          '/music/infinity-castle/Seven_Gates_of_Granite.mp3'
        ],
        shuffle: true,
        defaultVolume: 0.72,
        loop: true,
        ambientType: 'audio_buffer',
        reverb: { decay: 3.4, wet: 0.35 }
      },
      camera: {
        spawnPosition: [-99, 45, 36],
        lookAt: [0, 9, 216],
        fov: 58,
        moveSpeed: 42.0,
        wanderSpeed: 18.0,
        wanderRadius: 2430,
        wanderWaypoints: [
          [-99, 45, 36],
          [27, 252, -126],
          [-135, 216, -54],
          [144, 108, 162],
          [-117, 36, -135],
          [90, -126, 90],
          [1305, 252, -945],
          [-1665, -198, 1188]
        ],
        heightOffset: 2.2
      }
    }),
    now,
    now
  );

  spaceStmt.run(
    'space-van-gogh-sunflower',
    'van-gogh-sunflower',
    'Cánh Đồng Hoa Hướng Dương - Arles 1888',
    'Bức tranh sơn dầu impasto vùng Arles 1888 của Vincent van Gogh bước vào không gian 3D sống động: biển hoa hướng dương rực vàng đung đưa theo gió Mistral, bầu trời xoáy vàng rực và xanh ngọc, nhà thờ tháp nhọn, nông trại vàng La Maison Jaune, giá vẽ họa sĩ và cối xay gió trên đồi cây bách.',
    '/thumbnails/ghibli-valley.jpg',
    'user-creator-admin',
    1,
    JSON.stringify({
      fog: { type: 'exp2', color: '#f0be32', density: 0.0024 },
      sky: {
        type: 'van_gogh_sunflower_sky',
        topColor: '#c2d6ad',
        bottomColor: '#f5b224',
        horizonColor: '#f0be32',
        swirlSpeed: 0.65,
        starDensity: 0
      },
      wind: { speed: 1.0, direction: [0.85, 0.0, 0.55], gustiness: 0.45, swayIntensity: 0.8 },
      lighting: {
        ambient: { color: '#f9e88c', intensity: 1.15 },
        directional: { color: '#ffe268', intensity: 2.85, position: [-29, 26, -79], castShadow: true },
        pointLights: []
      },
      shaders: {},
      audio: {
        trackId: 'van-gogh-sunflower-ambient',
        name: 'Cánh Đồng Hoa Hướng Dương - Arles (17 bài)',
        sourceUrl: '/music/van-gogh-sunflower/beneath_the_golden_canopy.m4a',
        playlist: [
          '/music/van-gogh-sunflower/beneath_the_golden_canopy.m4a',
          '/music/van-gogh-sunflower/beneath_the_golden_petals.m4a',
          '/music/van-gogh-sunflower/fields_of_provence.m4a',
          '/music/van-gogh-sunflower/gold_among_the_stalks.m4a',
          '/music/van-gogh-sunflower/gold_in_the_tall_grass.m4a',
          '/music/van-gogh-sunflower/golden_sunflower_noon.m4a',
          '/music/van-gogh-sunflower/late_summer_quiet.m4a',
          '/music/van-gogh-sunflower/output.m4a',
          '/music/van-gogh-sunflower/provence_at_golden_hour.m4a',
          '/music/van-gogh-sunflower/sunflowers_in_stillness.m4a',
          '/music/van-gogh-sunflower/sunlight_on_petals.m4a',
          '/music/van-gogh-sunflower/sunlight_on_the_hillside.m4a',
          '/music/van-gogh-sunflower/sunlight_on_the_wheat.m4a',
          '/music/van-gogh-sunflower/the_orchard_at_noon.m4a',
          '/music/van-gogh-sunflower/under_the_golden_canopy.m4a',
          '/music/van-gogh-sunflower/warm_wind_on_the_hillside.m4a',
          '/music/van-gogh-sunflower/where_sunflowers_bend.m4a'
        ],
        shuffle: true,
        defaultVolume: 0.65,
        loop: true,
        ambientType: 'audio_buffer',
        reverb: { decay: 2.4, wet: 0.22 }
      },
      camera: {
        spawnPosition: [0.0, 4.6, 32.8],
        lookAt: [2.0, 6.2, 8.2],
        fov: 50,
        moveSpeed: 6.5,
        wanderSpeed: 1.8,
        wanderRadius: 72,
        wanderWaypoints: [
          [0.0, 4.6, 32.8],
          [-4.0, 3.8, 36.0],
          [14.0, 3.4, -1.2],
          [-7.5, 9.2, -22.5],
          [-13.5, 3.0, 13.5]
        ],
        heightOffset: 1.7
      }
    }),
    now,
    now
  );

  spaceStmt.run(
    'space-ink-wash-sanctuary',
    'ink-wash-sanctuary',
    'Sơn Thủy Mặc - Living Ink-Wash World',
    'Bước vào cuộn tranh thủy mặc sống rộng 480m×480m nơi nét mực loang mở theo từng bước chân trên nền giấy dó cổ, quy tụ Lầu Thủy Tạ, Cầu Mực Vòm Cong, Long Môn Hóa Rồng, Kỳ Bàn Cờ Vây Thiên Hạ và Song Hạc Thiên Niên.',
    '/thumbnails/misty-forest.jpg',
    'user-creator-admin',
    1,
    JSON.stringify({
      fog: { type: 'exp2', color: '#efe8da', density: 0.00145 },
      sky: {
        type: 'ink_wash_paper',
        topColor: '#f4efe6',
        bottomColor: '#efe8da',
        horizonColor: '#e6dccb',
        swirlSpeed: 0.25,
        starDensity: 0
      },
      wind: { speed: 1.0, direction: [0.6, 0.1, 0.3], gustiness: 0.2, swayIntensity: 0.7 },
      lighting: {
        ambient: { color: '#f9f4ea', intensity: 1.12 },
        directional: { color: '#fff5e4', intensity: 1.28, position: [65, 140, -180], castShadow: false },
        pointLights: []
      },
      shaders: {},
      audio: {
        trackId: 'ink-wash-sanctuary-ambient',
        name: 'Sơn Thủy Mặc - Playlist (8 bài)',
        sourceUrl: '/music/ink-wash-sanctuary/Between_the_Strokes.mp3',
        playlist: [
          '/music/ink-wash-sanctuary/Between_the_Strokes.mp3',
          '/music/ink-wash-sanctuary/Brushing_the_Stream.mp3',
          '/music/ink-wash-sanctuary/Brushstrokes_on_Still_Water.mp3',
          '/music/ink-wash-sanctuary/Tracing_the_Lines.mp3',
          '/music/ink-wash-sanctuary/Calligraphy_at_Noon.mp3',
          '/music/ink-wash-sanctuary/Where_Streams_Meet_Stone.mp3',
          '/music/ink-wash-sanctuary/Above_the_Cloud_Sea.mp3',
          '/music/ink-wash-sanctuary/Still_Water_Calligraphy.mp3'
        ],
        shuffle: true,
        defaultVolume: 0.65,
        loop: true,
        ambientType: 'audio_buffer',
        reverb: { decay: 3.0, wet: 0.3 }
      },
      camera: {
        spawnPosition: [28, 3.5, 88],
        lookAt: [4, 9.5, -24],
        fov: 54,
        moveSpeed: 6.0,
        wanderSpeed: 1.6,
        wanderRadius: 240,
        wanderWaypoints: [
          [-12.5, 4.8, -9.0],
          [18.5, 5.2, 16.0],
          [22.0, 9.5, -26.0],
          [-42.0, 12.8, 28.5],
          [26.5, 3.8, -28.0]
        ],
        heightOffset: 1.85
      }
    }),
    now,
    now
  );

  spaceStmt.run(
    'space-kaleidoscope-sanctuary',
    'kaleidoscope-sanctuary',
    'Kính Vạn Hoa & Gương Vô Cực',
    'Bước vào thánh đường quang học gương vô cực 464m với lõi hắc diện thạch phản xạ 360°, giếng gương 48 tầng sâu hun hút, cổng thị sai Kusama và 4 chủ đề ánh sáng tùy biến.',
    '/thumbnails/cosmic-blackhole.jpg',
    'user-creator-admin',
    1,
    JSON.stringify({
      fog: { type: 'exp2', color: '#030b14', density: 0.0024 },
      sky: {
        type: 'kaleidoscope_prism',
        topColor: '#030710',
        bottomColor: '#030b14',
        horizonColor: '#0f3d42',
        swirlSpeed: 0.5,
        starDensity: 200
      },
      wind: { speed: 1.0, direction: [0.3, 0.2, 0.4], gustiness: 0.15, swayIntensity: 0.5 },
      lighting: {
        ambient: { color: '#e4f6f4', intensity: 0.72 },
        directional: { color: '#ffebd0', intensity: 1.55, position: [54, 72, 46], castShadow: false },
        pointLights: [{ color: '#ffd17a', intensity: 95, distance: 145, position: [0, 8.2, 0] }]
      },
      shaders: {},
      audio: {
        trackId: 'kaleidoscope-sanctuary-ambient',
        name: 'Kính Vạn Hoa',
        ...buildMusicAudioTracks('infinity-mirror-house', '/music/infinity-mirror-house/a_single_drop_of_light.m4a'),
        shuffle: true,
        defaultVolume: 0.65,
        loop: true,
        ambientType: 'audio_buffer',
        reverb: { decay: 3.2, wet: 0.35 }
      },
      camera: {
        spawnPosition: [0, 2.2, 38],
        lookAt: [0, 8.2, 0],
        fov: 54,
        moveSpeed: 6.5,
        wanderSpeed: 1.8,
        wanderRadius: 224,
        wanderWaypoints: [
          [0, 2.2, 38],
          [0, 4.45, -44],
          [82, 3.4, 0],
          [-84, 3.2, 10]
        ],
        heightOffset: 1.7
      }
    }),
    now,
    now
  );

  spaceStmt.run(
    'space-celestial-piano-sanctuary',
    'celestial-piano-sanctuary',
    'Đại Dương Cầm & Giao Hưởng Linh Khí',
    'Cây cầu đại dương cầm 88 phím bằng nước phát sáng giữa mặt hồ gương vô tận, nơi từng nốt nhạc rơi đánh thức vòng sóng ánh sáng cùng 40 nhạc cụ giao hưởng khổng lồ và 6 chủ đề sắc màu.',
    '/thumbnails/starry-night.jpg',
    'user-creator-admin',
    1,
    JSON.stringify({
      fog: { type: 'exp2', color: '#050b1c', density: 0.00024 },
      sky: {
        type: 'celestial_piano_night',
        topColor: '#030714',
        bottomColor: '#07142b',
        horizonColor: '#1de9b6',
        swirlSpeed: 0.4,
        starDensity: 350
      },
      wind: { speed: 0.8, direction: [0.4, 0.1, -0.3], gustiness: 0.2, swayIntensity: 0.5 },
      lighting: {
        ambient: { color: '#c6e2ff', intensity: 0.9 },
        directional: { color: '#fff0d4', intensity: 1.55, position: [110, 180, 140], castShadow: false },
        pointLights: []
      },
      shaders: {},
      audio: {
        trackId: 'celestial-piano-sanctuary-ambient',
        name: 'Đại Dương Cầm',
        ...buildMusicAudioTracks('celestial-piano-sanctuary', '/music/celestial-piano-sanctuary/mirror_lake_overture.m4a'),
        shuffle: true,
        defaultVolume: 0.68,
        loop: true,
        ambientType: 'audio_buffer',
        reverb: { decay: 3.4, wet: 0.36 }
      },
      camera: {
        spawnPosition: [0, 88, 285],
        lookAt: [0, 48, -60],
        fov: 52,
        moveSpeed: 9.0,
        wanderSpeed: 2.4,
        wanderRadius: 640,
        wanderWaypoints: [
          [0, 88, 285],
          [-14, 2.55, 12.2],
          [-96, 18, 48],
          [210, 95, 290]
        ],
        heightOffset: 1.7
      }
    }),
    now,
    now
  );

  spaceStmt.run(
    'space-infinity-sea',
    'infinity-sea',
    'Biển Vô Cực - Infinity Sea',
    'Dạo bước trên mặt biển muối phẳng lặng như gương kéo dài vô tận với phản chiếu thời gian thực, sóng nước gợn theo bước chân, sao chổi rực sáng và 3 bầu trời bình minh, hoàng hôn, tinh hà.',
    '/thumbnails/paradise-sanctuary.jpg',
    'user-creator-admin',
    1,
    JSON.stringify({
      fog: { type: 'exp2', color: '#f5dedb', density: 0.0004 },
      sky: {
        type: 'infinity_sea_mirror',
        topColor: '#113068',
        bottomColor: '#5a9bd8',
        horizonColor: '#f094a8',
        swirlSpeed: 0.35,
        starDensity: 120
      },
      wind: { speed: 1.0, direction: [0.5, 0.0, 0.3], gustiness: 0.15, swayIntensity: 0.4 },
      lighting: {
        ambient: { color: '#fff0dd', intensity: 1.0 },
        directional: { color: '#ffd6a0', intensity: 1.85, position: [0, 28, -90], castShadow: false },
        pointLights: []
      },
      shaders: {},
      audio: {
        trackId: 'infinity-sea-ambient',
        name: 'Biển Vô Cực',
        ...buildMusicAudioTracks('infinity-sea', '/music/infinity-sea/before_the_sun_breaks.m4a'),
        shuffle: true,
        defaultVolume: 0.65,
        loop: true,
        ambientType: 'audio_buffer',
        reverb: { decay: 3.2, wet: 0.32 }
      },
      camera: {
        spawnPosition: [0, 1.85, 18],
        lookAt: [0, 3.2, -48],
        fov: 54,
        moveSpeed: 6.5,
        wanderSpeed: 1.8,
        wanderRadius: 420,
        wanderWaypoints: [
          [0, 1.85, 18],
          [24, 2.2, -16],
          [-28, 12, 34]
        ],
        heightOffset: 1.7
      }
    }),
    now,
    now
  );

  spaceStmt.run(
    'space-ceramic-world',
    'ceramic-world',
    'Thế Giới Gốm Sứ: Bốn Miền Chất Men',
    'Khám phá 4 vùng đất gốm sứ cổ truyền Việt Nam - Chu Đậu, Bát Tràng, Phù Lãng và Bàu Trúc - với 800 tuyệt tác gốm quy mô lớn.',
    '/thumbnails/vietnam-heritage.jpg',
    'user-creator-admin',
    1,
    JSON.stringify({
      fog: { type: 'exp2', color: '#E6DDCF', density: 0.0014 },
      sky: {
        type: 'ceramic_glaze_sky',
        topColor: '#c9d9e8',
        bottomColor: '#e6ddcf',
        horizonColor: '#f5e6c8',
        swirlSpeed: 0.25,
        starDensity: 0
      },
      wind: { speed: 0.9, direction: [0.5, 0.1, 0.3], gustiness: 0.18, swayIntensity: 0.5 },
      lighting: {
        ambient: { color: '#fff8ec', intensity: 1.15 },
        directional: { color: '#ffead0', intensity: 1.75, position: [85, 130, 75], castShadow: false },
        pointLights: []
      },
      shaders: {},
      audio: {
        trackId: 'ceramic-world-ambient',
        name: 'Gốm Sứ Việt',
        ...buildMusicAudioTracks('ceramic-porcelain', '/music/ceramic-porcelain/ancient_kiln_valley.m4a'),
        shuffle: true,
        defaultVolume: 0.65,
        loop: true,
        ambientType: 'audio_buffer',
        reverb: { decay: 2.8, wet: 0.28 }
      },
      camera: {
        spawnPosition: [11.5, 7.2, 22.8],
        lookAt: [0, 6.2, -2.5],
        fov: 54,
        moveSpeed: 7.5,
        wanderSpeed: 2.0,
        wanderRadius: 460,
        wanderWaypoints: [
          [11.5, 7.2, 22.8],
          [-16, 18, -18],
          [16, 18, -18],
          [-18, 19, 20],
          [20, 19, 22]
        ],
        heightOffset: 1.7
      }
    }),
    now,
    now
  );

  spaceStmt.run(
    'space-mother-of-pearl-world',
    'mother-of-pearl-world',
    'Thế Giới Khảm Trai & Sơn Thếp',
    'Quần thể đêm sơn mài đen và vàng hoàng kim rộng 20 phân khu trưng bày 364 tác phẩm khảm trai, khảm ốc xà cừ ngũ sắc và 36 công trình kiến trúc di sản Việt Nam.',
    '/thumbnails/lantern-night.jpg',
    'user-creator-admin',
    1,
    JSON.stringify({
      fog: { type: 'exp2', color: '#0f0a06', density: 0.0042 },
      sky: {
        type: 'mother_of_pearl_night',
        topColor: '#09070d',
        bottomColor: '#140c08',
        horizonColor: '#3a2210',
        swirlSpeed: 0.3,
        starDensity: 240
      },
      wind: { speed: 0.7, direction: [0.4, 0.1, -0.3], gustiness: 0.15, swayIntensity: 0.45 },
      lighting: {
        ambient: { color: '#ffd99e', intensity: 0.75 },
        directional: { color: '#ffe5b0', intensity: 1.4, position: [45, 78, 52], castShadow: false },
        pointLights: []
      },
      shaders: {},
      audio: {
        trackId: 'mother-of-pearl-world-ambient',
        name: 'Khảm Trai & Sơn Thếp',
        ...buildMusicAudioTracks('lacquer-mother-of-pearl', '/music/lacquer-mother-of-pearl/amber_and_the_bow.m4a'),
        shuffle: true,
        defaultVolume: 0.65,
        loop: true,
        ambientType: 'audio_buffer',
        reverb: { decay: 3.1, wet: 0.32 }
      },
      camera: {
        spawnPosition: [0, 3.0, 51],
        lookAt: [0, 4.4, 12],
        fov: 52,
        moveSpeed: 6.5,
        wanderSpeed: 1.8,
        wanderRadius: 180,
        wanderWaypoints: [
          [0, 3.0, 51],
          [13.8, 3.5, 19.2],
          [0, 4.5, -14.5],
          [-22.5, 4.0, 5.5]
        ],
        heightOffset: 1.7
      }
    }),
    now,
    now
  );

  spaceStmt.run(
    'space-dong-ho-world',
    'dong-ho-world',
    'Hồn Mộc Bản Đông Hồ',
    'Bước vào thế giới tranh dân gian Đông Hồ trên nền giấy dó quét điệp vàng ấm áp, quy tụ 200 tác phẩm mộc bản nguyên bản và làng quê Bắc Bộ sống động.',
    '/thumbnails/vietnam-heritage.jpg',
    'user-creator-admin',
    1,
    JSON.stringify({
      fog: { type: 'exp2', color: '#F5CE86', density: 0.0022 },
      sky: {
        type: 'dong_ho_paper',
        topColor: '#F5CE86',
        bottomColor: '#EFE3C8',
        horizonColor: '#F6DCA4',
        swirlSpeed: 0.25,
        starDensity: 0
      },
      wind: { speed: 0.9, direction: [0.5, 0.1, 0.3], gustiness: 0.2, swayIntensity: 0.5 },
      lighting: {
        ambient: { color: '#fff5e0', intensity: 1.15 },
        directional: { color: '#fff0d4', intensity: 1.25, position: [70, 120, 85], castShadow: false },
        pointLights: []
      },
      shaders: {},
      audio: {
        trackId: 'dong-ho-world-ambient',
        name: 'Hồn Mộc Bản Đông Hồ',
        ...buildMusicAudioTracks('dong-ho-painting', '/music/dong-ho-painting/afternoon_by_the_lotus.m4a'),
        shuffle: true,
        defaultVolume: 0.65,
        loop: true,
        ambientType: 'audio_buffer',
        reverb: { decay: 2.6, wet: 0.26 }
      },
      camera: {
        spawnPosition: [0, 4.5, 92],
        lookAt: [0, 5.0, 20],
        fov: 50,
        moveSpeed: 6.5,
        wanderSpeed: 1.8,
        wanderRadius: 220,
        wanderWaypoints: [
          [0, 4.5, 92],
          [48, 12, 68],
          [96, 12, -92],
          [-96, 12, -92]
        ],
        heightOffset: 1.7
      }
    }),
    now,
    now
  );

  // Remove legacy 3dgs-coastal-sanctuary & merged breezy-meadow if previously seeded
  db.prepare(
    "DELETE FROM spaces WHERE slug IN ('3dgs-coastal-sanctuary', 'breezy-meadow') OR id IN ('space-3dgs-coastal-sanctuary', 'space-breezy-meadow')"
  ).run();
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback failure
    }
    throw err;
  }
}

// When executed directly via `tsx src/server/db/seed.ts`
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('Seeding Dreamerize database...');
  seedDatabase();
  console.log('Database successfully seeded!');
}
