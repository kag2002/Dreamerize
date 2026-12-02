package room

import "strings"

type InteractionSpec struct {
	ID         string
	DurationMs int64
	Radius     float64
	VibeBonus  int
	DefaultVFX string
	AutoEmote  string
	Kind       string // "solo", "pair", "knockback", "group", "wave"
}

type KnockbackSpec struct {
	BoopCooldownMs int64
	EmoteID        string
	EmoteTTLMs     int64
}

var interactionCatalog = map[string]InteractionSpec{
	"wave-hi":       {ID: "wave-hi", DurationMs: 1600, Radius: 4.5, VibeBonus: 2, DefaultVFX: "rainbow_stars", AutoEmote: "thumbsup", Kind: "wave"},
	"spin-twirl":    {ID: "spin-twirl", DurationMs: 1400, Radius: 0, VibeBonus: 1, DefaultVFX: "sakura_tails", AutoEmote: "sparkle", Kind: "solo"},
	"backflip":      {ID: "backflip", DurationMs: 1200, Radius: 0, VibeBonus: 2, DefaultVFX: "doge_wow_burst", Kind: "solo"},
	"sit-chill":     {ID: "sit-chill", DurationMs: 4000, Radius: 0, VibeBonus: 1, DefaultVFX: "tangerine_onsen", AutoEmote: "coffee", Kind: "solo"},
	"high-five":     {ID: "high-five", DurationMs: 1800, Radius: 4.5, VibeBonus: 3, DefaultVFX: "bonk_wave", AutoEmote: "clap", Kind: "pair"},
	"group-cheer":   {ID: "group-cheer", DurationMs: 2200, Radius: 7.0, VibeBonus: 4, DefaultVFX: "rainbow_stars", AutoEmote: "fire", Kind: "group"},
	"bonk-tap":      {ID: "bonk-tap", DurationMs: 1200, Radius: 3.8, VibeBonus: 2, DefaultVFX: "bonk_wave", AutoEmote: "bonk", Kind: "knockback"},
	"tea-toast":     {ID: "tea-toast", DurationMs: 2600, Radius: 5.0, VibeBonus: 3, DefaultVFX: "gold_coins", AutoEmote: "boba", Kind: "group"},
	"zen-meditate":  {ID: "zen-meditate", DurationMs: 4500, Radius: 0, VibeBonus: 2, DefaultVFX: "dragon_orb", AutoEmote: "sparkle", Kind: "solo"},
	"confetti-pop":  {ID: "confetti-pop", DurationMs: 1800, Radius: 5.5, VibeBonus: 3, DefaultVFX: "nyan_rainbow_trail", AutoEmote: "laugh", Kind: "solo"},
	"rock-out":      {ID: "rock-out", DurationMs: 2400, Radius: 5.0, VibeBonus: 2, DefaultVFX: "bongo_notes", AutoEmote: "music", Kind: "group"},
	"gg-salute":     {ID: "gg-salute", DurationMs: 2000, Radius: 5.0, VibeBonus: 3, DefaultVFX: "gold_coins", AutoEmote: "gg", Kind: "group"},
	"ghost-boo":     {ID: "ghost-boo", DurationMs: 1500, Radius: 4.2, VibeBonus: 2, DefaultVFX: "ecto_spirit_wisps", AutoEmote: "skull", Kind: "knockback"},
	"tea-zen":       {ID: "tea-zen", DurationMs: 3800, Radius: 0, VibeBonus: 2, DefaultVFX: "tea_steam_chill", AutoEmote: "coffee", Kind: "solo"},
	"rocket-launch": {ID: "rocket-launch", DurationMs: 1800, Radius: 0, VibeBonus: 3, DefaultVFX: "phoenix_flame", AutoEmote: "rocket", Kind: "solo"},
	"dab-pose":      {ID: "dab-pose", DurationMs: 1300, Radius: 0, VibeBonus: 2, DefaultVFX: "frost_ice_shards", AutoEmote: "sparkle", Kind: "solo"},
	"pizza-party":   {ID: "pizza-party", DurationMs: 2600, Radius: 5.5, VibeBonus: 3, DefaultVFX: "gold_coins", AutoEmote: "pizza", Kind: "group"},
	"violin-cry":    {ID: "violin-cry", DurationMs: 2200, Radius: 4.0, VibeBonus: 2, DefaultVFX: "hamster_violin_notes", AutoEmote: "cry", Kind: "wave"},
	"crown-bow":     {ID: "crown-bow", DurationMs: 2000, Radius: 4.8, VibeBonus: 3, DefaultVFX: "rainbow_stars", AutoEmote: "crown", Kind: "group"},
	"ocean-float":   {ID: "ocean-float", DurationMs: 3800, Radius: 0, VibeBonus: 2, DefaultVFX: "ocean_bubble_pop", AutoEmote: "rainbow", Kind: "solo"},
	"deal-shades":   {ID: "deal-shades", DurationMs: 1500, Radius: 0, VibeBonus: 2, DefaultVFX: "deal_shades_flash", AutoEmote: "shades", Kind: "solo"},
	"eureka-idea":   {ID: "eureka-idea", DurationMs: 1600, Radius: 0, VibeBonus: 2, DefaultVFX: "doge_wow_burst", AutoEmote: "bulb", Kind: "solo"},
	"moon-gaze":     {ID: "moon-gaze", DurationMs: 4000, Radius: 0, VibeBonus: 2, DefaultVFX: "moon_crescent_glow", AutoEmote: "sparkle", Kind: "solo"},
	"party-popper":  {ID: "party-popper", DurationMs: 2400, Radius: 5.5, VibeBonus: 4, DefaultVFX: "nyan_rainbow_trail", AutoEmote: "confetti", Kind: "group"},
	"forest-nap":    {ID: "forest-nap", DurationMs: 4200, Radius: 0, VibeBonus: 2, DefaultVFX: "forest_firefly_swirl", AutoEmote: "zzz", Kind: "solo"},
	"fist-bump":     {ID: "fist-bump", DurationMs: 1800, Radius: 4.2, VibeBonus: 3, DefaultVFX: "bonk_wave", AutoEmote: "thumbsup", Kind: "pair"},
	"star-wish":     {ID: "star-wish", DurationMs: 3800, Radius: 0, VibeBonus: 2, DefaultVFX: "rainbow_stars", AutoEmote: "sparkle", Kind: "solo"},
	"coffee-break":  {ID: "coffee-break", DurationMs: 2800, Radius: 5.0, VibeBonus: 3, DefaultVFX: "tea_steam_chill", AutoEmote: "coffee", Kind: "group"},
	"victory-jump":  {ID: "victory-jump", DurationMs: 1800, Radius: 0, VibeBonus: 3, DefaultVFX: "gold_coins", AutoEmote: "trophy", Kind: "solo"},
	"bongo-jam":     {ID: "bongo-jam", DurationMs: 2400, Radius: 5.5, VibeBonus: 3, DefaultVFX: "bongo_notes", AutoEmote: "music", Kind: "group"},
	"pedro-spin":    {ID: "pedro-spin", DurationMs: 2800, Radius: 5.5, VibeBonus: 3, DefaultVFX: "pedro_disco_spin", AutoEmote: "disco", Kind: "group"},
	"moo-chomp":     {ID: "moo-chomp", DurationMs: 1800, Radius: 4.5, VibeBonus: 2, DefaultVFX: "moo_deng_splash", AutoEmote: "hippo", Kind: "solo"},
	"this-is-fine":  {ID: "this-is-fine", DurationMs: 3800, Radius: 0, VibeBonus: 2, DefaultVFX: "fine_fire_ring", AutoEmote: "fine_mug", Kind: "solo"},
	"salad-nope":    {ID: "salad-nope", DurationMs: 2000, Radius: 5.0, VibeBonus: 2, DefaultVFX: "salad_nope_wave", AutoEmote: "salad", Kind: "group"},
	"maxwell-loop":  {ID: "maxwell-loop", DurationMs: 3000, Radius: 0, VibeBonus: 2, DefaultVFX: "maxwell_synth_spin", AutoEmote: "spin", Kind: "solo"},
	"im-fine-like":  {ID: "im-fine-like", DurationMs: 2400, Radius: 4.5, VibeBonus: 2, DefaultVFX: "sad_thumbs_spark", AutoEmote: "sad_like", Kind: "solo"},
	"uiia-spin":     {ID: "uiia-spin", DurationMs: 2600, Radius: 5.5, VibeBonus: 3, DefaultVFX: "uiia_vortex", AutoEmote: "uiia", Kind: "group"},
	"side-eye":      {ID: "side-eye", DurationMs: 2200, Radius: 5.0, VibeBonus: 2, DefaultVFX: "laser_glare", AutoEmote: "side_eye", Kind: "group"},
	"aqua-blush":    {ID: "aqua-blush", DurationMs: 3600, Radius: 0, VibeBonus: 2, DefaultVFX: "pink_gill_bubbles", AutoEmote: "axolotl", Kind: "solo"},
	"goose-honk":    {ID: "goose-honk", DurationMs: 2200, Radius: 5.5, VibeBonus: 3, DefaultVFX: "golden_honk_bell", AutoEmote: "honk", Kind: "group"},
	"corgi-shake":   {ID: "corgi-shake", DurationMs: 2200, Radius: 5.0, VibeBonus: 2, DefaultVFX: "corgi_heart_shake", AutoEmote: "corgi", Kind: "group"},
	"cow-boogie":    {ID: "cow-boogie", DurationMs: 2600, Radius: 5.5, VibeBonus: 3, DefaultVFX: "cow_disco_moo", AutoEmote: "cow_dance", Kind: "group"},
	"marmot-scream": {ID: "marmot-scream", DurationMs: 2000, Radius: 5.0, VibeBonus: 2, DefaultVFX: "marmot_sonic_scream", AutoEmote: "scream_aaa", Kind: "knockback"},
	"red-panda-boo": {ID: "red-panda-boo", DurationMs: 2200, Radius: 4.2, VibeBonus: 2, DefaultVFX: "red_panda_pounce", AutoEmote: "panda_boo", Kind: "knockback"},
	"keyboard-jam":  {ID: "keyboard-jam", DurationMs: 2800, Radius: 5.5, VibeBonus: 3, DefaultVFX: "keyboard_synth_wave", AutoEmote: "synth_keys", Kind: "group"},
	"borzoi-reach":  {ID: "borzoi-reach", DurationMs: 2200, Radius: 5.0, VibeBonus: 2, DefaultVFX: "borzoi_nose_extend", AutoEmote: "borzoi_nose", Kind: "wave"},
	"grumpy-nope":   {ID: "grumpy-nope", DurationMs: 2200, Radius: 4.5, VibeBonus: 2, DefaultVFX: "grumpy_nope_cloud", AutoEmote: "grumpy_no", Kind: "knockback"},
	"noot-noot":     {ID: "noot-noot", DurationMs: 2400, Radius: 5.5, VibeBonus: 3, DefaultVFX: "noot_trumpet_wave", AutoEmote: "noot_horn", Kind: "group"},
	"slime-bounce":  {ID: "slime-bounce", DurationMs: 2200, Radius: 5.0, VibeBonus: 2, DefaultVFX: "slime_king_bounce", AutoEmote: "slime_crown", Kind: "group"},
	"stonks-pump":   {ID: "stonks-pump", DurationMs: 2600, Radius: 5.5, VibeBonus: 3, DefaultVFX: "stonks_arrow_boom", AutoEmote: "stonks_chart", Kind: "group"},
}

