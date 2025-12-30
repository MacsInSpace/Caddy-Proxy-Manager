# Caddy Proxy Manager - LXC Installation Guide

This guide will help you install Caddy Proxy Manager in a Proxmox LXC container.

## Prerequisites

- Proxmox LXC container (Ubuntu/Debian recommended)
- Root access to the container
- Network connectivity

## Step 1: Update System

```bash
apt update && apt upgrade -y
```

## Step 2: Install Node.js

```bash
# Install Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

# Verify installation
node --version
npm --version
```

## Step 3: Install Caddy

```bash
# Install Caddy
apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
apt update
apt install -y caddy

# Verify installation
caddy version
```

## Step 4: Install Additional Dependencies

```bash
apt install -y git curl build-essential sqlite3
```

## Step 5: Clone Repository

```bash
cd /opt
git clone <repository-url> caddy-proxy-manager
cd caddy-proxy-manager
```

## Step 6: Configure Backend

```bash
cd backend
cp .env.example .env
nano .env
```

Configure the following variables:
- `PORT=3000`
- `JWT_SECRET=<generate-a-random-secret>`
- `SQLITE_DB_PATH=/opt/caddy-proxy-manager/data/caddymanager.sqlite`
- `CADDYFILE_PATH=/etc/caddy/Caddyfile`

## Step 7: Install Backend Dependencies

```bash
cd /opt/caddy-proxy-manager/backend
npm install
```

## Step 8: Run Database Migrations

```bash
npm run migrate
```

## Step 9: Build Frontend

```bash
cd /opt/caddy-proxy-manager/frontend
npm install
npm run build
```

## Step 10: Deploy Frontend

```bash
mkdir -p /var/www/caddy-proxy-manager
cp -r /opt/caddy-proxy-manager/frontend/dist/* /var/www/caddy-proxy-manager/
chown -R www-data:www-data /var/www/caddy-proxy-manager
```

## Step 11: Configure Systemd Service for Backend

Create `/etc/systemd/system/caddy-proxy-manager.service`:

```ini
[Unit]
Description=Caddy Proxy Manager Backend API Service
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/opt/caddy-proxy-manager/backend
Environment=NODE_ENV=production
EnvironmentFile=/opt/caddy-proxy-manager/backend/.env
ExecStart=/usr/bin/node index.js
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal
SyslogIdentifier=caddy-proxy-manager

[Install]
WantedBy=multi-user.target
```

Enable and start the service:

```bash
systemctl daemon-reload
systemctl enable caddy-proxy-manager
systemctl start caddy-proxy-manager
systemctl status caddy-proxy-manager
```

## Step 12: Configure Sudo for www-data User

To allow the backend to reload Caddy, configure sudo:

```bash
# Add www-data to systemd-journal group for log access
usermod -aG systemd-journal www-data

# Configure sudo to allow www-data to reload Caddy without password
echo "www-data ALL=(ALL) NOPASSWD: /bin/systemctl reload caddy, /bin/systemctl restart caddy, /bin/systemctl start caddy, /bin/systemctl stop caddy" | tee /etc/sudoers.d/caddy-proxy-manager
chmod 440 /etc/sudoers.d/caddy-proxy-manager
```

## Step 13: Create Initial Caddyfile

Create `/etc/caddy/Caddyfile`:

```caddyfile
{
    auto_https off
}

# Serve Caddy Proxy Manager frontend and API
:80 {
    # API proxy - must come before static files
    handle /api/* {
        reverse_proxy localhost:3000 {
            header_up Host {host}
            header_up X-Forwarded-Proto http
            header_up X-Forwarded-For {remote_host}
            header_up X-Real-IP {remote_host}
        }
    }
    
    # Frontend static files
    handle {
        root * /var/www/caddy-proxy-manager
        try_files {path} /index.html
        file_server
    }
}
```

## Step 14: Start Caddy

```bash
systemctl enable caddy
systemctl start caddy
systemctl status caddy
```

## Step 15: Verify Installation

1. Check backend API: `curl http://localhost:3000/api/health`
2. Check frontend: Open browser to your container's IP address
3. Default login: `admin@localhost` / `changeme`

## Troubleshooting

### Backend won't start
- Check logs: `journalctl -u caddy-proxy-manager -n 50`
- Verify database permissions
- Check .env file configuration

### Caddy won't reload
- Verify sudo configuration: `sudo -u www-data sudo systemctl reload caddy`
- Check sudoers file: `visudo -c`
- Verify www-data user permissions

### Frontend not loading
- Check Caddyfile syntax: `caddy validate --config /etc/caddy/Caddyfile`
- Verify frontend files: `ls -la /var/www/caddy-proxy-manager/`
- Check Caddy logs: `journalctl -u caddy -n 50`

## Security Notes

- Change default admin password immediately
- Use strong JWT_SECRET
- Configure firewall rules
- Consider using HTTPS with proper certificates
- Review sudo permissions regularly
