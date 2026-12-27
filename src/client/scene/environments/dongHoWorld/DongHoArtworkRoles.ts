import type { DongHoArtworkEntry } from './dongHoWorldBible';

export type DongHoArtworkRole = 'scenery' | 'creature';

export type DongHoActionMode =
  // Inanimate scenery & objects (2D double-sided, world-anchored, scaled to blend into the map)
  | 'sway_foliage'
  | 'float_water'
  | 'grounded_prop'
  // Living creatures & people (borderless cutout, performing their own natural action)
  | 'peck_flock'
  | 'trot_herd'
  | 'swim'
  | 'fly_glide'
  | 'work_farm'
  | 'play_duel'
  | 'parade_dance'
  | 'row_boat'
  | 'stroll';

export interface DongHoRoleProfile {
  role: DongHoArtworkRole;
  action: DongHoActionMode;
  /** Cohesive world height multiplier so trees/flowers/cottages/animals match natural village proportions. */
  worldScale: number;
  /** Extra base altitude above ground/water (e.g. for flying birds/kites/sky dragons). */
  altitudeOffset: number;
}

const SCENERY_ONLY_IDS = new Set<string>([
  'dh_103', // Mái tranh mưa / sông nước
  'dh_105', // Đồng lúa bình minh, cây dừa, nhà tranh
  'dh_106', // Cửa sổ hoa đào chim đậu (khung cảnh)
  'dh_108', // Tứ bình cây hoa bốn mùa (tách 4 cây độc lập)
  'dh_132', // Tứ bình hoa sen vịt (tách 4 bình hoa độc lập)
  'dh_140', // Tứ bình hoa sen vịt bản cổ
  'dh_147', // Tứ quý tùng cúc trúc mai
  'dh_160', // Cây đa ven sông, mặt trời cam
  'dh_161', // Bến sông liễu, cây cổ thụ
  'dh_162', // Bụi chuối, rổ trái cây
  'dh_163', // Cây đa cổ thụ trên đồng lúa
  'dh_168', // Mái tranh đón mưa, bát gốm, cỏ lau
  'dh_169', // Mái nhà tranh bên ao sen trong mưa
  'dh_170', // Lũy tre cánh diều bên đồng lúa
  'dh_171', // Lũy tre, cầu gỗ, nhà tranh, ao cá
  'dh_172', // Đôi thuyền mộc neo bên cầu sông
  'dh_173', // Cây hoa đào đỏ bên cầu gỗ và vịt bơi
  'dh_175', // Đầm sen hồng, chén gốm, khóm trúc
  'dh_178', // Bình hoa mận trắng, bướm ong
  'dh_183', // Bộ tứ quý tùng cúc trúc mai
]);

/**
 * Classifies every Dong Ho artwork into:
 * - 'scenery' (inanimate flora, cottages, bridges, boats, vases, landscapes):
 *   rendered 2D double-sided, world-anchored at realistic village scale with gentle sway/bob.
 * - 'creature' (people, animals, birds, fish, mythical beasts):
 *   rendered borderless with action-specific motion matching the subject's own behavior.
 */
export function classifyDongHoArtworkRole(art: DongHoArtworkEntry): DongHoRoleProfile {
  const t = art.title.toLowerCase();

  if (SCENERY_ONLY_IDS.has(art.id)) {
    const isWater =
      art.zone === 4 ||
      /ao |hồ |sông|thuyền|bến|đầm sen|cầu /.test(t);
    const isFoliage =
      /tứ quý|tứ bình|cây |lũy tre|bụi chuối|bình hoa|hoa |đầm sen|măng trúc/.test(t);
    const isLargeLandscape = /cây đa|đồng lúa|mái nhà|mái tranh|bến sông|lũy tre/.test(t);
    const worldScale = isLargeLandscape ? 1.38 : isFoliage ? 1.12 : 1.04;
    return {
      role: 'scenery',
      action: isWater ? 'float_water' : isFoliage ? 'sway_foliage' : 'grounded_prop',
      worldScale,
      altitudeOffset: 0,
    };
  }

  // Living creatures & folk activities with natural subject-specific actions
  if (/bơi thuyền|đua thuyền|trả gươm|bạch đằng|thuyền rồng|quan họ.*thuyền|hội xuân ngày tết/.test(t)) {
    return { role: 'creature', action: 'row_boat', worldScale: 1.12, altitudeOffset: 0 };
  }
  if (/cá chép|cá chậu|lý ngư|cá |bát tiên|trê cóc/.test(t)) {
    return { role: 'creature', action: 'swim', worldScale: 0.92, altitudeOffset: 0.08 };
  }
  if (/cánh én|chim cò|hạc |phượng|diều|thả diều|rồng vàng|rồng lượn|bướm|cóc kiện trời|tứ linh/.test(t)) {
    const isAerial = /diều|cánh én|cò|phượng|rồng vàng|rồng lượn/.test(t);
    return {
      role: 'creature',
      action: 'fly_glide',
      worldScale: /rồng|phượng|tứ linh/.test(t) ? 1.18 : 0.96,
      altitudeOffset: isAerial ? 0.85 : 0.25,
    };
  }
  if (/đấu vật|đánh ghen|chọi trâu|chọi gà|kéo co|bịt mắt|hội đu|đánh đu|hứng dừa|tranh tài|thạch sanh|đá gà/.test(t)) {
    return { role: 'creature', action: 'play_duel', worldScale: 1.08, altitudeOffset: 0 };
  }
  if (/cấy lúa|gặt lúa|thu hoạch|tát nước|nhà nông|làm ruộng|đổi công|cày ruộng|sàng lúa|nông nhàn|bách mẫu|mùa xuân|đi cấy/.test(t)) {
    return { role: 'creature', action: 'work_farm', worldScale: 1.04, altitudeOffset: 0 };
  }
  if (/đám cưới|múa lân|múa rồng|rước|vinh quy|tố nữ|quan họ|hát trống quân|chợ quê|chơi ô ăn quan|rồng rắn|cà kheo|hội làng|hội chùa|tam đa|bà nguyệt|cảnh tết|hội xuân/.test(t)) {
    return { role: 'creature', action: 'parade_dance', worldScale: 1.08, altitudeOffset: 0 };
  }
  if (/gà |đàn gà|vịt|gà trống|gà đàn|gà thư hùng|gà hoa|gà tre|gà đại cát|chim công|chim lồng|chim cảnh|gà con/.test(t)) {
    return {
      role: 'creature',
      action: 'peck_flock',
      worldScale: /chim công/.test(t) ? 1.02 : 0.84,
      altitudeOffset: 0,
    };
  }
  if (/lợn|trâu|ngựa|voi|hổ|hươu|mèo|khỉ|dê|tam dương|chuột|cóc|ếch/.test(t)) {
    const isBig = /voi|ngựa|trâu|hổ/.test(t);
    const isSmall = /lợn|mèo|khỉ|chuột|cóc|ếch|dê/.test(t);
    return {
      role: 'creature',
      action: 'trot_herd',
      worldScale: isBig ? 1.18 : isSmall ? 0.86 : 1.0,
      altitudeOffset: 0,
    };
  }
  if (art.category === 'Lịch sử & Anh hùng dân tộc' || art.category === 'Tín ngưỡng & Linh vật') {
    return { role: 'creature', action: 'parade_dance', worldScale: 1.16, altitudeOffset: 0 };
  }
  return { role: 'creature', action: 'stroll', worldScale: 0.96, altitudeOffset: 0 };
}
