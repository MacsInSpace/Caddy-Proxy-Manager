# Caddy Proxy Manager

A beautiful web interface for managing Caddy reverse proxy configurations, similar to Nginx Proxy Manager. Designed to run natively in LXC containers without Docker.

![Caddy Proxy Manager](https://img.shields.io/badge/Caddy-Proxy%20Manager-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Node.js](https://img.shields.io/badge/node-%3E%3D20.x-brightgreen)

## ✨ Features

### Core Features
- 🎨 **Beautiful Admin Interface** - Modern, responsive UI based on Tabler UI
- 🔄 **Proxy Host Management** - Easily create and manage reverse proxy hosts
- 🔀 **Redirection Hosts** - Set up HTTP to HTTPS redirects and custom redirects
- 🔒 **Automatic SSL** - Leverage Caddy's automatic HTTPS with Let's Encrypt
- 📝 **Caddyfile Generation** - Automatically generates and manages Caddyfile
- 📥 **Caddyfile Import** - Import existing Caddyfile configurations
- 🚀 **Service Control** - Start, stop, reload, and validate Caddy service
- 👥 **User Management** - Multi-user support with role-based permissions
- 📊 **Dashboard** - Overview of all proxy hosts, status, and metrics

### Advanced Features
- 🌐 **Layer 4 Forwarding** - TCP/UDP port forwarding support
- 📋 **Access Lists** - IP-based access control lists
- 🔐 **Basic Authentication** - Built-in HTTP basic auth support
- 📝 **Custom Headers** - Configure `header_up` and `header_down` with documentation links
- 📊 **Logging Configuration** - Configure Caddy's logging with file rotation options
  - Output options: stdout, stderr, or file
  - Format options: console, JSON, JSONL
  - Log levels: DEBUG, INFO, WARN, ERROR
  - File rotation: `roll_size`, `roll_keep`, `roll_keep_for`
- 🔄 **Health Checks** - Configure upstream health checking
- ⚖️ **Load Balancing** - Multiple upstream servers with load balancing

## 🛠️ Tech Stack

- **Backend**: Node.js + Express + SQLite
- **Frontend**: React + TypeScript + Tabler UI + Vite
- **Database**: SQLite (default) or PostgreSQL/MySQL via Knex.js
- **Service Management**: systemd integration
- **ORM**: Objection.js

## 📦 Installation

### Automated Installation (Recommended)

The easiest way to install Caddy Proxy Manager is using the provided installation script:

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/caddy-proxy-manager.git
cd caddy-proxy-manager

# Run the installer (requires root/sudo)
sudo ./install.sh
```

The installer will:
- Install all required dependencies (Node.js 20, Caddy, build tools)
- Set up the project in `/opt/caddy-proxy-manager` (configurable via `INSTALL_DIR` env var)
- Configure the backend and frontend
- Create and start systemd services
- Set up the initial Caddyfile
- Run database migrations

**Default credentials after installation:**
- Email: `admin@localhost`
- Password: `changeme` ⚠️ **Change this immediately!**

### Manual Installation

For detailed manual installation instructions, see [`INSTALL_LXC.md`](INSTALL_LXC.md).

### Development Setup

1. **Install dependencies:**
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```

2. **Configure environment:**
   ```bash
   cd backend
   cp .env.example .env  # If .env.example exists
   # Edit .env with your settings
   ```

3. **Run database migrations:**
   ```bash
   cd backend && npm run migrate
   ```

4. **Start backend:**
   ```bash
   cd backend && npm start
   # Or for development with auto-reload:
   npm run dev
   ```

5. **Start frontend (dev):**
   ```bash
   cd frontend && npm run dev
   ```

6. **Access UI:**
   - Development: http://localhost:5173
   - Production: Configure Caddy to serve the frontend

## 🚀 Quick Start

After installation:

1. **Access the web interface:**
   - Navigate to `http://your-server-ip` (or your configured domain)
   - Login with default credentials: `admin@localhost` / `changeme`

2. **Create your first proxy host:**
   - Go to "Proxy Hosts" → "Add Proxy Host"
   - Enter domain name (e.g., `example.com`)
   - Add upstream server (e.g., `http://localhost:8080`)
   - Enable SSL if you have a valid domain
   - Save and Caddy will automatically generate SSL certificates

3. **Configure logging (optional):**
   - Go to "Caddy" tab → "Logging Settings"
   - Configure output, format, and level
   - Set up file rotation if using file output

4. **Set up Layer 4 forwarding (optional):**
   - Go to "Layer 4 Forwards"
   - Add TCP/UDP port forwarding rules

## 📁 Project Structure

```
caddy-proxy-manager/
├── backend/              # Node.js/Express API server
│   ├── models/          # Database models (Objection.js)
│   ├── routes/          # API routes
│   ├── services/        # Business logic
│   │   ├── caddyfile-generator.js    # Caddyfile generation
│   │   └── caddyfile-importer.js     # Caddyfile import
│   ├── migrations/      # Database migrations (Knex.js)
│   ├── middleware/     # Express middleware
│   └── utils/          # Utility functions
├── frontend/            # React + TypeScript frontend
│   └── src/
│       ├── pages/      # Page components
│       ├── components/ # Reusable components
│       ├── api/        # API client
│       └── hooks/      # React hooks
├── install.sh          # Installation script
├── INSTALL_LXC.md      # Detailed installation guide
└── README.md           # This file
```

## 🔧 Configuration

### Environment Variables

Create a `.env` file in the `backend/` directory:

```env
PORT=3000
NODE_ENV=production
DB_CLIENT=sqlite3
DB_FILENAME=./data/caddy-proxy-manager.sqlite
JWT_SECRET=your-secret-key-here
JWT_EXPIRATION=24h
CADDYFILE_PATH=/etc/caddy/Caddyfile
CADDY_SERVICE_NAME=caddy
CADDY_ADMIN_API=http://localhost:2019
LOG_LEVEL=info
```

### Database Options

- **SQLite** (default): No configuration needed, works out of the box
- **PostgreSQL**: Set `DB_CLIENT=postgres` and configure connection details
- **MySQL**: Set `DB_CLIENT=mysql2` and configure connection details

## 📚 Documentation

- [Installation Guide](INSTALL_LXC.md) - Detailed LXC installation instructions
- [Troubleshooting](TROUBLESHOOTING.md) - Common issues and solutions
- [Caddy Features](CADDY_FEATURES.md) - Planned features and capabilities
- [Caddy Documentation](https://caddyserver.com/docs/) - Official Caddy docs

## 🎯 Use Cases

- **Home Lab**: Manage multiple services behind a reverse proxy
- **Development**: Quick proxy setup for local development
- **Production**: Manage Caddy configurations with a user-friendly interface
- **LXC Containers**: Perfect for Proxmox LXC deployments (no Docker required)

## 🔒 Security

- **Default Password**: ⚠️ **Always change the default password** after first login
- **JWT Authentication**: Secure token-based authentication
- **Role-Based Access**: User permissions and access control
- **HTTPS**: Automatic SSL certificate management via Let's Encrypt

## 🛠️ Service Management

```bash
# Check service status
systemctl status caddy-proxy-manager

# View logs
journalctl -u caddy-proxy-manager -f

# Restart service
systemctl restart caddy-proxy-manager

# Check Caddy status
systemctl status caddy
```

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

MIT License - see [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Caddy](https://caddyserver.com/) - The amazing web server this project manages
- [Tabler UI](https://tabler.io/) - Beautiful UI components
- [Nginx Proxy Manager](https://nginxproxymanager.com/) - Inspiration for the UI/UX

## ⚠️ Disclaimer

This project is not endorsed by, directly affiliated with, maintained, authorized, or sponsored by Caddy, Matthew Holt, Stack Holdings GmbH, or ZeroSSL. The name "Caddy" is a registered trademark of Stack Holdings GmbH.

---

**Made with ❤️ for the self-hosting community**
