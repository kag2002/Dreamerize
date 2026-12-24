package room

import (
	"fmt"
	"math"
	"sort"
	"strings"
)

const (
	BoopCooldownMs        int64   = 1500
	ComboWindowMs         int64   = 3000
	ComboCooldownMs       int64   = 8000
	ComboMinParticipants          = 5
	StickerTTLMs          int64   = 30_000
	StickerMaxPerOwner            = 5
	MicroEventTTLMs          int64   = 45_000
	MicroEventClaimMaxDist           = 4.5 // latency-tolerant server check (client checks 2.2m)
	MicroEventClaimMaxHeight         = 5.0 // vertical guard so high flyers cannot claim ground items
	BoopReportMaxDist                = 4.5 // latency-tolerant server check (client checks 1.9m)
	BoopReportMaxHeight              = 3.5 // vertical guard so overhead flyers never collide with ground users
	InteractionMaxVerticalGap        = 4.2
	PowerUpDurationMs     int64   = 20_000
	CombineRange                  = 8.0
	StudyHubHeight                = 13.0
	MaxWorldCoord                 = 2500.0
	MaxWorldSpeed                 = 45.0
	MaxBoopEventsPerFlush         = 12
	MaxPendingEventsPerFlush      = 64
	MaxCombineOffers              = 64
	MaxGroupPartners              = 6
)

var microEventKinds = []struct {
	kind   string
	reward string
}{
	{"tangerine", "aura"},
	{"mystery_box", "giant"},
	{"knife_duck", "speed"},
}

type comboEntry struct {
	playerID  string
	timestamp int64
}

// RoomSimulation is a thin, event-driven room state store designed to run
// at massive scale (thousands of concurrent rooms per Go node).
//
// Physics, circle-circle separation, bot wandering, study sky-hub bobbing,
// micro-event trajectory interpolation, and spatial vote tallies are offloaded
// to the client. The server keeps authoritative state, cheap O(1) sanity/anti-cheat
// validation, and emits compact incremental deltas (RoomDeltaPayload).
type RoomSimulation struct {
	RoomCode      string
	SpaceSlug     string
	IsPublic      bool
	SilentMode    bool
	RoleSwapMode  bool
	MagnifyEmotes bool
	SpawnCenter   Vec3
	VotingZone    VotingZoneState
	VibeMetrics   VibeMetrics
	Players       map[string]*SpiritPlayerState
	Stickers      []FloorSticker
	MicroEvent    *ActiveMicroEvent
	CombineOffers []CombineOffer
	StudyHub      *Vec3

	studyReturnPos       map[string]Vec3
	pairCooldowns        map[string]int64
	contagionImmuneUntil map[string]int64
	comboWindow          map[string][]comboEntry
	comboCooldownUntil   int64
	seqCounter           int64

	// Incremental delta tracking (cleared on every BuildDelta flush)
	dirtyMoves     map[string]struct{}
	dirtyPlayers   map[string]struct{}
	removedPlayers []string
	roomMetaDirty  bool
	pendingEvents  []RoomEvent
	boopFlushed    int
}

type SimulationOptions struct {
	RoomCode    string
	SpaceSlug   string
	IsPublic    bool
	SpawnCenter Vec3
	NowMs       int64
}

type AddPlayerInput struct {
	ID          string
	Name        string
	Role        string
	CharacterID string
	Pos         *Vec3
	Locomotion  string
	NowMs       int64
}

func NewRoomSimulation(opts SimulationOptions) *RoomSimulation {
	return &RoomSimulation{
		RoomCode:    opts.RoomCode,
		SpaceSlug:   opts.SpaceSlug,
		IsPublic:    opts.IsPublic,
		SpawnCenter: opts.SpawnCenter,
		VotingZone: VotingZoneState{
			Active: false,
			Center: opts.SpawnCenter,
			Radius: 10,
		},
		VibeMetrics:          VibeMetrics{VibeScore: 25},
		Players:              make(map[string]*SpiritPlayerState, 32),
		Stickers:             make([]FloorSticker, 0, 16),
		CombineOffers:        make([]CombineOffer, 0, 8),
		studyReturnPos:       make(map[string]Vec3, 8),
		pairCooldowns:        make(map[string]int64, 32),
		contagionImmuneUntil: make(map[string]int64, 16),
		comboWindow:          make(map[string][]comboEntry, 4),
		dirtyMoves:           make(map[string]struct{}, 32),
		dirtyPlayers:         make(map[string]struct{}, 16),
		removedPlayers:       make([]string, 0, 8),
		pendingEvents:        make([]RoomEvent, 0, 16),
	}
}

func (s *RoomSimulation) nextID(prefix string) string {
	s.seqCounter++
	return fmt.Sprintf("%s_%d", prefix, s.seqCounter)
}

func (s *RoomSimulation) bumpVibe(delta int) {
	next := s.VibeMetrics.VibeScore + delta
	if next < 0 {
		next = 0
	} else if next > 100 {
		next = 100
	}
	if next != s.VibeMetrics.VibeScore {
		s.VibeMetrics.VibeScore = next
		s.roomMetaDirty = true
	}
}

func (s *RoomSimulation) markPlayerDirty(id string) {
	s.dirtyPlayers[id] = struct{}{}
	delete(s.dirtyMoves, id)
}

func (s *RoomSimulation) markMoveDirty(id string) {
	if _, full := s.dirtyPlayers[id]; !full {
		s.dirtyMoves[id] = struct{}{}
	}
}

func (s *RoomSimulation) HasPendingDelta() bool {
	return s.roomMetaDirty ||
		len(s.dirtyMoves) > 0 ||
		len(s.dirtyPlayers) > 0 ||
		len(s.removedPlayers) > 0 ||
		len(s.pendingEvents) > 0
}

