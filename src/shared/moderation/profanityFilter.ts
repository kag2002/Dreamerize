/**
 * Zero-dependency, evasion-resistant rule-based profanity & sensitive-word filter
 * for Vietnamese & English.
 *
 * Architecture inspired by proven open-source rule engines:
 * - `obscenity` (TS transformer pipeline: zero-width strip, homoglyph/leetspeak, repeat collapse)
 * - `TwiN/go-away` (false-positive allowlist + spaced-out evasion detection)
 * - `vietnamese-nsfw-filter` & `vietnamese-offensive-words` (dual-track accented vs. unaccented VI)
 */

const ZERO_WIDTH_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]/g;
const CONTROL_CHAR_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const MAX_CENSOR_INPUT_LENGTH = 8_192;
const VI_DIACRITIC_RE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '8': 'b',
  '@': 'a',
  '$': 's',
  '!': 'i',
  '|': 'i',
  '¡': 'i',
  '€': 'e',
  '£': 'l',
  '¥': 'y',
  // Common Cyrillic / Greek lookalikes
  'а': 'a',
  'е': 'e',
  'о': 'o',
  'р': 'p',
  'с': 'c',
  'у': 'y',
  'х': 'x',
  'і': 'i',
  'к': 'k',
  'м': 'm',
  'т': 't',
  'ν': 'v',
  'ο': 'o',
  'α': 'a',
};

/**
 * Tier 1: Vietnamese words that are offensive specifically WITH Vietnamese tone marks.
 * Checking these BEFORE stripping diacritics avoids false positives on innocent words
 * like "lon nước", "đeo kính", "cắt tóc", "đi học", "đạt điểm", "cất đồ".
 */
const VI_ACCENTED_EXACT = new Set<string>([
  'lồn',
  'lồz',
  'lồl',
  'lòn',
  'lờn',
  'cặc',
  'cặk',
  'cặq',
  'địt',
  'đỵt',
  'đjt',
  'đụ',
  'đù',
  'đéo',
  'đếo',
  'đĩ',
  'đỹ',
  'đỉ',
  'buồi',
  'buòi',
  'dái',
  'cứt',
  'kứt',
  'chịch',
  'chỵch',
  'nứng',
  'xoạc',
  'đm',
  'đmm',
  'đcm',
  'đkm',
  'đcmm',
  'đkmm',
  'đé0',
  'phò',
]);

/**
 * Tier 1B: Multi-word Vietnamese phrases matched WITH diacritics preserved.
 * Protects everyday tone-distinct phrases like "vài lon nước", "vỏ lon", "bộ máy",
 * "làm tính", "từ từ đi", "con đi học", "con phố nhỏ", "mất dây sạc", "con chó".
 */
const VI_ACCENTED_PHRASES = new Set<string>([
  'đụ má',
  'đụ mẹ',
  'đụ mẹ mày',
  'đụ má mày',
  'địt mẹ',
  'địt mẹ mày',
  'địt con mẹ',
  'địt con mẹ mày',
  'địt cụ',
  'địt bà',
  'con cặc',
  'cái cặc',
  'cái lồn',
  'con cu',
  'đầu buồi',
  'mặt lồn',
  'như lồn',
  'như cặc',
  'vãi lồn',
  'vãi lồz',
  'vãi cặc',
  'vô lồn',
  'xàm lồn',
  'xạo lồn',
  'ngu lồn',
  'ngu như chó',
  'óc chó',
  'đồ chó',
  'thằng chó',
  'con đĩ',
  'con phò',
  'đồ đĩ',
  'mất dạy',
  'mẹ mày',
  'bố mày',
  'cha mày',
  'bà mày',
  'ông nội mày',
  'hiếp dâm',
  'thủ dâm',
  'khiêu dâm',
  'kích dục',
  'làm tình',
  'quan hệ tình dục',
  'cút đi',
  'cút mẹ',
  'ăn cứt',
  'bốc cứt',
  'tự tử đi',
  'chết mẹ',
  'chết tiệt',
  'khốn nạn',
  'vô học',
  'súc vật',
]);

/**
 * Tier 2A: Unambiguous Vietnamese teencode, abbreviations & unaccented single tokens
 * (matched strictly on whole-word boundaries after normalization).
 * Excludes homographs of benign accented words ("buổi", "bưởi", "chích", "nung", "nũng", "lon", "đeo").
 */
