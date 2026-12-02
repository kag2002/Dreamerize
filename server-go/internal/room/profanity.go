package room

import (
	"regexp"
	"strings"
	"unicode"
)

// Zero-dependency, evasion-resistant rule-based profanity & sensitive-word filter
// for Vietnamese & English, mirroring src/shared/moderation/profanityFilter.ts.

var viDiacriticToASCII = map[rune]rune{
	'à': 'a', 'á': 'a', 'ả': 'a', 'ã': 'a', 'ạ': 'a',
	'ă': 'a', 'ằ': 'a', 'ắ': 'a', 'ẳ': 'a', 'ẵ': 'a', 'ặ': 'a',
	'â': 'a', 'ầ': 'a', 'ấ': 'a', 'ẩ': 'a', 'ẫ': 'a', 'ậ': 'a',
	'è': 'e', 'é': 'e', 'ẻ': 'e', 'ẽ': 'e', 'ẹ': 'e',
	'ê': 'e', 'ề': 'e', 'ế': 'e', 'ể': 'e', 'ễ': 'e', 'ệ': 'e',
	'ì': 'i', 'í': 'i', 'ỉ': 'i', 'ĩ': 'i', 'ị': 'i',
	'ò': 'o', 'ó': 'o', 'ỏ': 'o', 'õ': 'o', 'ọ': 'o',
	'ô': 'o', 'ồ': 'o', 'ố': 'o', 'ổ': 'o', 'ỗ': 'o', 'ộ': 'o',
	'ơ': 'o', 'ờ': 'o', 'ớ': 'o', 'ở': 'o', 'ỡ': 'o', 'ợ': 'o',
	'ù': 'u', 'ú': 'u', 'ủ': 'u', 'ũ': 'u', 'ụ': 'u',
	'ư': 'u', 'ừ': 'u', 'ứ': 'u', 'ử': 'u', 'ữ': 'u', 'ự': 'u',
	'ỳ': 'y', 'ý': 'y', 'ỷ': 'y', 'ỹ': 'y', 'ỵ': 'y',
	'đ': 'd',
}

var leetMap = map[rune]rune{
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
}

func makeWordSet(words ...string) map[string]struct{} {
	m := make(map[string]struct{}, len(words))
	for _, w := range words {
		m[w] = struct{}{}
	}
	return m
}

// Tier 1A: Vietnamese single words offensive specifically WITH Vietnamese tone marks.
var viAccentedExact = makeWordSet(
	"lồn", "lồz", "lồl", "lòn", "lờn",
	"cặc", "cặk", "cặq",
	"địt", "đỵt", "đjt",
	"đụ", "đù",
	"đéo", "đếo", "đé0",
	"đĩ", "đỹ", "đỉ",
	"buồi", "buòi",
	"dái",
	"cứt", "kứt",
	"chịch", "chỵch",
	"nứng", "xoạc",
	"đm", "đmm", "đcm", "đkm", "đcmm", "đkmm",
	"phò",
)

// Tier 1B: Multi-word Vietnamese phrases matched WITH diacritics preserved.
var viAccentedPhrases = makeWordSet(
	"đụ má", "đụ mẹ", "đụ mẹ mày", "đụ má mày",
	"địt mẹ", "địt mẹ mày", "địt con mẹ", "địt con mẹ mày", "địt cụ", "địt bà",
	"con cặc", "cái cặc", "cái lồn", "con cu", "đầu buồi",
	"mặt lồn", "như lồn", "như cặc",
	"vãi lồn", "vãi lồz", "vãi cặc", "vô lồn",
	"xàm lồn", "xạo lồn", "ngu lồn", "ngu như chó",
	"óc chó", "đồ chó", "thằng chó",
	"con đĩ", "con phò", "đồ đĩ",
	"mất dạy", "mẹ mày", "bố mày", "cha mày", "bà mày", "ông nội mày",
	"hiếp dâm", "thủ dâm", "khiêu dâm", "kích dục", "làm tình", "quan hệ tình dục",
	"cút đi", "cút mẹ", "ăn cứt", "bốc cứt",
	"tự tử đi", "chết mẹ", "chết tiệt",
	"khốn nạn", "vô học", "súc vật",
)