func (s *RoomSimulation) AddPlayer(in AddPlayerInput) *SpiritPlayerState {
	role := in.Role
	if _, ok := validRoles[role]; !ok {
		role = "member"
	}
	charID := in.CharacterID
	if _, ok := validCharacters[charID]; !ok {
		charID = "meo-huh"
	}
	loco := in.Locomotion
	if _, ok := validLocomotions[loco]; !ok {
		loco = "walk"
	}
	name := SanitizeUserText(in.Name, 20, "Spirit")

	var spawnPos Vec3
	if in.Pos != nil {
		spawnPos = clampVec3(*in.Pos)
	} else if len(s.Players) == 0 {
		spawnPos = s.SpawnCenter
	} else {
		idx := float64(len(s.Players))
		angle := math.Mod(idx*2.39996, math.Pi*2)
		radius := 2.4 + float64(len(s.Players)%3)*0.7
		spawnPos = Vec3{
			s.SpawnCenter[0] + math.Cos(angle)*radius,
			s.SpawnCenter[1],
			s.SpawnCenter[2] + math.Sin(angle)*radius,
		}
	}

	p := &SpiritPlayerState{
		ID:          in.ID,
		Name:        name,
		Role:        role,
		CharacterID: charID,
		Locomotion:  loco,
		Accessories: AccessoryState{
			Hat:     "none",
			Glasses: "none",
			Held:    "none",
		},
		Pos:       spawnPos,
		Vel:       Vec2{0, 0},
		Facing:    1,
		AnimState: "idle",
		JoinedAt:  in.NowMs,
	}

	s.Players[p.ID] = p
	s.markPlayerDirty(p.ID)
	return p
}

func (s *RoomSimulation) RemovePlayer(id string) bool {
	existing, ok := s.Players[id]
	if !ok {
		return false
	}

	if existing.CombinedWithID != nil {
		if partner, pok := s.Players[*existing.CombinedWithID]; pok &&
			partner.CombinedWithID != nil && *partner.CombinedWithID == id {
			partner.CombinedWithID = nil
			partner.CombinedForm = nil
			s.markPlayerDirty(partner.ID)
		}
	}

	delete(s.Players, id)
	delete(s.dirtyMoves, id)
	delete(s.dirtyPlayers, id)
	delete(s.studyReturnPos, id)
	delete(s.contagionImmuneUntil, id)

	s.removedPlayers = append(s.removedPlayers, id)
	s.refreshStudyHub()

	// Remove combine offers involving this player.
	if len(s.CombineOffers) > 0 {
		write := 0
		for _, o := range s.CombineOffers {
			if o.FromID != id && o.ToID != id {
				s.CombineOffers[write] = o
				write++
			}
		}
		if write != len(s.CombineOffers) {
			s.CombineOffers = s.CombineOffers[:write]
			s.roomMetaDirty = true
		}
	}

	// Clean pair cooldowns referencing this player.
	prefix := id + "|"
	suffix := "|" + id
	for k := range s.pairCooldowns {
		if strings.HasPrefix(k, prefix) || strings.HasSuffix(k, suffix) {
			delete(s.pairCooldowns, k)
		}
	}

	return true
}

func (s *RoomSimulation) ApplyMoveInput(id string, pos Vec3, vel Vec2, facing int, animState string, nowMs int64) {
	p, ok := s.Players[id]
	if !ok {
		return
	}

	if facing != -1 {
		facing = 1
	}

	if p.Studying {
		// While studying, position is computed deterministically by clients around studyHub.
		if p.Facing != facing {
			p.Facing = facing
			s.markMoveDirty(id)
		}
		return
	}

	safePos := clampVec3(pos)
	safeVel := clampVec2(vel)
	speed := math.Hypot(safeVel[0], safeVel[1])

	p.Pos = safePos
	p.Vel = safeVel
	p.Facing = facing

	if !(nowMs < p.ActionUntil && p.AnimState == "action") &&
		!(nowMs < p.BoopCooldownUntil && p.AnimState == "boop") {
		if _, valid := validAnimStates[animState]; valid {
			p.AnimState = animState
		} else if speed > 0.05 {
			p.AnimState = "walk"
		} else {
			p.AnimState = "idle"
		}
	}

	s.markMoveDirty(id)
}

// HandleBoopReport validates a client-detected collision boop in O(1) without
// running a server-side spatial-hash physics step.
func (s *RoomSimulation) HandleBoopReport(actorID, partnerID string, nowMs int64) bool {
	if actorID == partnerID {
		return false
	}
	a, okA := s.Players[actorID]
	b, okB := s.Players[partnerID]
	if !okA || !okB || a.Studying || b.Studying {
		return false
	}

	if math.Abs(b.Pos[1]-a.Pos[1]) >= BoopReportMaxHeight {
		return false
	}
	dist := math.Hypot(b.Pos[0]-a.Pos[0], b.Pos[2]-a.Pos[2])
	if dist > BoopReportMaxDist {
		return false
	}

	pairKey := orderedPairKey(a.ID, b.ID)
	if until, ok := s.pairCooldowns[pairKey]; ok && until > nowMs {
		return false
	}
	s.pairCooldowns[pairKey] = nowMs + BoopCooldownMs

	a.AnimState = "boop"
	b.AnimState = "boop"
	a.BoopCooldownUntil = nowMs + 600
	b.BoopCooldownUntil = nowMs + 600
	s.markMoveDirty(a.ID)
	s.markMoveDirty(b.ID)

	s.VibeMetrics.TotalBoops++
	s.bumpVibe(2)
	s.roomMetaDirty = true

	if s.boopFlushed < MaxBoopEventsPerFlush && len(s.pendingEvents) < MaxPendingEventsPerFlush {
		s.boopFlushed++
		mid := Vec3{(a.Pos[0] + b.Pos[0]) * 0.5, a.Pos[1], (a.Pos[2] + b.Pos[2]) * 0.5}
		s.pendingEvents = append(s.pendingEvents, RoomEvent{
			Type:      "boop",
			PlayerA:   a.ID,
			PlayerB:   b.ID,
			Pos:       &mid,
			Timestamp: nowMs,
		})
	}
	return true
}