const VI_NORMALIZED_TOKENS = new Set<string>([
  'dm',
  'dmm',
  'dcm',
  'dcmm',
  'dkm',
  'dkmm',
  'duma',
  'dume',
  'dumama',
  'ditme',
  'ditmemay',
  'ditconme',
  'ditconmemay',
  'djt',
  'djtme',
  'vcl',
  'vkl',
  'vl',
  'vlon',
  'vloz',
  'vailon',
  'vailoz',
  'vaicac',
  'vaicut',
  'cc',
  'clgt',
  'clm',
  'clmm',
  'cmn',
  'cmnr',
  'cmm',
  'sml',
  'loz',
  'lonz',
  'cailon',
  'cailoz',
  'concac',
  'caicac',
  'cak',
  'cack',
  'daubuoi',
  'occho',
  'matday',
  'xamlon',
  'xaolon',
  'xamloz',
  'nhulon',
  'nhucac',
  'volon',
  'ngulon',
  'nguvl',
  'nguvcl',
  'hiepdam',
  'thudam',
  'khieudam',
  'condi',
  'conpho',
  'thangcho',
  'cuclon',
  'cutdi',
]);

/**
 * Tier 2B: Strictly unambiguous multi-word Vietnamese phrases (safe to match even if
 * partially accented because they do not collide with benign accented Vietnamese).
 */
const VI_ALWAYS_NORMALIZED_PHRASES = new Set<string>([
  'du ma',
  'du me',
  'du me may',
  'du ma may',
  'dit me',
  'dit me may',
  'dit con me',
  'dit con me may',
  'dit cu',
  'dit ba',
  'con cac',
  'cai cac',
  'dau buoi',
  'nhu cac',
  'vai loz',
  'vai cac',
  'xam lon',
  'xao lon',
  'ngu lon',
  'ngu nhu cho',
  'oc cho',
  'thang cho',
  'ong noi may',
  'hiep dam',
  'thu dam',
  'khieu dam',
  'kich duc',
  'quan he tinh duc',
  'cut me',
  'an cut',
  'boc cut',
  'chet tiet',
  'khon nan',
  'suc vat',
]);

/**
 * Tier 2C: Multi-word Vietnamese phrases matched ONLY when the user typed WITHOUT
 * Vietnamese diacritics (e.g. "vai lon", "mat day", "bo may", "vo hoc").
 * When diacritics ARE present ("vài lon nước", "mất dây", "bộ máy", "vở học"),
 * Tier 1B enforces exact tone matching instead.
 */
const VI_UNACCENTED_ONLY_PHRASES = new Set<string>([
  'vai lon',
  'nhu lon',
  'mat lon',
  'mat day',
  'me may',
  'bo may',
  'chet me',
  'vo hoc',
]);

/**
 * Tier 3: English profanity, slurs & NSFW whole-word tokens (normalized).
 */
const EN_EXACT_TOKENS = new Set<string>([
  'fuck',
  'fucker',
  'fuckers',
  'fucking',
  'fucked',
  'fucks',
  'fuckoff',
  'fuckyou',
  'motherfucker',
  'motherfucking',
  'mofo',
  'fuk',
  'fck',
  'fcku',
  'fking',
  'wtf',
  'stfu',
  'gtfo',
  'shit',
  'shits',
  'shitty',
  'shitting',
  'bullshit',
  'dipshit',
  'horseshit',
  'shithead',
  'sht',
  'bitch',
  'bitches',
  'bitching',
  'bitchy',
  'btch',
  'asshole',
  'assholes',
  'arsehole',
  'dumbass',
  'jackass',
  'smartass',
  'bastard',
  'bastards',
  'cunt',
  'cunts',
  'dick',
  'dicks',
  'dickhead',
  'cock',
  'cocks',
  'cocksucker',
  'pussy',
  'pussies',
  'whore',
  'whores',
  'slut',
  'sluts',
  'slutty',
  'skank',
  'twat',
  'wanker',
  'prick',
  'pricks',
  'douchebag',
  'douche',
  'faggot',
  'faggots',
  'fag',
  'fags',
  'nigger',
  'niggers',
  'nigga',
  'niggas',
  'chink',
  'kike',
  'spic',
  'retard',
  'retarded',
  'retards',
  'kys',
  'porn',
  'porno',
  'pornhub',
  'hentai',
  'blowjob',
  'handjob',
  'rimjob',
  'cumshot',
  'cumming',
  'dildo',
  'orgasm',
  'masturbate',
  'rape',
  'rapist',
  'milf',
  'nazi',
  'hitler',
  'jizz',
  'boner',
  'boobs',
  'titties',
  'tits',
  'penis',
  'vagina',
  'anus',
  'piss',
  'pissed',
]);

