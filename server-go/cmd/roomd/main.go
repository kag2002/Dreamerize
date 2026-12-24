package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"runtime"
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
	defaultMaxTotalConns     = 2048
	httpEndpointTimeout      = 5 * time.Second
)

type ipConnectionLimiter struct {
	mu       sync.Mutex
	counts   map[string]int
	total    int
	maxPerIP int
	maxTotal int
}

func newIPConnectionLimiter(maxPerIP, maxTotal int) *ipConnectionLimiter {
	if maxPerIP <= 0 {
		maxPerIP = defaultMaxConnsPerIP
	}
	if maxTotal <= 0 {
		maxTotal = defaultMaxTotalConns
	}
	return &ipConnectionLimiter{
		counts:   make(map[string]int, 256),
		maxPerIP: maxPerIP,
		maxTotal: maxTotal,
	}
}

func (l *ipConnectionLimiter) TryAcquire(ip string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.total >= l.maxTotal || l.counts[ip] >= l.maxPerIP {
		return false
	}
	l.counts[ip]++
	l.total++
	return true
}

func (l *ipConnectionLimiter) Release(ip string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if n := l.counts[ip]; n <= 0 {
		return
	} else if n == 1 {
		delete(l.counts, ip)
	} else {
		l.counts[ip] = n - 1
	}
	if l.total > 0 {
		l.total--
	}
}

func (l *ipConnectionLimiter) Total() int {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.total
}

