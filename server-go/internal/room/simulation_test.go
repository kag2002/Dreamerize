package room

import (
	"encoding/json"
	"math"
	"sync"
	"testing"
)

type mockSink struct {
	mu       sync.Mutex
	messages [][]byte
	dropAll  bool
}

func (s *mockSink) TrySend(payload []byte) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.dropAll {
		return false
	}
	cp := make([]byte, len(payload))
	copy(cp, payload)
	s.messages = append(s.messages, cp)
	return true
}

func (s *mockSink) LastJSON(t *testing.T) map[string]any {
	t.Helper()
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.messages) == 0 {
		t.Fatalf("expected at least one message in mockSink")
	}
	var out map[string]any
	if err := json.Unmarshal(s.messages[len(s.messages)-1], &out); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	return out
}

func TestSimulationDeltaAndClientOffloadedBoop(t *testing.T) {
	now := int64(10_000)
	sim := NewRoomSimulation(SimulationOptions{
		RoomCode:  "TST123",
		SpaceSlug: "breezy-meadow",
		IsPublic:  true,
		NowMs:     now,
	})

	p1Pos := Vec3{0, 0, 0}
	p2Pos := Vec3{1.5, 0, 0}
	sim.AddPlayer(AddPlayerInput{ID: "p1", Name: "Cat", CharacterID: "meo-huh", Pos: &p1Pos, NowMs: now})
	sim.AddPlayer(AddPlayerInput{ID: "p2", Name: "Duck", CharacterID: "vit-cam-dao", Pos: &p2Pos, NowMs: now})

	delta, ok := sim.BuildDelta(now)
	if !ok || len(delta.Upsert) != 2 {
		t.Fatalf("expected initial upsert delta of 2 players, got ok=%v len=%d", ok, len(delta.Upsert))
	}

	// Quiet room produces zero delta work.
	if d, dirty := sim.BuildDelta(now + 100); dirty || d != nil {
		t.Fatalf("expected no delta when nothing changed")
	}

	// Move produces compact moved tuple (not full upsert).
	sim.ApplyMoveInput("p1", Vec3{1.0, 0, 0.5}, Vec2{3.0, 0}, 1, "walk", now+150)
	moveDelta, ok := sim.BuildDelta(now + 150)
	if !ok || len(moveDelta.Moved) != 1 || len(moveDelta.Upsert) != 0 {
		t.Fatalf("expected 1 compact move delta and 0 full upserts")
	}

	// Client-reported boop validates distance + pair cooldown in O(1).
	if !sim.HandleBoopReport("p1", "p2", now+200) {
		t.Fatalf("expected nearby boop report to succeed")
	}
	if sim.HandleBoopReport("p1", "p2", now+400) {
		t.Fatalf("expected boop report within 1.5s cooldown to be rejected")
	}
	if sim.VibeMetrics.TotalBoops != 1 {
		t.Fatalf("expected totalBoops=1, got %d", sim.VibeMetrics.TotalBoops)
	}
}

func TestDeterministicMicroEventClaim(t *testing.T) {
	now := int64(50_000)
	sim := NewRoomSimulation(SimulationOptions{
		RoomCode:  "MEV001",
		SpaceSlug: "breezy-meadow",
		IsPublic:  false,
		NowMs:     now,
	})
	ev := sim.SpawnMicroEvent(now)
	later := now + 10_000
	exactPos := EvalMicroEventPos(ev, later)
	if math.Abs(exactPos[0]) > 18.001 || math.Abs(exactPos[2]) > 18.001 {
		t.Fatalf("micro event escaped [-18, 18] arena: %+v", exactPos)
	}

	farPos := Vec3{exactPos[0] + 12, 0, exactPos[2]}
	sim.AddPlayer(AddPlayerInput{ID: "far", Name: "Far", CharacterID: "meo-huh", Pos: &farPos, NowMs: later})
	if sim.ClaimMicroEvent("far", ev.ID, later) {
		t.Fatalf("expected far claim to be rejected")
	}

	nearPos := Vec3{exactPos[0] + 1.0, 0, exactPos[2]}
	sim.AddPlayer(AddPlayerInput{ID: "near", Name: "Near", CharacterID: "doge-classic", Pos: &nearPos, NowMs: later})
	if !sim.ClaimMicroEvent("near", ev.ID, later) {
		t.Fatalf("expected nearby claim to succeed")
	}
	if sim.MicroEvent != nil {
		t.Fatalf("expected microEvent to be cleared after claim")
	}
	if sim.Players["near"].PowerUp == nil || sim.Players["near"].PowerUp.Type != ev.Reward {
		t.Fatalf("expected player to receive reward %s", ev.Reward)
	}
}

