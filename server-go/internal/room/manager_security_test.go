package room

import "testing"

type mockSink struct {
	sent [][]byte
}

func (s *mockSink) TrySend(payload []byte) bool {
	s.sent = append(s.sent, payload)
	return true
}

func TestRoomManagerEmoteStickerAndCombineRateLimits(t *testing.T) {
	mgr := NewRoomManager(16)
	sink := &mockSink{}
	now := int64(10_000)

	if ok := mgr.HandleJoin("c1", sink, ClientMessage{
		Type:        "join_room",
		Mode:        "private_create",
		SpaceSlug:   "vietnam-heritage",
		Name:        "Traveler",
		Role:        "host",
		CharacterID: "spirit",
	}, now); !ok {
		t.Fatalf("expected join_room to succeed")
	}

	// Burst two stickers within StickerRateLimitMs: only the first should land
	pos := &Vec3{1, 0, 1}
	mgr.HandleMessage("c1", sink, ClientMessage{Type: "place_sticker", StickerID: "chill", Pos: pos}, now+1000)
	mgr.HandleMessage("c1", sink, ClientMessage{Type: "place_sticker", StickerID: "fire", Pos: pos}, now+1100)

	room := mgr.getRoomForClient("c1")
	if room == nil {
		t.Fatalf("expected active room")
	}
	room.mu.Lock()
	stickerCount := len(room.sim.Stickers)
	room.mu.Unlock()
	if stickerCount != 1 {
		t.Fatalf("expected second burst sticker to be rate-limited; got %d stickers", stickerCount)
	}

	// After cooldown elapses, a new sticker is accepted
	mgr.HandleMessage("c1", sink, ClientMessage{Type: "place_sticker", StickerID: "heart10", Pos: pos}, now+1000+StickerRateLimitMs+10)
	room.mu.Lock()
	stickerCount = len(room.sim.Stickers)
	room.mu.Unlock()
	if stickerCount != 2 {
		t.Fatalf("expected sticker after cooldown to succeed; got %d stickers", stickerCount)
	}
}