// Tier 2A: Unambiguous Vietnamese teencode, abbreviations & unaccented single tokens.
var viNormalizedTokens = makeWordSet(
	"dm", "dmm", "dcm", "dcmm", "dkm", "dkmm",
	"duma", "dume", "dumama",
	"ditme", "ditmemay", "ditconme", "ditconmemay", "djt", "djtme",
	"vcl", "vkl", "vl", "vlon", "vloz", "vailon", "vailoz", "vaicac", "vaicut",
	"cc", "clgt", "clm", "clmm", "cmn", "cmnr", "cmm", "sml",
	"loz", "lonz", "cailon", "cailoz", "concac", "caicac", "cak", "cack",
	"daubuoi", "occho", "matday",
	"xamlon", "xaolon", "xamloz", "nhulon", "nhucac", "volon",
	"ngulon", "nguvl", "nguvcl",
	"hiepdam", "thudam", "khieudam",
	"condi", "conpho", "thangcho", "cuclon", "cutdi",
)

// Tier 2B: Strictly unambiguous multi-word Vietnamese phrases (safe even if partially accented).
var viAlwaysNormalizedPhrases = makeWordSet(
	"du ma", "du me", "du me may", "du ma may",
	"dit me", "dit me may", "dit con me", "dit con me may", "dit cu", "dit ba",
	"con cac", "cai cac", "dau buoi", "nhu cac",
	"vai loz", "vai cac", "xam lon", "xao lon", "ngu lon", "ngu nhu cho",
	"oc cho", "thang cho", "ong noi may",
	"hiep dam", "thu dam", "khieu dam", "kich duc", "quan he tinh duc",
	"cut me", "an cut", "boc cut",
	"chet tiet", "khon nan", "suc vat",
)

// Tier 2C: Multi-word Vietnamese phrases matched ONLY when input lacks Vietnamese diacritics.
var viUnaccentedOnlyPhrases = makeWordSet(
	"vai lon", "nhu lon", "mat lon", "mat day", "me may", "bo may", "chet me", "vo hoc",
)

// Tier 3: English profanity, slurs & NSFW whole-word tokens (normalized).
var enExactTokens = makeWordSet(
	"fuck", "fucker", "fuckers", "fucking", "fucked", "fucks", "fuckoff", "fuckyou",
	"motherfucker", "motherfucking", "mofo", "fuk", "fck", "fcku", "fking",
	"wtf", "stfu", "gtfo",
	"shit", "shits", "shitty", "shitting", "bullshit", "dipshit", "horseshit", "shithead", "sht",
	"bitch", "bitches", "bitching", "bitchy", "btch",
	"asshole", "assholes", "arsehole", "dumbass", "jackass", "smartass",
	"bastard", "bastards", "cunt", "cunts",
	"dick", "dicks", "dickhead", "cock", "cocks", "cocksucker",
	"pussy", "pussies", "whore", "whores", "slut", "sluts", "slutty", "skank",
	"twat", "wanker", "prick", "pricks", "douchebag", "douche",
	"faggot", "faggots", "fag", "fags",
	"nigger", "niggers", "nigga", "niggas", "chink", "kike", "spic",
	"retard", "retarded", "retards", "kys",
	"porn", "porno", "pornhub", "hentai",
	"blowjob", "handjob", "rimjob", "cumshot", "cumming",
	"dildo", "orgasm", "masturbate", "rape", "rapist", "milf",
	"nazi", "hitler", "jizz", "boner", "boobs", "titties", "tits",
	"penis", "vagina", "anus", "piss", "pissed",
)

var obfuscatedMaskPatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)^f[*#@!._-]+c?k`),
	regexp.MustCompile(`(?i)^f[u*#@!._-]+ck`),
	regexp.MustCompile(`(?i)^sh[*#@!._-]+t`),
	regexp.MustCompile(`(?i)^b[*#@!._-]+tch`),
	regexp.MustCompile(`(?i)^c[*#@!._-]+nt`),
	regexp.MustCompile(`(?i)^d[*#@!._-]+ck`),
	regexp.MustCompile(`(?i)^p[*#@!._-]+ssy`),
	regexp.MustCompile(`(?i)^a[*#@!._-]+shole`),
	regexp.MustCompile(`(?i)^n[*#@!._-]+gg[ae]`),
	regexp.MustCompile(`(?i)^f[*#@!._-]+ggot`),
	regexp.MustCompile(`(?i)^đ[*#@!._-]+t$`),
	regexp.MustCompile(`(?i)^đ[*#@!._-]+m$`),
	regexp.MustCompile(`(?i)^l[*#@!._-]+n$`),
	regexp.MustCompile(`(?i)^c[*#@!._-]+c$`),
	regexp.MustCompile(`(?i)^d[*#@!._-]+m$`),
}

