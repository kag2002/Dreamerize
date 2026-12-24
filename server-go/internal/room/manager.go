package room

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"math"
	"math/big"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const (
	DefaultMaxPlayersPerRoom = 64
	MaxActiveRooms           = 1000
	MaxRoomCodeLen           = 32
	ChatRateLimitMs          = 500
	EmoteRateLimitMs         = 350
	StickerRateLimitMs       = 600
	ActionRateLimitMs        = 300
	CosmeticRateLimitMs      = 300
	RoomControlCooldownMs    = 1500
	DeltaFlushInterval       = 100 * time.Millisecond // 10 Hz coalesced delta broadcast
	ExpirySweepInterval      = 1000 * time.Millisecond
	codeLetters              = "ABCDEFGHJKLMNPQRSTUVWXYZ"
	codeDigits               = "23456789"
)

// ClientSink abstracts a WebSocket connection for unit-testable, zero-coupling fan-out.
type ClientSink interface {
	TrySend(payload []byte) bool
}

// BinaryClientSink is optionally implemented by sinks supporting binary move deltas.
type BinaryClientSink interface {
	ClientSink
	TrySendBinary(payload []byte) bool
	IsBinary() bool
}

type ClientSession struct {
	ID             string
	Sink           ClientSink
	LastChatAt     int64
	LastEmoteAt    int64
	LastStickerAt  int64
	LastActionAt   int64
	LastCosmeticAt int64
	LastControlAt  int64
}

type RoomInstance struct {
	mu          sync.Mutex
	sim         *RoomSimulation
	clients     map[string]*ClientSession
	dirty       atomic.Bool
	lastSweepAt int64
}

type ManagerStats struct {
	ActiveRooms   int     `json:"activeRooms"`
	ActiveClients int     `json:"activeClients"`
	DroppedFrames int64   `json:"droppedFrames"`
	SentFrames    int64   `json:"sentFrames"`
	SentBytes     int64   `json:"sentBytes"`
	LastTickMs    float64 `json:"lastTickMs"`
	MaxTickMs     float64 `json:"maxTickMs"`
	AOIEnabled    bool    `json:"aoiEnabled"`
}

// RoomManager manages sharded room instances with fine-grained per-room locking
// and coalesced delta broadcasting. Idle rooms consume zero CPU and zero bandwidth.
type RoomManager struct {
	maxPlayersPerRoom int
	aoi               AOIConfig

	mu           sync.RWMutex
	rooms        map[string]*RoomInstance
	clientToRoom map[string]string
	publicSeq    atomic.Int64

	droppedFrames atomic.Int64
	sentFrames    atomic.Int64
	sentBytes     atomic.Int64
	lastTickNs    atomic.Int64
	maxTickNs     atomic.Int64
	stopCh        chan struct{}
	stopOnce      sync.Once
}

func NewRoomManager(maxPlayersPerRoom int) *RoomManager {
	if maxPlayersPerRoom <= 0 {
		maxPlayersPerRoom = DefaultMaxPlayersPerRoom
	}
	return &RoomManager{
		maxPlayersPerRoom: maxPlayersPerRoom,
		aoi:               DefaultAOIConfig(),
		rooms:             make(map[string]*RoomInstance, 256),
		clientToRoom:      make(map[string]string, 1024),
		stopCh:            make(chan struct{}),
	}
}

// SetAOIConfig configures spatial interest management for large rooms.
func (m *RoomManager) SetAOIConfig(cfg AOIConfig) {
	if cfg.CellSize <= 1.0 {
		cfg.CellSize = DefaultAOICellSize
	}
	if cfg.MaxNeighbors <= 0 {
		cfg.MaxNeighbors = DefaultAOIMaxNeighbors
	}
	m.aoi = cfg
}

