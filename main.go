package main

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"crypto/tls"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

//go:embed src/main/assets/APKit.html
var page []byte

type Query struct {
	IP, Op, Pin, Sid string
	Body             json.RawMessage
}

func call(q Query) ([]byte, error) {
	if q.Op == "interfaces" {
		result := []string{}
		addrs, e := net.InterfaceAddrs()
		if e != nil {
			return nil, e
		}
		for _, a := range addrs {
			if n, ok := a.(*net.IPNet); ok && n.IP.To4() != nil && n.IP.IsPrivate() {
				result = append(result, n.IP.String())
			}
		}
		return json.Marshal(map[string][]string{"ips": result})
	}
	ip := net.ParseIP(q.IP)
	bad := errors.New("invalid")
	if ip.To4() == nil || !ip.IsPrivate() || ip.String() != q.IP {
		return nil, bad
	}
	if q.Op == "sshPin" || q.Op == "ssh" {
		return sshCall(q)
	}
	addr := q.IP + ":4343"
	hash := func(c tls.ConnectionState) string { return fmt.Sprintf("%X", sha256.Sum256(c.PeerCertificates[0].Raw)) }
	cfg := &tls.Config{MinVersion: tls.VersionTLS12, InsecureSkipVerify: true}
	if q.Op == "discover" {
		addrs, _ := net.InterfaceAddrs()
		local := false
		for _, a := range addrs {
			if n, ok := a.(*net.IPNet); ok && n.Contains(ip) && n.IP.To4() != nil && bytes.Equal(n.IP.To4()[:3], ip.To4()[:3]) {
				local = true
			}
		}
		if !local {
			return nil, bad
		}
		c, e := tls.DialWithDialer(&net.Dialer{Timeout: 1100 * time.Millisecond}, "tcp", addr, cfg)
		if e != nil {
			return nil, bad
		}
		defer c.Close()
		cert := c.ConnectionState().PeerCertificates[0]
		if !strings.Contains(strings.ToLower(cert.Subject.String()+" "+cert.Issuer.String()+" "+strings.Join(cert.DNSNames, " ")), "aruba") {
			return nil, bad
		}
		return []byte(`{"aruba":true}`), nil
	}
	if q.Op == "pin" {
		c, e := tls.DialWithDialer(&net.Dialer{Timeout: 5 * time.Second}, "tcp", addr, cfg)
		if e != nil {
			return nil, e
		}
		defer c.Close()
		return json.Marshal(map[string]string{"pin": hash(c.ConnectionState())})
	}
	cfg.VerifyConnection = func(c tls.ConnectionState) error {
		if hash(c) != q.Pin {
			return bad
		}
		return nil
	}
	path := q.Op
	method := "POST"
	switch q.Op {
	case "login", "logout":
	case "ssid", "mgmt-user", "radio-profile-11a", "radio-profile-11g":
		path += "?sid=" + url.QueryEscape(q.Sid)
	case "clients", "network", "summary", "port%20status", "wired-port-settings", "stats", "aps", "version", "running-config":
		if q.Op == "stats" {
			q.Op = "stats%20ap%20" + q.IP
		}
		path = "show-cmd?iap_ip_addr=" + q.IP + "&cmd=show%20" + q.Op + "&sid=" + url.QueryEscape(q.Sid)
		method = "GET"
		q.Body = nil
	default:
		return nil, bad
	}
	req, e := http.NewRequest(method, "https://"+addr+"/rest/"+path, bytes.NewReader(q.Body))
	if e != nil {
		return nil, e
	}
	req.Header.Set("Content-Type", "application/json")
	client := http.Client{Timeout: 18 * time.Second, Transport: &http.Transport{TLSClientConfig: cfg, DisableKeepAlives: true}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res, e := client.Do(req)
	if e != nil {
		return nil, e
	}
	defer res.Body.Close()
	data, e := io.ReadAll(io.LimitReader(res.Body, 2<<20))
	if e != nil || !json.Valid(data) {
		return nil, bad
	}
	return data, nil
}

//go:embed src/main/assets/deps/*.js
var files embed.FS
var guard sync.Mutex

func store(q Query) ([]byte, error) {
	guard.Lock()
	defer guard.Unlock()
	d, e := os.UserConfigDir()
	if e != nil {
		return nil, e
	}
	d = filepath.Join(d, "APKit")
	if e = os.MkdirAll(d, 0700); e != nil {
		return nil, e
	}
	p := filepath.Join(d, "workspace.json")
	if q.Op == "load" {
		b, e := os.ReadFile(p)
		if os.IsNotExist(e) {
			return []byte("{}"), nil
		}
		return b, e
	}
	if e = os.WriteFile(p+".new", q.Body, 0600); e != nil {
		return nil, e
	}
	return []byte("{}"), os.Rename(p+".new", p)
}
func main() {
	l, e := net.Listen("tcp4", "127.0.0.1:0")
	if e != nil {
		panic(e)
	}
	var b [24]byte
	if _, e = rand.Read(b[:]); e != nil {
		panic(e)
	}
	key := hex.EncodeToString(b[:])
	base := "http://" + l.Addr().String()
	var last atomic.Int64
	last.Store(time.Now().Unix())
	go func() {
		for range time.Tick(time.Minute) {
			if time.Now().Unix()-last.Load() > 900 {
				os.Exit(0)
			}
		}
	}()
	s := http.Server{ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("X-Frame-Options", "DENY")
		if r.Host != l.Addr().String() {
			http.NotFound(w, r)
			return
		}
		if strings.HasPrefix(r.URL.Path, "/deps/") {
			if data, e := files.ReadFile("src/main/assets" + r.URL.Path); e == nil {
				w.Header().Set("Content-Type", "application/javascript")
				w.Write(data)
				return
			}
		}
		if r.URL.Path == "/" && r.Method == "GET" {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Write(page)
			return
		}
		if r.Method != "POST" || r.URL.Path != "/api" || r.Header.Get("Origin") != base || r.Header.Get("X-APKit") != key {
			http.NotFound(w, r)
			return
		}
		last.Store(time.Now().Unix())
		w.Header().Set("Content-Type", "application/json")
		var q Query
		if json.NewDecoder(io.LimitReader(r.Body, 16<<20)).Decode(&q) == nil {
			if q.Op == "load" || q.Op == "store" {
				if data, e := store(q); e == nil {
					w.Write(data)
				} else {
					w.Write([]byte(`{"failed":true}`))
				}
				return
			}
			if strings.EqualFold(q.Op, "alive") {
				w.Write([]byte("{}"))
				return
			}
			if data, e := call(q); e == nil {
				w.Write(data)
				return
			}
		}
		w.Write([]byte(`{"failed":true}`))
	})}
	link := base + "/#" + key
	if e := exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", link).Start(); e != nil {
		fmt.Println(link)
	}
	s.Serve(l)
}