func (s *RoomSimulation) SetStudying(id string, studying bool, nowMs int64) {
	p, ok := s.Players[id]
	if !ok || p.Studying == studying {
		return
	}

	if studying {
		s.studyReturnPos[id] = p.Pos
		if s.StudyHub == nil {
			hub := Vec3{p.Pos[0], p.Pos[1] + StudyHubHeight, p.Pos[2]}
			s.StudyHub = &hub
			s.roomMetaDirty = true
		}
		p.Studying = true
		p.StudyingSince = nowMs
		p.Vel = Vec2{0, 0}
		p.AnimState = "idle"
		p.PendingContagion = nil
		s.bumpVibe(1)
	} else {
		p.Studying = false
		p.StudyingSince = 0
		if back, hasBack := s.studyReturnPos[id]; hasBack {
			p.Pos = back
			delete(s.studyReturnPos, id)
		}
		p.Vel = Vec2{0, 0}
		p.AnimState = "idle"
		s.refreshStudyHub()
	}

	s.markPlayerDirty(id)
}

func (s *RoomSimulation) refreshStudyHub() {
	for _, p := range s.Players {
		if p.Studying {
			return
		}
	}
	if s.StudyHub != nil {
		s.StudyHub = nil
		s.roomMetaDirty = true
	}
}

func (s *RoomSimulation) TriggerAction(id string, nowMs int64) {
	p, ok := s.Players[id]
	if !ok {
		return
	}
	p.AnimState = "action"
	p.ActionUntil = nowMs + 900
	s.bumpVibe(1)
	s.markMoveDirty(id)
}

func (s *RoomSimulation) TriggerInteraction(id, interactionID string, nowMs int64) {
	p, ok := s.Players[id]
	if !ok {
		return
	}
	spec, valid := interactionCatalog[interactionID]
	if !valid {
		return
	}

	var partnerID *string
	p.ActiveInteraction = &ActiveInteractionState{
		ID:        spec.ID,
		StartedAt: nowMs,
		ExpiresAt: nowMs + spec.DurationMs,
	}
	p.AnimState = "action"
	actionDur := spec.DurationMs
	if actionDur > 1600 {
		actionDur = 1600
	}
	if nowMs+actionDur > p.ActionUntil {
		p.ActionUntil = nowMs + actionDur
	}

	if spec.AutoEmote != "" {
		s.SendEmote(id, spec.AutoEmote, false, "", nowMs)
	}

	switch spec.Kind {
	case "pair":
		if nearest := s.findNearestPlayer(p, spec.Radius); nearest != nil {
			pid := nearest.ID
			partnerID = &pid
			p.ActiveInteraction.PartnerID = &pid
			s.applyPartnerInteraction(nearest, id, spec, 1200, nowMs, false)
			s.bumpVibe(spec.VibeBonus + 2)
		} else {
			s.bumpVibe(spec.VibeBonus)
		}
	case "knockback":
		if nearest := s.findNearestPlayer(p, spec.Radius); nearest != nil {
			if kb, hasKB := targetedKnockbackSpecs[spec.ID]; hasKB {
				pid := nearest.ID
				partnerID = &pid
				p.ActiveInteraction.PartnerID = &pid
				nearest.AnimState = "boop"
				nearest.BoopCooldownUntil = nowMs + kb.BoopCooldownMs
				nearest.ActiveEmote = &ActiveEmoteState{
					ID:        kb.EmoteID,
					ExpiresAt: nowMs + kb.EmoteTTLMs,
				}
				s.markPlayerDirty(nearest.ID)
			}
		}
		s.bumpVibe(spec.VibeBonus)
	case "group":
		nearby := s.findNearbyPlayers(p, spec.Radius, MaxGroupPartners)
		for _, other := range nearby {
			s.applyPartnerInteraction(other, id, spec, 1100, nowMs, true)
		}
		bonus := len(nearby)
		if bonus > 4 {
			bonus = 4
		}
		s.bumpVibe(spec.VibeBonus + bonus)
	case "wave":
		if nearest := s.findNearestPlayer(p, spec.Radius); nearest != nil {
			pid := nearest.ID
			partnerID = &pid
			p.ActiveInteraction.PartnerID = &pid
		}
		s.bumpVibe(spec.VibeBonus)
	default:
		s.bumpVibe(spec.VibeBonus)
	}

	s.markPlayerDirty(id)
	pos := p.Pos
	s.pendingEvents = append(s.pendingEvents, RoomEvent{
		Type:          "interaction",
		PlayerID:      id,
		PartnerID:     partnerID,
		InteractionID: spec.ID,
		VFX:           spec.DefaultVFX,
		Pos:           &pos,
		Timestamp:     nowMs,
	})
}

func (s *RoomSimulation) applyPartnerInteraction(partner *SpiritPlayerState, actorID string, spec InteractionSpec, actionWindowMs, nowMs int64, includeAutoEmote bool) {
	aid := actorID
	partner.ActiveInteraction = &ActiveInteractionState{
		ID:        spec.ID,
		StartedAt: nowMs,
		ExpiresAt: nowMs + spec.DurationMs,
		PartnerID: &aid,
	}
	partner.AnimState = "action"
	if nowMs+actionWindowMs > partner.ActionUntil {
		partner.ActionUntil = nowMs + actionWindowMs
	}
	if includeAutoEmote && spec.AutoEmote != "" {
		partner.ActiveEmote = &ActiveEmoteState{
			ID:        spec.AutoEmote,
			ExpiresAt: nowMs + 2600,
		}
	}
	s.markPlayerDirty(partner.ID)
}

func (s *RoomSimulation) ChangeCharacter(id, charID string) {
	p, ok := s.Players[id]
	if !ok {
		return
	}
	if _, valid := validCharacters[charID]; !valid {
		return
	}
	if p.CharacterID != charID {
		p.CharacterID = charID
		s.markPlayerDirty(id)
	}
}

