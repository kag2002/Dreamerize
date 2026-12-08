package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestIPConnectionLimiterPerIPAndGlobalCaps(t *testing.T) {
	limiter := newIPConnectionLimiter(2, 3)

	if !limiter.TryAcquire("1.1.1.1") || !limiter.TryAcquire("1.1.1.1") {
		t.Fatal("expected first two acquisitions for IP 1.1.1.1 to succeed")
	}
	if limiter.TryAcquire("1.1.1.1") {
		t.Fatal("expected third acquisition for IP 1.1.1.1 to fail per-IP cap")
	}
	if !limiter.TryAcquire("2.2.2.2") {
		t.Fatal("expected first acquisition for IP 2.2.2.2 to succeed within global cap")
	}
	if limiter.TryAcquire("3.3.3.3") {
		t.Fatal("expected acquisition for IP 3.3.3.3 to fail global cap of 3")
	}
	if limiter.Total() != 3 {
		t.Fatalf("expected total=3, got %d", limiter.Total())
	}

	// Releasing an unknown IP must not underflow total count
	limiter.Release("9.9.9.9")
	if limiter.Total() != 3 {
		t.Fatalf("expected total to remain 3 after releasing unknown IP, got %d", limiter.Total())
	}

	limiter.Release("1.1.1.1")
	if limiter.Total() != 2 {
		t.Fatalf("expected total=2 after release, got %d", limiter.Total())
	}
	if !limiter.TryAcquire("3.3.3.3") {
		t.Fatal("expected IP 3.3.3.3 to succeed after freeing slot")
	}
}

func TestIsAllowedWSOrigin(t *testing.T) {
	allow := parseAllowedOrigins("https://dreamerize.app/, https://staging.dreamerize.app")

	req := httptest.NewRequest(http.MethodGet, "/ws", nil)
	req.Host = "roomd.dreamerize.app"
	req.Header.Set("Origin", "https://dreamerize.app/")
	if !isAllowedWSOrigin(req, allow, true) {
		t.Fatal("expected trailing-slash origin matching allowlist to pass")
	}

	req.Header.Set("Origin", "https://evil.example")
	if isAllowedWSOrigin(req, allow, true) {
		t.Fatal("expected non-allowlisted origin to be rejected")
	}

	// Same-host check in prod when no explicit allowlist is configured
	reqSame := httptest.NewRequest(http.MethodGet, "/ws", nil)
	reqSame.Host = "roomd.dreamerize.app"
	reqSame.Header.Set("Origin", "https://roomd.dreamerize.app")
	if !isAllowedWSOrigin(reqSame, nil, true) {
		t.Fatal("expected same-host https origin in prod to pass")
	}
	reqSame.Header.Set("Origin", "javascript://roomd.dreamerize.app")
	if isAllowedWSOrigin(reqSame, nil, true) {
		t.Fatal("expected non-http(s) scheme origin in prod to be rejected")
	}

	// Mixed-case host/scheme in allowlist & Origin header
	reqCase := httptest.NewRequest(http.MethodGet, "/ws", nil)
	reqCase.Header.Set("Origin", "HTTPS://Dreamerize.APP/")
	if !isAllowedWSOrigin(reqCase, allow, true) {
		t.Fatal("expected case-insensitive normalized origin to match allowlist")
	}
}

func TestExtractClientIPValidatesProxyHeaders(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/ws", nil)
	req.RemoteAddr = "198.51.100.7:54321"
	req.Header.Set("X-Forwarded-For", "not-an-ip-spoof-string, 203.0.113.5")
	if got := extractClientIP(req, true); got != "198.51.100.7" {
		t.Fatalf("expected invalid spoofed XFF to fall back to RemoteAddr, got %q", got)
	}

	req.Header.Set("CF-Connecting-IP", "203.0.113.42")
	if got := extractClientIP(req, true); got != "203.0.113.42" {
		t.Fatalf("expected valid CF-Connecting-IP when trustProxy=true, got %q", got)
	}
	if got := extractClientIP(req, false); got != "198.51.100.7" {
		t.Fatalf("expected RemoteAddr when trustProxy=false, got %q", got)
	}
}

func TestSetAPISecurityHeaders(t *testing.T) {
	rec := httptest.NewRecorder()
	setAPISecurityHeaders(rec)
	h := rec.Header()
	if h.Get("X-Content-Type-Options") != "nosniff" {
		t.Fatalf("missing nosniff header")
	}
	if h.Get("X-Frame-Options") != "DENY" {
		t.Fatalf("missing DENY frame header")
	}
	if h.Get("Referrer-Policy") != "no-referrer" {
		t.Fatalf("missing no-referrer header")
	}
	if h.Get("Permissions-Policy") == "" {
		t.Fatalf("missing Permissions-Policy header")
	}
	if h.Get("Cache-Control") != "no-store" {
		t.Fatalf("missing no-store cache header")
	}
}
