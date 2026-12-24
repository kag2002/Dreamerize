package ws

import (
	"bufio"
	"crypto/sha1"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"time"
	"unicode/utf8"
)

const (
	wsGUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

	opCont  = 0x0
	opText  = 0x1
	opBin   = 0x2
	opClose = 0x8
	opPing  = 0x9
	opPong  = 0xA

	defaultMaxPayload             = 16 * 1024
	defaultMaxFragments           = 64
	defaultMaxControlFramesPerMsg = 32
	defaultSendQueueCap           = 32
	defaultReadTimeout  = 65 * time.Second
	defaultPingInterval = 25 * time.Second
	defaultWriteTimeout = 5 * time.Second
)

var (
	ErrPayloadTooLarge = errors.New("websocket payload exceeds limit")
	ErrProtocol        = errors.New("websocket protocol error")
	ErrClosed          = errors.New("websocket connection closed")
)

type Upgrader struct {
	MaxPayload   int
	SendQueueCap int
	CheckOrigin  func(r *http.Request) bool
}

// Conn is a zero-dependency RFC 6455 WebSocket connection with non-blocking
// backpressure-aware sends and automatic heartbeat ping/pong reaping.
type Conn struct {
	netConn    net.Conn
	br         *bufio.Reader
	bw         *bufio.Writer
	maxPayload int

	send       chan outFrame
	binaryMode atomic.Bool
	closed     atomic.Bool
	closeOnce  sync.Once
	done       chan struct{}
}

type outFrame struct {
	opcode  byte
	payload []byte
}

func (u Upgrader) Upgrade(w http.ResponseWriter, r *http.Request) (*Conn, error) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return nil, errors.New("websocket upgrade requires GET")
	}
	if !headerContainsToken(r.Header, "Connection", "upgrade") ||
		!strings.EqualFold(strings.TrimSpace(r.Header.Get("Upgrade")), "websocket") {
		http.Error(w, "upgrade required", http.StatusUpgradeRequired)
		return nil, errors.New("missing websocket upgrade headers")
	}
	if strings.TrimSpace(r.Header.Get("Sec-WebSocket-Version")) != "13" {
		w.Header().Set("Sec-WebSocket-Version", "13")
		http.Error(w, "unsupported websocket version", http.StatusUpgradeRequired)
		return nil, errors.New("unsupported Sec-WebSocket-Version")
	}
	key := strings.TrimSpace(r.Header.Get("Sec-WebSocket-Key"))
	if decodedKey, err := base64.StdEncoding.DecodeString(key); err != nil || len(decodedKey) != 16 {
		http.Error(w, "invalid Sec-WebSocket-Key", http.StatusBadRequest)
		return nil, errors.New("invalid Sec-WebSocket-Key")
	}
	if u.CheckOrigin != nil && !u.CheckOrigin(r) {
		http.Error(w, "origin not allowed", http.StatusForbidden)
		return nil, errors.New("origin rejected")
	}

	hj, ok := w.(http.Hijacker)
	if !ok {
		http.Error(w, "hijacking unsupported", http.StatusInternalServerError)
		return nil, errors.New("ResponseWriter does not implement http.Hijacker")
	}

	netConn, rw, err := hj.Hijack()
	if err != nil {
		return nil, err
	}

	accept := computeAcceptKey(key)
	resp := fmt.Sprintf(
		"HTTP/1.1 101 Switching Protocols\r\n"+
			"Upgrade: websocket\r\n"+
			"Connection: Upgrade\r\n"+
			"Sec-WebSocket-Accept: %s\r\n\r\n",
		accept,
	)
	_ = netConn.SetWriteDeadline(time.Now().Add(defaultWriteTimeout))
	if _, err := rw.WriteString(resp); err != nil {
		_ = netConn.Close()
		return nil, err
	}
	if err := rw.Flush(); err != nil {
		_ = netConn.Close()
		return nil, err
	}
	_ = netConn.SetWriteDeadline(time.Time{})

	maxPayload := u.MaxPayload
	if maxPayload <= 0 {
		maxPayload = defaultMaxPayload
	}
	queueCap := u.SendQueueCap
	if queueCap <= 0 {
		queueCap = defaultSendQueueCap
	}

	c := &Conn{
		netConn:    netConn,
		br:         rw.Reader,
		bw:         rw.Writer,
		maxPayload: maxPayload,
		send:       make(chan outFrame, queueCap),
		done:       make(chan struct{}),
	}

	go c.writeLoop()
	return c, nil
}

