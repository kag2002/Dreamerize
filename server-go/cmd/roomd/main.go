package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"
	"time"

	"dreamerize/roomd/internal/room"
	"dreamerize/roomd/internal/ws"
)

const (
	wsMaxPayloadBytes = 16 * 1024
	wsRateBurst       = 90.0
	wsRateRefillPerS  = 60.0
)

func main() {
	addr := envOr("ROOMD_ADDR", ":3002")
	maxPlayers := envIntOr("MAX_PLAYERS_PER_ROOM", room.DefaultMaxPlayersPerRoom)
	allowedOrigins := parseAllowedOrigins(os.Getenv("ALLOWED_ORIGINS"))

	mgr := room.NewRoomManager(maxPlayers)
	mgr.StartFlushLoop()

	upgrader := ws.Upgrader{
		MaxPayload:   wsMaxPayloadBytes,
		SendQueueCap: 32,
		CheckOrigin: func(r *http.Request) bool {
			if len(allowedOrigins) == 0 {
				return true
			}
			origin := strings.TrimSpace(r.Header.Get("Origin"))
			if origin == "" {
				return true
			}
			_, ok := allowedOrigins[origin]
			return ok
		},
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"status": "ok",
			"engine": "go-roomd",
			"stats":  mgr.Stats(),
		})
	})

	mux.HandleFunc("/rooms", func(w http.ResponseWriter, r *http.Request) {
		spaceSlug := strings.TrimSpace(r.URL.Query().Get("spaceSlug"))
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"rooms": mgr.ListPublicRooms(spaceSlug),
		})
	})

	mux.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		conn, err := upgrader.Upgrade(w, r)
		if err != nil {
			return
		}
		handleWSConnection(conn, mgr)
	})

	srv := &http.Server{
		Addr:              addr,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	go func() {
		log.Printf("[roomd] Dreamerize Go room server listening on %s (maxPlayersPerRoom=%d)", addr, maxPlayers)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("[roomd] server failed: %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("[roomd] shutting down gracefully...")
	mgr.Stop()

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
}

func handleWSConnection(conn *ws.Conn, mgr *room.RoomManager) {
	clientID := "usr_" + randomHex(4)
	defer func() {
		mgr.RemoveClient(clientID)
		_ = conn.Close()
	}()

	tokens := wsRateBurst
	lastRefill := time.Now()
	var lastRateErrAt int64

	for {
		raw, err := conn.ReadTextMessage()
		if err != nil {
			return
		}

		now := time.Now()
		nowMs := now.UnixMilli()
		elapsedSec := now.Sub(lastRefill).Seconds()
		if elapsedSec > 0 {
			tokens += elapsedSec * wsRateRefillPerS
			if tokens > wsRateBurst {
				tokens = wsRateBurst
			}
			lastRefill = now
		}
		if tokens < 1 {
			if nowMs-lastRateErrAt >= 1000 {
				lastRateErrAt = nowMs
				sendRawError(conn, "RATE_LIMITED", "Too many WebSocket messages; slow down")
			}
			continue
		}
		tokens--

		var msg room.ClientMessage
		if err := json.Unmarshal(raw, &msg); err != nil {
			sendRawError(conn, "INVALID_JSON", "Payload must be valid JSON")
			continue
		}

		mgr.HandleMessage(clientID, conn, msg, nowMs)
	}
}

func sendRawError(conn *ws.Conn, code, message string) {
	payload, err := json.Marshal(room.ErrorMessage{
		Type:    "error",
		Code:    code,
		Message: message,
	})
	if err == nil {
		conn.TrySend(payload)
	}
}

func randomHex(bytesLen int) string {
	b := make([]byte, bytesLen)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func envOr(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func envIntOr(key string, fallback int) int {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n > 0 {
			return n
		}
	}
	return fallback
}

func parseAllowedOrigins(raw string) map[string]struct{} {
	out := make(map[string]struct{})
	for _, part := range strings.Split(raw, ",") {
		p := strings.TrimSpace(part)
		if p != "" {
			out[p] = struct{}{}
		}
	}
	return out
}
