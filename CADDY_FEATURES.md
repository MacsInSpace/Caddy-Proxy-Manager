# Caddy Features to Implement in UI

This document outlines all Caddy features that should be available in the Caddy Proxy Manager UI, based on Caddy's official documentation and modules.

## Core HTTP Handlers

### 1. Reverse Proxy (`reverse_proxy`)
**Priority: HIGH** - Core feature, similar to NPM
- **Basic Options:**
  - Upstream servers (single or multiple)
  - Load balancing policies (round_robin, least_conn, ip_hash, etc.)
  - Health checks
  - Failover
  - Timeouts (dial, read, write, header)
  
- **Advanced Options:**
  - WebSocket support (header_up Upgrade, Connection)
  - Transport configuration (HTTP/1.1, HTTP/2, HTTP/3)
  - TLS configuration (insecure_skip_verify, client certificates)
  - Header manipulation (header_up, header_down)
  - Buffering (max_request_body, max_response_header)
  - Streaming (flush_interval)
  - Active health checks
  - Passive health checks
  - Circuit breaker
  - Retry logic
  - Keepalive configuration

### 2. File Server (`file_server`)
**Priority: HIGH**
- Root directory
- Browse (directory listing)
- Hide files/directories
- Index files
- Canonical URLs
- Pass-thru mode
- Precompressed files (gzip, brotli, zstd)

### 3. Static Response (`respond`)
**Priority: MEDIUM**
- Static status codes
- Static content
- Headers

### 4. Static Error (`handle_errors`)
**Priority: MEDIUM**
- Custom error pages
- Error routing
- Status code handling

### 5. Templates (`templates`)
**Priority: MEDIUM**
- Template file serving
- Template functions
- Front matter support
- MIME type detection

### 6. Rewrite (`rewrite`)
**Priority: HIGH**
- URI rewriting
- Method rewriting
- Path manipulation
- Query string manipulation

### 7. Redir (`redir`)
**Priority: HIGH** - Core feature
- HTTP redirects (301, 302, 307, 308)
- Preserve path
- Status code selection
- Scheme preservation

## Matchers

### Path Matchers
- `path` - Exact path matching
- `path_regexp` - Regex path matching
- `path_prefix` - Prefix matching
- `path_suffix` - Suffix matching

### Header Matchers
- `header` - Header value matching
- `header_regexp` - Regex header matching

### Query Matchers
- `query` - Query parameter matching

### IP Matchers
- `remote_ip` - Client IP matching
- IP ranges (CIDR)

### Host Matchers
- `host` - Hostname matching
- `host_regexp` - Regex hostname matching

### Method Matchers
- `method` - HTTP method matching

### Expression Matchers (CEL)
- `expression` - Complex CEL expressions

### File Matchers
- `file` - File existence matching

### Protocol Matchers
- `protocol` - HTTP version matching

## Middleware/Handlers

### 1. Headers (`header`)
**Priority: HIGH**
- Set request headers
- Set response headers
- Delete headers
- Header manipulation
- Deferred header operations

### 2. Encode (`encode`)
**Priority: MEDIUM**
- Gzip compression
- Brotli compression
- Zstd compression
- Compression quality
- Compression types per MIME
- Precompressed files

### 3. Logging (`log`)
**Priority: MEDIUM**
- Access logging
- Error logging
- Log formats
- Log rotation
- Log levels
- Custom log fields

### 4. Metrics (`metrics`)
**Priority: LOW**
- Prometheus metrics
- Metrics endpoint

### 5. Map (`map`)
**Priority: MEDIUM**
- Variable mapping
- Source/destination mapping
- Default values

### 6. Request Body (`request_body`)
**Priority: LOW**
- Max size limits
- Body reading

### 7. Push (`push`)
**Priority: LOW**
- HTTP/2 server push
- Link header push

### 8. Intercept (`intercept`)
**Priority: LOW**
- Response interception
- Status code interception

## Authentication

### Basic Auth (`basicauth`)
**Priority: HIGH**
- Username/password pairs
- Realm configuration
- Hash algorithms (bcrypt, argon2id)

### Forward Auth (`forward_auth`)
**Priority: MEDIUM**
- External authentication
- Auth service URL
- Headers to forward
- Copy headers from response