var targetedKnockbackSpecs = map[string]KnockbackSpec{
	"bonk-tap":      {BoopCooldownMs: 900, EmoteID: "bonk", EmoteTTLMs: 2600},
	"ghost-boo":     {BoopCooldownMs: 700, EmoteID: "question", EmoteTTLMs: 2400},
	"red-panda-boo": {BoopCooldownMs: 650, EmoteID: "panda_boo", EmoteTTLMs: 2400},
	"marmot-scream": {BoopCooldownMs: 650, EmoteID: "scream_aaa", EmoteTTLMs: 2200},
	"grumpy-nope":   {BoopCooldownMs: 650, EmoteID: "grumpy_no", EmoteTTLMs: 2200},
}

func makeSet(items ...string) map[string]struct{} {
	m := make(map[string]struct{}, len(items))
	for _, s := range items {
		m[s] = struct{}{}
	}
	return m
}

var (
	validCharacters = makeSet(
		"meo-huh", "shiba-wheelchair", "vit-cam-dao", "capybara-chill", "cheems-buff", "meo-bongo",
		"tieu-ky-lan", "tieu-thanh-long", "ho-ly-chin-duoi", "tieu-phuong-hoang", "meo-than-tai", "robot-thu-cung",
		"pepe-sadge", "doge-classic", "nyan-pop", "meo-khoc-chuoi", "hac-long-nhi", "meo-popcat",
		"ech-uong-tra", "gau-truc-tre", "kim-quy-than", "meo-bong-ma", "chuot-hamster-khoc", "canh-cut-dab",
		"bach-tuoc-vui", "bach-ho-than", "ech-pepe-deal", "cho-shiba-hat", "tho-ngoc-trang", "tinh-linh-cay",
		"gau-meo-pedro", "ha-ma-moo-deng", "cho-this-is-fine", "meo-an-rau", "meo-xoay-maxwell", "meo-khoc-like",
		"meo-xoay-uiia", "cho-liec-mat", "ky-giong-hong", "ngong-troll", "corgi-lac-mong", "bo-sua-nhay",
		"soc-het-to", "gau-truc-do", "meo-ban-phim", "dom-lua-be", "khuc-go-mam", "rai-ca-cute",
		"tinh-linh-may", "nam-phat-sang", "den-long-nho", "hai-cau-mochi", "axolotl-hong", "cho-mui-dai",
		"meo-cau-co", "chim-noot-noot", "vua-slime", "nguoi-stonks",
	)

	validEmotes = makeSet(
		"question", "laugh", "thumbsup", "heart", "angry", "zzz", "dance", "cry", "clap", "mindblown",
		"fire", "coffee", "bonk", "stonks", "sparkle", "skull", "boba", "gg", "rip", "rocket",
		"music", "popcorn", "trophy", "crown", "rainbow", "pizza", "shades", "ghost", "bulb", "confetti",
		"disco", "salad", "hippo", "fine_mug", "spin", "sad_like", "uiia", "side_eye", "axolotl", "honk",
		"corgi", "cow_dance", "scream_aaa", "panda_boo", "synth_keys", "borzoi_nose", "grumpy_no",
		"noot_horn", "slime_crown", "stonks_chart",
	)

	validLocomotions = makeSet(
		"walk", "skateboard", "wheelchair", "cloud", "superman", "rocket-wheelchair",
		"ufo-abduct", "plastic-chair", "flying-slipper", "toilet-jet", "shopping-cart", "rainbow-nyan",
	)

	validHats         = makeSet("none", "party", "crown", "wizard", "tangerine")
	validGlasses      = makeSet("none", "shades", "pixel")
	validHelds        = makeSet("none", "boba", "keyboard", "sword", "pencil")
	validStickers     = makeSet("huh", "bonk", "chill", "stonks", "fire", "heart10", "sadge", "smudge", "doge", "pedro")
	validCombineForms = makeSet("loaf-cat", "knight-duck", "zen-capybara", "dragon-lord")
	combineFormList   = []string{"loaf-cat", "knight-duck", "zen-capybara", "dragon-lord"}
	validRoles        = makeSet("host", "member", "intern")
	validAnimStates   = makeSet("idle", "walk", "jump", "action", "boop", "contagion")
)