/**
 * Wildcard obfuscation patterns for masked words like "f*ck", "sh*t", "b*tch", "đ*t", "l*n", "c*c".
 */
const OBFUSCATED_MASK_PATTERNS: readonly RegExp[] = [
  /^f[*#@!._-]+c?k/i,
  /^f[u*#@!._-]+ck/i,
  /^sh[*#@!._-]+t/i,
  /^b[*#@!._-]+tch/i,
  /^c[*#@!._-]+nt/i,
  /^d[*#@!._-]+ck/i,
  /^p[*#@!._-]+ssy/i,
  /^a[*#@!._-]+shole/i,
  /^n[*#@!._-]+gg[ae]/i,
  /^f[*#@!._-]+ggot/i,
  /^đ[*#@!._-]+t$/i,
  /^đ[*#@!._-]+m$/i,
  /^l[*#@!._-]+n$/i,
  /^c[*#@!._-]+c$/i,
  /^d[*#@!._-]+m$/i,
];

/**
 * Explicit allowlist protecting common benign EN & VI words from false positives
 * (Scunthorpe problem & Vietnamese homograph protection).
 */
const ALLOWLIST = new Set<string>([
  'hello',
  'shell',
  'class',
  'classic',
  'pass',
  'password',
  'grass',
  'glass',
  'brass',
  'mass',
  'assistant',
  'associate',
  'assassin',
  'assign',
  'assume',
  'asset',
  'assets',
  'scunthorpe',
  'cocktail',
  'peacock',
  'cockpit',
  'dickens',
  'predict',
  'addict',
  'verdict',
  'dictionary',
  'document',
  'cumulative',
  'cucumber',
  'circumstance',
  'therapist',
  'analysis',
  'analyst',
  'canal',
  'banal',
  'grape',
  'grapes',
  'drape',
  'scrape',
  'trapeze',
  'title',
  'subtitle',
  'entitle',
  'button',
  'butter',
  'butterfly',
  'shutter',
  'sniper',
  'nigeria',
  'niger',
  'bigger',
  'trigger',
  'digger',
  'shiitake',
  'scrap',
  'scraped',
  'lon',
  'deo',
  'cat',
  'dat',
  'dit',
  'buom',
  'chim',
  'cho',
  'meo',
  'con',
  'du',
]);

// Words where ONLY accented VI version is profane (not bare unaccented token)
const ACCENT_REQUIRED_VI_BASES = new Set<string>(['deo', 'lon', 'cat', 'dat', 'du', 'di', 'pho']);

function stripZeroWidth(input: string): string {
  return input.replace(ZERO_WIDTH_RE, '');
}

function stripVietnameseDiacritics(input: string): string {
  return input
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function collapseRepeats(input: string): string {
  // Collapse 2+ repeated chars for evasion like "fuuuuuck" -> "fuck", "dmmm" -> "dm"
  // Keep double letters only where meaningful by testing both single-collapsed and double-collapsed forms.
  return input.replace(/(.)\1{2,}/g, '$1$1');
}

function collapseAllRepeats(input: string): string {
  return input.replace(/(.)\1+/g, '$1');
}

const EDGE_PUNCT_RE = /^[!?.,;:"'()[\]{}~]+|[!?.,;:"'()[\]{}~]+$/g;

function normalizeTokenForLookup(rawToken: string): {
  lowerAccented: string;
  normDouble: string;
  normSingle: string;
  alphaOnly: string;
} {
  const cleaned = stripZeroWidth(rawToken).normalize('NFKC').toLowerCase();
  const lowerAccented = cleaned.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  // Strip outer sentence punctuation (like trailing '!' in "BULLSHIT!" or "fuck!")
  // before applying LEET_MAP so '!' is only treated as 'i' when embedded (e.g. "sh!t", "b!tch").
  const leetSource = cleaned.replace(EDGE_PUNCT_RE, '');

  // Map leetspeak & homoglyphs before stripping diacritics
  let mapped = '';
  for (let i = 0; i < leetSource.length; i++) {
    const ch = leetSource[i];
    mapped += LEET_MAP[ch] ?? ch;
  }

  const ascii = stripVietnameseDiacritics(mapped).replace(/[^a-z]/g, '');
  const normDouble = collapseRepeats(ascii);
  const normSingle = collapseAllRepeats(ascii);

  return {
    lowerAccented,
    normDouble,
    normSingle,
    alphaOnly: ascii,
  };
}

function isTokenOffensive(rawToken: string): boolean {
  const cleaned = stripZeroWidth(rawToken).normalize('NFKC').toLowerCase();
  if (!cleaned) return false;

  // 1. Check masked asterisk/symbol evasions like "f*ck", "sh!t", "l*n", "đ*t"
  const trimmedPunct = cleaned.replace(/^[^a-zđ0-9]+|[^a-zđ0-9*#@!]+$/gi, '');
  if (/[*#@!]/.test(trimmedPunct)) {
    for (let i = 0; i < OBFUSCATED_MASK_PATTERNS.length; i++) {
      if (OBFUSCATED_MASK_PATTERNS[i].test(trimmedPunct)) {
        return true;
      }
    }
  }

  const { lowerAccented, normDouble, normSingle, alphaOnly } = normalizeTokenForLookup(rawToken);
  if (!lowerAccented && !alphaOnly) return false;

  // 2. Exact Vietnamese accented profanity check (highest precision, zero false positives)
  if (VI_ACCENTED_EXACT.has(lowerAccented)) return true;
  const collapsedAccented = lowerAccented.replace(/(.)\1+/gu, '$1');
  if (VI_ACCENTED_EXACT.has(collapsedAccented)) return true;

  // 3. Protect benign allowlisted words (e.g. "classic", "hello", "lon", "đeo", "peacock")
  if (
    ALLOWLIST.has(lowerAccented) ||
    ALLOWLIST.has(alphaOnly) ||
    ALLOWLIST.has(normDouble)
  ) {
    // Unless it was an explicitly accented VI profanity (already caught in step 2)
    return false;
  }

  // 4. Whole-token Vietnamese slang/teencode & English profanity checks
  const candidates = [alphaOnly, normDouble, normSingle];
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (!c) continue;
    if (ACCENT_REQUIRED_VI_BASES.has(c)) continue;
    if (VI_NORMALIZED_TOKENS.has(c) || EN_EXACT_TOKENS.has(c)) {
      return true;
    }
  }

  // 5. Stem check for stretched/compound severe English/VI slurs/profanity (e.g. "fuckkkkk", "bullllshit")
  if (
    normSingle.includes('fuck') ||
    normSingle.includes('motherf') ||
    normSingle.includes('cunt') ||
    normSingle.includes('ditme') ||
    normSingle.includes('duma') ||
    normDouble.includes('nigger') ||
    normDouble.includes('faggot') ||
    normDouble.includes('asshole') ||
    normDouble.includes('bullshit')
  ) {
    return true;
  }

  return false;
}

interface TokenSpan {
  raw: string;
  start: number;
  end: number;
  accentedCollapsed: string;
  norm: string;
  hasDiacritics: boolean;
  isSingleLetter: boolean;
}

function tokenizeWithSpans(text: string): TokenSpan[] {
  const spans: TokenSpan[] = [];
  const re = /[^\s]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const raw = m[0];
    const { lowerAccented, normDouble } = normalizeTokenForLookup(raw);
    const accentedCollapsed = lowerAccented.replace(/(.)\1+/gu, '$1');
    spans.push({
      raw,
      start: m.index,
      end: m.index + raw.length,
      accentedCollapsed,
      norm: normDouble,
      hasDiacritics: VI_DIACRITIC_RE.test(lowerAccented),
      isSingleLetter: normDouble.length === 1,
    });
  }
  return spans;
}

function maskRange(chars: string[], start: number, end: number): void {
  for (let i = start; i < end; i++) {
    if (!/\s/.test(chars[i])) {
      chars[i] = '*';
    }
  }
}

/**
 * Checks whether a string contains Vietnamese or English profanity / sensitive slurs.
 */
export function containsProfanity(text: string): boolean {
  if (!text || !text.trim()) return false;
  return censorProfanity(text) !== stripZeroWidth(text);
}

/**
 * Censors sensitive/profane Vietnamese & English words and phrases with `*`,
 * preserving benign words, punctuation, and spacing.
 */
export function censorProfanity(text: string): string {
  if (!text) return text;
  const bounded = text.length > MAX_CENSOR_INPUT_LENGTH ? text.slice(0, MAX_CENSOR_INPUT_LENGTH) : text;
  const cleanText = stripZeroWidth(bounded).replace(CONTROL_CHAR_RE, '');
  const spans = tokenizeWithSpans(cleanText);
  if (spans.length === 0) return cleanText;

  const chars = cleanText.split('');
  let mutated = false;

  // Pass 1: Single-token & punctuation-separated intra-token evasion (e.g. "f.u.c.k", "v.c.l", "hello_fuck")
  for (let i = 0; i < spans.length; i++) {
    const sp = spans[i];

    // Check dot/dash/underscore separated tokens first so "hello_fuck" only masks "fuck"
    // while "f.u.c.k" / "v.c.l" / "f_ck" masks the entire obfuscated token.
    if (/[._-]/.test(sp.raw)) {
      const parts = sp.raw.split(/[._-]+/).filter(Boolean);
      if (parts.length >= 2) {
        let maskedAnyPart = false;
        let offset = sp.start;
        for (const part of parts) {
          const idx = cleanText.indexOf(part, offset);
          if (idx >= sp.start && idx + part.length <= sp.end) {
            if (isTokenOffensive(part)) {
              maskRange(chars, idx, idx + part.length);
              maskedAnyPart = true;
              mutated = true;
            }
            offset = idx + part.length;
          }
        }
        if (maskedAnyPart) {
          continue;
        }
        const joined = parts.join('');
        if (isTokenOffensive(joined)) {
          maskRange(chars, sp.start, sp.end);
          mutated = true;
          continue;
        }
      }
    }

    if (isTokenOffensive(sp.raw)) {
      maskRange(chars, sp.start, sp.end);
      mutated = true;
    }
  }

  // Pass 2: Multi-word Vietnamese phrase matching (window sizes 2..4, diacritic-aware)
  for (let i = 0; i < spans.length; i++) {
    for (let win = 4; win >= 2; win--) {
      if (i + win > spans.length) continue;
      let accentedPhrase = '';
      let normPhrase = '';
      let windowHasDiacritics = false;
      let validWindow = true;
      for (let k = 0; k < win; k++) {
        const sp = spans[i + k];
        if (!sp.norm) {
          validWindow = false;
          break;
        }
        accentedPhrase += k === 0 ? sp.accentedCollapsed : ' ' + sp.accentedCollapsed;
        normPhrase += k === 0 ? sp.norm : ' ' + sp.norm;
        if (sp.hasDiacritics) {
          windowHasDiacritics = true;
        }
      }
      if (!validWindow) continue;
      const matched =
        VI_ACCENTED_PHRASES.has(accentedPhrase) ||
        VI_ALWAYS_NORMALIZED_PHRASES.has(normPhrase) ||
        (!windowHasDiacritics && VI_UNACCENTED_ONLY_PHRASES.has(normPhrase));
      if (matched) {
        maskRange(chars, spans[i].start, spans[i + win - 1].end);
        mutated = true;
        i += win - 1;
        break;
      }
    }
  }

  // Pass 3: Spaced-out single-letter evasion ("f u c k", "d u m a", "v c l", "đ m")
  let runStart = -1;
  for (let i = 0; i <= spans.length; i++) {
    const isSingle = i < spans.length && spans[i].isSingleLetter;
    if (isSingle && runStart === -1) {
      runStart = i;
    } else if (!isSingle && runStart !== -1) {
      const runLen = i - runStart;
      if (runLen >= 2 && runLen <= 12) {
        let joinedAccented = '';
        for (let k = runStart; k < i; k++) {
          joinedAccented += spans[k].raw;
        }
        if (isTokenOffensive(joinedAccented)) {
          maskRange(chars, spans[runStart].start, spans[i - 1].end);
          mutated = true;
        }
      }
      runStart = -1;
    }
  }

  return mutated ? chars.join('') : cleanText;
}

/**
 * Sanitizes short user-provided text (names, status signs, poll labels) with optional fallback.
 */
export function sanitizeUserText(text: string, maxLen: number, fallback = ''): string {
  const trimmed = stripZeroWidth(text).replace(CONTROL_CHAR_RE, '').trim().slice(0, maxLen);
  if (!trimmed) return fallback;
  const censored = censorProfanity(trimmed);
  if (fallback && /^[*_\s.-]+$/.test(censored)) {
    return fallback;
  }
  return censored;
}
