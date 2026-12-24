package room

import (
	"encoding/binary"
	"math"
	"testing"
)

func TestSpatialGridNearestLimit(t *testing.T) {
	grid := NewSpatialGrid(20.0, 200)
	positions := make(map[string]Vec3, 200)
	for i := 0; i < 200; i++ {
		id := "p_" + string(rune('a'+(i%26))) + "_" + string(rune('0'+(i/26)))
		pos := Vec3{float64(i%20) * 3.0, 0, float64(i/20) * 3.0}
		positions[id] = pos
		grid.Insert(id, pos[0], pos[2])
	}

	res := grid.QueryNearest(0, 0, "self", 25, positions)
	if len(res) != 25 {
		t.Fatalf("expected 25 nearest neighbors, got %d", len(res))
	}
}

func TestEncodeBinaryDeltaCompact(t *testing.T) {
	moves := []BinaryMoveEntry{
		{ID: "usr_a1b2c3d4e5f6", Pos: Vec3{12.5, 1.25, -8.75}, Yaw: 1.57, Flags: 1},
		{ID: "usr_112233445566", Pos: Vec3{-3.0, 0.0, 42.0}, Yaw: -0.5, Flags: 0},
	}
	removed := []string{"usr_deadbeef0000"}
	buf := EncodeBinaryDelta(42, moves, removed)
	if buf[0] != BinaryDeltaMagic || buf[1] != BinaryDeltaVersion {
		t.Fatalf("unexpected header: %v %v", buf[0], buf[1])
	}
	if seq := binary.LittleEndian.Uint32(buf[2:6]); seq != 42 {
		t.Fatalf("expected seq 42, got %d", seq)
	}
	if mc := binary.LittleEndian.Uint16(buf[6:8]); mc != 2 {
		t.Fatalf("expected 2 moves, got %d", mc)
	}
	if rc := binary.LittleEndian.Uint16(buf[8:10]); rc != 1 {
		t.Fatalf("expected 1 removed, got %d", rc)
	}
	// Check first entry decoded position
	idLen := int(buf[10])
	x := math.Float32frombits(binary.LittleEndian.Uint32(buf[11+idLen : 15+idLen]))
	if math.Abs(float64(x)-12.5) > 0.01 {
		t.Fatalf("expected x=12.5, got %v", x)
	}
	if len(buf) >= 120 {
		t.Fatalf("expected compact binary (<120B), got %dB", len(buf))
	}
}

func TestGetSnapshotForAOIBoundsPlayers(t *testing.T) {
	sim := NewRoomSimulation(SimulationOptions{RoomCode: "R1", SpaceSlug: "dong-ho-world", IsPublic: true, NowMs: 1000})
	for i := 0; i < 120; i++ {
		id := "u" + string(rune('a'+(i%26))) + string(rune('0'+(i/26)))
		pos := Vec3{float64(i) * 2.0, 0, 0}
		sim.AddPlayer(AddPlayerInput{ID: id, Name: id, Pos: &pos, NowMs: 1000})
	}
	selfID := "self"
	selfPos := Vec3{0, 0, 0}
	sim.AddPlayer(AddPlayerInput{ID: selfID, Name: selfID, Pos: &selfPos, NowMs: 1000})

	snap := sim.GetSnapshotForAOI(selfPos, selfID, 40, 1001)
	if len(snap.Players) != 41 {
		t.Fatalf("expected self + 40 nearest = 41 players, got %d", len(snap.Players))
	}
	if snap.Players[0].ID != selfID {
		t.Fatalf("expected self as first player in AOI snapshot, got %s", snap.Players[0].ID)
	}
}
