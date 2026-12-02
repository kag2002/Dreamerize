package room

import "encoding/json"

// Vec3 matches TypeScript [number, number, number].
type Vec3 [3]float64

// Vec2 matches TypeScript [number, number].
type Vec2 [2]float64

type AccessoryState struct {
	Hat        string `json:"hat"`
	Glasses    string `json:"glasses"`
	Held       string `json:"held"`
	StatusSign string `json:"statusSign"`
}

type ActiveEmoteState struct {
	ID         string `json:"id"`
	Magnified  bool   `json:"magnified"`
	ExpiresAt  int64  `json:"expiresAt"`
	Contagious bool   `json:"contagious,omitempty"`
}

type ActiveChatState struct {
	Text      string  `json:"text"`
	VoteTag   *string `json:"voteTag,omitempty"`
	ExpiresAt int64   `json:"expiresAt"`
}

type ActiveInteractionState struct {
	ID        string  `json:"id"`
	StartedAt int64   `json:"startedAt"`
	ExpiresAt int64   `json:"expiresAt"`
	PartnerID *string `json:"partnerId,omitempty"`
}

type PowerUpState struct {
	Type      string `json:"type"`
	ExpiresAt int64  `json:"expiresAt"`
}

type ContagionPendingState struct {
	EmoteID   string `json:"emoteId"`
	SourceID  string `json:"sourceId"`
	TriggerAt int64  `json:"triggerAt"`
}

// SpiritPlayerState matches src/shared/types/multiplayer.ts 1:1.
type SpiritPlayerState struct {
	ID                string                  `json:"id"`
	Name              string                  `json:"name"`
	Role              string                  `json:"role"`
	IsBot             bool                    `json:"isBot,omitempty"`
	CharacterID       string                  `json:"characterId"`
	Locomotion        string                  `json:"locomotion"`
	Accessories       AccessoryState          `json:"accessories"`
	CombinedForm      *string                 `json:"combinedForm"`
	CombinedWithID    *string                 `json:"combinedWithId"`
	PowerUp           *PowerUpState           `json:"powerUp"`
	Pos               Vec3                    `json:"pos"`
	Vel               Vec2                    `json:"vel"`
	Facing            int                     `json:"facing"`
	AnimState         string                  `json:"animState"`
	ActionUntil       int64                   `json:"actionUntil"`
	BoopCooldownUntil int64                   `json:"boopCooldownUntil"`
	ActiveEmote       *ActiveEmoteState       `json:"activeEmote"`
	ActiveChat        *ActiveChatState        `json:"activeChat"`
	ActiveInteraction *ActiveInteractionState `json:"activeInteraction"`
	PendingContagion  *ContagionPendingState  `json:"pendingContagion"`
	Studying          bool                    `json:"studying,omitempty"`
	StudyingSince     int64                   `json:"studyingSince,omitempty"`
	JoinedAt          int64                   `json:"joinedAt"`
}

type FloorSticker struct {
	ID        string  `json:"id"`
	StickerID string  `json:"stickerId"`
	OwnerID   string  `json:"ownerId"`
	OwnerName string  `json:"ownerName"`
	Pos       Vec3    `json:"pos"`
	Yaw       float64 `json:"yaw,omitempty"`
	CreatedAt int64   `json:"createdAt"`
	ExpiresAt int64   `json:"expiresAt"`
}

type ActiveMicroEvent struct {
	ID        string `json:"id"`
	Kind      string `json:"kind"`
	Pos       Vec3   `json:"pos"`
	Vel       Vec2   `json:"vel"`
	Reward    string `json:"reward"`
	StartedAt int64  `json:"startedAt"`
	ExpiresAt int64  `json:"expiresAt"`
}

type CombineOffer struct {
	ID        string `json:"id"`
	FromID    string `json:"fromId"`
	FromName  string `json:"fromName"`
	ToID      string `json:"toId"`
	FormID    string `json:"formId"`
	ExpiresAt int64  `json:"expiresAt"`
}

