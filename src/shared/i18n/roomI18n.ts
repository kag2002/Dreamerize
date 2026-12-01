import {
  CharacterId,
  CombineFormId,
  EmoteId,
  GlassesId,
  HatId,
  HeldId,
  Locale,
  LocomotionMode,
  PlayerRole,
  PowerUpType,
  StickerId,
} from '../types/multiplayer';

export const ROOM_LOCALE_STORAGE_KEY = 'dreamerize_room_locale';

export function getInitialRoomLocale(): Locale {
  try {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage?.getItem(ROOM_LOCALE_STORAGE_KEY);
      if (saved === 'en' || saved === 'vi') return saved;
    }
  } catch {}
  return 'en';
}

export function saveRoomLocale(locale: Locale): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage?.setItem(ROOM_LOCALE_STORAGE_KEY, locale);
    }
  } catch {}
}

export const COMBO_TRIGGER_KEYWORDS: Record<'deal' | 'fire' | 'rip', string[]> = {
  deal: ['deal', 'chốt', 'chot', 'ship'],
  fire: ['fire', 'đỉnh', 'dinh', 'goat', 'pog'],
  rip: ['rip', 'toang', 'doom', 'bruh'],
};

export const QUICK_VOTE_AGREE_KEYWORDS = ['+1', 'agree', 'yes', 'đồng ý', 'dong y', 'ok', 'lgtm'];
export const QUICK_VOTE_DISAGREE_KEYWORDS = ['-1', 'disagree', 'no', 'phản đối', 'phan doi', 'không', 'khong', 'nope'];

export function detectComboKeyword(text: string): 'deal' | 'fire' | 'rip' | null {
  const lower = text.trim().toLowerCase();
  if (!lower) return null;
  for (const [key, list] of Object.entries(COMBO_TRIGGER_KEYWORDS) as Array<['deal' | 'fire' | 'rip', string[]]>) {
    if (list.some((kw) => lower === kw || lower.includes(kw))) {
      return key;
    }
  }
  return null;
}

export function detectQuickVoteTag(text: string): 'agree' | 'disagree' | null {
  const lower = text.trim().toLowerCase();
  if (!lower) return null;
  if (QUICK_VOTE_AGREE_KEYWORDS.some((kw) => lower === kw || lower.startsWith(kw + ' '))) {
    return 'agree';
  }
  if (QUICK_VOTE_DISAGREE_KEYWORDS.some((kw) => lower === kw || lower.startsWith(kw + ' '))) {
    return 'disagree';
  }
  return null;
}

export interface RoomTranslations {
  lobby: {
    title: string;
    subtitle: string;
    tabPublic: string;
    tabPrivate: string;
    displayName: string;
    displayNamePlaceholder: string;
    roleLabel: string;
    roles: Record<PlayerRole, string>;
    roomCodeLabel: string;
    roomCodePlaceholder: string;
    createNewRoom: string;
    joinByCode: string;
    joinPublicRoom: string;
    activePublicRooms: string;
    noPublicRooms: string;
    playersOnline: string;
    chooseSpirit: string;
    categories: { all: string; meme: string; mythic: string; animal: string; elemental: string };
    previewIdle: string;
    previewAction: string;
    signatureMove: string;
    enterRoom: string;
    close: string;
  };
  hud: {
    joinRoomBtn: string;
    leaveRoom: string;
    copyCode: string;
    copied: string;
    onlineLabel: string;
    vibeLabel: string;
    boopsLabel: string;
    combosLabel: string;
    chatPlaceholder: string;
    chatMutedHint: string;
    send: string;
    actionKeyHint: string;
    switchSpirit: string;
    thirdPersonCam: string;
    firstPersonCam: string;
    flyBtn: string;
    landingBtn: string;
    controlsHint: string;
    silentBadge: string;
    roleSwapBadge: string;
    agreeZone: string;
    disagreeZone: string;
    quickVoteCounter: string;
    dominoIncoming: string;
    declineDomino: string;
    combineInvite: string;
    acceptCombine: string;
    comboBanner: Record<'deal' | 'fire' | 'rip' | 'emote', string>;
    microEventClaimed: string;
  };
  docks: {
    emotes: string;
    accessories: string;
    stickers: string;
    scamper: string;
    botLab: string;
    hats: string;
    glasses: string;
    heldItem: string;
    statusSign: string;
    statusPlaceholder: string;
    applyStatus: string;
    stickerHint: string;
    locomotionTitle: string;
    combineTitle: string;
    combineBtn: string;
    togglesTitle: string;
    magnifyEmotes: string;
    silentMode: string;
    roleSwapMode: string;
    spatialVoteMode: string;
    spawnBots: string;
    clearBots: string;
    testDomino: string;
    testCombo: string;
    spawnMicroEvent: string;
  };
  options: {
    hats: Record<HatId, string>;
    glasses: Record<GlassesId, string>;
    held: Record<HeldId, string>;
    locomotion: Record<LocomotionMode, string>;
    stickers: Record<StickerId, string>;
    combineForms: Record<CombineFormId, string>;
    emotes: Record<EmoteId, string>;
    powerUps: Record<PowerUpType, string>;
  };
  characters: Record<CharacterId, { name: string; actionName: string; tagline: string }>;
}