// TrySend queues a UTF-8 text payload without blocking.
// Returns false if the connection is closed or the send buffer is full (backpressure drop).
func (c *Conn) TrySend(payload []byte) bool {
	if c.closed.Load() {
		return false
	}
	select {
	case c.send <- outFrame{opcode: opText, payload: payload}:
		return true
	default:
		return false
	}
}

// TrySendBinary queues a binary WebSocket frame without blocking.
func (c *Conn) TrySendBinary(payload []byte) bool {
	if c.closed.Load() {
		return false
	}
	select {
	case c.send <- outFrame{opcode: opBin, payload: payload}:
		return true
	default:
		return false
	}
}

// EnableBinary opts this connection into receiving compact binary move deltas.
func (c *Conn) EnableBinary() {
	c.binaryMode.Store(true)
}

// IsBinary reports whether this connection requested compact binary move deltas.
func (c *Conn) IsBinary() bool {
	return c.binaryMode.Load()
}

// SendControl queues a control frame (ping/pong/close) best-effort.
func (c *Conn) sendControl(opcode byte, payload []byte) {
	if c.closed.Load() {
		return
	}
	select {
	case c.send <- outFrame{opcode: opcode, payload: payload}:
	default:
	}
}

func (c *Conn) Close() error {
	var err error
	c.closeOnce.Do(func() {
		c.closed.Store(true)
		close(c.done)
		err = c.netConn.Close()
	})
	return err
}

func (c *Conn) RemoteAddr() string {
	if c.netConn == nil || c.netConn.RemoteAddr() == nil {
		return "unknown"
	}
	return c.netConn.RemoteAddr().String()
}

// ReadTextMessage reads the next complete UTF-8 text message (handling fragmentation and control frames).
func (c *Conn) ReadTextMessage() ([]byte, error) {
	var assembled []byte
	inFragment := false
	fragmentCount := 0
	controlFrames := 0

	for {
		if c.closed.Load() {
			return nil, ErrClosed
		}
		_ = c.netConn.SetReadDeadline(time.Now().Add(defaultReadTimeout))

		fin, opcode, payload, err := c.readFrame()
		if err != nil {
			if errors.Is(err, ErrPayloadTooLarge) {
				c.sendCloseFrame(1009, "payload too large")
			}
			return nil, err
		}

		// Control frames may be interleaved between fragments, but cap consecutive
		// ping/pong frames so clients cannot flood control frames past the outer rate limiter.
		switch opcode {
		case opPing:
			controlFrames++
			if controlFrames > defaultMaxControlFramesPerMsg {
				c.sendCloseFrame(1008, "control frame flood")
				return nil, ErrProtocol
			}
			c.sendControl(opPong, payload)
			continue
		case opPong:
			controlFrames++
			if controlFrames > defaultMaxControlFramesPerMsg {
				c.sendCloseFrame(1008, "control frame flood")
				return nil, ErrProtocol
			}
			continue
		case opClose:
			c.sendCloseFrame(1000, "")
			return nil, io.EOF
		case opCont, opText, opBin:
			// valid data opcodes handled below
		default:
			c.sendCloseFrame(1002, "unsupported opcode")
			return nil, ErrProtocol
		}

		if !inFragment {
			if opcode != opText {
				if opcode == opBin {
					c.sendCloseFrame(1003, "binary frames not supported")
					return nil, ErrProtocol
				}
				return nil, ErrProtocol
			}
			if fin {
				if !utf8.Valid(payload) {
					c.sendCloseFrame(1007, "invalid utf-8")
					return nil, ErrProtocol
				}
				return payload, nil
			}
			inFragment = true
			fragmentCount = 1
			assembled = append(assembled[:0], payload...)
		} else {
			if opcode != opCont {
				return nil, ErrProtocol
			}
			fragmentCount++
			if fragmentCount > defaultMaxFragments {
				c.sendCloseFrame(1009, "too many fragments")
				return nil, ErrPayloadTooLarge
			}
			if len(assembled)+len(payload) > c.maxPayload {
				c.sendCloseFrame(1009, "payload too large")
				return nil, ErrPayloadTooLarge
			}
			assembled = append(assembled, payload...)
			if fin {
				if !utf8.Valid(assembled) {
					c.sendCloseFrame(1007, "invalid utf-8")
					return nil, ErrProtocol
				}
				return assembled, nil
			}
		}
	}
}