// Explicit allowlist protecting benign EN & VI words (Scunthorpe & homograph protection).
var profanityAllowlist = makeWordSet(
	"hello", "shell", "class", "classic", "pass", "password", "grass", "glass", "brass", "mass",
	"assistant", "associate", "assassin", "assign", "assume", "asset", "assets",
	"scunthorpe", "cocktail", "peacock", "cockpit", "dickens",
	"predict", "addict", "verdict", "dictionary", "document",
	"cumulative", "cucumber", "circumstance", "therapist",
	"analysis", "analyst", "canal", "banal",
	"grape", "grapes", "drape", "scrape", "trapeze",
	"title", "subtitle", "entitle", "button", "butter", "butterfly", "shutter",
	"sniper", "nigeria", "niger", "bigger", "trigger", "digger",
	"shiitake", "scrap", "scraped",
	"lon", "deo", "cat", "dat", "dit", "buom", "chim", "cho", "meo", "con", "du",
)

var accentRequiredVIBases = makeWordSet("deo", "lon", "cat", "dat", "du", "di", "pho")

var severeSingleSubstrings = []string{
	"fuck", "motherf", "cunt", "ditme", "duma",
}

var severeDoubleSubstrings = []string{
	"nigger", "faggot", "asshole", "bullshit",
}

func isZeroWidthRune(r rune) bool {
	return (r >= 0x200B && r <= 0x200F) ||
		(r >= 0x202A && r <= 0x202E) ||
		(r >= 0x2060 && r <= 0x206F) ||
		r == 0xFEFF ||
		r == 0x00AD
}

func stripZeroWidth(s string) string {
	hasZW := false
	for _, r := range s {
		if isZeroWidthRune(r) {
			hasZW = true
			break
		}
	}
	if !hasZW {
		return s
	}
	var b strings.Builder
	b.Grow(len(s))
	for _, r := range s {
		if !isZeroWidthRune(r) {
			b.WriteRune(r)
		}
	}
	return b.String()
}

func collapseRepeats(s string, maxRun int) string {
	var b strings.Builder
	b.Grow(len(s))
	var prev rune
	run := 0
	for _, r := range s {
		if r == prev {
			run++
			if run <= maxRun {
				b.WriteRune(r)
			}
		} else {
			prev = r
			run = 1
			b.WriteRune(r)
		}
	}
	return b.String()
}

func trimEdgeNonLetterDigit(s string) string {
	return strings.TrimFunc(s, func(r rune) bool {
		return !unicode.IsLetter(r) && !unicode.IsDigit(r)
	})
}