type VotingZoneState struct {
	Active            bool    `json:"active"`
	Center            Vec3    `json:"center"`
	Radius            float64 `json:"radius"`
	Question          string  `json:"question"`
	AgreeLabel        string  `json:"agreeLabel"`
	DisagreeLabel     string  `json:"disagreeLabel"`
	AgreeCount        int     `json:"agreeCount"`
	DisagreeCount     int     `json:"disagreeCount"`
	QuickVoteAgree    int     `json:"quickVoteAgree"`
	QuickVoteDisagree int     `json:"quickVoteDisagree"`
}

type VibeMetrics struct {
	VibeScore   int `json:"vibeScore"`
	TotalBoops  int `json:"totalBoops"`
	TotalCombos int `json:"totalCombos"`
}

type RoomStateSnapshot struct {
	RoomCode      string              `json:"roomCode"`
	SpaceSlug     string              `json:"spaceSlug"`
	IsPublic      bool                `json:"isPublic"`
	SilentMode    bool                `json:"silentMode"`
	RoleSwapMode  bool                `json:"roleSwapMode"`
	MagnifyEmotes bool                `json:"magnifyEmotes"`
	ServerTime    int64               `json:"serverTime"`
	VotingZone    VotingZoneState     `json:"votingZone"`
	VibeMetrics   VibeMetrics         `json:"vibeMetrics"`
	Players       []SpiritPlayerState `json:"players"`
	Stickers      []FloorSticker      `json:"stickers"`
	MicroEvent    *ActiveMicroEvent   `json:"microEvent"`
	CombineOffers []CombineOffer      `json:"combineOffers"`
	StudyHub      *Vec3               `json:"studyHub"`
}

type RoomSummary struct {
	RoomCode    string `json:"roomCode"`
	SpaceSlug   string `json:"spaceSlug"`
	IsPublic    bool   `json:"isPublic"`
	PlayerCount int    `json:"playerCount"`
	MaxPlayers  int    `json:"maxPlayers"`
	VibeScore   int    `json:"vibeScore"`
}

// RoomEvent matches the discriminated union in src/shared/types/multiplayer.ts.
type RoomEvent struct {
	Type             string  `json:"type"`
	PlayerA          string  `json:"playerAId,omitempty"`
	PlayerB          string  `json:"playerBId,omitempty"`
	SourceID         string  `json:"sourceId,omitempty"`
	TargetID         string  `json:"targetId,omitempty"`
	EmoteID          string  `json:"emoteId,omitempty"`
	ComboKey         string  `json:"comboKey,omitempty"`
	ParticipantCount int     `json:"participantCount,omitempty"`
	PlayerID         string  `json:"playerId,omitempty"`
	PartnerID        *string `json:"partnerId,omitempty"`
	PlayerName       string  `json:"playerName,omitempty"`
	Reward           string  `json:"reward,omitempty"`
	FormID           string  `json:"formId,omitempty"`
	InteractionID    string  `json:"interactionId,omitempty"`
	VFX              string  `json:"vfx,omitempty"`
	Pos              *Vec3   `json:"pos,omitempty"`
	Timestamp        int64   `json:"timestamp"`
}

// CompactMoveDelta encodes only kinematics for players that moved since last flush.
// Serializes as [id, x, y, z, vx, vz, facing, animState] to minimize bandwidth & JSON CPU.
type CompactMoveDelta struct {
	ID        string
	X, Y, Z   float64
	VX, VZ    float64
	Facing    int
	AnimState string
}

func (m CompactMoveDelta) MarshalJSON() ([]byte, error) {
	return json.Marshal([]any{
		m.ID,
		round2(m.X),
		round2(m.Y),
		round2(m.Z),
		round2(m.VX),
		round2(m.VZ),
		m.Facing,
		m.AnimState,
	})
}

// RoomMetaPatch carries only room-level state when mutated.
type RoomMetaPatch struct {
	SilentMode    bool              `json:"silentMode"`
	RoleSwapMode  bool              `json:"roleSwapMode"`
	MagnifyEmotes bool              `json:"magnifyEmotes"`
	VotingZone    VotingZoneState   `json:"votingZone"`
	VibeMetrics   VibeMetrics       `json:"vibeMetrics"`
	Stickers      []FloorSticker    `json:"stickers"`
	MicroEvent    *ActiveMicroEvent `json:"microEvent"`
	CombineOffers []CombineOffer    `json:"combineOffers"`
	StudyHub      *Vec3             `json:"studyHub"`
}