func (s *RoomSimulation) SendChat(id, text string, nowMs int64) bool {
	p, ok := s.Players[id]
	if !ok {
		return false
	}
	trimmed := SanitizeUserText(text, 140, "")
	if trimmed == "" {
		return false
	}
	moderated := CensorProfanity(trimmed)

	voteTagStr := DetectQuickVoteTag(moderated)
	var voteTag *string
	if voteTagStr != "" {
		vt := voteTagStr
		voteTag = &vt
		if voteTagStr == "agree" {
			s.VotingZone.QuickVoteAgree++
		} else {
			s.VotingZone.QuickVoteDisagree++
		}
		s.roomMetaDirty = true
	}

	ttl := int64(5000)
	if s.SilentMode {
		ttl = 2800
	}
	p.ActiveChat = &ActiveChatState{
		Text:      moderated,
		VoteTag:   voteTag,
		ExpiresAt: nowMs + ttl,
	}

	if comboKey := DetectComboKeyword(moderated); comboKey != "" {
		s.recordComboAndEvaluate(comboKey, id, nowMs)
	}

	s.bumpVibe(1)
	s.markPlayerDirty(id)
	return true
}

func (s *RoomSimulation) SendEmote(id, emoteID string, magnified bool, contagionSourceID string, nowMs int64) bool {
	p, ok := s.Players[id]
	if !ok {
		return false
	}
	if _, valid := validEmotes[emoteID]; !valid {
		return false
	}

	isContagious := emoteID == "zzz" || emoteID == "dance"
	isMag := magnified || s.MagnifyEmotes
	p.ActiveEmote = &ActiveEmoteState{
		ID:         emoteID,
		Magnified:  isMag,
		ExpiresAt:  nowMs + 3500,
		Contagious: isContagious,
	}
	p.PendingContagion = nil

	if contagionSourceID != "" && contagionSourceID != id {
		if _, srcExists := s.Players[contagionSourceID]; srcExists {
			p.AnimState = "contagion"
			p.ActionUntil = nowMs + 700
			if len(s.pendingEvents) < MaxPendingEventsPerFlush {
				s.pendingEvents = append(s.pendingEvents, RoomEvent{
					Type:      "domino",
					SourceID:  contagionSourceID,
					TargetID:  id,
					EmoteID:   emoteID,
					Timestamp: nowMs,
				})
			}
		}
	}

	s.recordComboAndEvaluate(emoteID, id, nowMs)
	s.bumpVibe(1)
	s.markPlayerDirty(id)
	return true
}

func (s *RoomSimulation) DeclineContagion(id string, nowMs int64) {
	p, ok := s.Players[id]
	if !ok {
		return
	}
	p.PendingContagion = nil
	s.contagionImmuneUntil[id] = nowMs + 1500
	s.markPlayerDirty(id)
}

func (s *RoomSimulation) UpdateAccessories(id string, patch *AccessoriesPatch) {
	p, ok := s.Players[id]
	if !ok || patch == nil {
		return
	}
	changed := false
	if patch.Hat != nil {
		if _, valid := validHats[*patch.Hat]; valid && p.Accessories.Hat != *patch.Hat {
			p.Accessories.Hat = *patch.Hat
			changed = true
		}
	}
	if patch.Glasses != nil {
		if _, valid := validGlasses[*patch.Glasses]; valid && p.Accessories.Glasses != *patch.Glasses {
			p.Accessories.Glasses = *patch.Glasses
			changed = true
		}
	}
	if patch.Held != nil {
		if _, valid := validHelds[*patch.Held]; valid && p.Accessories.Held != *patch.Held {
			p.Accessories.Held = *patch.Held
			changed = true
		}
	}
	if patch.StatusSign != nil {
		clean := SanitizeUserText(*patch.StatusSign, 32, "")
		if p.Accessories.StatusSign != clean {
			p.Accessories.StatusSign = clean
			changed = true
		}
	}
	if changed {
		s.markPlayerDirty(id)
	}
}

func (s *RoomSimulation) SetLocomotion(id, mode string) {
	p, ok := s.Players[id]
	if !ok {
		return
	}
	if _, valid := validLocomotions[mode]; !valid {
		return
	}
	if p.Locomotion != mode {
		p.Locomotion = mode
		s.markPlayerDirty(id)
	}
}

func (s *RoomSimulation) PlaceSticker(id, stickerID string, pos Vec3, yaw *float64, nowMs int64) bool {
	p, ok := s.Players[id]
	if !ok {
		return false
	}
	if _, valid := validStickers[stickerID]; !valid {
		return false
	}

	// Prune expired stickers lazily.
	write := 0
	ownerCount := 0
	oldestOwnerIdx := -1
	for _, st := range s.Stickers {
		if nowMs < st.ExpiresAt {
			if st.OwnerID == id {
				if oldestOwnerIdx == -1 {
					oldestOwnerIdx = write
				}
				ownerCount++
			}
			s.Stickers[write] = st
			write++
		}
	}
	s.Stickers = s.Stickers[:write]

	if ownerCount >= StickerMaxPerOwner && oldestOwnerIdx >= 0 {
		s.Stickers = append(s.Stickers[:oldestOwnerIdx], s.Stickers[oldestOwnerIdx+1:]...)
	}

	safeYaw := 0.0
	if yaw != nil && !math.IsNaN(*yaw) && !math.IsInf(*yaw, 0) {
		safeYaw = *yaw
	}

	s.Stickers = append(s.Stickers, FloorSticker{
		ID:        s.nextID("stk"),
		StickerID: stickerID,
		OwnerID:   id,
		OwnerName: p.Name,
		Pos:       clampVec3(pos),
		Yaw:       safeYaw,
		CreatedAt: nowMs,
		ExpiresAt: nowMs + StickerTTLMs,
	})
	s.bumpVibe(1)
	s.roomMetaDirty = true
	return true
}