func extractClientIP(r *http.Request, trustProxy bool) string {
	if trustProxy {
		if cfIP := strings.TrimSpace(r.Header.Get("CF-Connecting-IP")); cfIP != "" {
			if parsed := net.ParseIP(cfIP); parsed != nil {
				return parsed.String()
			}
		}
		if xff := strings.TrimSpace(r.Header.Get("X-Forwarded-For")); xff != "" {
			if first := strings.TrimSpace(strings.Split(xff, ",")[0]); first != "" {
				if parsed := net.ParseIP(first); parsed != nil {
					return parsed.String()
				}
			}
		}
	}
	host, _, err := net.SplitHostPort(strings.TrimSpace(r.RemoteAddr))
	if err == nil && host != "" {
		if parsed := net.ParseIP(host); parsed != nil {
			return parsed.String()
		}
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
	w.Header().Set("X-DNS-Prefetch-Control", "off")
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("Permissions-Policy", "geolocation=(), camera=(), microphone=()")
	w.Header().Set("Cache-Control", "no-store")
}

func normalizeOrigin(raw string) (string, bool) {
	trimmed := strings.TrimRight(strings.TrimSpace(raw), "/")
	if trimmed == "" {
		return "", false
	}
	parsed, err := url.Parse(trimmed)
	if err != nil || (parsed.Scheme != "https" && parsed.Scheme != "http") || parsed.Host == "" {
		return "", false
	}
	return strings.ToLower(parsed.Scheme) + "://" + strings.ToLower(parsed.Host), true
}

func isAllowedWSOrigin(r *http.Request, allowedOrigins map[string]struct{}, isProd bool) bool {
	rawOrigin := strings.TrimSpace(r.Header.Get("Origin"))
	if rawOrigin == "" {
		return true
	}
	norm, ok := normalizeOrigin(rawOrigin)
	if !ok {
		return false
	}
	if len(allowedOrigins) > 0 {
		_, allowed := allowedOrigins[norm]
		return allowed
	}
	if !isProd {
		return true
	}
	parsed, err := url.Parse(norm)
	return err == nil && strings.EqualFold(parsed.Host, r.Host)
}

func main() {
	addr := envOr("ROOMD_ADDR", ":3002")
	maxPlayers := envIntOr("MAX_PLAYERS_PER_ROOM", room.DefaultMaxPlayersPerRoom)
	maxConnsPerIP := envIntOr("WS_MAX_CONNS_PER_IP", defaultMaxConnsPerIP)
	maxTotalConns := envIntOr("WS_MAX_TOTAL_CONNS", defaultMaxTotalConns)
	sendQueueCap := envIntOr("WS_SEND_QUEUE_CAP", 128)
	aoiEnabled := !strings.EqualFold(os.Getenv("AOI_ENABLED"), "false") && os.Getenv("AOI_ENABLED") != "0"
	aoiCellSize := float64(envIntOr("AOI_CELL_SIZE", int(room.DefaultAOICellSize)))
	aoiMaxNeighbors := envIntOr("AOI_MAX_NEIGHBORS", room.DefaultAOIMaxNeighbors)
	allowedOrigins := parseAllowedOrigins(os.Getenv("ALLOWED_ORIGINS"))
	isProd := strings.EqualFold(os.Getenv("NODE_ENV"), "production") ||
		strings.EqualFold(os.Getenv("ROOMD_ENV"), "production")
	trustProxy := os.Getenv("TRUST_PROXY") == "1" || strings.EqualFold(os.Getenv("TRUST_PROXY"), "true")

	ipLimiter := newIPConnectionLimiter(maxConnsPerIP, maxTotalConns)
	mgr := room.NewRoomManager(maxPlayers)
	mgr.SetAOIConfig(room.AOIConfig{
		Enabled:      aoiEnabled,
		CellSize:     aoiCellSize,
		MaxNeighbors: aoiMaxNeighbors,
	})
	mgr.StartFlushLoop()

	upgrader := ws.Upgrader{
		MaxPayload:   wsMaxPayloadBytes,
		SendQueueCap: sendQueueCap,
		CheckOrigin: func(r *http.Request) bool {
			return isAllowedWSOrigin(r, allowedOrigins, isProd)
		},
	}

	mux := http.NewServeMux()
	mux.Handle("/health", http.TimeoutHandler(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		setAPISecurityHeaders(w)
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			w.WriteHeader(http.StatusMethodNotAllowed)
			_ = json.NewEncoder(w).Encode(map[string]any{"error": "Method not allowed"})
			return
		}
		var ms runtime.MemStats
		runtime.ReadMemStats(&ms)
		_ = json.NewEncoder(w).Encode(map[string]any{
			"status": "ok",
			"engine": "go-roomd",
			"stats":  mgr.Stats(),
			"runtime": map[string]any{
				"goroutines":  runtime.NumGoroutine(),
				"heapAllocMB": float64(ms.HeapAlloc) / (1024 * 1024),
				"heapSysMB":   float64(ms.HeapSys) / (1024 * 1024),
				"sysMB":       float64(ms.Sys) / (1024 * 1024),
				"numGC":       ms.NumGC,
			},
		})
	}), httpEndpointTimeout, `{"error":"Request timed out"}`))

	mux.Handle("/metrics", http.TimeoutHandler(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		var ms runtime.MemStats
		runtime.ReadMemStats(&ms)
		st := mgr.Stats()
		w.Header().Set("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		_, _ = fmt.Fprintf(w,
			"dreamerize_roomd_active_rooms %d\n"+
				"dreamerize_roomd_active_clients %d\n"+
				"dreamerize_roomd_dropped_frames_total %d\n"+
				"dreamerize_roomd_sent_frames_total %d\n"+
				"dreamerize_roomd_sent_bytes_total %d\n"+
				"dreamerize_roomd_tick_last_ms %.3f\n"+
				"dreamerize_roomd_tick_max_ms %.3f\n"+
				"dreamerize_roomd_goroutines %d\n"+
				"dreamerize_roomd_heap_alloc_bytes %d\n"+
				"dreamerize_roomd_heap_sys_bytes %d\n"+
				"dreamerize_roomd_gc_total %d\n",
			st.ActiveRooms, st.ActiveClients, st.DroppedFrames,
			st.SentFrames, st.SentBytes, st.LastTickMs, st.MaxTickMs,
			runtime.NumGoroutine(), ms.HeapAlloc, ms.HeapSys, ms.NumGC,
		)
	}), httpEndpointTimeout, "timeout"))

	mux.Handle("/rooms", http.TimeoutHandler(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		setAPISecurityHeaders(w)
		if isAllowedWSOrigin(r, allowedOrigins, isProd) {
			if rawOrigin := strings.TrimSpace(r.Header.Get("Origin")); rawOrigin != "" {
				w.Header().Set("Access-Control-Allow-Origin", rawOrigin)
				w.Header().Set("Vary", "Origin")
			}
		}
		if r.Method == http.MethodOptions {
			w.Header().Set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			w.WriteHeader(http.StatusMethodNotAllowed)
			_ = json.NewEncoder(w).Encode(map[string]any{"error": "Method not allowed"})
			return
		}
		spaceSlug := strings.TrimSpace(r.URL.Query().Get("spaceSlug"))
		if spaceSlug != "" && !room.IsValidSpaceSlug(spaceSlug) {
			w.WriteHeader(http.StatusBadRequest)
			_ = json.NewEncoder(w).Encode(map[string]any{
				"error": "spaceSlug must be 1-64 alphanumeric, dash, or underscore characters",
			})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{
			"rooms": mgr.ListPublicRooms(spaceSlug),
		})
	}), httpEndpointTimeout, `{"error":"Request timed out"}`))

	mux.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", "GET")
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
			return
		}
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
		if strings.EqualFold(r.URL.Query().Get("format"), "bin") {
			conn.EnableBinary()
		}
		defer ipLimiter.Release(ip)
		handleWSConnection(conn, mgr)
	})

	srv := &http.Server{
		Addr:              addr,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    64 << 10,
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
		if norm, ok := normalizeOrigin(part); ok {
			out[norm] = struct{}{}
		}
	}
	return out
}