// RoomDeltaPayload is the thin incremental broadcast sent by the Go server.
// Clients patch their local RoomStateSnapshot instead of parsing full snapshots every tick.
type RoomDeltaPayload struct {
	Type       string              `json:"type"` // "room_delta"
	ServerTime int64               `json:"serverTime"`
	Moved      []CompactMoveDelta  `json:"moved,omitempty"`
	Upsert     []SpiritPlayerState `json:"upsert,omitempty"`
	Removed    []string            `json:"removed,omitempty"`
	RoomPatch  *RoomMetaPatch      `json:"roomPatch,omitempty"`
	Events     []RoomEvent         `json:"events,omitempty"`
}

type JoinedRoomMessage struct {
	Type     string            `json:"type"` // "joined_room"
	PlayerID string            `json:"playerId"`
	Snapshot RoomStateSnapshot `json:"snapshot"`
}

type ErrorMessage struct {
	Type    string `json:"type"` // "error"
	Code    string `json:"code"`
	Message string `json:"message"`
}

type PongMessage struct {
	Type       string  `json:"type"` // "pong"
	T          float64 `json:"t"`
	ServerTime int64   `json:"serverTime"`
}

// AccessoriesPatch holds partial accessory updates from clients.
type AccessoriesPatch struct {
	Hat        *string `json:"hat,omitempty"`
	Glasses    *string `json:"glasses,omitempty"`
	Held       *string `json:"held,omitempty"`
	StatusSign *string `json:"statusSign,omitempty"`
}

// ClientMessage is the superset decoding struct for all inbound WebSocket client messages.
type ClientMessage struct {
	Type string `json:"type"`

	// join_room
	Mode        string `json:"mode,omitempty"`
	RoomCode    string `json:"roomCode,omitempty"`
	SpaceSlug   string `json:"spaceSlug,omitempty"`
	Name        string `json:"name,omitempty"`
	Role        string `json:"role,omitempty"`
	CharacterID string `json:"characterId,omitempty"`
	SpawnPos    *Vec3  `json:"spawnPos,omitempty"`

	// move_input / place_sticker / boop_report
	Pos       *Vec3    `json:"pos,omitempty"`
	Vel       *Vec2    `json:"vel,omitempty"`
	Facing    int      `json:"facing,omitempty"`
	AnimState string   `json:"animState,omitempty"`
	Yaw       *float64 `json:"yaw,omitempty"`

	// actions / social
	InteractionID string            `json:"interactionId,omitempty"`
	Text          string            `json:"text,omitempty"`
	EmoteID       string            `json:"emoteId,omitempty"`
	Magnified     bool              `json:"magnified,omitempty"`
	SourceID      string            `json:"sourceId,omitempty"`
	Accessories   *AccessoriesPatch `json:"accessories,omitempty"`
	Locomotion    string            `json:"locomotion,omitempty"`
	StickerID     string            `json:"stickerId,omitempty"`

	// room toggles & voting
	Active        bool   `json:"active,omitempty"`
	Center        *Vec3  `json:"center,omitempty"`
	Question      string `json:"question,omitempty"`
	AgreeLabel    string `json:"agreeLabel,omitempty"`
	DisagreeLabel string `json:"disagreeLabel,omitempty"`
	SilentMode    bool   `json:"silentMode,omitempty"`
	RoleSwapMode  bool   `json:"roleSwapMode,omitempty"`
	MagnifyEmotes bool   `json:"magnifyEmotes,omitempty"`

	// combine / study / client-offloaded reports
	TargetID  string `json:"targetId,omitempty"`
	PartnerID string `json:"partnerId,omitempty"`
	FormID    string `json:"formId,omitempty"`
	OfferID   string `json:"offerId,omitempty"`
	EventID   string `json:"eventId,omitempty"`
	Studying  bool   `json:"studying,omitempty"`

	// bot_control (deprecated on server when client-offloaded; capped if called)
	Action string `json:"action,omitempty"`
	Count  int    `json:"count,omitempty"`

	// ping
	T float64 `json:"t,omitempty"`
}
