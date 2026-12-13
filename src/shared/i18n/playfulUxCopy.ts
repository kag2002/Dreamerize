import type { Locale } from '../types/multiplayer';

export interface PlayfulMessage {
  vi: string;
  en: string;
}

export const QUEUE_WITTY_LINES: readonly PlayfulMessage[] = [
  {
    vi: 'Đang quét lá đa, trải chiếu hoa tìm góc ngồi đẹp nhất cho bạn...',
    en: 'Sweeping fallen petals and reserving a quiet study spot for you...',
  },
  {
    vi: 'Đạo tràng đông như hội, anh em đang chạy deadline gắt quá, chờ xíu nhé.',
    en: 'Peak deadline hour, everyone is locked in, saving your seat next.',
  },
  {
    vi: 'Mèo thần tài đang pha trà ấm trong lúc chờ có chỗ trống...',
    en: 'Lucky cat is brewing warm tea while a spot opens up...',
  },
  {
    vi: 'Tranh thủ vươn vai, uống ngụm nước trước khi bước vào đại hội tu luyện.',
    en: 'Quick stretch and water sip before you enter the study hall.',
  },
];

export const RECONNECT_WITTY_LINES: readonly PlayfulMessage[] = [
  {
    vi: 'Cá mập vừa cắn nhẹ sợi cáp, đang nối lại. Nhạc và Pomodoro vẫn chạy bình thường.',
    en: 'A shark nibbled the cable, reconnecting. Your music and Pomodoro are still running.',
  },
  {
    vi: 'Wi-Fi đi uống trà đá xíu, đang gọi về ngay...',
    en: 'Wi-Fi stepped out for iced tea, calling it back right now...',
  },
];

export const AWAY_TAB_TITLES: readonly PlayfulMessage[] = [
  { vi: 'Đi đâu thế? Quay lại học đi.', en: 'Hey, come back and lock in.' },
  { vi: 'Deadline đang nhìn bạn kìa...', en: 'Your deadline is watching...' },
  { vi: 'Trà nguội rồi, về tu luyện thôi.', en: 'Tea is getting cold, back to study.' },
  { vi: 'Mèo đang đợi bạn quay lại...', en: 'Your spirit cat is waiting...' },
];

export const RANDOM_BOOST_QUOTES: readonly PlayfulMessage[] = [
  {
    vi: 'Nhắc nhẹ: uống một ngụm nước và thả lỏng vai đi đạo hữu.',
    en: 'Gentle check-in: sip some water and relax your shoulders.',
  },
  {
    vi: 'Phát hiện dáng ngồi con tôm. Thẳng lưng lên nào bạn ơi.',
    en: 'Shrimp posture detected. Straighten that back.',
  },
  {
    vi: 'Bỏ điện thoại xuống 25 phút. TikTok không chạy mất đâu, nhưng deadline thì có.',
    en: 'Put the phone down for 25 mins. Social feeds can wait, deadlines cannot.',
  },
  {
    vi: 'Học thêm một phiên nữa thôi là tương lai bạn sẽ cảm ơn bạn hôm nay lắm đó.',
    en: 'One more focus sprint, future you will thank you.',
  },
  {
    vi: 'Não đang nạp tri thức ở tốc độ 5G, giữ vững phong độ nhé.',
    en: 'Brain downloading knowledge at 5G speed, keep going.',
  },
];

export function pickPlayfulLine(
  list: readonly PlayfulMessage[],
  seed: number,
  locale: Locale,
): string {
  if (list.length === 0) return '';
  const idx = Math.abs(Math.floor(seed)) % list.length;
  return locale === 'vi' ? list[idx].vi : list[idx].en;
}

/**
 * Returns a relatable, time-of-day humorous greeting for study sessions.
 */
export function getTimeOfDayDelight(hour24: number, locale: Locale): string {
  const h = ((Math.floor(hour24) % 24) + 24) % 24;
  const isVi = locale === 'vi';
  if (h >= 0 && h < 5) {
    return isVi
      ? 'Cú đêm tu tiên: nhớ uống nước và ngủ sớm khi xong việc nhé.'
      : 'Midnight owl mode: hydrate and get some rest once you wrap up.';
  }
  if (h >= 5 && h < 9) {
    return isVi
      ? 'Dậy sớm thế này là sắp đắc đạo rồi đó, khởi động nhẹ nhàng nào.'
      : 'Up this early? Good start, ease into your first sprint.';
  }
  if (h >= 12 && h < 15) {
    return isVi
      ? 'Giờ vàng mí mắt nặng 5kg, bật nhạc lên chống gục nào đạo hữu.'
      : 'Post-lunch gravity hits hard, turn up the music and stay awake.';
  }
  if (h >= 21) {
    return isVi
      ? 'Giờ cao điểm chạy deadline, tắt thông báo và bật Pomodoro thôi.'
      : 'Prime deadline hours, mute distractions and lock in.';
  }
  return isVi
    ? 'Không khí hôm nay rất hợp để làm xong một việc lớn. Bắt đầu thôi.'
    : 'Good time to knock out one meaningful task. Let us start.';
}