func (s *RoomSimulation) ToggleVotingZone(active bool, center *Vec3, question, agreeLabel, disagreeLabel string) {
	s.VotingZone.Active = active
	if center != nil {
		s.VotingZone.Center = clampVec3(*center)
	}
	if question != "" {
		nextQ := SanitizeUserText(question, 96, "")
		if nextQ != s.VotingZone.Question {
			s.VotingZone.QuickVoteAgree = 0
			s.VotingZone.QuickVoteDisagree = 0
		}
		s.VotingZone.Question = nextQ
	}
	if agreeLabel != "" {
		s.VotingZone.AgreeLabel = SanitizeUserText(agreeLabel, 24, "")
	}
	if disagreeLabel != "" {
		s.VotingZone.DisagreeLabel = SanitizeUserText(disagreeLabel, 24, "")
	}
	s.roomMetaDirty = true
}

func (s *RoomSimulation) ToggleSilentMode(silent bool) {
	if s.SilentMode != silent {
		s.SilentMode = silent
		s.roomMetaDirty = true
	}
}

func (s *RoomSimulation) ToggleRoleSwap(swap bool) {
	if s.RoleSwapMode != swap {
		s.RoleSwapMode = swap
		s.roomMetaDirty = true
	}
}

func (s *RoomSimulation) ToggleMagnifyEmotes(mag bool) {
	if s.MagnifyEmotes != mag {
		s.MagnifyEmotes = mag
		s.roomMetaDirty = true
	}
}

func (s *RoomSimulation) OfferCombine(fromID, targetID, formID string, nowMs int64) bool {
	from, ok := s.Players[fromID]
	if !ok {
		return false
	}

	var target *SpiritPlayerState
	if targetID != "" {
		if targetID == fromID {
			return false
		}
		target = s.Players[targetID]
	} else {
		target = s.findNearestPlayer(from, CombineRange)
	}
	if target == nil {
		return false
	}

	chosenForm := formID
	if _, valid := validCombineForms[chosenForm]; !valid {
		chosenForm = combineFormList[int(s.seqCounter)%len(combineFormList)]
	}

	// Deduplicate existing offer between same pair.
	write := 0
	for _, o := range s.CombineOffers {
		if !(o.FromID == from.ID && o.ToID == target.ID) && nowMs < o.ExpiresAt {
			s.CombineOffers[write] = o
			write++
		}
	}
	s.CombineOffers = s.CombineOffers[:write]

	if len(s.CombineOffers) >= MaxCombineOffers {
		// Evict oldest offer to keep memory bounded under spam.
		s.CombineOffers = s.CombineOffers[1:]
	}

	s.CombineOffers = append(s.CombineOffers, CombineOffer{
		ID:        s.nextID("cmb"),
		FromID:    from.ID,
		FromName:  from.Name,
		ToID:      target.ID,
		FormID:    chosenForm,
		ExpiresAt: nowMs + 15_000,
	})
	s.roomMetaDirty = true
	return true
}

func (s *RoomSimulation) AcceptCombine(playerID, offerID string, nowMs int64) bool {
	idx := -1
	for i, o := range s.CombineOffers {
		if o.ID == offerID && o.ToID == playerID && o.ExpiresAt > nowMs {
			idx = i
			break
		}
	}
	if idx == -1 {
		return false
	}

	offer := s.CombineOffers[idx]
	s.CombineOffers = append(s.CombineOffers[:idx], s.CombineOffers[idx+1:]...)

	from, okA := s.Players[offer.FromID]
	to, okB := s.Players[offer.ToID]
	if !okA || !okB {
		s.roomMetaDirty = true
		return false
	}

	s.clearCombinePartner(from)
	s.clearCombinePartner(to)

	formA := offer.FormID
	formB := offer.FormID
	toID := to.ID
	fromID := from.ID
	from.CombinedForm = &formA
	from.CombinedWithID = &toID
	to.CombinedForm = &formB
	to.CombinedWithID = &fromID

	s.markPlayerDirty(from.ID)
	s.markPlayerDirty(to.ID)
	s.bumpVibe(5)
	s.roomMetaDirty = true

	s.pendingEvents = append(s.pendingEvents, RoomEvent{
		Type:      "combine_accepted",
		PlayerA:   from.ID,
		PlayerB:   to.ID,
		FormID:    offer.FormID,
		Timestamp: nowMs,
	})
	return true
}

func (s *RoomSimulation) clearCombinePartner(p *SpiritPlayerState) {
	if p.CombinedWithID != nil {
		if prev, ok := s.Players[*p.CombinedWithID]; ok && prev.CombinedWithID != nil && *prev.CombinedWithID == p.ID {
			prev.CombinedWithID = nil
			prev.CombinedForm = nil
			s.markPlayerDirty(prev.ID)
		}
	}
	p.CombinedWithID = nil
	p.CombinedForm = nil
}

func (s *RoomSimulation) SpawnMicroEvent(nowMs int64) *ActiveMicroEvent {
	pick := microEventKinds[int(s.seqCounter)%len(microEventKinds)]
	angle := math.Mod(float64(s.seqCounter)*1.7, math.Pi*2)
	startX := clampFloat(s.SpawnCenter[0]+math.Cos(angle)*7, -14, 14)
	startZ := clampFloat(s.SpawnCenter[2]+math.Sin(angle)*7, -14, 14)

	ev := &ActiveMicroEvent{
		ID:        s.nextID("mev"),
		Kind:      pick.kind,
		Pos:       Vec3{startX, s.SpawnCenter[1], startZ},
		Vel:       Vec2{2.4 * math.Cos(angle+0.8), 2.4 * math.Sin(angle+0.8)},
		Reward:    pick.reward,
		StartedAt: nowMs,
		ExpiresAt: nowMs + MicroEventTTLMs,
	}
	s.MicroEvent = ev
	s.roomMetaDirty = true
	return ev
}

// EvalMicroEventPos computes the deterministic bouncing position of a micro-event
// inside [-18, 18] in O(1) without any server simulation tick!
func EvalMicroEventPos(ev *ActiveMicroEvent, nowMs int64) Vec3 {
	if ev == nil {
		return Vec3{}
	}
	dtSec := float64(nowMs-ev.StartedAt) / 1000.0
	if dtSec <= 0 {
		return ev.Pos
	}
	x := reflectBounce(ev.Pos[0]+ev.Vel[0]*dtSec, -18, 18)
	z := reflectBounce(ev.Pos[2]+ev.Vel[1]*dtSec, -18, 18)
	return Vec3{x, ev.Pos[1], z}
}

