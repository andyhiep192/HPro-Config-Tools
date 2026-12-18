package main

import (
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"golang.org/x/crypto/ssh"
	"io"
	"net"
	"regexp"
	"strings"
	"time"
)

var prompt = regexp.MustCompile("(?m)^[^\\r\\n]{1,180}# *\\z")
var failure = regexp.MustCompile("(?im)^(?: *%| *\\^| *(?:error|invalid|unknown command|incomplete|ambiguous|failed|permission denied|parse error|syntax error|command not found)\\b)")
var allowed = regexp.MustCompile("^(?:wlan ssid-profile [A-Za-z0-9][A-Za-z0-9._-]{0,31}|type (?:guest|employee)|essid [A-Za-z0-9][A-Za-z0-9._-]{0,31}|vlan [0-9]{1,4}|wpa-passphrase [a-zA-Z0-9@._!+-]{8,63}|opmode (?:opensystem|wpa2-psk-aes)|rf-band (?:2[.]4|5[.]0|all)|enable|exit)$")

func sshCall(q Query) ([]byte, error) {
	return sshTransport(q, q.IP+":22")
}
func sshTransport(q Query, addr string) ([]byte, error) {
	var b struct {
		User, Passwd, Action string
		Lines                []string
	}
	json.Unmarshal(q.Body, &b)
	bad := errors.New("SSH")
	if q.Op == "sshPin" {
		b.User = "check"
	}
	var seen string
	conf := &ssh.ClientConfig{User: b.User, HostKeyCallback: func(host string, remote net.Addr, k ssh.PublicKey) error {
		seen = fmt.Sprintf("%X", sha256.Sum256(k.Marshal()))
		if q.Op == "sshPin" || seen != q.Pin {
			return bad
		}
		return nil
	}}
	if q.Op != "sshPin" {
		conf.Auth = []ssh.AuthMethod{ssh.Password(b.Passwd)}
	}
	conn, e := net.DialTimeout("tcp", addr, 6*time.Second)
	if e != nil {
		return nil, bad
	}
	defer conn.Close()
	conn.SetDeadline(time.Now().Add(65 * time.Second))
	c, ch, req, e := ssh.NewClientConn(conn, addr, conf)
	if q.Op == "sshPin" && seen != "" {
		return json.Marshal(map[string]string{"pin": seen})
	}
	if e != nil {
		return nil, bad
	}
	client := ssh.NewClient(c, ch, req)
	defer client.Close()
	s, e := client.NewSession()
	if e != nil {
		return nil, bad
	}
	defer s.Close()
	in, _ := s.StdinPipe()
	out, _ := s.StdoutPipe()
	if s.RequestPty("vt100", 1000, 160, ssh.TerminalModes{ssh.ECHO: 0}) != nil || s.Shell() != nil {
		return nil, bad
	}
	run := func(cmd string) (string, error) {
		conn.SetReadDeadline(time.Now().Add(14 * time.Second))
		if cmd != "" {
			if _, e := io.WriteString(in, cmd+"\n"); e != nil {
				return "", bad
			}
		}
		buf := make([]byte, 8192)
		var t string
		for len(t) < 2000000 {
			n, e := out.Read(buf)
			if e != nil {
				return "", bad
			}
			t += string(buf[:n])
			if strings.HasSuffix(strings.TrimSpace(t), "--More--") {
				io.WriteString(in, " ")
				continue
			}
			if prompt.MatchString(strings.TrimRight(t, "\r\n ")) {
				if cmd != "" && failure.MatchString(t) {
					return "", bad
				}
				return t, nil
			}
		}
		return "", bad
	}
	if _, e = run(""); e != nil {
		return nil, bad
	}
	result := map[string]string{}
	for _, op := range []string{"version", "aps", "running-config", "summary", "clients", "network", "port status", "wired-port-settings", "stats"} {
		if op != b.Action && !(b.Action == "write" && (op == "version" || op == "running-config")) {
			continue
		}
		cmd := "show " + op
		if op == "stats" {
			cmd += " ap " + q.IP
		}
		t, e := run(cmd)
		if e != nil {
			return nil, bad
		}
		result[op] = t
	}
	if b.Action == "write" {
		if !strings.Contains(result["version"], "6.5.4.") || len(b.Lines) == 0 || len(b.Lines) > 100 {
			return nil, bad
		}
		for _, l := range b.Lines {
			if !allowed.MatchString(l) {
				return nil, bad
			}
			if strings.HasPrefix(l, "wlan ssid-profile ") && strings.Contains(strings.ToLower(strings.ReplaceAll(result["running-config"], "\"", "")), strings.ToLower(l)) {
				return nil, bad
			}
		}
		for _, l := range append(append([]string{"configure terminal"}, b.Lines...), "end", "commit apply") {
			if _, e = run(l); e != nil {
				return nil, bad
			}
		}
		t, e := run("show running-config")
		if e != nil {
			return nil, bad
		}
		result = map[string]string{"write": t}
	}
	return json.Marshal(result)
}