var (
	comboKeywords = []struct {
		key  string
		list []string
	}{
		{"deal", []string{"deal", "chốt", "chot", "ship"}},
		{"fire", []string{"fire", "đỉnh", "dinh", "goat", "pog"}},
		{"rip", []string{"rip", "toang", "doom", "bruh"}},
	}
	agreeKeywords    = []string{"+1", "agree", "yes", "đồng ý", "dong y", "ok", "lgtm"}
	disagreeKeywords = []string{"-1", "disagree", "no", "phản đối", "phan doi", "không", "khong", "nope"}
)

func DetectComboKeyword(text string) string {
	lower := strings.ToLower(strings.TrimSpace(text))
	if lower == "" {
		return ""
	}
	for _, entry := range comboKeywords {
		for _, kw := range entry.list {
			if lower == kw || strings.Contains(lower, kw) {
				return entry.key
			}
		}
	}
	return ""
}

func DetectQuickVoteTag(text string) string {
	lower := strings.ToLower(strings.TrimSpace(text))
	if lower == "" {
		return ""
	}
	for _, kw := range agreeKeywords {
		if lower == kw || strings.HasPrefix(lower, kw+" ") {
			return "agree"
		}
	}
	for _, kw := range disagreeKeywords {
		if lower == kw || strings.HasPrefix(lower, kw+" ") {
			return "disagree"
		}
	}
	return ""
}