func reflectBounce(val, minV, maxV float64) float64 {
	span := maxV - minV
	if span <= 0 {
		return minV
	}
	period := 2 * span
	m := math.Mod(val-minV, period)
	if m < 0 {
		m += period
	}
	if m <= span {
		return minV + m
	}
	return maxV - (m - span)
}

// ClaimMicroEvent validates a client-reported micro-event pickup in O(1).
func (s *RoomSimulation) ClaimMicroEvent(playerID, eventID string, nowMs int64) bool {
	if s.MicroEvent == nil || nowMs >= s.MicroEvent.ExpiresAt {
		return false
	}
	if eventID != "" && s.MicroEvent.ID != eventID {
		return false
	}
	p, ok := s.Players[playerID]
	if !ok || p.Studying {
		return false
	}

	evPos := EvalMicroEventPos(s.MicroEvent, nowMs)
	if math.Abs(p.Pos[1]-evPos[1]) > MicroEventClaimMaxHeight {
		return false
	}
	dist := math.Hypot(p.Pos[0]-evPos[0], p.Pos[2]-evPos[2])
	if dist > MicroEventClaimMaxDist {
		return false
	}

	claimed := s.MicroEvent
	s.MicroEvent = nil
	p.PowerUp = &PowerUpState{
		Type:      claimed.Reward,
		ExpiresAt: nowMs + PowerUpDurationMs,
	}
	s.markPlayerDirty(p.ID)
	s.bumpVibe(10)
	s.roomMetaDirty = true

	s.pendingEvents = append(s.pendingEvents, RoomEvent{
		Type:       "micro_event_claim",
		PlayerID:   p.ID,
		PlayerName: p.Name,
		Reward:     claimed.Reward,
		Pos:        &evPos,
		Timestamp:  nowMs,
	})
	return true
}

// SweepExpired performs cheap 1Hz lazy expiration of ephemeral fields.
// Only marks players/meta dirty when something actually expires.
func (s *RoomSimulation) SweepExpired(nowMs int64) {
	for id, p := range s.Players {
		changed := false
		if p.ActiveChat != nil && nowMs >= p.ActiveChat.ExpiresAt {
			p.ActiveChat = nil
			changed = true
		}
		if p.ActiveEmote != nil && nowMs >= p.ActiveEmote.ExpiresAt {
			p.ActiveEmote = nil
			changed = true
		}
		if p.ActiveInteraction != nil && nowMs >= p.ActiveInteraction.ExpiresAt {
			p.ActiveInteraction = nil
			changed = true
		}
		if p.PowerUp != nil && nowMs >= p.PowerUp.ExpiresAt {
			p.PowerUp = nil
			changed = true
		}
		if p.ActionUntil > 0 && nowMs >= p.ActionUntil && (p.AnimState == "action" || p.AnimState == "contagion") {
			p.ActionUntil = 0
			if math.Hypot(p.Vel[0], p.Vel[1]) > 0.05 {
				p.AnimState = "walk"
			} else {
				p.AnimState = "idle"
			}
			s.markMoveDirty(id)
		}
		if p.BoopCooldownUntil > 0 && nowMs >= p.BoopCooldownUntil && p.AnimState == "boop" {
			p.BoopCooldownUntil = 0
			if math.Hypot(p.Vel[0], p.Vel[1]) > 0.05 {
				p.AnimState = "walk"
			} else {
				p.AnimState = "idle"
			}
			s.markMoveDirty(id)
		}
		if changed {
			s.markPlayerDirty(id)
		}
	}

	if len(s.Stickers) > 0 {
		write := 0
		for _, st := range s.Stickers {
			if nowMs < st.ExpiresAt {
				s.Stickers[write] = st
				write++
			}
		}
		if write != len(s.Stickers) {
			s.Stickers = s.Stickers[:write]
			s.roomMetaDirty = true
		}
	}

	if len(s.CombineOffers) > 0 {
		write := 0
		for _, o := range s.CombineOffers {
			if nowMs < o.ExpiresAt {
				s.CombineOffers[write] = o
				write++
			}
		}
		if write != len(s.CombineOffers) {
			s.CombineOffers = s.CombineOffers[:write]
			s.roomMetaDirty = true
		}
	}

	if s.MicroEvent != nil && nowMs >= s.MicroEvent.ExpiresAt {
		s.MicroEvent = nil
		s.roomMetaDirty = true
	}

	if len(s.pairCooldowns) > 256 {
		for k, exp := range s.pairCooldowns {
			if exp <= nowMs {
				delete(s.pairCooldowns, k)
			}
		}
	}
}

func (s *RoomSimulation) recordComboAndEvaluate(comboKey, playerID string, nowMs int64) {
	cutoff := nowMs - ComboWindowMs
	entries := s.comboWindow[comboKey]

	write := 0
	updated := false
	for _, e := range entries {
		if e.timestamp < cutoff {
			continue
		}
		if _, alive := s.Players[e.playerID]; !alive {
			continue
		}
		if e.playerID == playerID {
			e.timestamp = nowMs
			updated = true
		}
		entries[write] = e
		write++
	}
	entries = entries[:write]
	if !updated {
		entries = append(entries, comboEntry{playerID: playerID, timestamp: nowMs})
	}
	s.comboWindow[comboKey] = entries

	if nowMs < s.comboCooldownUntil || len(entries) < ComboMinParticipants {
		return
	}

	delete(s.comboWindow, comboKey)
	s.comboCooldownUntil = nowMs + ComboCooldownMs
	s.VibeMetrics.TotalCombos++
	s.bumpVibe(25)
	s.roomMetaDirty = true

	var sumX, sumY, sumZ float64
	count := 0
	for _, e := range entries {
		if p, ok := s.Players[e.playerID]; ok {
			sumX += p.Pos[0]
			sumY += p.Pos[1]
			sumZ += p.Pos[2]
			count++
		}
	}
	pos := s.SpawnCenter
	if count > 0 {
		pos = Vec3{sumX / float64(count), sumY / float64(count), sumZ / float64(count)}
	}
	s.pendingEvents = append(s.pendingEvents, RoomEvent{
		Type:             "map_combo",
		ComboKey:         comboKey,
		ParticipantCount: len(entries),
		Pos:              &pos,
		Timestamp:        nowMs,
	})
}

