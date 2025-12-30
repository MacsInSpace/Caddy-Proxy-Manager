#!/bin/bash

# Caddy Proxy Manager Installation Script
# This script installs Caddy Proxy Manager on a Linux system (Debian/Ubuntu)

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
PROJECT_DIR="${INSTALL_DIR:-/opt/caddy-proxy-manager}"
BACKEND_PORT="${BACKEND_PORT:-3000}"
CADDYFILE_PATH="${CADDYFILE_PATH:-/etc/caddy/Caddyfile}"

# Check for root
if [ "$EUID" -ne 0 ]; then 
    echo -e "${RED}❌ This script must be run as root${NC}"
    echo "Please run: sudo $0"
    exit 1
fi

echo -e "${GREEN}🚀 Caddy Proxy Manager Installation${NC}"
echo ""

# Function to print status
print_status() {
    echo -e "${GREEN}✓${NC} $1"
}

print_error() {
    echo -e "${RED}❌${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

# Step 1: Update system
echo "📦 Step 1: Updating system packages..."
apt update && apt upgrade -y
print_status "System updated"

# Step 2: Install dependencies
echo ""
echo "📦 Step 2: Installing dependencies..."
apt install -y curl wget git build-essential python3 sqlite3
print_status "Dependencies installed"

# Step 3: Install Node.js
echo ""
echo "📦 Step 3: Installing Node.js 20.x..."
if command -v node >/dev/null 2>&1; then
    NODE_VERSION=$(node --version)
    print_warning "Node.js already installed: $NODE_VERSION"
    read -p "Continue anyway? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
else
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt install -y nodejs
    print_status "Node.js installed"
fi

# Step 4: Install Caddy
echo ""
echo "📦 Step 4: Installing Caddy..."
if command -v caddy >/dev/null 2>&1; then
    CADDY_VERSION=$(caddy version)
    print_warning "Caddy already installed: $CADDY_VERSION"
    read -p "Continue anyway? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
else
    apt install -y debian-keyring debian-archive-keyring apt-transport-https
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
    apt update
    apt install -y caddy
    print_status "Caddy installed"
fi

# Step 5: Create project directory
echo ""
echo "📦 Step 5: Setting up project directory..."
mkdir -p "$PROJECT_DIR"
mkdir -p "$PROJECT_DIR/backend/data"
mkdir -p "$PROJECT_DIR/frontend/dist"
print_status "Project directories created"

# Step 6: Check if we're in a git repo or need to clone
echo ""
echo "📦 Step 6: Setting up project files..."
if [ -f "package.json" ] || [ -d "backend" ]; then
    # We're in the project directory, copy files
    SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    print_status "Copying files from $SCRIPT_DIR to $PROJECT_DIR"
    rsync -av --exclude='node_modules' --exclude='.git' --exclude='data' --exclude='dist' \
        "$SCRIPT_DIR/" "$PROJECT_DIR/"
else
    print_error "Please run this script from the Caddy Proxy Manager project directory"
    print_error "Or set GIT_REPO_URL environment variable to clone from GitHub"
    exit 1
fi

# Step 7: Install backend dependencies
echo ""
echo "📦 Step 7: Installing backend dependencies..."
cd "$PROJECT_DIR/backend"
npm install
print_status "Backend dependencies installed"

# Step 8: Install frontend dependencies
echo ""
echo "📦 Step 8: Installing frontend dependencies..."
cd "$PROJECT_DIR/frontend"
npm install
print_status "Frontend dependencies installed"

# Step 9: Build frontend
echo ""
echo "📦 Step 9: Building frontend..."
npm run build
print_status "Frontend built"

# Step 10: Setup backend environment
echo ""
echo "📦 Step 10: Setting up backend environment..."
cd "$PROJECT_DIR/backend"

# Generate JWT secret
JWT_SECRET=$(openssl rand -hex 32)

cat > .env << EOF
PORT=$BACKEND_PORT
NODE_ENV=production
DB_CLIENT=sqlite3
DB_FILENAME=./data/caddy-proxy-manager.sqlite
JWT_SECRET=$JWT_SECRET
JWT_EXPIRATION=24h
CADDYFILE_PATH=$CADDYFILE_PATH
CADDY_SERVICE_NAME=caddy
CADDY_ADMIN_API=http://localhost:2019
LOG_LEVEL=info
EOF

print_status "Backend environment configured"

# Step 11: Run database migrations
echo ""
echo "📦 Step 11: Running database migrations..."
npm run migrate
print_status "Database migrations completed"

# Step 12: Setup Caddyfile
echo ""
echo "📦 Step 12: Setting up initial Caddyfile..."
mkdir -p /etc/caddy
cat > "$CADDYFILE_PATH" << 'EOF'
{
    # Global options
    auto_https off
}

# Default site - will be managed by Caddy Proxy Manager
:80 {
    respond "Caddy Proxy Manager - No hosts configured yet"
}
EOF

print_status "Initial Caddyfile created"

# Step 13: Create systemd service
echo ""
echo "📦 Step 13: Creating systemd service..."
cat > /etc/systemd/system/caddy-proxy-manager.service << EOF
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
EOF

print_status "Systemd service created"

# Step 14: Set permissions
echo ""
echo "📦 Step 14: Setting permissions..."
chown -R www-data:www-data "$PROJECT_DIR"
chown -R www-data:www-data /etc/caddy
print_status "Permissions set"

# Step 15: Enable and start services
echo ""
echo "📦 Step 15: Enabling and starting services..."
systemctl daemon-reload
systemctl enable caddy-proxy-manager
systemctl enable caddy
systemctl start caddy-proxy-manager
systemctl start caddy
print_status "Services enabled and started"

# Step 16: Wait for services to start
echo ""
echo "📦 Step 16: Waiting for services to start..."
sleep 3

# Check service status
echo ""
echo "=== Service Status ==="
if systemctl is-active --quiet caddy-proxy-manager; then
    print_status "Caddy Proxy Manager: Running"
else
    print_error "Caddy Proxy Manager: Not running"
    echo "Check logs with: journalctl -u caddy-proxy-manager -f"
fi

if systemctl is-active --quiet caddy; then
    print_status "Caddy: Running"
else
    print_error "Caddy: Not running"
    echo "Check logs with: journalctl -u caddy -f"
fi

# Final information
echo ""
echo -e "${GREEN}✅ Installation complete!${NC}"
echo ""
echo "📋 Access Information:"
echo "   - Backend API: http://localhost:$BACKEND_PORT"
echo "   - Health Check: http://localhost:$BACKEND_PORT/api/health"
echo "   - Default Login: admin@localhost / changeme"
echo ""
echo "⚠️  IMPORTANT: Change the default password immediately after first login!"
echo ""
echo "📝 Useful Commands:"
echo "   - View logs: journalctl -u caddy-proxy-manager -f"
echo "   - Restart service: systemctl restart caddy-proxy-manager"
echo "   - Stop service: systemctl stop caddy-proxy-manager"
echo ""
echo "📚 Documentation: See README.md and INSTALL_LXC.md for more information"