func (c *Conn) readFrame() (fin bool, opcode byte, payload []byte, err error) {
	var header [2]byte
	if _, err = io.ReadFull(c.br, header[:]); err != nil {
		return false, 0, nil, err
	}

	fin = (header[0] & 0x80) != 0
	rsv := header[0] & 0x70
	opcode = header[0] & 0x0F
	masked := (header[1] & 0x80) != 0
	length := uint64(header[1] & 0x7F)

	// Reject reserved bits (we do not negotiate permessage-deflate) and unmasked client frames.
	if rsv != 0 || !masked {
		return false, 0, nil, ErrProtocol
	}

	// Control frames must not be fragmented and must have payload <= 125 bytes.
	if opcode >= 0x8 && (!fin || length > 125) {
		return false, 0, nil, ErrProtocol
	}

	switch length {
	case 126:
		var ext [2]byte
		if _, err = io.ReadFull(c.br, ext[:]); err != nil {
			return false, 0, nil, err
		}
		length = uint64(binary.BigEndian.Uint16(ext[:]))
	case 127:
		var ext [8]byte
		if _, err = io.ReadFull(c.br, ext[:]); err != nil {
			return false, 0, nil, err
		}
		length = binary.BigEndian.Uint64(ext[:])
		if length&(1<<63) != 0 {
			return false, 0, nil, ErrProtocol
		}
	}

	if length > uint64(c.maxPayload) {
		return false, 0, nil, ErrPayloadTooLarge
	}

	var maskKey [4]byte
	if _, err = io.ReadFull(c.br, maskKey[:]); err != nil {
		return false, 0, nil, err
	}

	payload = make([]byte, length)
	if length > 0 {
		if _, err = io.ReadFull(c.br, payload); err != nil {
			return false, 0, nil, err
		}
		for i := range payload {
			payload[i] ^= maskKey[i&3]
		}
	}

	return fin, opcode, payload, nil
}

func (c *Conn) writeLoop() {
	pingTicker := time.NewTicker(defaultPingInterval)
	defer func() {
		pingTicker.Stop()
		_ = c.Close()
	}()

	for {
		select {
		case <-c.done:
			return
		case frame := <-c.send:
			if err := c.writeFrame(frame.opcode, frame.payload); err != nil {
				return
			}
			// Coalesce burst flush when more frames are queued.
			if len(c.send) == 0 {
				if err := c.bw.Flush(); err != nil {
					return
				}
			}
		case <-pingTicker.C:
			if err := c.writeFrame(opPing, nil); err != nil {
				return
			}
			if err := c.bw.Flush(); err != nil {
				return
			}
		}
	}
}

func (c *Conn) writeFrame(opcode byte, payload []byte) error {
	_ = c.netConn.SetWriteDeadline(time.Now().Add(defaultWriteTimeout))

	var hdr [10]byte
	hdr[0] = 0x80 | (opcode & 0x0F)
	n := len(payload)
	hdrLen := 2
	switch {
	case n <= 125:
		hdr[1] = byte(n)
	case n <= 65535:
		hdr[1] = 126
		binary.BigEndian.PutUint16(hdr[2:4], uint16(n))
		hdrLen = 4
	default:
		hdr[1] = 127
		binary.BigEndian.PutUint64(hdr[2:10], uint64(n))
		hdrLen = 10
	}

	if _, err := c.bw.Write(hdr[:hdrLen]); err != nil {
		return err
	}
	if n > 0 {
		if _, err := c.bw.Write(payload); err != nil {
			return err
		}
	}
	return nil
}

func (c *Conn) sendCloseFrame(code uint16, reason string) {
	if len(reason) > 120 {
		reason = reason[:120]
	}
	buf := make([]byte, 2+len(reason))
	binary.BigEndian.PutUint16(buf[:2], code)
	copy(buf[2:], reason)
	c.sendControl(opClose, buf)
}

func computeAcceptKey(key string) string {
	h := sha1.New()
	_, _ = h.Write([]byte(key))
	_, _ = h.Write([]byte(wsGUID))
	return base64.StdEncoding.EncodeToString(h.Sum(nil))
}

func headerContainsToken(h http.Header, name, token string) bool {
	for _, val := range h.Values(name) {
		for _, part := range strings.Split(val, ",") {
			if strings.EqualFold(strings.TrimSpace(part), token) {
				return true
			}
		}
	}
	return false
}
