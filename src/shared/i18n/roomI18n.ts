import {
  CharacterId,
  CombineFormId,
  EmoteId,
  GlassesId,
  HatId,
  HeldId,
  InteractionId,
  Locale,
  LocomotionMode,
  PlayerRole,
  PowerUpType,
  SignatureVfxType,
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
    mountsBtn: string;
    controlsHint: string;
    discoveryHint: string;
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
  discovery: {
    buttonLabel: string;
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    tabs: { characters: string; emotes: string; vfx: string; interactions: string; mounts: string };
    filters: {
      all: string;
      favorites: string;
      recent: string;
      meme: string;
      mythic: string;
      animal: string;
      elemental: string;
      solo: string;
      social: string;
      playful: string;
      zen: string;
      flight: string;
      ground: string;
    };
    previewTitle: string;
    hoverPrompt: string;
    favoriteBtn: string;
    pinBtn: string;
    pinnedLabel: string;
    applyCharacter: string;
    triggerEmote: string;
    triggerVfx: string;
    triggerAction: string;
    applyMount: string;
    mountFlightBadge: string;
    mountGroundBadge: string;
    keepOpenLabel: string;
    emptyState: string;
    wheelTitle: string;
    wheelCancel: string;
    wheelHint: string;
    quickTrayBtn: string;
    quickTrayTitle: string;
    pinnedBarTitle: string;
    dragReorderHint: string;
    unpinBtn: string;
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
  vfx: Record<SignatureVfxType, { name: string; desc: string }>;
  interactions: Record<InteractionId, { name: string; desc: string }>;
  mounts: Record<LocomotionMode, { name: string; desc: string }>;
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
        all: 'All (45)',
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
      mountsBtn: 'Mounts',
      controlsHint: 'WASD Move • Space Jump/Fly • E Skill • Hold Q Wheel • Tab Catalog',
      discoveryHint: 'Catalog [Tab]',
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
    discovery: {
      buttonLabel: 'Catalog',
      title: 'Spirit Discovery Catalog',
      subtitle: 'Instant search across characters, pixel emotes, 3D VFX & interactions',
      searchPlaceholder: 'Search EN / VI (e.g. pepe, boba, bonk, bay, thiền)...',
      tabs: {
        characters: 'Spirits',
        emotes: 'Emotes',
        vfx: '3D VFX',
        interactions: 'Actions',
        mounts: 'Mounts',
      },
      filters: {
        all: 'All',
        favorites: 'Favorites',
        recent: 'Recent',
        meme: 'Meme',
        mythic: 'Mythic',
        animal: 'Critters',
        elemental: 'Tech',
        solo: 'Solo',
        social: 'Social',
        playful: 'Playful',
        zen: 'Zen',
        flight: 'Flight',
        ground: 'Ground',
      },
      previewTitle: 'Live Pixel Preview',
      hoverPrompt: 'Hover or focus an item to inspect live frames',
      favoriteBtn: 'Favorite',
      pinBtn: 'Pin to Q',
      pinnedLabel: 'Pinned',
      applyCharacter: 'Equip Spirit',
      triggerEmote: 'Send Emote',
      triggerVfx: 'Cast 3D VFX',
      triggerAction: 'Perform Action',
      applyMount: 'Equip Mount',
      mountFlightBadge: 'Flight',
      mountGroundBadge: 'Turbo',
      keepOpenLabel: 'Keep open',
      emptyState: 'No matching items found. Try another keyword or clear filters.',
      wheelTitle: 'Quick Wheel',
      wheelCancel: 'Center = Cancel',
      wheelHint: 'Move mouse or press 1–8, release Q to trigger',
      quickTrayBtn: 'Quick VFX & Actions [G]',
      quickTrayTitle: 'Quick VFX & Actions',
      pinnedBarTitle: 'Pinned Slots (1–6 Dock • 1–8 Wheel)',
      dragReorderHint: 'Drag icons like phone apps to reorder',
      unpinBtn: 'Unpin slot',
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
      locomotion: {
        walk: 'Walk',
        skateboard: 'Skateboard',
        wheelchair: 'Turbo Chair',
        cloud: 'Nimbus Cloud',
        superman: 'Superman Carry',
        'rocket-wheelchair': 'Rocket Wheelchair',
        'ufo-abduct': 'UFO Abduction',
        'plastic-chair': 'Storm Plastic Chair',
        'flying-slipper': 'Turbo Sandal',
        'toilet-jet': 'Toilet Jetpack',
        'shopping-cart': 'Drift Cart',
        'rainbow-nyan': 'Rainbow Jet',
      },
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
        bonk: 'BONK!',
        stonks: 'Stonks Up',
        sparkle: 'Sparkle',
        skull: 'Skull Ded',
        boba: 'Boba Sip',
        gg: 'GG Well Played',
        rip: 'R.I.P.',
        rocket: 'To The Moon',
        music: 'Vibe Tune',
        popcorn: 'Popcorn Time',
        trophy: 'Champion Cup',
        crown: 'Royal Crown',
        rainbow: 'Rainbow Arc',
        pizza: 'Pizza Slice',
        shades: 'Deal With It',
        ghost: 'Boo Ghost',
        bulb: 'Eureka Idea',
        confetti: 'Party Popper',
        disco: 'Pedro Disco',
        salad: 'Salad Nope',
        hippo: 'Moo Chomp',
        fine_mug: 'This Is Fine',
        spin: 'Spin Loop',
        sad_like: "I'm Fine 👍",
        uiia: 'UIIA Spin',
        side_eye: 'Side Eye',
        axolotl: 'Axolotl Blush',
        honk: 'HONK Bell!',
        corgi: 'Corgi Wiggle',
        cow_dance: 'Polish Cow Disco',
        scream_aaa: 'Scream AAAA!',
        panda_boo: 'Red Panda Boo!',
        synth_keys: 'Synth Keys',
      },
      powerUps: {
        giant: 'GIANT SIZE (20s)',
        aura: 'RADIANT AURA (20s)',
        speed: 'TURBO SPEED (20s)',
      },
    },
    vfx: {
      question: { name: 'Mystery ? Burst', desc: 'Floating golden question marks' },
      fire_wheelie: { name: 'Turbo Exhaust', desc: 'Dual fiery wheelie sparks & ring' },
      knife_rage: { name: 'Blade Flurry', desc: 'Spinning red-silver pixel slashes' },
      tangerine_onsen: { name: 'Onsen Mist', desc: 'Soothing mist droplets & blue ripple' },
      bonk_wave: { name: 'BONK Shockwave', desc: 'Golden impact ring & flying stars' },
      bongo_notes: { name: 'Bongo Melody', desc: 'Bouncing colorful pixel music notes' },
      rainbow_stars: { name: 'Qilin Prism', desc: 'Six-color lucky star fountain' },
      dragon_orb: { name: 'Jade Dragon Orb', desc: 'Orbiting azure & gold spirit pearls' },
      sakura_tails: { name: 'Sakura Petals', desc: 'Drifting pink blossom swirl' },
      phoenix_flame: { name: 'Solar Phoenix', desc: 'Rising ember ring & flame plumes' },
      gold_coins: { name: 'Fortune Coins', desc: 'Spinning gold coin shower' },
      holo_scan: { name: 'Holo Matrix', desc: 'Dual neon cyan-violet scan rings' },
      sadge_rain: { name: 'Sadge Drizzle', desc: 'Personal raincloud drops & puddle ring' },
      doge_wow_burst: { name: 'Such WOW', desc: 'Radiant golden comic star burst' },
      nyan_rainbow_trail: { name: 'Nyan Prism', desc: 'Six-band rainbow pixel trail' },
      banana_tear_splash: { name: 'Banana Splash', desc: 'Twin tear fountains & peel sparks' },
      void_ember_vortex: { name: 'Shadow Vortex', desc: 'Spiraling violet-cyan dragon embers' },
      popcat_bubbles: { name: 'Pop Pop Bubbles', desc: 'Cheerful coral-pink pop bubbles & stars' },
      tea_steam_chill: { name: 'Cozy Tea Steam', desc: 'Warm rising ceramic tea aroma wisps' },
      bamboo_leaves: { name: 'Bamboo Breeze', desc: 'Fluttering emerald bamboo leaves' },
      jade_lotus_ripple: { name: 'Sacred Jade Ripple', desc: 'Golden-emerald Hoan Kiem water rings' },
      ecto_spirit_wisps: { name: 'Ecto Spirit Wisps', desc: 'Orbiting cyan-violet ghost wisps' },
      hamster_violin_notes: { name: 'Tiny Violin', desc: 'Melancholic pastel violin notes & tears' },
      frost_ice_shards: { name: 'Frost Dab Shards', desc: 'Crisp icy cyan pixel shards & flash' },
      ocean_bubble_pop: { name: 'Ocean Bubbles', desc: 'Buoyant coral & aqua sea bubbles' },
      thunder_tiger_claw: { name: 'White Tiger Bolt', desc: 'Electric cyan claw slashes & lightning' },
      deal_shades_flash: { name: 'Deal With It Flash', desc: 'Cool monochrome-cyan star glints' },
      heart_blush_burst: { name: 'Sweet Heart Blush', desc: 'Warm floating rose pixel hearts' },
      moon_crescent_glow: { name: 'Lunar Crescent', desc: 'Radiant silver-gold moonbeam sparkles' },
      forest_firefly_swirl: { name: 'Forest Fireflies', desc: 'Drifting emerald leaves & gold fireflies' },
      pedro_disco_spin: { name: 'Pedro Disco Orbit', desc: 'Neon magenta-cyan disco star vortex' },
      moo_deng_splash: { name: 'Moo Deng Splash', desc: 'Bouncy aqua & pink water chomp burst' },
      fine_fire_ring: { name: 'Fine Fire Circle', desc: 'Cozy ember flame ring with calm coffee steam' },
      salad_nope_wave: { name: 'Salad Nope Scatter', desc: 'Crisp emerald leaf push shockwave' },
      maxwell_synth_spin: { name: 'Maxwell Synth Loop', desc: 'Violet-cyan spinning music note aura' },
      sad_thumbs_spark: { name: 'Tearful Thumbs-Up', desc: 'Cyan teardrops paired with gold thumbs-up stars' },
      uiia_vortex: { name: 'UIIA Turbo Vortex', desc: 'High-speed cyan-magenta spinning meme cyclone' },
      laser_glare: { name: 'Bombastic Glare', desc: 'Fiery crimson side-eye glint slashes' },
      pink_gill_bubbles: { name: 'Axolotl Bubbles', desc: 'Pastel rose hearts & soothing aqua bubbles' },
      golden_honk_bell: { name: 'Golden Bell HONK!', desc: 'Ringing brass chimes & chaotic feather sparks' },
      corgi_heart_shake: { name: 'Corgi Heart Wiggle', desc: 'Peach-gold ring & bouncy rose pixel hearts' },
      cow_disco_moo: { name: 'Polish Cow Disco', desc: 'Magenta-cyan disco rings & orbiting music notes' },
      marmot_sonic_scream: { name: 'Marmot Sonic Scream', desc: 'Triple amber shockwaves & loud acoustic rays' },
      red_panda_pounce: { name: 'Red Panda Threat', desc: 'Russet claw pounce arcs & overhead gold stars' },
      keyboard_synth_wave: { name: 'Synth Equalizer', desc: 'Electric cyan & violet rainbow equalizer bars' },
    },
    interactions: {
      'wave-hi': { name: 'Wave Hi', desc: 'Friendly wave & greet nearby spirits' },
      'spin-twirl': { name: '360 Twirl', desc: 'Playful pixel spin with sakura burst' },
      'backflip': { name: 'Backflip', desc: 'Acrobatic leap flip & WOW burst' },
      'sit-chill': { name: 'Sit & Chill', desc: 'Cozy crouch & coffee break aura' },
      'high-five': { name: 'High Five!', desc: 'Pair up with nearest spirit for +Vibe' },
      'group-cheer': { name: 'Group Cheer', desc: 'Hype all nearby teammates together' },
      'bonk-tap': { name: 'Playful Bonk', desc: 'Gentle bonk nudge + BONK emote' },
      'tea-toast': { name: 'Boba Toast', desc: 'Cheers nearby spirits with boba tea' },
      'zen-meditate': { name: 'Zen Levitate', desc: 'Float calmly in lotus meditation' },
      'confetti-pop': { name: 'Confetti Pop', desc: 'Party rainbow pop for everyone near' },
      'rock-out': { name: 'Jam & Rock', desc: 'Sync upbeat music vibes with teammates' },
      'gg-salute': { name: 'GG Salute', desc: 'Victory GG cheer for everyone nearby' },
      'ghost-boo': { name: 'Playful Boo!', desc: 'Spook nearest spirit with ghost wisps' },
      'tea-zen': { name: 'Tea Sip Zen', desc: 'Peaceful tea break with rising steam' },
      'rocket-launch': { name: 'Rocket Boost', desc: 'Blast skyward in a fiery rocket leap' },
      'dab-pose': { name: 'Frost Dab', desc: 'Strike a snappy cool dab with ice sparks' },
      'pizza-party': { name: 'Pizza Party', desc: 'Share hot pixel pizza with nearby friends' },
      'violin-cry': { name: 'Tiny Violin', desc: 'Play dramatic tiny violin solo' },
      'crown-bow': { name: 'Royal Salute', desc: 'Crown salute spreading rainbow blessings' },
      'ocean-float': { name: 'Ocean Float', desc: 'Drift weightlessly in soothing sea bubbles' },
      'deal-shades': { name: 'Deal With It', desc: 'Drop cool pixel shades with swagger flash' },
      'eureka-idea': { name: 'Eureka Moment!', desc: 'Lightbulb spark + celebratory hop' },
      'moon-gaze': { name: 'Moonlight Gaze', desc: 'Levitate softly under lunar starlight' },
      'party-popper': { name: 'Party Popper', desc: 'Blast festive confetti with nearby friends' },
      'forest-nap': { name: 'Forest Nap', desc: 'Cozy crouch surrounded by glowing fireflies' },
      'fist-bump': { name: 'Fist Bump!', desc: 'Bump fists with nearest teammate for +Vibe' },
      'star-wish': { name: 'Starlight Wish', desc: 'Float dreamily wishing on rainbow stars' },
      'coffee-break': { name: 'Coffee Break', desc: 'Share a warm coffee break with nearby team' },
      'victory-jump': { name: 'Victory Leap!', desc: 'Triumphant trophy jump with coin shower' },
      'bongo-jam': { name: 'Bongo Jam', desc: 'Start a rhythmic bongo jam with nearby crew' },
      'pedro-spin': { name: 'Pedro Disco Spin', desc: 'Lead a chaotic disco spin dance with nearby spirits' },
      'moo-chomp': { name: 'Moo Chomp Splash', desc: 'Bouncy joyful hippo chomp with splash burst' },
      'this-is-fine': { name: 'This Is Fine', desc: 'Sip coffee calmly inside an ember ring' },
      'salad-nope': { name: 'Salad Nope!', desc: 'Politely shove the salad away in dramatic style' },
      'maxwell-loop': { name: 'Maxwell Loop', desc: 'Spin endlessly as a tuxedo loaf cat' },
      'im-fine-like': { name: "I'm Fine 👍", desc: 'Tearfully give a brave golden thumbs-up' },
      'uiia-spin': { name: 'UIIA Turbo Spin', desc: 'Trigger an unstoppable spinning meme cyclone' },
      'side-eye': { name: 'Bombastic Side-Eye', desc: 'Flash a sharp comic side-eye glare at teammates' },
      'aqua-blush': { name: 'Axolotl Chill', desc: 'Float gently surrounded by rosy water bubbles' },
      'goose-honk': { name: 'HONK Chaos!', desc: 'Ring the golden bell & scatter HONK shockwaves' },
      'corgi-shake': { name: 'Corgi Wiggle Dance', desc: 'Do a joyful butt wiggle with nearby friends' },
      'cow-boogie': { name: 'Polish Cow Boogie', desc: 'Turn up the disco groove for everyone nearby' },
      'marmot-scream': { name: 'Mountain Scream!', desc: 'Blast a dramatic AAAHH shockwave into the sky' },
      'red-panda-boo': { name: 'Tiny Threat Pose', desc: 'Raise both paws high & playfully startle a friend' },
      'keyboard-jam': { name: 'Keyboard Synth Jam', desc: 'Mash retro synth keys to summon a musical jam' },
    },
    mounts: {
      walk: { name: 'Classic Walk', desc: 'Crisp grounded paws & chill stroll pace' },
      skateboard: { name: 'Neon Skateboard', desc: 'Kickflip speed boost with cyan wheel sparks' },
      wheelchair: { name: 'Turbo Flame Chair', desc: 'Spoked wheelchair with roaring twin exhaust flames' },
      cloud: { name: 'Nimbus Cloud', desc: 'Auto-levitating fluffy cloud leaving star trails' },
      superman: { name: 'Superman Carry', desc: 'Ride piggyback on a cape-billowing hero at supersonic speed!' },
      'rocket-wheelchair': { name: 'Rocket Wheelchair', desc: 'Twin NASA boosters strapped to a wheelchair — extreme wheelie flight!' },
      'ufo-abduct': { name: 'UFO Abduction Beam', desc: 'Float inside a glowing lime tractor beam beneath a retro saucer' },
      'plastic-chair': { name: 'Storm Plastic Chair', desc: 'Unmovable monoblock plastic throne levitating on pure motivation lightning' },
      'flying-slipper': { name: 'Turbo Honeycomb Sandal', desc: 'Surf the skies on a legendary aerodynamic foam sandal' },
      'toilet-jet': { name: 'Hydro Toilet Jetpack', desc: 'Porcelain throne powered by pressurized cyan splash propulsion!' },
      'shopping-cart': { name: 'Drift Shopping Cart', desc: 'Supermarket basket drifting sideways with chaotic caster sparks' },
      'rainbow-nyan': { name: 'Rainbow Pastry Jet', desc: '6-band neon rainbow exhaust + twinkling star confetti trail' },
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
      'pepe-sadge': { name: 'Sadge Pepe', actionName: 'Raincloud Sigh', tagline: 'Cozy frog in blue hoodie + gentle rain' },
      'doge-classic': { name: 'Classic Doge', actionName: 'Much WOW', tagline: 'Iconic side-eye glance + gold sparkles' },
      'nyan-pop': { name: 'Nyan Pastry', actionName: 'Rainbow Dash', tagline: 'Sprinkle pastry cat + 6-band rainbow' },
      'meo-khoc-chuoi': { name: 'Banana Cat', actionName: 'Tear Fountain', tagline: 'Kitten in banana peel + comic tears' },
      'hac-long-nhi': { name: 'Shadow Wyrm', actionName: 'Void Ember', tagline: 'Violet-horned chibi dragon + dark flame' },
      'meo-popcat': { name: 'Pop Cat', actionName: 'Wide O Pop!', tagline: 'Iconic wide-mouth pop + pastel bubbles' },
      'ech-uong-tra': { name: 'Tea Frog', actionName: 'Sip Tea', tagline: 'Cozy frog sipping warm tea peacefully' },
      'gau-truc-tre': { name: 'Bamboo Panda', actionName: 'Bamboo Crunch', tagline: 'Chubby panda munching fresh bamboo' },
      'kim-quy-than': { name: 'Golden Turtle', actionName: 'Jade Blessing', tagline: 'Sacred golden shell + emerald water rings' },
      'meo-bong-ma': { name: 'Spirit Cat', actionName: 'Ecto Float', tagline: 'Pastel ghost kitty with glowing star eyes' },
      'chuot-hamster-khoc': { name: 'Sad Hamster', actionName: 'Tiny Violin', tagline: 'Pleading watery eyes + tiny pink bow' },
      'canh-cut-dab': { name: 'Dab Penguin', actionName: 'Frost Dab', tagline: 'Cozy scarf penguin hitting a frosty dab' },
      'bach-tuoc-vui': { name: 'Dumbo Octo', actionName: 'Bubble Wiggle', tagline: 'Squishy coral octopus with floppy fins' },
      'bach-ho-than': { name: 'White Tiger', actionName: 'Thunder Claw', tagline: 'Sacred white guardian with ice-blue stripes' },
      'ech-pepe-deal': { name: 'Swagger Pepe', actionName: 'Deal With It', tagline: 'Emerald frog in pixel shades & gold chain' },
      'cho-shiba-hat': { name: 'Berry Shiba', actionName: 'Heart Kiss', tagline: 'Cozy shiba wearing a pink strawberry hat' },
      'tho-ngoc-trang': { name: 'Jade Rabbit', actionName: 'Lunar Blessing', tagline: 'Moonlight bunny with glowing crescent halo' },
      'tinh-linh-cay': { name: 'Leaf Sprite', actionName: 'Firefly Dance', tagline: 'Woodland mask spirit summoning fireflies' },
      'gau-meo-pedro': { name: 'Pedro Raccoon', actionName: 'Disco Spin', tagline: 'Viral disco raccoon spinning in neon glow' },
      'ha-ma-moo-deng': { name: 'Moo Deng', actionName: 'Aqua Chomp', tagline: 'Glossy baby pygmy hippo chomping droplets' },
      'cho-this-is-fine': { name: 'This Is Fine Dog', actionName: 'Calm Sip', tagline: 'Bowler-hat dog sipping coffee amidst flames' },
      'meo-an-rau': { name: 'Smudge Salad Cat', actionName: 'Salad Nope!', tagline: 'Offended white kitty vs leafy salad plate' },
      'meo-xoay-maxwell': { name: 'Maxwell Cat', actionName: 'Loaf Loop', tagline: 'Tuxedo cat spinning endlessly to synth beats' },
      'meo-khoc-like': { name: 'Crying Thumbs Cat', actionName: "I'm Fine 👍", tagline: 'Watery cyan eyes + brave golden thumbs-up' },
      'meo-xoay-uiia': { name: 'UIIA Tabby', actionName: 'U-I-I-A Cyclone', tagline: 'Tabby spinning into neon rainbow blur' },
      'cho-liec-mat': { name: 'Side-Eye Dog', actionName: 'Sharp Glare', tagline: 'Bombastic side-eye stare + crimson sparks' },
      'ky-giong-hong': { name: 'Pink Axolotl', actionName: 'Bubble Gill', tagline: 'Soft sakura water dragon blowing sea bubbles' },
      'ngong-troll': { name: 'Untitled Goose', actionName: 'Bell HONK!', tagline: 'Chaotic white goose stealing the gold bell' },
      'corgi-lac-mong': { name: 'Wiggle Corgi', actionName: 'Butt Shake', tagline: 'Plump caramel loaf wagging fluffy hearts' },
      'bo-sua-nhay': { name: 'Polish Cow', actionName: 'Disco Moo', tagline: 'Grooving spotted cow vibing in neon beats' },
      'soc-het-to': { name: 'Screaming Marmot', actionName: 'AAAAHH!!', tagline: 'Dramatic alpine marmot unleashing sonic yells' },
      'gau-truc-do': { name: 'Threat Red Panda', actionName: 'Tiny Rawr!', tagline: 'Paws high in the cutest intimidating stance ever' },
      'meo-ban-phim': { name: 'Keyboard Cat', actionName: 'Synth Solo', tagline: 'Sky-blue shirt tabby jamming retro piano keys' },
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
        all: 'Tất cả (45)',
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
      mountsBtn: 'Đồ Cưỡi',
      controlsHint: 'WASD Di chuyển • Space Nhảy/Bay • E Chiêu • Giữ Q Vòng xoay • Tab Kho đồ',
      discoveryHint: 'Kho đồ [Tab]',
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
    discovery: {
      buttonLabel: 'Kho đồ',
      title: 'Kho Khám Phá Linh Thú',
      subtitle: 'Tìm kiếm tức thì nhân vật, biểu cảm pixel, VFX 3D & tương tác',
      searchPlaceholder: 'Tìm EN / VI (vd: pepe, trà sữa, bonk, vẫy tay, thiền)...',
      tabs: {
        characters: 'Linh Thú',
        emotes: 'Biểu Cảm',
        vfx: 'VFX 3D',
        interactions: 'Tương Tác',
        mounts: 'Đồ Cưỡi',
      },
      filters: {
        all: 'Tất cả',
        favorites: 'Yêu thích',
        recent: 'Gần đây',
        meme: 'Meme',
        mythic: 'Thần thoại',
        animal: 'Đời thực',
        elemental: 'Công nghệ',
        solo: 'Cá nhân',
        social: 'Cộng đồng',
        playful: 'Vui nhộn',
        zen: 'Thư giãn',
        flight: 'Bay lượn',
        ground: 'Mặt đất',
      },
      previewTitle: 'Xem Trước Pixel Trực Tiếp',
      hoverPrompt: 'Rê chuột vào mục bất kỳ để xem chuyển động trực tiếp',
      favoriteBtn: 'Yêu thích',
      pinBtn: 'Ghim vào Q',
      pinnedLabel: 'Đã ghim',
      applyCharacter: 'Hóa Thân Ngay',
      triggerEmote: 'Thả Biểu Cảm',
      triggerVfx: 'Kích Hoạt VFX',
      triggerAction: 'Thực Hiện',
      applyMount: 'Cưỡi Ngay',
      mountFlightBadge: 'Bay',
      mountGroundBadge: 'Đua Turbo',
      keepOpenLabel: 'Giữ mở bảng',
      emptyState: 'Không tìm thấy mục nào phù hợp. Thử từ khóa khác nhé.',
      wheelTitle: 'Vòng Xoay Nhanh',
      wheelCancel: 'Tâm = Hủy',
      wheelHint: 'Rê chuột hoặc bấm 1–8, thả Q để kích hoạt',
      quickTrayBtn: 'Bảng VFX & Tương Tác Nhanh [G]',
      quickTrayTitle: 'VFX & Tương Tác Nhanh',
      pinnedBarTitle: 'Ô Ghim Nhanh (1–6 Thanh • 1–8 Vòng Q)',
      dragReorderHint: 'Kéo thả như icon điện thoại để đổi vị trí',
      unpinBtn: 'Bỏ ghim',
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
      locomotion: {
        walk: 'Đi bộ',
        skateboard: 'Ván Trượt',
        wheelchair: 'Xe Lăn Bô Lửa',
        cloud: 'Đám Mây',
        superman: 'Cưỡi Superman',
        'rocket-wheelchair': 'Xe Lăn Tên Lửa',
        'ufo-abduct': 'Đĩa Bay Bắt Cóc',
        'plastic-chair': 'Ghế Nhựa Thần',
        'flying-slipper': 'Dép Tổ Ong Bay',
        'toilet-jet': 'Bồn Cầu Phản Lực',
        'shopping-cart': 'Xe Đẩy Siêu Thị',
        'rainbow-nyan': 'Cầu Vồng Phản Lực',
      },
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
        bonk: 'BONK!',
        stonks: 'Tăng Mạnh',
        sparkle: 'Lấp Lánh',
        skull: 'Xỉu Ngang',
        boba: 'Trà Sữa',
        gg: 'GG Quá Đỉnh',
        rip: 'Toang Rồi',
        rocket: 'Phóng Tên Lửa',
        music: 'Nhạc Quẩy',
        popcorn: 'Ăn Bỏng Ngô',
        trophy: 'Cúp Vô Địch',
        crown: 'Vương Miện Vàng',
        rainbow: 'Cầu Vồng Rực Rỡ',
        pizza: 'Miếng Pizza',
        shades: 'Kính Ngầu Đét',
        ghost: 'Ma Cute',
        bulb: 'Nảy Ý Tưởng!',
        confetti: 'Pháo Bông Tiệc',
        disco: 'Quẩy Disco Pedro',
        salad: 'Chê Salad!',
        hippo: 'Moo Deng Cắn',
        fine_mug: 'Tôi Vẫn Ổn',
        spin: 'Xoay Vòng Vô Tận',
        sad_like: 'Khóc Nhưng Vẫn Like 👍',
        uiia: 'Xoay U-I-I-A',
        side_eye: 'Liếc Xéo Gắt',
        axolotl: 'Kỳ Giông Thả Tim',
        honk: 'Kêu HONK Rung Chuông!',
        corgi: 'Corgi Lắc Mông',
        cow_dance: 'Bò Sữa Quẩy Disco',
        scream_aaa: 'Sóc Hét AAAAH!',
        panda_boo: 'Gấu Đỏ Dọa Hù!',
        synth_keys: 'Phím Đàn Mèo',
      },
      powerUps: {
        giant: 'KHỔNG LỒ HÓA (20s)',
        aura: 'HÀO QUANG RỰC SÁNG (20s)',
        speed: 'CHẠY SIÊU TỐC (20s)',
      },
    },
    vfx: {
      question: { name: 'Bùng Nổ Dấu ?', desc: 'Dấu hỏi vàng xoay quanh đầu' },
      fire_wheelie: { name: 'Bô Lửa Siêu Tốc', desc: 'Tia lửa kép & vòng xung kích cam' },
      knife_rage: { name: 'Vũ Điệu Kiếm', desc: 'Vệt chém bạc đỏ tung tóe' },
      tangerine_onsen: { name: 'Hơi Nước Onsen', desc: 'Giọt sương thư giãn & gợn sóng xanh' },
      bonk_wave: { name: 'Sóng Xung Kích BONK', desc: 'Vòng chấn động vàng & sao bay' },
      bongo_notes: { name: 'Giai Điệu Bongo', desc: 'Nốt nhạc pixel 4 màu nảy lên' },
      rainbow_stars: { name: 'Sao Ngũ Sắc', desc: 'Suối sao cầu vồng may mắn' },
      dragon_orb: { name: 'Ngọc Thanh Long', desc: 'Ngọc rồng xanh vàng xoay tròn' },
      sakura_tails: { name: 'Cánh Hoa Anh Đào', desc: 'Mưa cánh hoa hồng xoay nhẹ' },
      phoenix_flame: { name: 'Lửa Phượng Hoàng', desc: 'Cánh lửa bốc lên & vòng rực sáng' },
      gold_coins: { name: 'Mưa Tiền Vàng', desc: 'Đồng xu vàng rơi rào rào' },
      holo_scan: { name: 'Quét Hologram', desc: 'Vòng quét 8-bit xanh tím kép' },
      sadge_rain: { name: 'Mưa Buồn Sadge', desc: 'Giọt mưa xanh rớt & gợn nước nhỏ' },
      doge_wow_burst: { name: 'Hào Quang WOW', desc: 'Bùng nổ sao vàng meme huyền thoại' },
      nyan_rainbow_trail: { name: 'Dải Cầu Vồng Nyan', desc: '6 dải màu cầu vồng bay phía sau' },
      banana_tear_splash: { name: 'Thác Nước Chuối', desc: 'Hai dòng lệ phun trào & tia vàng' },
      void_ember_vortex: { name: 'Xoáy Lửa Hắc Long', desc: 'Lửa tím-cyan xoáy quanh linh thú' },
      popcat_bubbles: { name: 'Bong Bóng Pop!', desc: 'Bọt hồng vàng bật ra theo nhịp miệng O' },
      tea_steam_chill: { name: 'Hơi Trà Ấm Áp', desc: 'Làn khói trà xanh dịu nhẹ bay lên' },
      bamboo_leaves: { name: 'Gió Lá Trúc', desc: 'Lá trúc xanh mơn mởn bay lượn quanh' },
      jade_lotus_ripple: { name: 'Sóng Ngọc Kim Quy', desc: 'Vòng nước ngọc bích & ánh vàng linh thiêng' },
      ecto_spirit_wisps: { name: 'Đom Đóm Linh Hồn', desc: 'Tia linh khí xanh tím bay vòng quanh' },
      hamster_violin_notes: { name: 'Violin Tí Hon', desc: 'Nốt nhạc buồn & giọt lệ đáng thương' },
      frost_ice_shards: { name: 'Băng Giá Dab', desc: 'Mảnh băng xanh sắc nét & tia sáng lạnh' },
      ocean_bubble_pop: { name: 'Bong Bóng Biển', desc: 'Bọt nước đại dương hồng xanh bồng bềnh' },
      thunder_tiger_claw: { name: 'Lôi Trảo Bạch Hổ', desc: 'Vệt vuốt sấm sét xanh trắng uy nghiêm' },
      deal_shades_flash: { name: 'Ánh Chớp Deal', desc: 'Tia sao xanh trắng ngầu lòi cực chất' },
      heart_blush_burst: { name: 'Mưa Tim Hồng', desc: 'Những trái tim pixel hồng bay lên ấm áp' },
      moon_crescent_glow: { name: 'Ánh Trăng Ngọc', desc: 'Hào quang trăng rằm vàng bạc lung linh' },
      forest_firefly_swirl: { name: 'Đom Đóm Rừng Xanh', desc: 'Đom đóm vàng & lá xanh xoáy nhẹ trong đêm' },
      pedro_disco_spin: { name: 'Vòng Xoáy Disco Pedro', desc: 'Vòng sao neon hồng-cyan xoay cuồng nhiệt' },
      moo_deng_splash: { name: 'Tia Nước Moo Deng', desc: 'Bọt nước hồng xanh bắn tung tóe' },
      fine_fire_ring: { name: 'Vòng Lửa Bình Thản', desc: 'Lửa cam cháy rực quanh tách cà phê khói ấm' },
      salad_nope_wave: { name: 'Sóng Đẩy Đĩa Rau', desc: 'Làn sóng lá xanh hất phăng đĩa salad' },
      maxwell_synth_spin: { name: 'Vòng Xoay Maxwell', desc: 'Nốt nhạc tím cyan xoay tròn bất tận' },
      sad_thumbs_spark: { name: 'Giơ Like Đẫm Lệ', desc: 'Giọt lệ xanh rớt xen lẫn tia sao vàng 👍' },
      uiia_vortex: { name: 'Cơn Lốc U-I-I-A', desc: 'Lốc xoáy cầu vồng xanh tím quay cuồng' },
      laser_glare: { name: 'Tia Nhìn Liếc Xéo', desc: 'Tia chớp đỏ cam quét ngang đầy sát khí' },
      pink_gill_bubbles: { name: 'Bong Bóng Kỳ Giông', desc: 'Tim hồng nhạt & bọt nước dịu êm bay lên' },
      golden_honk_bell: { name: 'Chuông Vàng HONK!', desc: 'Sóng âm chuông vàng & tia lửa quậy phá' },
      corgi_heart_shake: { name: 'Tim Hồng Corgi', desc: 'Vòng cam đào & tim hồng bật nảy vui nhộn' },
      cow_disco_moo: { name: 'Disco Bò Sữa', desc: 'Vòng neon hồng-xanh & nốt nhạc xoay quanh' },
      marmot_sonic_scream: { name: 'Sóng Âm Hét To', desc: '3 vòng chấn động hổ phách & tia sóng âm cực gắt' },
      red_panda_pounce: { name: 'Dáng Hù Gấu Đỏ', desc: 'Vệt vuốt cam đỏ & chùm sao vàng dọa yêu' },
      keyboard_synth_wave: { name: 'Sóng Đàn Mèo Béo', desc: 'Cột sóng nhạc cầu vồng xanh tím nhấp nháy' },
    },
    interactions: {
      'wave-hi': { name: 'Vẫy Tay Chào', desc: 'Vẫy tay thân thiện với bạn quanh đây' },
      'spin-twirl': { name: 'Xoay 360°', desc: 'Xoay vòng vui nhộn kèm hoa đào' },
      'backflip': { name: 'Nhào Lộn Ngược', desc: 'Bật nhảy nhào lộn & tia sao WOW' },
      'sit-chill': { name: 'Ngồi Chill', desc: 'Ngồi thư giãn uống cà phê' },
      'high-five': { name: 'Đập Tay!', desc: 'Đập tay người gần nhất để tăng +Vibe' },
      'group-cheer': { name: 'Hò Reo Nhóm', desc: 'Khuấy động toàn bộ người xung quanh' },
      'bonk-tap': { name: 'Gõ BONK Nhẹ', desc: 'Đẩy nhẹ vui nhộn & gắn emote BONK' },
      'tea-toast': { name: 'Cụng Trà Sữa', desc: 'Mời cả nhóm xung quanh nâng ly trà sữa' },
      'zen-meditate': { name: 'Thiền Bay Bổng', desc: 'Lơ lửng tĩnh tâm tỏa hào quang ngọc' },
      'confetti-pop': { name: 'Bắn Pháo Giấy', desc: 'Bung lụa cầu vồng mừng đồng đội' },
      'rock-out': { name: 'Quẩy Nhạc Sôi Động', desc: 'Lắc lư bắt nhịp cùng mọi người quanh đây' },
      'gg-salute': { name: 'Chào Chiến Thắng GG', desc: 'Chúc mừng GG rải xu vàng cho cả nhóm' },
      'ghost-boo': { name: 'Hù Nhẹ "Bù!"', desc: 'Hù vui linh thú gần nhất bằng làn khói ma' },
      'tea-zen': { name: 'Thưởng Trà Tĩnh Tâm', desc: 'Ngồi nhâm nhi tách trà ấm tỏa khói' },
      'rocket-launch': { name: 'Phóng Tên Lửa', desc: 'Bật nhảy vút cao kèm tia lửa rực rỡ' },
      'dab-pose': { name: 'Tạo Dáng Dab Băng', desc: 'Vung tay dab cực ngầu kèm tia băng giá' },
      'pizza-party': { name: 'Tiệc Pizza Nhóm', desc: 'Mời cả nhóm quanh đây ăn pizza nóng hổi' },
      'violin-cry': { name: 'Kéo Violin Tí Hon', desc: 'Diễn xuất kéo đàn sầu bi hài hước' },
      'crown-bow': { name: 'Chào Hoàng Gia', desc: 'Nghiêng mình ban phước cầu vồng may mắn' },
      'ocean-float': { name: 'Trôi Bồng Bềnh', desc: 'Thả mình lơ lửng giữa bong bóng biển' },
      'deal-shades': { name: 'Đeo Kính Ngầu Đét', desc: 'Thả dáng chất chơi kèm ánh chớp Deal With It' },
      'eureka-idea': { name: 'Bóng Đèn Ý Tưởng', desc: 'Bật sáng bóng đèn khi vừa nghĩ ra kèo hay' },
      'moon-gaze': { name: 'Ngắm Trăng Thiền', desc: 'Lơ lửng dịu êm dưới ánh trăng ngọc' },
      'party-popper': { name: 'Nổ Pháo Hoa Tiệc', desc: 'Tung pháo bông rực rỡ cùng cả nhóm gần đây' },
      'forest-nap': { name: 'Ngủ Rừng Đom Đóm', desc: 'Ngồi thiu thiu giữa đàn đom đóm phát sáng' },
      'fist-bump': { name: 'Cụng Tay!', desc: 'Cụng nắm đấm với đồng đội gần nhất để tăng +Vibe' },
      'star-wish': { name: 'Ước Nguyện Sao Băng', desc: 'Lơ lửng mơ màng giữa muôn vì sao ngũ sắc' },
      'coffee-break': { name: 'Nghỉ Uống Cà Phê', desc: 'Mời cả nhóm quanh đây giải lao cà phê ấm áp' },
      'victory-jump': { name: 'Nhảy Mừng Vô Địch!', desc: 'Bật nhảy ăn mừng kèm cúp vàng & mưa xu' },
      'bongo-jam': { name: 'Hòa Tấu Trống Bongo', desc: 'Gõ trống bắt nhịp sôi động cùng cả nhóm gần đây' },
      'pedro-spin': { name: 'Xoay Disco Pedro', desc: 'Quẩy xoay tròn kéo cả nhóm gần đây nhảy cùng' },
      'moo-chomp': { name: 'Cắn Nước Moo Deng', desc: 'Nhảy bật tung tóe kiểu hà mã lùn đáng yêu' },
      'this-is-fine': { name: 'Tôi Vẫn Ổn!', desc: 'Ngồi uống cà phê cực điềm tĩnh giữa vòng lửa' },
      'salad-nope': { name: 'Không Ăn Rau!', desc: 'Đẩy đĩa rau ra xa đầy biểu cảm cùng đồng đội' },
      'maxwell-loop': { name: 'Xoay Vô Tận Maxwell', desc: 'Mèo tuxedo xoay tròn theo nhạc synth huyền thoại' },
      'im-fine-like': { name: 'Tôi Ổn Mà 👍', desc: 'Rưng rưng nước mắt nhưng vẫn giơ like đầy nghị lực' },
      'uiia-spin': { name: 'Xoay Siêu Tốc U-I-I-A', desc: 'Hóa cơn lốc xoáy U-I-I-A cuốn theo cả nhóm' },
      'side-eye': { name: 'Liếc Mắt Siêu Gắt', desc: 'Liếc xéo đồng đội quanh đây kèm tia sét đỏ' },
      'aqua-blush': { name: 'Kỳ Giông Thư Giãn', desc: 'Thả mình lơ lửng giữa bong bóng hồng dễ thương' },
      'goose-honk': { name: 'Ngỗng Quậy Rung Chuông!', desc: 'Kêu HONK tung chuông vàng khuấy động cả phòng' },
      'corgi-shake': { name: 'Vũ Điệu Corgi Lắc Mông', desc: 'Lắc mông bánh mì tung tim hồng cùng cả nhóm' },
      'cow-boogie': { name: 'Sàn Nhảy Bò Sữa', desc: 'Bật nhạc disco rủ mọi người xung quanh nhảy cùng' },
      'marmot-scream': { name: 'Hét Tung Trời Mây!', desc: 'Ngửa cổ hét AAAAHHH tạo sóng âm chấn động' },
      'red-panda-boo': { name: 'Dọa Yêu Hai Tay', desc: 'Giơ 2 tay lên hù nhẹ đồng đội gần nhất giật mình' },
      'keyboard-jam': { name: 'Hòa Tấu Keyboard Cat', desc: 'Lướt phím đàn điện tử rủ cả nhóm quẩy theo' },
    },
    mounts: {
      walk: { name: 'Đi Bộ Chill', desc: 'Bước chân nhẹ nhàng dạo quanh phòng họp linh thú' },
      skateboard: { name: 'Ván Trượt Neon', desc: 'Lướt ván tăng tốc kèm tia lửa bánh xe cyan' },
      wheelchair: { name: 'Xe Lăn Bô Lửa', desc: 'Xe lăn độ bô đôi phọt lửa cam cực chiến' },
      cloud: { name: 'Cưỡi Đám Mây', desc: 'Tự động bay lơ lửng trên mây xanh rải bụi sao' },
      superman: { name: 'Cưỡi Superman', desc: 'Nằm ké trên lưng siêu nhân áo choàng đỏ bay siêu thanh cực bựa!' },
      'rocket-wheelchair': { name: 'Xe Lăn Gắn Tên Lửa', desc: 'Độ 2 quả tên lửa NASA sau lưng xe lăn — bốc đầu bay thẳng lên trời!' },
      'ufo-abduct': { name: 'Đĩa Bay Bắt Cóc', desc: 'Lơ lửng trong chùm tia xanh lá bị đĩa bay ngoài hành tinh hút đi' },
      'plastic-chair': { name: 'Ghế Nhựa Thần Thánh', desc: 'Ngồi ghế nhựa quán cóc bất chấp bão tố, giật sét lơ lửng giữa không trung' },
      'flying-slipper': { name: 'Dép Tổ Ong Bay', desc: 'Lướt sóng trên chiếc dép tổ ong huyền thoại tốc độ bàn thờ' },
      'toilet-jet': { name: 'Bồn Cầu Phản Lực', desc: 'Bệ sứ trắng gắn động cơ phản lực thủy lực bắn bọt nước tung tóe!' },
      'shopping-cart': { name: 'Xe Đẩy Siêu Thị Độ', desc: 'Ngồi gọn trong giỏ siêu thị drift cháy bánh tóe tia lửa' },
      'rainbow-nyan': { name: 'Cầu Vồng Phản Lực', desc: 'Động cơ bánh kẹo kéo dải cầu vồng 6 màu kèm mưa sao lấp lánh' },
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
      'pepe-sadge': { name: 'Pepe Sadge', actionName: 'Mưa Tí Tách', tagline: 'Ếch xanh áo hoodie + giọt lệ long lanh' },
      'doge-classic': { name: 'Doge Huyền Thoại', actionName: 'Cú Liếc WOW', tagline: 'Ánh mắt liếc xéo kinh điển + sao vàng' },
      'nyan-pop': { name: 'Mèo Nyan Bánh', actionName: 'Lướt Cầu Vồng', tagline: 'Mèo bánh kẹo kéo dải cầu vồng 6 màu' },
      'meo-khoc-chuoi': { name: 'Mèo Khóc Chuối', actionName: 'Khóc Tràn Bờ', tagline: 'Mèo mặc đồ chuối vàng khóc ròng đáng yêu' },
      'hac-long-nhi': { name: 'Hắc Long Nhi', actionName: 'Hơi Thở Tím', tagline: 'Rồng nhỏ bóng đêm sừng tím & vảy cyan' },
      'meo-popcat': { name: 'Mèo Pop Cat', actionName: 'Há Miệng Pop!', tagline: 'Mèo cam há miệng chữ O kinh điển + bọt hồng' },
      'ech-uong-tra': { name: 'Ếch Uống Trà', actionName: 'Nhâm Nhi Trà', tagline: 'Chú ếch điềm tĩnh cầm tách trà nóng hổi' },
      'gau-truc-tre': { name: 'Gấu Trúc Măm Tre', actionName: 'Gặm Trúc Xanh', tagline: 'Gấu trúc mũm mĩm nhai lá trúc thư giãn' },
      'kim-quy-than': { name: 'Thần Kim Quy', actionName: 'Ban Phước Ngọc', tagline: 'Rùa vàng linh thiêng tỏa vòng nước ngọc bích' },
      'meo-bong-ma': { name: 'Mèo Bóng Ma', actionName: 'Lướt Linh Khí', tagline: 'Mèo hồn ma pastel mắt sao lấp lánh' },
      'chuot-hamster-khoc': { name: 'Hamster Mít Ướt', actionName: 'Kéo Violin Tí Hon', tagline: 'Ánh mắt long lanh + chiếc nơ hồng xinh xắn' },
      'canh-cut-dab': { name: 'Chim Cánh Cụt Dab', actionName: 'Tạo Dáng Dab', tagline: 'Cánh cụt quàng khăn tạo dáng dab cực chất' },
      'bach-tuoc-vui': { name: 'Bạch Tuộc Dumbo', actionName: 'Bong Bóng Vui', tagline: 'Bạch tuộc hồng tai vẫy phất phơ đáng yêu' },
      'bach-ho-than': { name: 'Thần Bạch Hổ', actionName: 'Lôi Trảo Sấm', tagline: 'Bạch hổ uy phong vằn đen & mắt sấm xanh' },
      'ech-pepe-deal': { name: 'Pepe Đeo Kính', actionName: 'Deal With It', tagline: 'Ếch xanh đeo kính 8-bit & dây chuyền vàng' },
      'cho-shiba-hat': { name: 'Shiba Mũ Dâu', actionName: 'Thả Tim Hồng', tagline: 'Shiba đội nón dâu tây hồng đáng yêu' },
      'tho-ngoc-trang': { name: 'Thỏ Ngọc Cung Trăng', actionName: 'Hào Quang Trăng', tagline: 'Thỏ trắng tai dài tỏa vòng trăng khuyết vàng' },
      'tinh-linh-cay': { name: 'Tinh Linh Lá Rừng', actionName: 'Vũ Điệu Đom Đóm', tagline: 'Linh hồn rừng xanh đeo mặt nạ lá gọi đom đóm' },
      'gau-meo-pedro': { name: 'Gấu Mèo Pedro', actionName: 'Xoay Disco', tagline: 'Gấu mèo vằn vẫy tay xoay trong vòng disco' },
      'ha-ma-moo-deng': { name: 'Hà Mã Moo Deng', actionName: 'Cắn Tia Nước', tagline: 'Hà mã lùn bóng mượt há miệng cắn cực cưng' },
      'cho-this-is-fine': { name: 'Chó "Tôi Ổn"', actionName: 'Uống Cà Phê', tagline: 'Chó đội mũ uống cà phê tỉnh bơ giữa biển lửa' },
      'meo-an-rau': { name: 'Mèo Ăn Rau Smudge', actionName: 'Chê Salad!', tagline: 'Mèo trắng nheo mắt giận dỗi trước đĩa rau xanh' },
      'meo-xoay-maxwell': { name: 'Mèo Xoay Maxwell', actionName: 'Xoay Loaf', tagline: 'Mèo tuxedo dáng bánh mì xoay vòng nghe nhạc' },
      'meo-khoc-like': { name: 'Mèo Khóc Giơ Like', actionName: 'Tôi Ổn 👍', tagline: 'Mắt rưng rưng lệ nhưng vẫn giơ ngón cái vàng' },
      'meo-xoay-uiia': { name: 'Mèo Xoay U-I-I-A', actionName: 'Lốc Xoáy UIIA', tagline: 'Mèo mướp hóa cơn lốc cầu vồng siêu tốc' },
      'cho-liec-mat': { name: 'Chó Liếc Xéo Gắt', actionName: 'Ánh Nhìn Gắt', tagline: 'Cú liếc mắt ngang kinh điển kèm tia đỏ' },
      'ky-giong-hong': { name: 'Kỳ Giông Hồng Cute', actionName: 'Thổi Bong Bóng', tagline: 'Kỳ giông nước hồng phấn 6 nhánh mang xòe xinh' },
      'ngong-troll': { name: 'Ngỗng Tha Chuông', actionName: 'Kêu HONK!', tagline: 'Ngỗng trắng quậy phá ngậm chuông vàng trên mỏ' },
      'corgi-lac-mong': { name: 'Corgi Lắc Mông', actionName: 'Lắc Bánh Mì!', tagline: 'Mông bánh mì mũm mĩm lắc lư rải tim hồng' },
      'bo-sua-nhay': { name: 'Bò Sữa Quẩy Nhạc', actionName: 'Nhảy Disco', tagline: 'Bò sữa đốm đen lắc lư quẩy nhiệt theo beat' },
      'soc-het-to': { name: 'Sóc Núi Hét To', actionName: 'AAAAAHHH!!', tagline: 'Thánh sóc há mồm hét vang vọng cả sườn đồi' },
      'gau-truc-do': { name: 'Gấu Trúc Đỏ Dọa Yêu', actionName: 'Giơ Tay Hù!', tagline: 'Đứng thẳng giơ hai tay hù dọa nhưng cưng xỉu' },
      'meo-ban-phim': { name: 'Mèo Đánh Đàn', actionName: 'Solo Keyboard', tagline: 'Mèo cam áo xanh lướt phím đàn synth cực cháy' },
    },
  },
};
