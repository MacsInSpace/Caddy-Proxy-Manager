#!/bin/bash

# Automated deployment script for Caddy Proxy Manager on LXC container
# Usage: ./deploy-test.sh

set -e

# Configuration - Use environment variables for sensitive data
REMOTE_HOST="${REMOTE_HOST:-}"
REMOTE_USER="${REMOTE_USER:-root}"
REMOTE_PASS="${REMOTE_PASS:-}"
PROJECT_DIR="${PROJECT_DIR:-/opt/caddy-proxy-manager}"

# Check required variables
if [ -z "$REMOTE_HOST" ] || [ -z "$REMOTE_PASS" ]; then
    echo "❌ Error: REMOTE_HOST and REMOTE_PASS environment variables must be set"
    echo "Usage: REMOTE_HOST=your-host REMOTE_PASS=your-password ./deploy-test.sh"
    exit 1
fi

echo "🚀 Starting deployment to $REMOTE_HOST..."

# Function to run remote commands
run_remote() {
    sshpass -p "$REMOTE_PASS" ssh -o StrictHostKeyChecking=no "$REMOTE_USER@$REMOTE_HOST" "$@"
}

# Function to copy files
copy_file() {
    sshpass -p "$REMOTE_PASS" scp -o StrictHostKeyChecking=no "$1" "$REMOTE_USER@$REMOTE_HOST:$2"
}

echo "📦 Step 1: Updating system..."
run_remote "apt update && apt upgrade -y"

echo "📦 Step 2: Installing dependencies..."
run_remote "apt install -y curl wget git build-essential python3"

echo "📦 Step 3: Installing Node.js 20..."
run_remote "curl -fsSL https://deb.nodesource.com/setup_20.x | bash -"
run_remote "apt install -y nodejs"

echo "📦 Step 4: Installing Caddy..."
run_remote "apt install -y debian-keyring debian-archive-keyring apt-transport-https"
run_remote "curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg"
run_remote "curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list"
run_remote "apt update"
run_remote "apt install -y caddy"

echo "📦 Step 5: Creating project directory..."
run_remote "mkdir -p $PROJECT_DIR"
run_remote "mkdir -p $PROJECT_DIR/backend/data"
run_remote "mkdir -p $PROJECT_DIR/frontend/dist"

echo "📦 Step 6: Copying project files..."
# Create a tarball of the project (excluding node_modules, .git, etc.)
# Get the script's directory to find the project root
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"
tar --exclude='node_modules' --exclude='.git' --exclude='data' --exclude='dist' \
    -czf /tmp/caddy-proxy-manager.tar.gz .

# Copy tarball
sshpass -p "$REMOTE_PASS" scp -o StrictHostKeyChecking=no /tmp/caddy-proxy-manager.tar.gz "$REMOTE_USER@$REMOTE_HOST:/tmp/"

# Extract on remote
run_remote "cd $PROJECT_DIR && tar -xzf /tmp/caddy-proxy-manager.tar.gz && rm /tmp/caddy-proxy-manager.tar.gz"

echo "📦 Step 7: Installing backend dependencies..."
run_remote "cd $PROJECT_DIR/backend && npm install"

echo "📦 Step 8: Installing frontend dependencies..."
run_remote "cd $PROJECT_DIR/frontend && npm install"

echo "📦 Step 9: Building frontend..."
run_remote "cd $PROJECT_DIR/frontend && npm run build"

echo "📦 Step 10: Setting up backend environment..."
run_remote "cat > $PROJECT_DIR/backend/.env << 'EOF'
PORT=3000
NODE_ENV=production
DB_CLIENT=sqlite3
DB_FILENAME=./data/caddy-proxy-manager.sqlite
JWT_SECRET=$(openssl rand -hex 32)
JWT_EXPIRATION=24h
CADDYFILE_PATH=/etc/caddy/Caddyfile
CADDY_SERVICE_NAME=caddy
CADDY_ADMIN_API=http://localhost:2019
LOG_LEVEL=info
EOF"

echo "📦 Step 11: Running database migrations..."
run_remote "cd $PROJECT_DIR/backend && npm run migrate"

echo "📦 Step 12: Setting up Caddyfile..."
run_remote "cat > /etc/caddy/Caddyfile << 'EOF'
{
    # Global options
    auto_https off
}

# Default site - will be managed by Caddy Proxy Manager
:80 {
    respond \"Caddy Proxy Manager - No hosts configured yet\"
}
EOF"

echo "📦 Step 13: Creating systemd service..."
run_remote "cat > /etc/systemd/system/caddy-proxy-manager.service << 'EOF'
[Unit]
Description=Caddy Proxy Manager API Service
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=$PROJECT_DIR/backend
Environment=NODE_ENV=production
EnvironmentFile=$PROJECT_DIR/backend/.env
ExecStart=/usr/bin/node index.js
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal
SyslogIdentifier=caddy-proxy-manager
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
EOF"

echo "📦 Step 14: Setting permissions..."
run_remote "chown -R www-data:www-data $PROJECT_DIR"
run_remote "chown -R www-data:www-data /etc/caddy"

echo "📦 Step 15: Enabling and starting services..."
run_remote "systemctl daemon-reload"
run_remote "systemctl enable caddy-proxy-manager"
run_remote "systemctl enable caddy"
run_remote "systemctl start caddy-proxy-manager"
run_remote "systemctl start caddy"

echo "📦 Step 16: Checking service status..."
echo ""
echo "=== Caddy Proxy Manager Status ==="
run_remote "systemctl status caddy-proxy-manager --no-pager -l | head -20"

echo ""
echo "=== Caddy Status ==="
run_remote "systemctl status caddy --no-pager -l | head -20"

echo ""
echo "=== Testing API ==="
run_remote "sleep 2 && curl -s http://localhost:3000/api/health || echo 'API not responding yet'"

echo ""
echo "✅ Deployment complete!"
echo ""
echo "📋 Access Information:"
echo "   - API: http://$REMOTE_HOST:3000"
echo "   - Health Check: http://$REMOTE_HOST:3000/api/health"
echo "   - Default Login: admin@localhost / changeme"
echo ""
echo "📝 Next steps:"
echo "   1. Check logs: ssh $REMOTE_USER@$REMOTE_HOST 'journalctl -u caddy-proxy-manager -f'"
echo "   2. Access the UI (once frontend is served via Caddy)"
echo "   3. Create your first proxy host!"

