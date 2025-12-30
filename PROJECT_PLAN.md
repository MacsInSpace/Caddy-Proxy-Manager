# Caddy Proxy Manager - Project Plan

## Overview

Build a web-based management interface for Caddy reverse proxy, similar to Nginx Proxy Manager, designed to run natively in LXC containers.

## Architecture

### Backend (Node.js + Express)
- **Database**: SQLite (default) with option for PostgreSQL/MySQL
- **ORM**: Knex.js + Objection.js (same as NPM)
- **API**: RESTful API with JWT authentication
- **Caddyfile Generation**: Template-based system to generate Caddyfile from database
- **Service Control**: systemd integration to start/stop/reload Caddy

### Frontend (React + TypeScript)
- **UI Framework**: Tabler (same as NPM for consistency)
- **Build Tool**: Vite
- **State Management**: React Query (TanStack Query)
- **Forms**: Formik
- **Routing**: React Router

## Core Features

### 1. Proxy Hosts
- Add/edit/delete reverse proxy hosts
- Domain name management
- Forward to upstream servers
- SSL certificate management (automatic via Caddy)
- Access lists / IP restrictions
- Custom headers
- WebSocket support
- Advanced options (custom locations, etc.)

### 2. Redirection Hosts
- HTTP redirects (301, 302, etc.)
- Preserve path or custom redirect paths
- Scheme preservation

### 3. SSL Certificates
- Automatic Let's Encrypt (handled by Caddy)
- Custom certificate upload
- Certificate status monitoring

### 4. Access Lists
- IP whitelist/blacklist
- Basic HTTP authentication
- Country-based restrictions

### 5. Service Management
- Start/stop Caddy service
- Reload configuration
- View service status
- View Caddy logs

### 6. Dashboard
- Overview of all hosts
- Status indicators
- Statistics
- Recent activity

## Database Schema

### proxy_hosts
- id, domain_names, forward_host, forward_port, forward_scheme
- ssl_enabled, access_list_id, advanced_config
- enabled, created_at, updated_at

### redirection_hosts
- id, domain_names, redirect_to, redirect_type
- preserve_path, enabled, created_at, updated_at

### access_lists
- id, name, clients (JSON), auth (JSON)
- created_at, updated_at

## Caddyfile Generation

The system will:
1. Read all enabled proxy/redirection hosts from database
2. Generate Caddyfile blocks for each
3. Write to `/etc/caddy/Caddyfile` (or configured path)
4. Validate Caddyfile syntax
5. Reload Caddy service

## Implementation Phases

### Phase 1: Foundation
- [x] Project structure
- [ ] Backend setup (Express, database, migrations)
- [ ] Frontend setup (React, Vite, Tabler)
- [ ] Authentication system
- [ ] Basic API structure

### Phase 2: Core Features
- [ ] Proxy host CRUD operations
- [ ] Caddyfile generation
- [ ] Service control (start/stop/reload)
- [ ] Basic UI for proxy hosts

### Phase 3: Advanced Features
- [ ] Redirection hosts
- [ ] Access lists
- [ ] SSL certificate management
- [ ] Advanced configuration options

### Phase 4: Polish
- [ ] Dashboard
- [ ] User management
- [ ] Audit logging
- [ ] Documentation

## Key Differences from NPM

1. **No Docker** - Designed for native LXC installation
2. **Caddyfile instead of nginx.conf** - Generates Caddyfile format
3. **Automatic SSL** - Leverages Caddy's built-in Let's Encrypt
4. **Simpler config** - Caddy's configuration is more straightforward
5. **Service management** - Direct systemd integration

## References

- [Nginx Proxy Manager](https://github.com/NginxProxyManager/nginx-proxy-manager) - UI/UX reference
- [Caddy Documentation](https://caddyserver.com/docs/) - Caddy configuration
- [Caddy Admin API](https://caddyserver.com/docs/api) - For dynamic config (optional)

