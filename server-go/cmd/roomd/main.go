package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"dreamerize/roomd/internal/room"
	"dreamerize/roomd/internal/ws"
)

const (
	wsMaxPayloadBytes        = 16 * 1024
	wsRateBurst              = 90.0
	wsRateRefillPerS         = 60.0
	wsMaxInvalidFrames       = 15
	wsMaxRateViolations      = 40
	wsInvalidFramePenalty    = 4.0
	defaultMaxConnsPerIP     = 16
)

type ipConnectionLimiter struct {
	mu     sync.Mutex
	counts map[string]int
	max    int
}

func newIPConnectionLimiter(max int) *ipConnectionLimiter {
	if max <= 0 {
		max = defaultMaxConnsPerIP
	}
	return &ipConnectionLimiter{
		counts: make(map[string]int, 256),
		max:    max,
	}
}

func (l *ipConnectionLimiter) TryAcquire(ip string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.counts[ip] >= l.max {
		return false
	}
	l.counts[ip]++
	return true
}

func (l *ipConnectionLimiter) Release(ip string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if n := l.counts[ip]; n <= 1 {
		delete(l.counts, ip)
	} else {
		l.counts[ip] = n - 1
	}
}

func extractClientIP(r *http.Request, trustProxy bool) string {
	if trustProxy {
		if cfIP := strings.TrimSpace(r.Header.Get("CF-Connecting-IP")); cfIP != "" {
			return cfIP
		}
		if xff := strings.TrimSpace(r.Header.Get("X-Forwarded-For")); xff != "" {
			if first := strings.TrimSpace(strings.Split(xff, ",")[0]); first != "" {
				return first
			}
		}
	}
	host, _, err := net.SplitHostPort(strings.TrimSpace(r.RemoteAddr))
	if err == nil && host != "" {
		return host
	}
	if r.RemoteAddr != "" {
		return r.RemoteAddr
	}
	return "unknown"
}

func setAPISecurityHeaders(w http.ResponseWriter) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("X-Frame-Options", "DENY")
	w.Header().Set("Cache-Control", "no-store")
}

func main() {
	addr := envOr("ROOMD_ADDR", ":3002")
	maxPlayers := envIntOr("MAX_PLAYERS_PER_ROOM", room.DefaultMaxPlayersPerRoom)
	maxConnsPerIP := envIntOr("WS_MAX_CONNS_PER_IP", defaultMaxConnsPerIP)
	allowedOrigins := parseAllowedOrigins(os.Getenv("ALLOWED_ORIGINS"))
	isProd := strings.EqualFold(os.Getenv("NODE_ENV"), "production") ||
		strings.EqualFold(os.Getenv("ROOMD_ENV"), "production")
	trustProxy := os.Getenv("TRUST_PROXY") == "1" || strings.EqualFold(os.Getenv("TRUST_PROXY"), "true")

	ipLimiter := newIPConnectionLimiter(maxConnsPerIP)
	mgr := room.NewRoomManager(maxPlayers)
	mgr.StartFlushLoop()

	upgrader := ws.Upgrader{
		MaxPayload:   wsMaxPayloadBytes,
		SendQueueCap: 32,
		CheckOrigin: func(r *http.Request) bool {
			origin := strings.TrimSpace(r.Header.Get("Origin"))
			if origin == "" {
				return true
			}
			if len(allowedOrigins) > 0 {
				_, ok := allowedOrigins[origin]
				return ok
			}
			if !isProd {
				return true
			}
			parsed, err := url.Parse(origin)
			return err == nil && parsed.Host != "" && strings.EqualFold(parsed.Host, r.Host)
		},
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		setAPISecurityHeaders(w)
		_ = json.NewEncoder(w).Encode(map[string]any{
			"status": "ok",
			"engine": "go-roomd",
			"stats":  mgr.Stats(),
		})
	})

	mux.HandleFunc("/rooms", func(w http.ResponseWriter, r *http.Request) {
		spaceSlug := strings.TrimSpace(r.URL.Query().Get("spaceSlug"))
		setAPISecurityHeaders(w)
		_ = json.NewEncoder(w).Encode(map[string]any{
			"rooms": mgr.ListPublicRooms(spaceSlug),
		})
	})

	mux.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		ip := extractClientIP(r, trustProxy)
		if !ipLimiter.TryAcquire(ip) {
			http.Error(w, "Too many concurrent WebSocket connections", http.StatusTooManyRequests)
			return
		}
		conn, err := upgrader.Upgrade(w, r)
		if err != nil {
			ipLimiter.Release(ip)
			return
		}
		defer ipLimiter.Release(ip)
		handleWSConnection(conn, mgr)
	})

	srv := &http.Server{
		Addr:              addr,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       60 * time.Second,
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
	clientID := "usr_" + randomHex(6)
	defer func() {
		mgr.RemoveClient(clientID)
		_ = conn.Close()
	}()

	tokens := wsRateBurst
	lastRefill := time.Now()
	var lastRateErrAt int64
	invalidFrames := 0
	rateViolations := 0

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
			rateViolations++
			if nowMs-lastRateErrAt >= 1000 {
				lastRateErrAt = nowMs
				sendRawError(conn, "RATE_LIMITED", "Too many WebSocket messages; slow down")
			}
			if rateViolations >= wsMaxRateViolations {
				return
			}
			continue
		}
		if rateViolations > 0 {
			rateViolations--
		}
		tokens--

		var msg room.ClientMessage
		if err := json.Unmarshal(raw, &msg); err != nil {
			invalidFrames++
			tokens -= wsInvalidFramePenalty
			if tokens < 0 {
				tokens = 0
			}
			sendRawError(conn, "INVALID_JSON", "Payload must be valid JSON")
			if invalidFrames >= wsMaxInvalidFrames {
				return
			}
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
