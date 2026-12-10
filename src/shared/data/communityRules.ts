export const COMMUNITY_RULES_VERSION = '2026.1';
export const COMMUNITY_RULES_STORAGE_KEY = 'dreamerize_community_rules_consent';

export type CommunityRulesLocale = 'vi' | 'en';
export type CommunityRulesTab = 'guidelines' | 'terms';

export interface CommunityRuleItem {
  id: string;
  number: string;
  title: string;
  summary: string;
  points: readonly string[];
  referenceTag: string;
}

export interface CommunityRulesTabData {
  id: CommunityRulesTab;
  label: string;
  intro: string;
  items: readonly CommunityRuleItem[];
}

export interface CommunityRulesLocaleContent {
  modalTitle: string;
  modalSubtitle: string;
  gateContextPrefix: string;
  versionBadge: string;
  standardsFootnote: string;
  checkboxLabel: string;
  acceptAndEnterBtn: string;
  cancelBtn: string;
  closeBtn: string;
  acceptedBadge: string;
  tabs: Record<CommunityRulesTab, CommunityRulesTabData>;
}

export interface CommunityRulesConsent {
  version: string;
  accepted: boolean;
  acceptedAt: string;
  locale: CommunityRulesLocale;
}

export const COMMUNITY_RULES_CONTENT: Record<CommunityRulesLocale, CommunityRulesLocaleContent> = {
  vi: {
    modalTitle: 'Quy tắc Cộng đồng & Điều khoản Tham gia',
    modalSubtitle: 'Không gian 3D tĩnh tại cho học tập, sáng tạo và kết nối tôn trọng lẫn nhau.',
    gateContextPrefix: 'Trước khi bước vào',
    versionBadge: `Phiên bản ${COMMUNITY_RULES_VERSION}`,
    standardsFootnote:
      'Tham chiếu chuẩn mực cộng đồng thế giới ảo & không gian tĩnh tại (Sky: Children of the Light, VRChat, Gather.town, Discord Trust & Safety).',
    checkboxLabel: 'Tôi đã đọc và đồng ý với Quy tắc Cộng đồng & Điều khoản Sử dụng',
    acceptAndEnterBtn: 'Đồng ý & Tham gia',
    cancelBtn: 'Để sau',
    closeBtn: 'Đóng',
    acceptedBadge: `Đã xác nhận (${COMMUNITY_RULES_VERSION})`,
    tabs: {
      guidelines: {
        id: 'guidelines',
        label: 'Quy tắc Cộng đồng',
        intro:
          'Mỗi thế giới Dreamerize là một khu bảo tồn chung. Hãy giữ sự tử tế, không gian yên tĩnh và tinh thần tôn trọng ranh giới cá nhân.',
        items: [
          {
            id: 'respect-serenity',
            number: '01',
            title: 'Tôn trọng & Giữ gìn Sự Tĩnh tại',
            summary:
              'Đối xử văn minh với mọi người tham gia; bảo vệ không khí tập trung và thư giãn chung.',
            points: [
              'Nghiêm cấm quấy rối, thù ghét, phân biệt đối xử, đe dọa hoặc bám theo gây phiền nhiễu.',
              'Tôn trọng chế độ Focus / Silent mode của người khác; không spam hay phá rối góc học tập yên tĩnh.',
            ],
            referenceTag: 'Sanctuary Etiquette',
          },
          {
            id: 'safe-communication',
            number: '02',
            title: 'Giao tiếp An toàn & Lành mạnh',
            summary:
              'Giữ nội dung trò chuyện văn minh, minh bạch và an toàn cho mọi lứa tuổi trong phòng chung.',
            points: [
              'Tuân thủ bộ lọc ngôn từ (VI/EN); không cố tình lách luật bằng ký tự thay thế hoặc biến thể.',
              'Không chia sẻ nội dung NSFW/nhạy cảm, lừa đảo, liên kết độc hại hay tiết lộ thông tin cá nhân (doxxing).',
            ],
            referenceTag: 'Digital Safety',
          },
          {
            id: 'mindful-interaction',
            number: '03',
            title: 'Tương tác Tinh tế & Có chừng mực',
            summary:
              'Sử dụng biểu cảm và công cụ tương tác 3D sao cho hài hòa với trải nghiệm của người xung quanh.',
            points: [
              'Dùng emotes, stickers, hiệu ứng VFX, thú cưỡi (mounts) và Bot Lab có tiết chế, tránh che khuất tầm nhìn.',
              'Tôn trọng sự đồng thuận khi mời Combine, Boop hoặc kích hoạt tương tác nhóm trong Spirit Room.',
            ],
            referenceTag: 'Mindful Presence',
          },
          {
            id: 'creative-copyright',
            number: '04',
            title: 'Bản quyền & Không sao chép',
            summary:
              'Tôn trọng quyền sở hữu trí tuệ đối với toàn bộ không gian 3D, tài nguyên và mã nguồn trên Dreamerize.',
            points: [
              'Toàn bộ không gian 3D, kiến trúc, shader, âm thanh, hình ảnh và mã nguồn trên Dreamerize thuộc quyền sở hữu trí tuệ của nền tảng.',
              'Nghiêm cấm sao chép, trích xuất (rip/scrape), nhân bản, phân phối lại hoặc khai thác thương mại dưới mọi hình thức khi chưa có sự cho phép bằng văn bản.',
            ],
            referenceTag: 'IP & No Copying',
          },
        ],
      },
      terms: {
        id: 'terms',
        label: 'Điều khoản & Quyền riêng tư',
        intro:
          'Cam kết minh bạch về trách nhiệm người tham gia, dữ liệu lưu trữ cục bộ, an toàn thị giác 3D và cơ chế cập nhật phiên bản.',
        items: [
          {
            id: 'accounts-guests',
            number: '01',
            title: 'Tài khoản & Khách tham quan',
            summary:
              'Bạn chịu trách nhiệm đối với mọi hành vi và nội dung phát sinh từ phiên làm việc của mình.',
            points: [
              'Áp dụng cho cả tài khoản đã đăng ký lẫn khách tham quan dùng tên hiển thị tạm thời.',
              'Không mạo danh người khác, host phòng hoặc can thiệp trái phép vào kết nối phòng multiplayer.',
            ],
            referenceTag: 'Participant Duty',
          },
          {
            id: 'data-privacy',
            number: '02',
            title: 'Dữ liệu & Quyền riêng tư',
            summary:
              'Ưu tiên lưu tùy chọn tại trình duyệt của bạn và giữ trò chuyện phòng ở trạng thái tạm thời.',
            points: [
              'Ngôn ngữ, cài đặt đồ họa/âm thanh và xác nhận điều khoản được lưu minh bạch trong localStorage.',
              'Tin nhắn phòng Spirit Room mang tính tức thời (ephemeral); telemetry hiệu năng được ẩn danh để tối ưu WebGL.',
            ],
            referenceTag: 'Transparent Data',
          },
          {
            id: 'visual-audio-comfort',
            number: '03',
            title: 'An toàn Thị giác & Âm thanh 3D',
            summary:
              'Chủ động bảo vệ sức khỏe mắt và thính giác khi trải nghiệm không gian 3D thời gian dài.',
            points: [
              'Một số cảnh có chuyển động camera, ánh sáng tương phản hoặc hạt sáng 3D; hãy giảm hiệu ứng nếu thấy nhạy cảm.',
              'Nghỉ ngơi định kỳ trong phiên học tập và điều chỉnh âm lượng hoặc tắt tiếng bất cứ lúc nào.',
            ],
            referenceTag: 'Well-being First',
          },
          {
            id: 'enforcement-updates',
            number: '04',
            title: 'Thực thi & Cập nhật Phiên bản',
            summary:
              'Duy trì môi trường lành mạnh thông qua kiểm duyệt hợp lý và thông báo rõ mỗi khi quy tắc thay đổi.',
            points: [
              'Host phòng hoặc quản trị viên có thể tắt chat, ngắt kết nối hoặc hạn chế truy cập nếu vi phạm quy tắc.',
              'Điều khoản được đánh dấu theo phiên bản; khi có cập nhật quan trọng, hệ thống sẽ mời bạn xác nhận lại.',
            ],
            referenceTag: 'Versioned Governance',
          },
        ],
      },
    },
  },
  en: {
    modalTitle: 'Community Rules & Terms of Participation',
    modalSubtitle: 'Shared 3D sanctuaries crafted for deep study, creativity, and respectful presence.',
    gateContextPrefix: 'Before entering',
    versionBadge: `Version ${COMMUNITY_RULES_VERSION}`,
    standardsFootnote:
      'Grounded in established virtual-world & sanctuary norms (Sky: Children of the Light, VRChat, Gather.town, and Discord Trust & Safety).',
    checkboxLabel: 'I have read and agree to the Community Guidelines & Terms of Use',
    acceptAndEnterBtn: 'Agree & Enter',
    cancelBtn: 'Not now',
    closeBtn: 'Close',
    acceptedBadge: `Accepted (${COMMUNITY_RULES_VERSION})`,
    tabs: {
      guidelines: {
        id: 'guidelines',
        label: 'Community Guidelines',
        intro:
          'Every Dreamerize space is a shared sanctuary. Keep interactions kind, quiet study spaces undisturbed, and boundaries respected.',
        items: [
          {
            id: 'respect-serenity',
            number: '01',
            title: 'Respect & Sanctuary Serenity',
            summary:
              'Treat fellow visitors with warmth and protect the calm focus of shared environments.',
            points: [
              'Zero tolerance for harassment, hate speech, discrimination, stalking, or personal attacks.',
              'Honor Focus and Silent mode sessions; avoid crowding, spamming, or disrupting quiet study corners.',
            ],
            referenceTag: 'Sanctuary Etiquette',
          },
          {
            id: 'safe-communication',
            number: '02',
            title: 'Safe & Healthy Communication',
            summary:
              'Keep room chat welcoming, honest, and safe for everyone sharing the space.',
            points: [
              'Respect the bilingual (VI/EN) profanity filter and never attempt to evade it with obfuscation.',
              'No NSFW/explicit material, scams, phishing links, impersonation, or sharing private info (doxxing).',
            ],
            referenceTag: 'Digital Safety',
          },
          {
            id: 'mindful-interaction',
            number: '03',
            title: 'Mindful Interaction',
            summary:
              'Use expressive tools thoughtfully so everyone enjoys an uncluttered visual and social space.',
            points: [
              'Use emotes, stickers, signature VFX, mounts, and Bot Lab in moderation without blocking others’ view.',
              'Respect personal boundaries when initiating Combine forms, Boops, or group room interactions.',
            ],
            referenceTag: 'Mindful Presence',
          },
          {
            id: 'creative-copyright',
            number: '04',
            title: 'Intellectual Property & No Copying',
            summary:
              'Respect the intellectual property rights of all 3D worlds, assets, and source code on Dreamerize.',
            points: [
              'All 3D environments, architecture, shaders, audio, visuals, and source code on Dreamerize are protected intellectual property.',
              'Copying, extracting (ripping/scraping), cloning, redistributing, or commercially exploiting any world, asset, or code without written permission is strictly prohibited.',
            ],
            referenceTag: 'IP & No Copying',
          },
        ],
      },
      terms: {
        id: 'terms',
        label: 'Terms & Privacy',
        intro:
          'Clear expectations covering participant accountability, transparent local storage, 3D comfort, and versioned updates.',
        items: [
          {
            id: 'accounts-guests',
            number: '01',
            title: 'Accounts & Guests',
            summary:
              'You are responsible for all actions and content sent from your session.',
            points: [
              'Applies equally to registered accounts and guest visitors choosing a temporary Spirit display name.',
              'Do not impersonate hosts, creators, or other visitors, or tamper with multiplayer room APIs.',
            ],
            referenceTag: 'Participant Duty',
          },
          {
            id: 'data-privacy',
            number: '02',
            title: 'Data & Privacy',
            summary:
              'Local-first preferences and ephemeral room chat with minimal, anonymized diagnostics.',
            points: [
              'Language, audio/graphics settings, and rule consent are stored transparently in browser localStorage.',
              'Spirit Room chat is ephemeral in-memory state; performance telemetry is anonymized to improve rendering.',
            ],
            referenceTag: 'Transparent Data',
          },
          {
            id: 'visual-audio-comfort',
            number: '03',
            title: 'Visual & Audio Comfort',
            summary:
              'Take care of your comfort while navigating real-time 3D lighting and spatial sound.',
            points: [
              'Spaces include camera fly-ins, shaders, and particle effects; switch to still views or lower effects if sensitive.',
              'Take periodic breaks during long study sessions and adjust or mute ambient audio anytime.',
            ],
            referenceTag: 'Well-being First',
          },
          {
            id: 'enforcement-updates',
            number: '04',
            title: 'Enforcement & Updates',
            summary:
              'Proportional moderation keeps sanctuaries safe, with transparent versioned rule updates.',
            points: [
              'Room hosts or moderators may mute, remove, or restrict accounts/sessions that violate these terms.',
              'Rules are versioned (`2026.1`); meaningful revisions prompt fresh review and consent before joining.',
            ],
            referenceTag: 'Versioned Governance',
          },
        ],
      },
    },
  },
};

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function getCommunityRulesConsent(): CommunityRulesConsent | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(COMMUNITY_RULES_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CommunityRulesConsent> | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.accepted !== true ||
      typeof parsed.version !== 'string' ||
      typeof parsed.acceptedAt !== 'string'
    ) {
      return null;
    }
    const locale: CommunityRulesLocale = parsed.locale === 'en' ? 'en' : 'vi';
    return {
      version: parsed.version,
      accepted: true,
      acceptedAt: parsed.acceptedAt,
      locale,
    };
  } catch {
    return null;
  }
}

export function hasAcceptedCommunityRules(): boolean {
  const consent = getCommunityRulesConsent();
  return Boolean(consent && consent.accepted && consent.version === COMMUNITY_RULES_VERSION);
}

export function acceptCommunityRules(locale: CommunityRulesLocale = 'en'): CommunityRulesConsent {
  const consent: CommunityRulesConsent = {
    version: COMMUNITY_RULES_VERSION,
    accepted: true,
    acceptedAt: new Date().toISOString(),
    locale,
  };
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(COMMUNITY_RULES_STORAGE_KEY, JSON.stringify(consent));
    } catch {
      // Ignore quota / private-browsing storage errors gracefully
    }
  }
  return consent;
}

export function clearCommunityRulesConsent(): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(COMMUNITY_RULES_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors gracefully
  }
}