func (s *RoomSimulation) findNearestPlayer(origin *SpiritPlayerState, radius float64) *SpiritPlayerState {
	if radius <= 0 {
		return nil
	}
	bestDistSq := radius * radius
	maxVert := math.Min(radius, InteractionMaxVerticalGap)
	var best *SpiritPlayerState
	for _, other := range s.Players {
		if other.ID == origin.ID || other.Studying {
			continue
		}
		dy := other.Pos[1] - origin.Pos[1]
		if math.Abs(dy) > maxVert {
			continue
		}
		dx := other.Pos[0] - origin.Pos[0]
		dz := other.Pos[2] - origin.Pos[2]
		dSq := dx*dx + dy*dy + dz*dz
		if dSq <= bestDistSq {
			bestDistSq = dSq
			best = other
		}
	}
	return best
}

func (s *RoomSimulation) findNearbyPlayers(origin *SpiritPlayerState, radius float64, maxCount int) []*SpiritPlayerState {
	if radius <= 0 || maxCount <= 0 {
		return nil
	}
	type cand struct {
		p      *SpiritPlayerState
		distSq float64
	}
	rSq := radius * radius
	maxVert := math.Min(radius, InteractionMaxVerticalGap)
	cands := make([]cand, 0, 8)
	for _, other := range s.Players {
		if other.ID == origin.ID || other.Studying {
			continue
		}
		dy := other.Pos[1] - origin.Pos[1]
		if math.Abs(dy) > maxVert {
			continue
		}
		dx := other.Pos[0] - origin.Pos[0]
		dz := other.Pos[2] - origin.Pos[2]
		dSq := dx*dx + dy*dy + dz*dz
		if dSq <= rSq {
			cands = append(cands, cand{p: other, distSq: dSq})
		}
	}
	sort.Slice(cands, func(i, j int) bool { return cands[i].distSq < cands[j].distSq })
	if len(cands) > maxCount {
		cands = cands[:maxCount]
	}
	out := make([]*SpiritPlayerState, len(cands))
	for i, c := range cands {
		out[i] = c.p
	}
	return out
}

// GetSnapshot constructs a full initial RoomStateSnapshot (sent once on join_room).
func (s *RoomSimulation) GetSnapshot(nowMs int64) RoomStateSnapshot {
	players := make([]SpiritPlayerState, 0, len(s.Players))
	for _, p := range s.Players {
		players = append(players, clonePlayer(p))
	}
	stickers := make([]FloorSticker, len(s.Stickers))
	copy(stickers, s.Stickers)
	offers := make([]CombineOffer, len(s.CombineOffers))
	copy(offers, s.CombineOffers)

	var micro *ActiveMicroEvent
	if s.MicroEvent != nil {
		cp := *s.MicroEvent
		micro = &cp
	}
	var hub *Vec3
	if s.StudyHub != nil {
		cp := *s.StudyHub
		hub = &cp
	}

	return RoomStateSnapshot{
		RoomCode:      s.RoomCode,
		SpaceSlug:     s.SpaceSlug,
		IsPublic:      s.IsPublic,
		SilentMode:    s.SilentMode,
		RoleSwapMode:  s.RoleSwapMode,
		MagnifyEmotes: s.MagnifyEmotes,
		ServerTime:    nowMs,
		VotingZone:    s.VotingZone,
		VibeMetrics:   s.VibeMetrics,
		Players:       players,
		Stickers:      stickers,
		MicroEvent:    micro,
		CombineOffers: offers,
		StudyHub:      hub,
	}
}

// GetSnapshotForAOI returns a bounded snapshot containing selfID plus up to maxNeighbors
// closest players by XZ distance, preventing O(N^2) burst-join payloads in large rooms.
func (s *RoomSimulation) GetSnapshotForAOI(center Vec3, selfID string, maxNeighbors int, nowMs int64) RoomStateSnapshot {
	if maxNeighbors <= 0 || len(s.Players) <= maxNeighbors+1 {
		return s.GetSnapshot(nowMs)
	}
	type cand struct {
		p      *SpiritPlayerState
		distSq float64
	}
	cands := make([]cand, 0, len(s.Players))
	var self *SpiritPlayerState
	for id, p := range s.Players {
		if id == selfID {
			self = p
			continue
		}
		dx := p.Pos[0] - center[0]
		dz := p.Pos[2] - center[2]
		cands = append(cands, cand{p: p, distSq: dx*dx + dz*dz})
	}
	sort.Slice(cands, func(i, j int) bool { return cands[i].distSq < cands[j].distSq })
	if len(cands) > maxNeighbors {
		cands = cands[:maxNeighbors]
	}

	players := make([]SpiritPlayerState, 0, len(cands)+1)
	if self != nil {
		players = append(players, clonePlayer(self))
	}
	for _, c := range cands {
		players = append(players, clonePlayer(c.p))
	}

	stickers := make([]FloorSticker, len(s.Stickers))
	copy(stickers, s.Stickers)
	offers := make([]CombineOffer, len(s.CombineOffers))
	copy(offers, s.CombineOffers)
	var micro *ActiveMicroEvent
	if s.MicroEvent != nil {
		cp := *s.MicroEvent
		micro = &cp
	}
	var hub *Vec3
	if s.StudyHub != nil {
		cp := *s.StudyHub
		hub = &cp
	}

	return RoomStateSnapshot{
		RoomCode:      s.RoomCode,
		SpaceSlug:     s.SpaceSlug,
		IsPublic:      s.IsPublic,
		SilentMode:    s.SilentMode,
		RoleSwapMode:  s.RoleSwapMode,
		MagnifyEmotes: s.MagnifyEmotes,
		ServerTime:    nowMs,
		VotingZone:    s.VotingZone,
		VibeMetrics:   s.VibeMetrics,
		Players:       players,
		Stickers:      stickers,
		MicroEvent:    micro,
		CombineOffers: offers,
		StudyHub:      hub,
	}
}

