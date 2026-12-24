package room

import (
	"encoding/binary"
	"math"
	"sort"
)

const (
	DefaultAOICellSize     = 24.0
	DefaultAOIMaxNeighbors = 40
	BinaryDeltaMagic       = 0xD2
	BinaryDeltaVersion     = 1
)

// AOIConfig controls spatial interest-management filtering for large rooms.
// When Enabled is true and len(room.Players) > MaxNeighbors, each recipient
// only receives movement deltas for its nearest MaxNeighbors players.
type AOIConfig struct {
	Enabled      bool
	CellSize     float64
	MaxNeighbors int
}

func DefaultAOIConfig() AOIConfig {
	return AOIConfig{
		Enabled:      true,
		CellSize:     DefaultAOICellSize,
		MaxNeighbors: DefaultAOIMaxNeighbors,
	}
}

type cellKey struct {
	x int32
	z int32
}

type aoiCandidate struct {
	id     string
	distSq float64
}

// SpatialGrid is a lightweight per-tick 2D XZ hash grid rebuilt in O(N).
type SpatialGrid struct {
	cellSize float64
	invSize  float64
	cells    map[cellKey][]string
}

func NewSpatialGrid(cellSize float64, expectedPlayers int) *SpatialGrid {
	if cellSize <= 1.0 {
		cellSize = DefaultAOICellSize
	}
	return &SpatialGrid{
		cellSize: cellSize,
		invSize:  1.0 / cellSize,
		cells:    make(map[cellKey][]string, maxInt(16, expectedPlayers/4)),
	}
}

func (g *SpatialGrid) keyFor(x, z float64) cellKey {
	return cellKey{
		x: int32(math.Floor(x * g.invSize)),
		z: int32(math.Floor(z * g.invSize)),
	}
}

func (g *SpatialGrid) Insert(id string, x, z float64) {
	k := g.keyFor(x, z)
	g.cells[k] = append(g.cells[k], id)
}

// QueryNearest returns up to maxNeighbors player IDs closest to (x, z)
// from within the dirty-move set, excluding excludeID.
func (g *SpatialGrid) QueryNearest(
	x, z float64,
	excludeID string,
	maxNeighbors int,
	positions map[string]Vec3,
) []string {
	if maxNeighbors <= 0 {
		return nil
	}
	center := g.keyFor(x, z)
	cands := make([]aoiCandidate, 0, maxNeighbors*2)

	// Expand search radius up to 4 rings if fewer than maxNeighbors found nearby.
	for radius := int32(1); radius <= 4; radius++ {
		cands = cands[:0]
		for dx := -radius; dx <= radius; dx++ {
			for dz := -radius; dz <= radius; dz++ {
				list, ok := g.cells[cellKey{x: center.x + dx, z: center.z + dz}]
				if !ok {
					continue
				}
				for _, id := range list {
					if id == excludeID {
						continue
					}
					p, ok := positions[id]
					if !ok {
						continue
					}
					ddx := p[0] - x
					ddz := p[2] - z
					cands = append(cands, aoiCandidate{id: id, distSq: ddx*ddx + ddz*ddz})
				}
			}
		}
		if len(cands) >= maxNeighbors {
			break
		}
	}

	if len(cands) == 0 {
		return nil
	}
	if len(cands) > maxNeighbors {
		sort.Slice(cands, func(i, j int) bool {
			return cands[i].distSq < cands[j].distSq
		})
		cands = cands[:maxNeighbors]
	}

	out := make([]string, len(cands))
	for i := range cands {
		out[i] = cands[i].id
	}
	return out
}

// BinaryMoveEntry is a compact movement sample for binary delta frames.
type BinaryMoveEntry struct {
	ID    string
	Pos   Vec3
	Yaw   float64
	Flags byte
}

// EncodeBinaryDelta encodes movement + removal deltas into a compact binary frame:
//
//	[0]     magic (0xD2)
//	[1]     version (1)
//	[2..5]  seq (uint32 LE)
//	[6..7]  moveCount (uint16 LE)
//	[8..9]  removedCount (uint16 LE)
//	moves:   (idLen u8, id UTF-8, x f32 LE, y f32 LE, z f32 LE, yaw int16 LE, flags u8)
//	removed: (idLen u8, id UTF-8)
func EncodeBinaryDelta(seq uint32, moves []BinaryMoveEntry, removed []string) []byte {
	moveCount := len(moves)
	if moveCount > 65535 {
		moveCount = 65535
	}
	remCount := len(removed)
	if remCount > 65535 {
		remCount = 65535
	}

	size := 10
	for i := 0; i < moveCount; i++ {
		idLen := len(moves[i].ID)
		if idLen > 255 {
			idLen = 255
		}
		size += 1 + idLen + 15
	}
	for i := 0; i < remCount; i++ {
		idLen := len(removed[i])
		if idLen > 255 {
			idLen = 255
		}
		size += 1 + idLen
	}

	buf := make([]byte, size)
	buf[0] = BinaryDeltaMagic
	buf[1] = BinaryDeltaVersion
	binary.LittleEndian.PutUint32(buf[2:6], seq)
	binary.LittleEndian.PutUint16(buf[6:8], uint16(moveCount))
	binary.LittleEndian.PutUint16(buf[8:10], uint16(remCount))

	off := 10
	for i := 0; i < moveCount; i++ {
		m := moves[i]
		id := m.ID
		if len(id) > 255 {
			id = id[:255]
		}
		buf[off] = byte(len(id))
		off++
		copy(buf[off:off+len(id)], id)
		off += len(id)

		binary.LittleEndian.PutUint32(buf[off:off+4], math.Float32bits(float32(m.Pos[0])))
		binary.LittleEndian.PutUint32(buf[off+4:off+8], math.Float32bits(float32(m.Pos[1])))
		binary.LittleEndian.PutUint32(buf[off+8:off+12], math.Float32bits(float32(m.Pos[2])))
		yawScaled := math.Round(m.Yaw * 1000.0)
		if yawScaled > 32767 {
			yawScaled = 32767
		} else if yawScaled < -32768 {
			yawScaled = -32768
		}
		binary.LittleEndian.PutUint16(buf[off+12:off+14], uint16(int16(yawScaled)))
		buf[off+14] = m.Flags
		off += 15
	}

	for i := 0; i < remCount; i++ {
		id := removed[i]
		if len(id) > 255 {
			id = id[:255]
		}
		buf[off] = byte(len(id))
		off++
		copy(buf[off:off+len(id)], id)
		off += len(id)
	}

	return buf[:off]
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}