export const ROOM_DICTIONARY: Record<Locale, RoomTranslations> = {
  en: {
    lobby: {
      title: 'Spirit Meeting Room',
      subtitle: 'Pick a pixel spirit avatar, join any open or coded room, and hangout live.',
      tabPublic: 'Public Auto-Match',
      tabPrivate: 'Private Room Code',
      displayName: 'Display Name',
      displayNamePlaceholder: 'e.g. Alex_Pixel',
      roleLabel: 'Meeting Role',
      roles: {
        host: 'Host / Lead',
        member: 'Member',
        intern: 'Newcomer / Intern',
      },
      roomCodeLabel: 'Enter Room Code',
      roomCodePlaceholder: 'e.g. MEO-482',
      createNewRoom: 'Create Private Code',
      joinByCode: 'Join Room by Code',
      joinPublicRoom: 'Quick Join Public Room',
      activePublicRooms: 'Active Rooms in This World',
      noPublicRooms: 'No active rooms yet — joining opens a fresh public room!',
      playersOnline: 'online',
      chooseSpirit: 'Choose Your Pixel Spirit',
      categories: {
        all: 'All (12)',
        meme: 'Meme Legends',
        mythic: 'Mythic',
        animal: 'Cozy Critters',
        elemental: 'Cyber & Tech',
      },
      previewIdle: 'Idle',
      previewAction: 'Signature [E]',
      signatureMove: 'Signature',
      enterRoom: 'Enter Spirit Room',
      close: 'Cancel',
    },
    hud: {
      joinRoomBtn: 'Spirit Room',
      leaveRoom: 'Leave',
      copyCode: 'Copy Code',
      copied: 'Copied!',
      onlineLabel: 'Online',
      vibeLabel: 'Vibe',
      boopsLabel: 'Boops',
      combosLabel: 'Combos',
      chatPlaceholder: 'Say something... (try +1, Deal, Fire, RIP)',
      chatMutedHint: 'Silent Mode active — short bubble & emotes only',
      send: 'Send',
      actionKeyHint: 'Skill [E]',
      switchSpirit: 'Avatar',
      thirdPersonCam: '3rd Person',
      firstPersonCam: '1st Person',
      flyBtn: 'Fly',
      landingBtn: 'Flying ON',
      controlsHint: 'WASD Move • Space Jump / Hold 2x Fly • C Down • E Skill',
      silentBadge: 'Silent Meeting',
      roleSwapBadge: 'Role Swap ON',
      agreeZone: 'AGREE',
      disagreeZone: 'DISAGREE',
      quickVoteCounter: 'Quick Vote',
      dominoIncoming: 'Contagious emote incoming!',
      declineDomino: 'Resist (Move / Click)',
      combineInvite: 'wants to Fuse into',
      acceptCombine: 'Fuse!',
      comboBanner: {
        deal: 'MAP COMBO: DEAL LOCKED! Confetti Storm!',
        fire: 'MAP COMBO: PURE FIRE! Hype Overload!',
        rip: 'MAP COMBO: TOTAL CHAOS! Meteor Shower!',
        emote: 'MAP EMOTE COMBO! Community Sync!',
      },
      microEventClaimed: 'claimed the Micro-Event:',
    },
    docks: {
      emotes: 'Emotes',
      accessories: 'Gear',
      stickers: 'Stickers',
      scamper: 'SCAMPER',
      botLab: 'Bot Lab',
      hats: 'Hats',
      glasses: 'Glasses',
      heldItem: 'Held Prop',
      statusSign: 'Mini Status Sign',
      statusPlaceholder: 'e.g. Coding, do not disturb',
      applyStatus: 'Set',
      stickerHint: 'Drops on floor for 30s before fading away',
      locomotionTitle: 'Substitute Locomotion',
      combineTitle: 'Combine Morph',
      combineBtn: 'Invite Nearby Fuse',
      togglesTitle: 'Creative Modes',
      magnifyEmotes: 'Magnify Emotes (Mega VFX)',
      silentMode: 'Eliminate Mic (Silent Mode)',
      roleSwapMode: 'Reverse Roles (Tiny Boss / Giant Intern)',
      spatialVoteMode: 'Spatial Voting Floor (Green / Red)',
      spawnBots: '+5 Mock Bots',
      clearBots: 'Clear Bots',
      testDomino: 'Test Domino',
      testCombo: 'Test 5-Bot Combo',
      spawnMicroEvent: 'Spawn Micro-Event',
    },
    options: {
      hats: { none: 'None', party: 'Party Cone', crown: 'Gold Crown', wizard: 'Wizard Hat', tangerine: 'Tangerine' },
      glasses: { none: 'None', shades: 'Cool Shades', pixel: '8-Bit Visor' },
      held: { none: 'None', boba: 'Boba Tea', keyboard: 'Mech Keeb', sword: 'Wood Sword', pencil: 'Sketch Pencil' },
      locomotion: { walk: 'Walk', skateboard: 'Skateboard', wheelchair: 'Turbo Chair', cloud: 'Nimbus Cloud' },
      stickers: { huh: 'Huh?!', bonk: 'BONK!', chill: 'Just Chill', stonks: 'Stonks ↑', fire: 'Lit 🔥', heart10: '+10 pts' },
      combineForms: {
        'loaf-cat': 'Bread Loaf Cat',
        'knight-duck': 'Knight Duck',
        'zen-capybara': 'Zen Capybara',
        'dragon-lord': 'Mecha Dragon',
      },
      emotes: {
        question: 'Huh?',
        laugh: 'Haha',
        thumbsup: 'Nice',
        heart: 'Love',
        angry: 'Angry',
        zzz: 'Sleepy (Domino)',
        dance: 'Dance (Domino)',
        cry: 'Flood Cry',
        clap: 'Clap',
        mindblown: 'Mind Blown',
        fire: 'Lit Fire',
        coffee: 'Coffee Break',
      },
      powerUps: {
        giant: 'GIANT SIZE (20s)',
        aura: 'RADIANT AURA (20s)',
        speed: 'TURBO SPEED (20s)',
      },
    },
    characters: {
      'meo-huh': { name: 'Huh? Cat', actionName: 'Head Tilt ?', tagline: 'Confused pixel stare + spinning ?' },
      'shiba-wheelchair': { name: 'Turbo Shiba', actionName: 'Flame Wheelie', tagline: 'Pop wheelies with dual exhaust flames' },
      'vit-cam-dao': { name: 'Knife Duck', actionName: 'Peace Never', tagline: 'Chaotic blade spin + red glare' },
      'capybara-chill': { name: 'Chill Capybara', actionName: 'Onsen Zen', tagline: 'Mini wooden tub + bouncing tangerine' },
      'cheems-buff': { name: 'Swole Cheems', actionName: 'BONK Slam', tagline: 'Golden shockwave + BONK bat smash' },
      'meo-bongo': { name: 'Bongo Cat', actionName: 'Bongo Solo', tagline: 'Rapid double drum solo + pixel notes' },
      'tieu-ky-lan': { name: 'Mini Qilin', actionName: 'Star Blessing', tagline: 'Rainbow aura halo jump' },
      'tieu-thanh-long': { name: 'Azure Dragon', actionName: 'Jade Orb Glide', tagline: 'Mystic dragon pearl spin' },
      'ho-ly-chin-duoi': { name: 'Nine-Tail Fox', actionName: 'Sakura Fan', tagline: 'Blooming 9-tail sakura burst' },
      'tieu-phuong-hoang': { name: 'Mini Phoenix', actionName: 'Solar Flare', tagline: 'Ember wing flap & golden sparks' },
      'meo-than-tai': { name: 'Lucky Cat', actionName: 'Coin Shower', tagline: 'Beckoning paw + raining gold coins' },
      'robot-thu-cung': { name: 'Pixel Bot', actionName: 'Holo Scan', tagline: '8-bit visor beam + ^w^ screen' },
    },
  },
  vi: {
    lobby: {
      title: 'Phòng Họp Linh Thú',
      subtitle: 'Chọn linh thú pixel bựa hoặc thần thoại, vào phòng tự do hay nhập mã mời bạn bè.',
      tabPublic: 'Phòng Tự Do',
      tabPrivate: 'Mã Phòng Riêng',
      displayName: 'Tên Hiển Thị',
      displayNamePlaceholder: 'vd: Dũng_Meme',
      roleLabel: 'Vai Trò Phòng Họp',
      roles: {
        host: 'Host / Sếp',
        member: 'Thành Viên',
        intern: 'Mới Vào / Thực Tập',
      },
      roomCodeLabel: 'Nhập Mã Phòng',
      roomCodePlaceholder: 'vd: MEO-482',
      createNewRoom: 'Tạo Mã Phòng Mới',
      joinByCode: 'Vào Bằng Mã',
      joinPublicRoom: 'Vào Nhanh Phòng Tự Do',
      activePublicRooms: 'Phòng Đang Mở Trong Map Này',
      noPublicRooms: 'Chưa có phòng nào — bấm vào sẽ mở phòng tự do đầu tiên!',
      playersOnline: 'đang online',
      chooseSpirit: 'Chọn Linh Thú Hóa Thân',
      categories: {
        all: 'Tất cả (12)',
        meme: 'Meme Bựa',
        mythic: 'Thần Thoại',
        animal: 'Đời Thực',
        elemental: 'Công Nghệ',
      },
      previewIdle: 'Đứng yên',
      previewAction: 'Tuyệt chiêu [E]',
      signatureMove: 'Tuyệt chiêu',
      enterRoom: 'Vào Phòng Ngay',
      close: 'Đóng',
    },
    hud: {
      joinRoomBtn: 'Phòng Linh Thú',
      leaveRoom: 'Rời phòng',
      copyCode: 'Copy Mã',
      copied: 'Đã Copy!',
      onlineLabel: 'Online',
      vibeLabel: 'Độ sôi nổi',
      boopsLabel: 'Cụng đầu',
      combosLabel: 'Combo',
      chatPlaceholder: 'Nhập chat... (thử +1, Chốt, Đỉnh, Toang)',
      chatMutedHint: 'Chế độ Im Lặng đang bật — chỉ hiện bong bóng ngắn & emote',
      send: 'Gửi',
      actionKeyHint: 'Chiêu [E]',
      switchSpirit: 'Đổi thú',
      thirdPersonCam: 'Góc nhìn 3',
      firstPersonCam: 'Góc nhìn 1',
      flyBtn: 'Bay lên',
      landingBtn: 'Đang bay',
      controlsHint: 'WASD Di chuyển • Giữ/2x Space Bay • C Hạ • E Chiêu',
      silentBadge: 'Họp Không Mic',
      roleSwapBadge: 'Đảo Vai Vế ON',
      agreeZone: 'ĐỒNG Ý',
      disagreeZone: 'PHẢN ĐỐI',
      quickVoteCounter: 'Vote nhanh',
      dominoIncoming: 'Đang lây lan emote!',
      declineDomino: 'Né lây (Chạy / Bấm)',
      combineInvite: 'mời ghép hình thành',
      acceptCombine: 'Ghép ngay!',
      comboBanner: {
        deal: 'COMBO TOÀN MAP: CHỐT ĐƠN! Mưa Pháo Giấy!',
        fire: 'COMBO TOÀN MAP: QUÁ ĐỈNH! Bùng Nổ!',
        rip: 'COMBO TOÀN MAP: TOANG RỒI! Mưa Thiên Thạch!',
        emote: 'COMBO EMOTE CỘNG ĐỒNG! Đồng Lòng!',
      },
      microEventClaimed: 'vừa nhặt được Sự Kiện:',
    },
    docks: {
      emotes: 'Emote',
      accessories: 'Phụ kiện',
      stickers: 'Sticker',
      scamper: 'SCAMPER',
      botLab: 'Bot Test',
      hats: 'Mũ',
      glasses: 'Kính',
      heldItem: 'Cầm tay',
      statusSign: 'Biển Trạng Thái Mini',
      statusPlaceholder: 'vd: Đang bận code, đừng gọi',
      applyStatus: 'Gắn',
      stickerHint: 'Dán xuống sàn 30 giây rồi tự mờ biến mất',
      locomotionTitle: 'Đổi Kiểu Di Chuyển (Substitute)',
      combineTitle: 'Biến Hình Kết Hợp (Combine)',
      combineBtn: 'Mời Linh Thú Gần Ghép',
      togglesTitle: 'Chế Độ Sáng Tạo',
      magnifyEmotes: 'Phóng Đại Biểu Cảm (Modify)',
      silentMode: 'Tắt Micro Toàn Phòng (Eliminate)',
      roleSwapMode: 'Đảo Ngược Vai Vế (Reverse)',
      spatialVoteMode: 'Sàn Bình Chọn Xanh / Đỏ',
      spawnBots: '+5 Bot Giả Lập',
      clearBots: 'Xóa Hết Bot',
      testDomino: 'Test Lây Domino',
      testCombo: 'Test Combo 5 Người',
      spawnMicroEvent: 'Gọi Hộp Mù Ngay',
    },
    options: {
      hats: { none: 'Không', party: 'Mũ Tiệc', crown: 'Vương Miện', wizard: 'Mũ Phù Thủy', tangerine: 'Quả Quýt' },
      glasses: { none: 'Không', shades: 'Kính Râm', pixel: 'Kính 8-Bit' },
      held: { none: 'Không', boba: 'Trà Sữa', keyboard: 'Phím Cơ', sword: 'Kiếm Gỗ', pencil: 'Bút Chì' },
      locomotion: { walk: 'Đi bộ', skateboard: 'Ván Trượt', wheelchair: 'Xe Lăn Bô Lửa', cloud: 'Đám Mây' },
      stickers: { huh: 'Huh?!', bonk: 'BONK!', chill: 'Chill Chill', stonks: 'Tăng Tốc ↑', fire: 'Cháy 🔥', heart10: '+10 điểm' },
      combineForms: {
        'loaf-cat': 'Mèo Loaf Bánh Mì',
        'knight-duck': 'Vịt Hiệp Sĩ',
        'zen-capybara': 'Capybara Thiền Sư',
        'dragon-lord': 'Rồng Siêu Cấp',
      },
      emotes: {
        question: 'Hả?',
        laugh: 'Cười xỉu',
        thumbsup: 'Chuẩn',
        heart: 'Thả tim',
        angry: 'Quạu',
        zzz: 'Ngủ gật (Lây)',
        dance: 'Quẩy (Lây)',
        cry: 'Khóc Ngập Sàn',
        clap: 'Vỗ Tay',
        mindblown: 'Nổ Não',
        fire: 'Cháy Quá',
        coffee: 'Cà Phê Chill',
      },
      powerUps: {
        giant: 'KHỔNG LỒ HÓA (20s)',
        aura: 'HÀO QUANG RỰC SÁNG (20s)',
        speed: 'CHẠY SIÊU TỐC (20s)',
      },
    },
    characters: {
      'meo-huh': { name: 'Mèo Huh?', actionName: 'Nghiêng Đầu ?', tagline: 'Ánh mắt hoang mang + dấu ? xoay vòng' },
      'shiba-wheelchair': { name: 'Shiba Xe Lăn', actionName: 'Bốc Đầu Lửa', tagline: 'Đua xe lăn độ bô phọt lửa cam' },
      'vit-cam-dao': { name: 'Vịt Cầm Dao', actionName: 'Múa Dao', tagline: 'Peace was never an option!' },
      'capybara-chill': { name: 'Capybara Chill', actionName: 'Ngâm Bồn Quýt', tagline: 'Bình tĩnh chill chill + quýt trên đầu' },
      'cheems-buff': { name: 'Cheems Cơ Bắp', actionName: 'Đập Gậy BONK!', tagline: 'Sóng xung kích vàng & cú gõ BONK!' },
      'meo-bongo': { name: 'Mèo Bongo', actionName: 'Gõ Trống Solo', tagline: 'Vỗ trống bongo + nốt nhạc pixel bay' },
      'tieu-ky-lan': { name: 'Tiểu Kỳ Lân', actionName: 'Nhảy Hào Quang', tagline: 'Vòng sao ngũ sắc may mắn' },
      'tieu-thanh-long': { name: 'Tiểu Thanh Long', actionName: 'Lướt Ngọc Rồng', tagline: 'Ngọc xanh tỏa sáng & mây pixel' },
      'ho-ly-chin-duoi': { name: 'Hồ Ly Chín Đuôi', actionName: 'Xòe Cánh Hoa', tagline: 'Cánh hoa anh đào rơi xung quanh' },
      'tieu-phuong-hoang': { name: 'Tiểu Phượng Hoàng', actionName: 'Vỗ Cánh Lửa', tagline: 'Lông vũ lửa rực cháy' },
      'meo-than-tai': { name: 'Mèo Thần Tài', actionName: 'Mưa Tiền Vàng', tagline: 'Vẫy tay chiêu tài + xu vàng rơi' },
      'robot-thu-cung': { name: 'Robot Thú Cưng', actionName: 'Quét Hologram', tagline: 'Tia quét 8-bit & mặt ^w^' },
    },
  },
};