// StartFlushLoop runs the coalesced delta broadcaster and 1Hz lazy expiry sweeper.
func (m *RoomManager) StartFlushLoop() {
	go func() {
		flushTicker := time.NewTicker(DeltaFlushInterval)
		sweepTicker := time.NewTicker(ExpirySweepInterval)
		defer flushTicker.Stop()
		defer sweepTicker.Stop()

		for {
			select {
			case <-m.stopCh:
				return
			case t := <-flushTicker.C:
				m.FlushDirtyRooms(t.UnixMilli())
			case t := <-sweepTicker.C:
				m.SweepAllRooms(t.UnixMilli())
			}
		}
	}()
}

func (m *RoomManager) Stop() {
	m.stopOnce.Do(func() {
		close(m.stopCh)
	})
}

func NormalizeRoomCode(code string) string {
	trimmed := strings.ToUpper(strings.TrimSpace(code))
	if len(trimmed) > MaxRoomCodeLen {
		trimmed = trimmed[:MaxRoomCodeLen]
	}
	var b strings.Builder
	b.Grow(len(trimmed))
	for i := 0; i < len(trimmed); i++ {
		c := trimmed[i]
		if (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-' {
			b.WriteByte(c)
		}
	}
	return b.String()
}

func IsValidSpaceSlug(slug string) bool {
	if len(slug) == 0 || len(slug) > 64 {
		return false
	}
	for i := 0; i < len(slug); i++ {
		c := slug[i]
		isAlphaNum := (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')
		if !isAlphaNum && c != '-' && c != '_' {
			return false
		}
	}
	return true
}

func (m *RoomManager) Stats() ManagerStats {
	m.mu.RLock()
	rooms := len(m.rooms)
	clients := len(m.clientToRoom)
	m.mu.RUnlock()
	return ManagerStats{
		ActiveRooms:   rooms,
		ActiveClients: clients,
		DroppedFrames: m.droppedFrames.Load(),
		SentFrames:    m.sentFrames.Load(),
		SentBytes:     m.sentBytes.Load(),
		LastTickMs:    float64(m.lastTickNs.Load()) / 1e6,
		MaxTickMs:     float64(m.maxTickNs.Load()) / 1e6,
		AOIEnabled:    m.aoi.Enabled,
	}
}

func (m *RoomManager) ListPublicRooms(spaceSlug string) []RoomSummary {
	m.mu.RLock()
	instances := make([]*RoomInstance, 0, len(m.rooms))
	for _, r := range m.rooms {
		instances = append(instances, r)
	}
	m.mu.RUnlock()

	result := make([]RoomSummary, 0, len(instances))
	for _, r := range instances {
		r.mu.Lock()
		if r.sim.IsPublic && (spaceSlug == "" || r.sim.SpaceSlug == spaceSlug) {
			result = append(result, r.sim.GetSummary(m.maxPlayersPerRoom))
		}
		r.mu.Unlock()
	}
	return result
}

func (m *RoomManager) HandleMessage(clientID string, sink ClientSink, msg ClientMessage, nowMs int64) {
	switch msg.Type {
	case "ping":
		m.sendJSON(sink, PongMessage{
			Type:       "pong",
			T:          msg.T,
			ServerTime: nowMs,
		})
		return
	case "join_room":
		m.HandleJoin(clientID, sink, msg, nowMs)
		return
	case "leave_room":
		m.RemoveClient(clientID)
		return
	}

	room := m.getRoomForClient(clientID)
	if room == nil {
		m.sendError(sink, "NOT_IN_ROOM", "Join a room before sending gameplay actions")
		return
	}

	room.mu.Lock()
	session, exists := room.clients[clientID]
	if !exists {
		room.mu.Unlock()
		return
	}

	switch msg.Type {
	case "move_input":
		if msg.Pos != nil && msg.Vel != nil {
			room.sim.ApplyMoveInput(clientID, *msg.Pos, *msg.Vel, msg.Facing, msg.AnimState, nowMs)
		}
	case "trigger_action":
		if nowMs-session.LastActionAt < ActionRateLimitMs {
			room.mu.Unlock()
			return
		}
		session.LastActionAt = nowMs
		room.sim.TriggerAction(clientID, nowMs)
	case "trigger_interaction":
		if nowMs-session.LastActionAt < ActionRateLimitMs {
			room.mu.Unlock()
			return
		}
		session.LastActionAt = nowMs
		room.sim.TriggerInteraction(clientID, msg.InteractionID, nowMs)
	case "change_character":
		if nowMs-session.LastCosmeticAt < CosmeticRateLimitMs {
			room.mu.Unlock()
			return
		}
		session.LastCosmeticAt = nowMs
		room.sim.ChangeCharacter(clientID, msg.CharacterID)
	case "send_chat":
		if nowMs-session.LastChatAt < ChatRateLimitMs {
			room.mu.Unlock()
			return
		}
		session.LastChatAt = nowMs
		room.sim.SendChat(clientID, msg.Text, nowMs)
	case "send_emote":
		if nowMs-session.LastEmoteAt < EmoteRateLimitMs {
			room.mu.Unlock()
			return
		}
		session.LastEmoteAt = nowMs
		room.sim.SendEmote(clientID, msg.EmoteID, msg.Magnified, msg.SourceID, nowMs)
	case "decline_contagion":
		room.sim.DeclineContagion(clientID, nowMs)
	case "update_accessories":
		if nowMs-session.LastCosmeticAt < CosmeticRateLimitMs {
			room.mu.Unlock()
			return
		}
		session.LastCosmeticAt = nowMs
		room.sim.UpdateAccessories(clientID, msg.Accessories)
	case "set_locomotion":
		if nowMs-session.LastCosmeticAt < CosmeticRateLimitMs {
			room.mu.Unlock()
			return
		}
		session.LastCosmeticAt = nowMs
		room.sim.SetLocomotion(clientID, msg.Locomotion)
	case "place_sticker":
		if nowMs-session.LastStickerAt < StickerRateLimitMs {
			room.mu.Unlock()
			return
		}
		if msg.Pos != nil {
			session.LastStickerAt = nowMs
			room.sim.PlaceSticker(clientID, msg.StickerID, *msg.Pos, msg.Yaw, nowMs)
		}
	case "toggle_voting_zone":
		if nowMs-session.LastControlAt < RoomControlCooldownMs {
			room.mu.Unlock()
			return
		}
		session.LastControlAt = nowMs
		room.sim.ToggleVotingZone(msg.Active, msg.Center, msg.Question, msg.AgreeLabel, msg.DisagreeLabel)
	case "toggle_silent_mode":
		if nowMs-session.LastControlAt < RoomControlCooldownMs {
			room.mu.Unlock()
			return
		}
		session.LastControlAt = nowMs
		room.sim.ToggleSilentMode(msg.SilentMode)
	case "toggle_role_swap":
		if nowMs-session.LastControlAt < RoomControlCooldownMs {
			room.mu.Unlock()
			return
		}
		session.LastControlAt = nowMs
		room.sim.ToggleRoleSwap(msg.RoleSwapMode)
	case "toggle_magnify_emotes":
		if nowMs-session.LastControlAt < RoomControlCooldownMs {
			room.mu.Unlock()
			return
		}
		session.LastControlAt = nowMs
		room.sim.ToggleMagnifyEmotes(msg.MagnifyEmotes)
	case "offer_combine":
		if nowMs-session.LastControlAt < RoomControlCooldownMs {
			room.mu.Unlock()
			return
		}
		session.LastControlAt = nowMs
		room.sim.OfferCombine(clientID, msg.TargetID, msg.FormID, nowMs)
	case "accept_combine":
		room.sim.AcceptCombine(clientID, msg.OfferID, nowMs)
	case "spawn_micro_event":
		if nowMs-session.LastControlAt < RoomControlCooldownMs {
			room.mu.Unlock()
			return
		}
		session.LastControlAt = nowMs
		room.sim.SpawnMicroEvent(nowMs)
	case "claim_micro_event":
		room.sim.ClaimMicroEvent(clientID, msg.EventID, nowMs)
	case "set_studying":
		room.sim.SetStudying(clientID, msg.Studying, nowMs)
	case "boop_report":
		if nowMs-session.LastActionAt < ActionRateLimitMs {
			room.mu.Unlock()
			return
		}
		if msg.PartnerID != "" {
			session.LastActionAt = nowMs
			room.sim.HandleBoopReport(clientID, msg.PartnerID, nowMs)
		}
	case "bot_control":
		// Ambient bots are offloaded to each user's browser to guarantee zero server CPU/RAM impact.
		room.mu.Unlock()
		return
	default:
		room.mu.Unlock()
		m.sendError(sink, "UNKNOWN_MESSAGE", "Unsupported message type")
		return
	}

	if room.sim.HasPendingDelta() {
		room.dirty.Store(true)
	}
	room.mu.Unlock()
}

func (m *RoomManager) HandleJoin(clientID string, sink ClientSink, msg ClientMessage, nowMs int64) bool {
	spaceSlug := strings.TrimSpace(msg.SpaceSlug)
	if !IsValidSpaceSlug(spaceSlug) {
		m.sendError(sink, "INVALID_SPACE", "spaceSlug must be 1-64 alphanumeric, dash, or underscore characters")
		return false
	}

	// Ensure clean detach if re-joining another room.
	m.RemoveClient(clientID)

	var room *RoomInstance
	switch msg.Mode {
	case "private_create":
		room = m.createRoomInstance(spaceSlug, false, msg.SpawnPos, nowMs)
		if room == nil {
			m.sendError(sink, "SERVER_FULL", "Server has reached maximum active rooms")
			return false
		}
	case "private_join":
		code := NormalizeRoomCode(msg.RoomCode)
		if code == "" {
			m.sendError(sink, "INVALID_ROOM_CODE", "Room code is required")
			return false
		}
		m.mu.RLock()
		room = m.rooms[code]
		m.mu.RUnlock()
		if room == nil {
			m.sendError(sink, "ROOM_NOT_FOUND", "Room was not found")
			return false
		}
	default:
		room = m.getOrCreatePublicRoom(spaceSlug, msg.SpawnPos, nowMs)
		if room == nil {
			m.sendError(sink, "SERVER_FULL", "Server has reached maximum active rooms")
			return false
		}
	}

	room.mu.Lock()
	if len(room.sim.Players) >= m.maxPlayersPerRoom {
		room.mu.Unlock()
		m.sendError(sink, "ROOM_FULL", "Room has reached max capacity")
		return false
	}

	spawnPos := pickNonOverlappingSpawn(room.sim, msg.SpawnPos)
	room.sim.AddPlayer(AddPlayerInput{
		ID:          clientID,
		Name:        msg.Name,
		Role:        msg.Role,
		CharacterID: msg.CharacterID,
		Pos:         spawnPos,
		NowMs:       nowMs,
	})
	room.clients[clientID] = &ClientSession{
		ID:   clientID,
		Sink: sink,
	}
	room.dirty.Store(true)
	roomCode := room.sim.RoomCode
	var snapshot RoomStateSnapshot
	if m.aoi.Enabled && len(room.sim.Players) > m.aoi.MaxNeighbors+1 {
		center := room.sim.SpawnCenter
		if spawnPos != nil {
			center = *spawnPos
		}
		snapshot = room.sim.GetSnapshotForAOI(center, clientID, m.aoi.MaxNeighbors, nowMs)
	} else {
		snapshot = room.sim.GetSnapshot(nowMs)
	}
	room.mu.Unlock()

	m.mu.Lock()
	m.clientToRoom[clientID] = roomCode
	m.mu.Unlock()

	m.sendJSON(sink, JoinedRoomMessage{
		Type:     "joined_room",
		PlayerID: clientID,
		Snapshot: snapshot,
	})
	return true
}

func (m *RoomManager) RemoveClient(clientID string) {
	m.mu.Lock()
	code, ok := m.clientToRoom[clientID]
	if !ok {
		m.mu.Unlock()
		return
	}
	delete(m.clientToRoom, clientID)
	room := m.rooms[code]
	m.mu.Unlock()

	if room == nil {
		return
	}

	room.mu.Lock()
	delete(room.clients, clientID)
	room.sim.RemovePlayer(clientID)
	empty := len(room.clients) == 0
	if !empty {
		room.dirty.Store(true)
	}
	room.mu.Unlock()

	if empty {
		m.mu.Lock()
		if cur, exists := m.rooms[code]; exists && cur == room {
			cur.mu.Lock()
			if len(cur.clients) == 0 {
				delete(m.rooms, code)
			}
			cur.mu.Unlock()
		}
		m.mu.Unlock()
	}
}

// FlushDirtyRooms marshals and broadcasts compact room_delta frames ONLY for rooms
// that have mutated since the previous flush. Completely idle rooms do zero work.
func (m *RoomManager) FlushDirtyRooms(nowMs int64) {
	tickStart := time.Now()
	defer func() {
		ns := time.Since(tickStart).Nanoseconds()
		m.lastTickNs.Store(ns)
		for {
			cur := m.maxTickNs.Load()
			if ns <= cur || m.maxTickNs.CompareAndSwap(cur, ns) {
				break
			}
		}
	}()

	m.mu.RLock()
	if len(m.rooms) == 0 {
		m.mu.RUnlock()
		return
	}
	candidates := make([]*RoomInstance, 0, len(m.rooms))
	for _, r := range m.rooms {
		if r.dirty.Load() {
			candidates = append(candidates, r)
		}
	}
	m.mu.RUnlock()

	aoiEnabled := m.aoi.Enabled
	aoiMax := m.aoi.MaxNeighbors
	aoiCell := m.aoi.CellSize

	for _, r := range candidates {
		if !r.dirty.Swap(false) {
			continue
		}
		r.mu.Lock()
		if len(r.clients) == 0 {
			r.mu.Unlock()
			continue
		}
		delta, ok := r.sim.BuildDelta(nowMs)
		if !ok {
			r.mu.Unlock()
			continue
		}

		// Small rooms or AOI-disabled rooms use the fast shared single-marshal broadcast path.
		if !aoiEnabled || len(r.clients) <= aoiMax || len(delta.Moved) <= aoiMax {
			sinks := make([]ClientSink, 0, len(r.clients))
			for _, sess := range r.clients {
				sinks = append(sinks, sess.Sink)
			}
			r.mu.Unlock()

			payload, err := json.Marshal(delta)
			if err != nil {
				continue
			}
			pLen := int64(len(payload))
			for _, sink := range sinks {
				if sink.TrySend(payload) {
					m.sentFrames.Add(1)
					m.sentBytes.Add(pLen)
				} else {
					m.droppedFrames.Add(1)
				}
			}
			continue
		}

		// Large rooms (> AOI MaxNeighbors moving): snapshot recipient positions and
		// spatial grid under lock, then run AOI filtering & encoding completely lock-free.
		type recipient struct {
			id   string
			pos  Vec3
			sink ClientSink
		}
		recipients := make([]recipient, 0, len(r.clients))
		for id, sess := range r.clients {
			pos := r.sim.SpawnCenter
			if p, exists := r.sim.Players[id]; exists {
				pos = p.Pos
			}
			recipients = append(recipients, recipient{id: id, pos: pos, sink: sess.Sink})
		}
		r.mu.Unlock()

		// Build SpatialGrid strictly over dirty moves in this tick (O(moved)).
		grid := NewSpatialGrid(aoiCell, len(delta.Moved))
		moveByID := make(map[string]CompactMoveDelta, len(delta.Moved))
		movePos := make(map[string]Vec3, len(delta.Moved))
		for _, mv := range delta.Moved {
			moveByID[mv.ID] = mv
			movePos[mv.ID] = Vec3{mv.X, mv.Y, mv.Z}
			grid.Insert(mv.ID, mv.X, mv.Z)
		}

		// Broadcast non-movement meta/events once via compact JSON (bounded Upsert in large rooms).
		var metaPayload []byte
		if len(delta.Upsert) > 0 || len(delta.Removed) > 0 || delta.RoomPatch != nil || len(delta.Events) > 0 {
			metaDelta := delta
			metaDelta.Moved = nil
			if len(metaDelta.Upsert) > aoiMax {
				metaDelta.Upsert = nil
			}
			if len(metaDelta.Upsert) > 0 || len(metaDelta.Removed) > 0 || metaDelta.RoomPatch != nil || len(metaDelta.Events) > 0 {
				if b, err := json.Marshal(metaDelta); err == nil {
					metaPayload = b
				}
			}
		}

		seq := uint32(nowMs / 100)
		nearbyMoves := make([]CompactMoveDelta, 0, aoiMax)
		binMoves := make([]BinaryMoveEntry, 0, aoiMax)

		for _, rec := range recipients {
			if len(metaPayload) > 0 {
				if rec.sink.TrySend(metaPayload) {
					m.sentFrames.Add(1)
					m.sentBytes.Add(int64(len(metaPayload)))
				} else {
					m.droppedFrames.Add(1)
				}
			}

			ids := grid.QueryNearest(rec.pos[0], rec.pos[2], rec.id, aoiMax, movePos)
			if len(ids) == 0 {
				continue
			}

			if bs, isBinSink := rec.sink.(BinaryClientSink); isBinSink && bs.IsBinary() {
				binMoves = binMoves[:0]
				for _, nid := range ids {
					mv := moveByID[nid]
					var flags byte
					if mv.VX != 0 || mv.VZ != 0 {
						flags |= 1
					}
					binMoves = append(binMoves, BinaryMoveEntry{
						ID:    mv.ID,
						Pos:   Vec3{mv.X, mv.Y, mv.Z},
						Yaw:   float64(mv.Facing),
						Flags: flags,
					})
				}
				frame := EncodeBinaryDelta(seq, binMoves, nil)
				if bs.TrySendBinary(frame) {
					m.sentFrames.Add(1)
					m.sentBytes.Add(int64(len(frame)))
				} else {
					m.droppedFrames.Add(1)
				}
			} else {
				nearbyMoves = nearbyMoves[:0]
				for _, nid := range ids {
					nearbyMoves = append(nearbyMoves, moveByID[nid])
				}
				sub := RoomDeltaPayload{
					Type:       "room_delta",
					ServerTime: delta.ServerTime,
					Moved:      nearbyMoves,
				}
				payload, err := json.Marshal(sub)
				if err != nil {
					continue
				}
				if rec.sink.TrySend(payload) {
					m.sentFrames.Add(1)
					m.sentBytes.Add(int64(len(payload)))
				} else {
					m.droppedFrames.Add(1)
				}
			}
		}
	}
}

// SweepAllRooms runs at 1Hz to lazily expire chats/emotes/stickers/offers/powerups.
func (m *RoomManager) SweepAllRooms(nowMs int64) {
	m.mu.RLock()
	instances := make([]*RoomInstance, 0, len(m.rooms))
	for _, r := range m.rooms {
		instances = append(instances, r)
	}
	m.mu.RUnlock()

	for _, r := range instances {
		r.mu.Lock()
		r.sim.SweepExpired(nowMs)
		r.lastSweepAt = nowMs
		if r.sim.HasPendingDelta() {
			r.dirty.Store(true)
		}
		r.mu.Unlock()
	}
}

func (m *RoomManager) getRoomForClient(clientID string) *RoomInstance {
	m.mu.RLock()
	code, ok := m.clientToRoom[clientID]
	if !ok {
		m.mu.RUnlock()
		return nil
	}
	room := m.rooms[code]
	m.mu.RUnlock()
	return room
}

func (m *RoomManager) getOrCreatePublicRoom(spaceSlug string, spawnPos *Vec3, nowMs int64) *RoomInstance {
	m.mu.RLock()
	instances := make([]*RoomInstance, 0, len(m.rooms))
	for _, r := range m.rooms {
		instances = append(instances, r)
	}
	m.mu.RUnlock()

	var best *RoomInstance
	bestCount := -1
	for _, r := range instances {
		r.mu.Lock()
		if r.sim.IsPublic && r.sim.SpaceSlug == spaceSlug {
			n := len(r.sim.Players)
			if n < m.maxPlayersPerRoom && n > bestCount {
				best = r
				bestCount = n
			}
		}
		r.mu.Unlock()
	}

	if best != nil {
		return best
	}
	return m.createRoomInstance(spaceSlug, true, spawnPos, nowMs)
}

func (m *RoomManager) createRoomInstance(spaceSlug string, isPublic bool, spawnPos *Vec3, nowMs int64) *RoomInstance {
	center := Vec3{0, 0, 0}
	if spawnPos != nil {
		center = clampVec3(*spawnPos)
	}

	m.mu.Lock()
	defer m.mu.Unlock()

	if len(m.rooms) >= MaxActiveRooms {
		return nil
	}

	const maxCodeAttempts = 32
	var code string
	foundUnique := false
	for attempt := 0; attempt < maxCodeAttempts; attempt++ {
		if isPublic {
			seq := m.publicSeq.Add(1)
			code = fmt.Sprintf("PUB-%s%d", randomChars(codeLetters, 3), seq)
		} else {
			code = randomChars(codeLetters, 3) + randomChars(codeDigits, 3)
		}
		if _, exists := m.rooms[code]; !exists {
			foundUnique = true
			break
		}
	}
	if !foundUnique {
		return nil
	}

	sim := NewRoomSimulation(SimulationOptions{
		RoomCode:    code,
		SpaceSlug:   spaceSlug,
		IsPublic:    isPublic,
		SpawnCenter: center,
		NowMs:       nowMs,
	})
	inst := &RoomInstance{
		sim:         sim,
		clients:     make(map[string]*ClientSession, 16),
		lastSweepAt: nowMs,
	}
	m.rooms[code] = inst
	return inst
}

func (m *RoomManager) sendJSON(sink ClientSink, v any) {
	payload, err := json.Marshal(v)
	if err != nil {
		return
	}
	if !sink.TrySend(payload) {
		m.droppedFrames.Add(1)
	}
}

func (m *RoomManager) sendError(sink ClientSink, code, message string) {
	m.sendJSON(sink, ErrorMessage{
		Type:    "error",
		Code:    code,
		Message: message,
	})
}

func pickNonOverlappingSpawn(sim *RoomSimulation, requested *Vec3) *Vec3 {
	if requested == nil {
		return nil
	}
	req := clampVec3(*requested)
	if len(sim.Players) > 64 {
		// O(1) golden-angle spiral avoids O(N^2) scans during 1,000-user burst joins.
		idx := float64(len(sim.Players))
		angle := math.Mod(idx*2.39996, math.Pi*2)
		radius := 2.4 + math.Sqrt(idx)*0.85
		out := Vec3{
			req[0] + math.Cos(angle)*radius,
			req[1],
			req[2] + math.Sin(angle)*radius,
		}
		return &out
	}
	tooClose := false
	for _, p := range sim.Players {
		if math.Hypot(p.Pos[0]-req[0], p.Pos[2]-req[2]) < 2.1 {
			tooClose = true
			break
		}
	}
	if !tooClose {
		return &req
	}
	idx := float64(len(sim.Players))
	angle := math.Mod(idx*2.39996, math.Pi*2)
	radius := 2.4 + float64(len(sim.Players)%3)*0.7
	out := Vec3{
		req[0] + math.Cos(angle)*radius,
		req[1],
		req[2] + math.Sin(angle)*radius,
	}
	return &out
}

func randomChars(alphabet string, length int) string {
	var b strings.Builder
	b.Grow(length)
	max := big.NewInt(int64(len(alphabet)))
	for i := 0; i < length; i++ {
		n, err := rand.Int(rand.Reader, max)
		if err != nil {
			b.WriteByte(alphabet[i%len(alphabet)])
			continue
		}
		b.WriteByte(alphabet[n.Int64()])
	}
	return b.String()
}
