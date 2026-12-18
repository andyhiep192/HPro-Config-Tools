package main

import (
	"bufio"
	"crypto/rand"
	"crypto/rsa"
	"encoding/json"
	"fmt"
	"golang.org/x/crypto/ssh"
	"net"
	"os"
	"strings"
	"testing"
	"time"
)

func emulator(c net.Conn, cfg *ssh.ServerConfig) {
	defer c.Close()
	_, chs, reqs, e := ssh.NewServerConn(c, cfg)
	if e != nil {
		return
	}
	go ssh.DiscardRequests(reqs)
	for ch := range chs {
		conn, requests, _ := ch.Accept()
		for req := range requests {
			req.Reply(true, nil)
			if req.Type == "shell" {
				break
			}
		}
		fmt.Fprint(conn, "iap# ")
		read := bufio.NewScanner(conn)
		applied := false
		for read.Scan() {
			cmd := read.Text()
			var response string
			switch cmd {
			case "show version":
				response = "Aruba Instant Version 6.5.4.22"
			case "show running-config":
				response = "version 6.5.4.22"
				if applied {
					response += "\r\nwlan ssid-profile Demo"
				}
			case "commit apply":
				applied = true
			case "wlan ssid-profile Bad":
				response = "% Invalid input"
			}
			fmt.Fprintf(conn, "%s\r\n%s\r\niap# ", cmd, response)
		}
		conn.Close()
	}
}
func TestSSH(t *testing.T) {
	key, _ := rsa.GenerateKey(rand.Reader, 2048)
	host, _ := ssh.NewSignerFromKey(key)
	cfg := &ssh.ServerConfig{PasswordCallback: func(m ssh.ConnMetadata, b []byte) (*ssh.Permissions, error) {
		if m.User() == "demo" && string(b) == "test" {
			return nil, nil
		}
		return nil, fmt.Errorf("bad")
	}}
	cfg.AddHostKey(host)
	l, e := net.Listen("tcp4", "127.0.0.1:0")
	if e != nil {
		t.Fatal(e)
	}
	defer l.Close()
	go func() {
		for {
			c, e := l.Accept()
			if e != nil {
				return
			}
			go emulator(c, cfg)
		}
	}()
	addr := l.Addr().String()
	q := Query{Op: "sshPin"}
	d, e := sshTransport(q, addr)
	if e != nil {
		t.Fatal(e)
	}
	json.Unmarshal(d, &q)
	if len(q.Pin) != 64 {
		t.Fatal("pin")
	}
	q.Op = "ssh"
	q.Body = json.RawMessage(`{"user":"demo","passwd":"test","action":"write","lines":["wlan ssid-profile Demo","type employee","essid Demo","opmode opensystem","enable","exit"]}`)
	d, e = sshTransport(q, addr)
	if e != nil || !strings.Contains(string(d), "profile Demo") {
		t.Fatal("write", e)
	}
	q.Body = json.RawMessage(strings.ReplaceAll(string(q.Body), "Demo", "Bad"))
	if _, e = sshTransport(q, addr); e == nil {
		t.Fatal("CLI error")
	}
	q.Pin = "wrong"
	if _, e = sshTransport(q, addr); e == nil {
		t.Fatal("pin mismatch")
	}
	if os.Getenv("JAVA_CHECK") != "" {
		os.WriteFile("/tmp/hpro-testaddr", []byte(addr), 0600)
		time.Sleep(35 * time.Second)
	}
}
