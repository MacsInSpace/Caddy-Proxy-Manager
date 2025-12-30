# Caddy Proxy Manager - Feature Roadmap

Based on Caddy's comprehensive feature set, this document outlines the implementation roadmap.

## Phase 1: MVP (Minimum Viable Product)

### Core Proxy Host Features
- [x] Basic reverse proxy configuration
- [ ] Domain name management (single/multiple)
- [ ] Forward to upstream server (host:port)
- [ ] Scheme selection (http/https)
- [ ] Enable/disable hosts
- [ ] WebSocket support (automatic in Caddy, but UI toggle)
- [ ] Basic header forwarding (Host, X-Forwarded-*)
- [ ] SSL/TLS (automatic via Caddy)

### Redirection Hosts
- [ ] HTTP redirects (301, 302, 307, 308)
- [ ] Redirect to URL
- [ ] Preserve path option
- [ ] Multiple domains per redirect

### Basic UI
- [ ] Login/Authentication
- [ ] Dashboard
- [ ] Proxy Hosts list/table
- [ ] Add/Edit/Delete proxy hosts
- [ ] Redirection hosts list
- [ ] Add/Edit/Delete redirection hosts

## Phase 2: Enhanced Proxy Features

### Advanced Reverse Proxy
- [ ] Multiple upstream servers (load balancing)
- [ ] Load balancing policies:
  - Round robin (default)
  - Least connections
  - IP hash
  - First available
  - Random
- [ ] Health checks:
  - Active health checks (URI, interval, timeout)
  - Passive health checks (failure thresholds)
- [ ] Timeouts (dial, read, write, header)
- [ ] Keepalive configuration
- [ ] Buffering options
- [ ] Retry logic

### Header Management
- [ ] Custom request headers (header_up)
- [ ] Custom response headers (header_down)
- [ ] Header deletion
- [ ] Header replacement

### Access Control
- [ ] IP whitelist/blacklist
- [ ] Basic HTTP authentication
- [ ] Country-based restrictions (if GeoIP available)

## Phase 3: Additional Handlers

### File Server
- [ ] Static file serving
- [ ] Root directory configuration
- [ ] Directory browsing
- [ ] Index files
- [ ] Hide files/directories

### Rewrite
- [ ] URI rewriting
- [ ] Path manipulation
- [ ] Query string manipulation
- [ ] Method rewriting

### Templates
- [ ] Template file serving
- [ ] Template variables
- [ ] Front matter support

### Encode (Compression)
- [ ] Gzip compression
- [ ] Brotli compression
- [ ] Zstd compression
- [ ] Compression quality settings
- [ ] MIME type selection

## Phase 4: Advanced Features

### Matchers
- [ ] Path matchers (exact, prefix, suffix, regexp)
- [ ] Header matchers
- [ ] Query parameter matchers
- [ ] IP range matchers
- [ ] Host matchers
- [ ] Method matchers
- [ ] File existence matchers
- [ ] CEL expression matchers (advanced)

### Logging
- [ ] Access log configuration
- [ ] Error log configuration
- [ ] Log formats
- [ ] Log rotation
- [ ] Custom log fields

### Metrics
- [ ] Prometheus metrics endpoint
- [ ] Metrics dashboard

### Map
- [ ] Variable mapping
- [ ] Source/destination mapping

## Phase 5: Expert Features

### Advanced Configuration
- [ ] Custom Caddyfile editor (raw)
- [ ] Import snippets
- [ ] Reusable configuration blocks
- [ ] Template import/export

### Layer 4 (L4)
- [ ] TCP/UDP proxying
- [ ] Port forwarding
- [ ] Stream routing

### Tracing
- [ ] OpenTelemetry integration
- [ ] Request tracing

## Implementation Notes

### WebSocket Support
Caddy automatically handles WebSocket upgrades when it detects `Upgrade: websocket` and `Connection: Upgrade` headers. The UI should:
- Provide a toggle for "WebSocket Support" (default: enabled)
- Automatically forward Upgrade/Connection headers
- Show WebSocket status in host details

### Automatic HTTPS
Caddy automatically provisions and renews TLS certificates. The UI should:
- Show SSL status (automatic/manual)
- Display certificate information
- Allow custom certificate upload (if needed)
- Show certificate expiration dates

### Complex Config Fallback
For configurations too complex for the UI:
- Provide "Advanced" tab with raw Caddyfile editor
- Allow import/export of configurations
- Validate before saving

## Database Schema Evolution

The initial migration includes basic fields. Additional migrations will add:
- Load balancing fields
- Health check fields
- Header management fields
- Timeout fields
- Advanced options

## References

- [Caddy Documentation](https://caddyserver.com/docs/)
- [Caddy HTTP Module](https://github.com/caddyserver/caddy/tree/master/modules/caddyhttp)
- [Reverse Proxy Documentation](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)