// BuildDelta consumes all dirty state since the last call and emits a compact delta.
// Returns (nil, false) when nothing changed — enabling zero-CPU idle rooms.
func (s *RoomSimulation) BuildDelta(nowMs int64) (*RoomDeltaPayload, bool) {
	if !s.HasPendingDelta() {
		return nil, false
	}

	delta := &RoomDeltaPayload{
		Type:       "room_delta",
		ServerTime: nowMs,
	}

	if len(s.dirtyMoves) > 0 {
		delta.Moved = make([]CompactMoveDelta, 0, len(s.dirtyMoves))
		for id := range s.dirtyMoves {
			if p, ok := s.Players[id]; ok {
				delta.Moved = append(delta.Moved, CompactMoveDelta{
					ID:        p.ID,
					X:         p.Pos[0],
					Y:         p.Pos[1],
					Z:         p.Pos[2],
					VX:        p.Vel[0],
					VZ:        p.Vel[1],
					Facing:    p.Facing,
					AnimState: p.AnimState,
				})
			}
			delete(s.dirtyMoves, id)
		}
	}

	if len(s.dirtyPlayers) > 0 {
		delta.Upsert = make([]SpiritPlayerState, 0, len(s.dirtyPlayers))
		for id := range s.dirtyPlayers {
			if p, ok := s.Players[id]; ok {
				delta.Upsert = append(delta.Upsert, clonePlayer(p))
			}
			delete(s.dirtyPlayers, id)
		}
	}

	if len(s.removedPlayers) > 0 {
		delta.Removed = make([]string, len(s.removedPlayers))
		copy(delta.Removed, s.removedPlayers)
		s.removedPlayers = s.removedPlayers[:0]
	}

	if s.roomMetaDirty {
		stickers := make([]FloorSticker, len(s.Stickers))
		copy(stickers, s.Stickers)
		offers := make([]CombineOffer, len(s.CombineOffers))
		copy(offers, s.CombineOffers)
		var micro *ActiveMicroEvent
		if s.MicroEvent != nil {
			cp := *s.MicroEvent
			micro = &cp
		}
		var hub *Vec3
		if s.StudyHub != nil {
			cp := *s.StudyHub
			hub = &cp
		}
		delta.RoomPatch = &RoomMetaPatch{
			SilentMode:    s.SilentMode,
			RoleSwapMode:  s.RoleSwapMode,
			MagnifyEmotes: s.MagnifyEmotes,
			VotingZone:    s.VotingZone,
			VibeMetrics:   s.VibeMetrics,
			Stickers:      stickers,
			MicroEvent:    micro,
			CombineOffers: offers,
			StudyHub:      hub,
		}
		s.roomMetaDirty = false
	}

	if len(s.pendingEvents) > 0 {
		delta.Events = make([]RoomEvent, len(s.pendingEvents))
		copy(delta.Events, s.pendingEvents)
		s.pendingEvents = s.pendingEvents[:0]
	}
	s.boopFlushed = 0

	return delta, true
}

func (s *RoomSimulation) GetSummary(maxPlayers int) RoomSummary {
	return RoomSummary{
		RoomCode:    s.RoomCode,
		SpaceSlug:   s.SpaceSlug,
		IsPublic:    s.IsPublic,
		PlayerCount: len(s.Players),
		MaxPlayers:  maxPlayers,
		VibeScore:   s.VibeMetrics.VibeScore,
	}
}

func clonePlayer(p *SpiritPlayerState) SpiritPlayerState {
	cp := *p
	if p.CombinedForm != nil {
		v := *p.CombinedForm
		cp.CombinedForm = &v
	}
	if p.CombinedWithID != nil {
		v := *p.CombinedWithID
		cp.CombinedWithID = &v
	}
	if p.PowerUp != nil {
		v := *p.PowerUp
		cp.PowerUp = &v
	}
	if p.ActiveEmote != nil {
		v := *p.ActiveEmote
		cp.ActiveEmote = &v
	}
	if p.ActiveChat != nil {
		v := *p.ActiveChat
		if p.ActiveChat.VoteTag != nil {
			vt := *p.ActiveChat.VoteTag
			v.VoteTag = &vt
		}
		cp.ActiveChat = &v
	}
	if p.ActiveInteraction != nil {
		v := *p.ActiveInteraction
		if p.ActiveInteraction.PartnerID != nil {
			pid := *p.ActiveInteraction.PartnerID
			v.PartnerID = &pid
		}
		cp.ActiveInteraction = &v
	}
	if p.PendingContagion != nil {
		v := *p.PendingContagion
		cp.PendingContagion = &v
	}
	return cp
}

func orderedPairKey(a, b string) string {
	if a < b {
		return a + "|" + b
	}
	return b + "|" + a
}

func clampFloat(v, minV, maxV float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	if v < minV {
		return minV
	}
	if v > maxV {
		return maxV
	}
	return v
}

func clampVec3(v Vec3) Vec3 {
	return Vec3{
		clampFloat(v[0], -MaxWorldCoord, MaxWorldCoord),
		clampFloat(v[1], -200, 500),
		clampFloat(v[2], -MaxWorldCoord, MaxWorldCoord),
	}
}

func clampVec2(v Vec2) Vec2 {
	return Vec2{
		clampFloat(v[0], -MaxWorldSpeed, MaxWorldSpeed),
		clampFloat(v[1], -MaxWorldSpeed, MaxWorldSpeed),
	}
}

func round2(v float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	return math.Round(v*100) / 100
}

func truncateRunes(s string, maxRunes int) string {
	if maxRunes <= 0 {
		return ""
	}
	count := 0
	for i := range s {
		if count == maxRunes {
			return s[:i]
		}
		count++
	}
	return s
}
