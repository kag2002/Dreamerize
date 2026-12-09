package ws

import (
	"bufio"
	"bytes"
	"encoding/binary"
	"errors"
	"net"
	"testing"
)

func buildMaskedClientFrame(fin bool, opcode byte, payload []byte) []byte {
	var buf bytes.Buffer
	b0 := opcode & 0x0F
	if fin {
		b0 |= 0x80
	}
	buf.WriteByte(b0)

	maskKey := [4]byte{0x12, 0x34, 0x56, 0x78}
	n := len(payload)
	switch {
	case n < 126:
		buf.WriteByte(0x80 | byte(n))
	case n <= 0xFFFF:
		buf.WriteByte(0x80 | 126)
		var ext [2]byte
		binary.BigEndian.PutUint16(ext[:], uint16(n))
		buf.Write(ext[:])
	default:
		buf.WriteByte(0x80 | 127)
		var ext [8]byte
		binary.BigEndian.PutUint64(ext[:], uint64(n))
		buf.Write(ext[:])
	}
	buf.Write(maskKey[:])
	for i, ch := range payload {
		buf.WriteByte(ch ^ maskKey[i%4])
	}
	return buf.Bytes()
}

func TestReadTextMessageRejectsControlFrameFlood(t *testing.T) {
	serverConn, clientConn := net.Pipe()
	defer serverConn.Close()
	defer clientConn.Close()

	c := &Conn{
		netConn:    serverConn,
		br:         bufio.NewReader(serverConn),
		bw:         bufio.NewWriter(serverConn),
		maxPayload: defaultMaxPayload,
		send:       make(chan outFrame, 64),
		done:       make(chan struct{}),
	}

	// Drain client side so writeLoop/close frames never block on net.Pipe.
	go func() {
		buf := make([]byte, 256)
		for {
			if _, err := clientConn.Read(buf); err != nil {
				return
			}
		}
	}()

	go func() {
		pingFrame := buildMaskedClientFrame(true, opPing, []byte("hi"))
		for i := 0; i <= defaultMaxControlFramesPerMsg+2; i++ {
			if _, err := clientConn.Write(pingFrame); err != nil {
				return
			}
		}
	}()

	_, err := c.ReadTextMessage()
	if !errors.Is(err, ErrProtocol) {
		t.Fatalf("expected ErrProtocol on control-frame flood, got %v", err)
	}
}