func trimMaskCandidate(s string) string {
	left := strings.TrimLeftFunc(s, func(r rune) bool {
		return !((r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') || r == 'đ')
	})
	return strings.TrimRightFunc(left, func(r rune) bool {
		return !((r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') || r == 'đ' || r == '*' || r == '#' || r == '@' || r == '!')
	})
}

type normalizedToken struct {
	lowerAccented     string
	accentedCollapsed string
	alphaOnly         string
	normDouble        string
	normSingle        string
	hasDiacritics     bool
}

func trimEdgeSentencePunct(s string) string {
	return strings.Trim(s, `!?.,;:"'()[]{}~`)
}

func normalizeTokenForLookup(raw string) normalizedToken {
	cleaned := strings.ToLower(stripZeroWidth(raw))
	lowerAccented := trimEdgeNonLetterDigit(cleaned)
	accentedCollapsed := collapseRepeats(lowerAccented, 1)
	leetSource := trimEdgeSentencePunct(cleaned)

	hasDiacritics := false
	for _, r := range lowerAccented {
		if _, ok := viDiacriticToASCII[r]; ok {
			hasDiacritics = true
			break
		}
	}

	var ascii strings.Builder
	ascii.Grow(len(leetSource))
	for _, r := range leetSource {
		if unicode.Is(unicode.Mn, r) {
			continue
		}
		if mapped, ok := leetMap[r]; ok {
			r = mapped
		}
		if folded, ok := viDiacriticToASCII[r]; ok {
			r = folded
		}
		if r >= 'a' && r <= 'z' {
			ascii.WriteRune(r)
		}
	}
	alphaOnly := ascii.String()

	return normalizedToken{
		lowerAccented:     lowerAccented,
		accentedCollapsed: accentedCollapsed,
		alphaOnly:         alphaOnly,
		normDouble:        collapseRepeats(alphaOnly, 2),
		normSingle:        collapseRepeats(alphaOnly, 1),
		hasDiacritics:     hasDiacritics,
	}
}

func isTokenOffensive(raw string) bool {
	cleaned := strings.ToLower(stripZeroWidth(raw))
	if cleaned == "" {
		return false
	}

	// 1. Wildcard/masked symbol evasions like "f*ck", "sh!t", "l*n", "đ*t".
	trimmedPunct := trimMaskCandidate(cleaned)
	if strings.ContainsAny(trimmedPunct, "*#@!") {
		for _, re := range obfuscatedMaskPatterns {
			if re.MatchString(trimmedPunct) {
				return true
			}
		}
	}

	nt := normalizeTokenForLookup(raw)
	if nt.lowerAccented == "" && nt.alphaOnly == "" {
		return false
	}

	// 2. Exact Vietnamese accented profanity check.
	if _, ok := viAccentedExact[nt.lowerAccented]; ok {
		return true
	}
	if _, ok := viAccentedExact[nt.accentedCollapsed]; ok {
		return true
	}

	// 3. Protect benign allowlisted words.
	if _, ok := profanityAllowlist[nt.lowerAccented]; ok {
		return false
	}
	if _, ok := profanityAllowlist[nt.alphaOnly]; ok {
		return false
	}
	if _, ok := profanityAllowlist[nt.normDouble]; ok {
		return false
	}

	// 4. Whole-token Vietnamese slang/teencode & English profanity checks.
	for _, c := range [3]string{nt.alphaOnly, nt.normDouble, nt.normSingle} {
		if c == "" {
			continue
		}
		if _, skip := accentRequiredVIBases[c]; skip {
			continue
		}
		if _, ok := viNormalizedTokens[c]; ok {
			return true
		}
		if _, ok := enExactTokens[c]; ok {
			return true
		}
	}

	// 5. Stem check for stretched/compound severe slurs/profanity.
	for _, sub := range severeSingleSubstrings {
		if strings.Contains(nt.normSingle, sub) {
			return true
		}
	}
	for _, sub := range severeDoubleSubstrings {
		if strings.Contains(nt.normDouble, sub) {
			return true
		}
	}

	return false
}

type tokenSpan struct {
	raw               string
	start             int // rune index
	end               int // rune index (exclusive)
	accentedCollapsed string
	norm              string
	hasDiacritics     bool
	isSingleLetter    bool
}

func tokenizeRunes(runes []rune) []tokenSpan {
	var spans []tokenSpan
	n := len(runes)
	i := 0
	for i < n {
		for i < n && unicode.IsSpace(runes[i]) {
			i++
		}
		if i >= n {
			break
		}
		start := i
		for i < n && !unicode.IsSpace(runes[i]) {
			i++
		}
		raw := string(runes[start:i])
		nt := normalizeTokenForLookup(raw)
		spans = append(spans, tokenSpan{
			raw:               raw,
			start:             start,
			end:               i,
			accentedCollapsed: nt.accentedCollapsed,
			norm:              nt.normDouble,
			hasDiacritics:     nt.hasDiacritics,
			isSingleLetter:    len(nt.normDouble) == 1,
		})
	}
	return spans
}

func maskRuneRange(runes []rune, start, end int) {
	for i := start; i < end && i < len(runes); i++ {
		if !unicode.IsSpace(runes[i]) {
			runes[i] = '*'
		}
	}
}

func isIntraSep(r rune) bool {
	return r == '.' || r == '_' || r == '-'
}

// ContainsProfanity reports whether text contains Vietnamese or English profanity.
func ContainsProfanity(text string) bool {
	if strings.TrimSpace(text) == "" {
		return false
	}
	clean := stripZeroWidth(text)
	return CensorProfanity(clean) != clean
}

// CensorProfanity replaces sensitive Vietnamese & English words/phrases with `*`,
// preserving benign words, punctuation, and spacing.
func CensorProfanity(text string) string {
	if text == "" {
		return text
	}
	clean := stripZeroWidth(text)
	runes := []rune(clean)
	spans := tokenizeRunes(runes)
	if len(spans) == 0 {
		return clean
	}

	mutated := false

	// Pass 1: Single-token & intra-token separator evasion ("f.u.c.k", "v.c.l", "hello_fuck").
	for _, sp := range spans {
		if strings.ContainsAny(sp.raw, "._-") {
			type subPart struct {
				start int
				end   int
				text  string
			}
			var parts []subPart
			pStart := -1
			for idx := sp.start; idx <= sp.end; idx++ {
				if idx < sp.end && !isIntraSep(runes[idx]) {
					if pStart == -1 {
						pStart = idx
					}
				} else if pStart != -1 {
					parts = append(parts, subPart{
						start: pStart,
						end:   idx,
						text:  string(runes[pStart:idx]),
					})
					pStart = -1
				}
			}
			if len(parts) >= 2 {
				maskedAnyPart := false
				for _, pt := range parts {
					if isTokenOffensive(pt.text) {
						maskRuneRange(runes, pt.start, pt.end)
						maskedAnyPart = true
						mutated = true
					}
				}
				if maskedAnyPart {
					continue
				}
				var joined strings.Builder
				for _, pt := range parts {
					joined.WriteString(pt.text)
				}
				if isTokenOffensive(joined.String()) {
					maskRuneRange(runes, sp.start, sp.end)
					mutated = true
					continue
				}
			}
		}

		if isTokenOffensive(sp.raw) {
			maskRuneRange(runes, sp.start, sp.end)
			mutated = true
		}
	}

	// Pass 2: Multi-word Vietnamese phrase matching (window sizes 2..4, diacritic-aware).
	for i := 0; i < len(spans); i++ {
		for win := 4; win >= 2; win-- {
			if i+win > len(spans) {
				continue
			}
			var accBuf, normBuf strings.Builder
			windowHasDiacritics := false
			validWindow := true
			for k := 0; k < win; k++ {
				sp := spans[i+k]
				if sp.norm == "" {
					validWindow = false
					break
				}
				if k > 0 {
					accBuf.WriteByte(' ')
					normBuf.WriteByte(' ')
				}
				accBuf.WriteString(sp.accentedCollapsed)
				normBuf.WriteString(sp.norm)
				if sp.hasDiacritics {
					windowHasDiacritics = true
				}
			}
			if !validWindow {
				continue
			}
			accPhrase := accBuf.String()
			normPhrase := normBuf.String()
			_, hitAcc := viAccentedPhrases[accPhrase]
			_, hitAlways := viAlwaysNormalizedPhrases[normPhrase]
			hitUnacc := false
			if !windowHasDiacritics {
				_, hitUnacc = viUnaccentedOnlyPhrases[normPhrase]
			}
			if hitAcc || hitAlways || hitUnacc {
				maskRuneRange(runes, spans[i].start, spans[i+win-1].end)
				mutated = true
				i += win - 1
				break
			}
		}
	}

	// Pass 3: Spaced-out single-letter evasion ("f u c k", "d u m a", "v c l", "đ m").
	runStart := -1
	for i := 0; i <= len(spans); i++ {
		isSingle := i < len(spans) && spans[i].isSingleLetter
		if isSingle && runStart == -1 {
			runStart = i
		} else if !isSingle && runStart != -1 {
			runLen := i - runStart
			if runLen >= 2 && runLen <= 12 {
				var joined strings.Builder
				for k := runStart; k < i; k++ {
					joined.WriteString(spans[k].raw)
				}
				if isTokenOffensive(joined.String()) {
					maskRuneRange(runes, spans[runStart].start, spans[i-1].end)
					mutated = true
				}
			}
			runStart = -1
		}
	}

	if !mutated {
		return clean
	}
	return string(runes)
}

func isOnlyMaskOrPunct(s string) bool {
	if s == "" {
		return false
	}
	for _, r := range s {
		if r != '*' && r != '_' && r != '.' && r != '-' && !unicode.IsSpace(r) {
			return false
		}
	}
	return true
}

// SanitizeUserText trims, bounds, and censors short user-provided text (names, signs, polls).
func SanitizeUserText(text string, maxRunes int, fallback string) string {
	trimmed := truncateRunes(strings.TrimSpace(stripZeroWidth(text)), maxRunes)
	if trimmed == "" {
		return fallback
	}
	censored := CensorProfanity(trimmed)
	if fallback != "" && isOnlyMaskOrPunct(censored) {
		return fallback
	}
	return censored
}