func TestRoomManagerAutoShardingAndDeltaFlush(t *testing.T) {
	mgr := NewRoomManager(2) // max 2 players per shard
	s1, s2, s3 := &mockSink{}, &mockSink{}, &mockSink{}
	now := int64(100_000)

	joinMsg := ClientMessage{
		Type:        "join_room",
		Mode:        "public",
		SpaceSlug:   "vietnam-heritage",
		Name:        "Player",
		CharacterID: "meo-huh",
	}

	mgr.HandleMessage("c1", s1, joinMsg, now)
	mgr.HandleMessage("c2", s2, joinMsg, now+10)
	mgr.HandleMessage("c3", s3, joinMsg, now+20)

	stats := mgr.Stats()
	if stats.ActiveRooms != 2 || stats.ActiveClients != 3 {
		t.Fatalf("expected auto-sharding into 2 rooms for 3 clients, got %+v", stats)
	}

	mgr.FlushDirtyRooms(now + 100)
	msg := s1.LastJSON(t)
	if msg["type"] != "room_delta" {
		t.Fatalf("expected room_delta after flush, got %v", msg["type"])
	}

	// Removing all clients cleans up empty rooms immediately.
	mgr.RemoveClient("c1")
	mgr.RemoveClient("c2")
	mgr.RemoveClient("c3")
	if got := mgr.Stats(); got.ActiveRooms != 0 || got.ActiveClients != 0 {
		t.Fatalf("expected 0 rooms/clients after cleanup, got %+v", got)
	}
}

func TestProfanityFilterENVI(t *testing.T) {
	offensive := []string{
		"địt mẹ mày",
		"du ma vcl",
		"đéo hiểu nổi",
		"vãi lồn thật",
		"f*ck this sh1t",
		"f.u.c.k you",
		"d u m a",
		"🔥 fuck bạn",
	}
	for _, s := range offensive {
		if !ContainsProfanity(s) {
			t.Fatalf("expected profanity detected for %q", s)
		}
	}

	benign := []string{
		"Hello classic password",
		"mua vài lon nước và ăn phở bò",
		"buổi sáng đi học cắt tóc đeo kính",
		"đi từ từ đi bạn ơi, con chó dễ thương quá",
		"bé làm tính cộng, bộ máy tính mới",
		"peacock cocktail assassin",
	}
	for _, s := range benign {
		if ContainsProfanity(s) {
			t.Fatalf("unexpected false positive for %q -> %q", s, CensorProfanity(s))
		}
	}

	now := int64(20_000)
	sim := NewRoomSimulation(SimulationOptions{
		RoomCode:  "MOD001",
		SpaceSlug: "breezy-meadow",
		IsPublic:  true,
		NowMs:     now,
	})
	p := sim.AddPlayer(AddPlayerInput{ID: "p1", Name: "fuck", CharacterID: "meo-huh", NowMs: now})
	if p.Name != "Spirit" {
		t.Fatalf("expected fully profane name to fall back to Spirit, got %q", p.Name)
	}
	sim.SendChat("p1", "chốt đơn vcl fire!", now+100)
	if sim.Players["p1"].ActiveChat == nil || sim.Players["p1"].ActiveChat.Text != "chốt đơn *** fire!" {
		t.Fatalf("unexpected moderated chat: %+v", sim.Players["p1"].ActiveChat)
	}
}
