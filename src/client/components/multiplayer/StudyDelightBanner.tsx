import React, { useEffect, useState } from 'react';
import { Dices, X } from 'lucide-react';
import type { Locale } from '../../../shared/types/multiplayer';
import {
  AWAY_TAB_TITLES,
  getTimeOfDayDelight,
  pickPlayfulLine,
  RANDOM_BOOST_QUOTES,
} from '../../../shared/i18n/playfulUxCopy';

export interface StudyDelightBannerProps {
  locale: Locale;
  enableAwayTabEasterEgg?: boolean;
}

/**
 * Lighthearted, dismissable UX pill outside of gameplay:
 * - Shows a witty time-of-day greeting (midnight owl, sleepy afternoon, deadline prime time)
 * - Dice button to roll a random humorous posture/hydration/deadline reminder
 * - Optional browser tab title Easter egg when user switches away to another tab
 */
export const StudyDelightBanner: React.FC<StudyDelightBannerProps> = ({
  locale,
  enableAwayTabEasterEgg = true,
}) => {
  const [dismissed, setDismissed] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!enableAwayTabEasterEgg || typeof document === 'undefined') return;
    const originalTitle = document.title;
    const onVisibility = () => {
      if (document.hidden) {
        document.title = pickPlayfulLine(AWAY_TAB_TITLES, Date.now(), locale);
      } else {
        document.title = originalTitle;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      document.title = originalTitle;
    };
  }, [enableAwayTabEasterEgg, locale]);

  if (dismissed) return null;

  const text =
    quoteIdx === null
      ? getTimeOfDayDelight(new Date().getHours(), locale)
      : pickPlayfulLine(RANDOM_BOOST_QUOTES, quoteIdx, locale);

  return (
    <div className="fixed bottom-4 left-4 z-30 flex max-w-[min(90vw,390px)] items-center gap-2 rounded-full border border-white/15 bg-slate-950/75 px-3.5 py-1.5 text-xs text-white/90 shadow-lg backdrop-blur-md">
      <span className="truncate">{text}</span>
      <button
        type="button"
        onClick={() => setQuoteIdx((prev) => (prev === null ? 0 : prev + 1))}
        className="shrink-0 rounded-full p-1 text-amber-300/90 hover:bg-white/10 transition"
        title={locale === 'vi' ? 'Đổi câu nhắc hài hước' : 'Roll another fun reminder'}
      >
        <Dices className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="shrink-0 rounded-full p-1 text-white/50 hover:bg-white/10 hover:text-white transition"
        title={locale === 'vi' ? 'Ẩn' : 'Dismiss'}
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
};