## TLS/SSL Configuration

**Priority: HIGH** - Automatic HTTPS is Caddy's key feature
- Automatic certificate provisioning (Let's Encrypt, ZeroSSL)
- Custom certificates
- Certificate management
- TLS version selection
- Cipher suite configuration
- Client certificate authentication (mTLS)
- OCSP stapling
- Certificate transparency logs
- ECH (Encrypted ClientHello) support

## Global Options

### Server Options
- Listen addresses
- Protocols (HTTP/1.1, HTTP/2, HTTP/3)
- Read/Write timeouts
- Max header size
- Idle timeout
- Keepalive

### Admin API
- Admin endpoint configuration
- Remote admin access
- Config management via API

### Storage
- File storage
- Redis storage
- S3 storage
- Custom storage backends

### Logging (Global)
- Default log format
- Log rotation
- Log levels

## Advanced Features

### 1. Subroutes (`handle`)
**Priority: HIGH**
- Nested routing
- Route ordering
- Handle blocks

### 2. Import (`import`)
**Priority: MEDIUM**
- Import snippets
- Reusable configuration blocks

### 3. Try Files (`try_files`)
**Priority: MEDIUM**
- Fallback file serving
- SPA routing support

### 4. Variables (`vars`)
**Priority: LOW**
- Custom variables
- Variable manipulation

### 5. Tracing
**Priority: LOW**
- OpenTelemetry integration
- Request tracing

## Layer 4 (L4) Features

### Streams
**Priority: LOW** (Advanced)
- TCP/UDP proxying
- Port forwarding
- Stream routing

## UI Implementation Strategy

### Phase 1: Core Features (MVP)
1. **Proxy Hosts** - Full reverse proxy with:
   - Basic upstream configuration
   - WebSocket support
   - Header manipulation
   - Health checks
   - Load balancing

2. **Redirection Hosts** - HTTP redirects

3. **File Server** - Static file serving

4. **Basic Auth** - Simple authentication

5. **TLS/SSL** - Automatic HTTPS (Caddy handles this)

### Phase 2: Common Features
1. **Headers** - Request/response header manipulation
2. **Rewrite** - URI rewriting
3. **Access Lists** - IP-based access control
4. **Logging** - Access/error logging configuration
5. **Encode** - Compression settings

### Phase 3: Advanced Features
1. **Templates** - Template file serving
2. **Map** - Variable mapping
3. **Metrics** - Prometheus integration
4. **Custom Locations** - Advanced routing
5. **Import/Snippets** - Reusable config blocks

### Phase 4: Expert Features
1. **CEL Matchers** - Expression-based matching
2. **Tracing** - OpenTelemetry
3. **Layer 4** - TCP/UDP proxying
4. **Custom Handlers** - Advanced custom configuration

## Complex Config Cutoff

For very complex configurations that don't fit the UI model, provide:
- **Advanced/Custom Config Editor** - Raw Caddyfile or JSON editor
- **Template Import** - Import existing Caddyfile snippets
- **Export/Import** - Backup and restore configurations

## Database Schema Extensions Needed

### proxy_hosts table additions:
- `websockets_enabled` (boolean)
- `load_balancing_policy` (string)
- `health_check_path` (string)
- `health_check_interval` (integer)
- `timeout_dial` (integer)
- `timeout_read` (integer)
- `timeout_write` (integer)
- `keepalive_enabled` (boolean)
- `keepalive_idle_conns` (integer)
- `keepalive_max_idle_conns` (integer)
- `buffering_enabled` (boolean)
- `max_request_body` (integer)
- `max_response_header` (integer)
- `tls_insecure_skip_verify` (boolean)
- `client_certificate_path` (text)
- `custom_headers_up` (text - JSON)
- `custom_headers_down` (text - JSON)

### Additional tables needed:
- `file_servers` - For static file serving configurations
- `rewrite_rules` - For URI rewriting rules
- `header_rules` - For header manipulation rules
- `access_lists` - Already planned, but expand for IP ranges, countries

## References

- [Caddy Documentation](https://caddyserver.com/docs/)
- [Caddy HTTP Module](https://github.com/caddyserver/caddy/tree/master/modules/caddyhttp)
- [Caddyfile Directives](https://caddyserver.com/docs/caddyfile/directives)

