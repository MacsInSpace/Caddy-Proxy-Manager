# Troubleshooting ERR_CONNECTION_REFUSED

## Issue
You're getting `ERR_CONNECTION_REFUSED` when trying to access your Caddy Proxy Manager instance

## Diagnosis
The server is running correctly inside the LXC container. The issue is network connectivity from your browser to the container.

## Common Causes & Solutions

### 1. Proxmox LXC Network Configuration
**Problem**: The LXC container might not be properly bridged to your network.

**Solution**: 
- Check Proxmox → Your Container → Network
- Ensure the container has a valid IP address
- Verify the bridge interface is configured correctly

### 2. Proxmox Firewall
**Problem**: Proxmox host firewall might be blocking port 80.

**Solution**:
```bash
# On Proxmox host, check firewall
iptables -L -n | grep 80
# Or check Proxmox web UI → Firewall → Rules
```

### 3. LXC Container Firewall
**Problem**: Container's internal firewall blocking connections.

**Solution**:
```bash
# Inside the container (already checked - no firewall active)
# But if you install one later, ensure port 80 is open
```

### 4. Network Routing
**Problem**: Your browser's machine can't reach the container IP.

**Solution**:
- Ping test: `ping <container-ip>` from your browser's machine
- Check if you're on the same network/subnet
- Verify routing: `traceroute <container-ip>`

### 5. Access via Proxmox Host IP
**Problem**: Direct container IP access might not work due to network isolation.

**Solution**:
- Set up port forwarding in Proxmox:
  - Proxmox → Your Container → Options → Features
  - Enable "Nesting" if needed
  - Or use Proxmox host IP with port forwarding

### 6. Alternative: Use Proxmox Host IP
If the container IP doesn't work, you can:
1. Find your Proxmox host IP
2. Set up port forwarding (e.g., host:80 → container:80)
3. Access via the Proxmox host IP

## Quick Test Commands

From your browser's machine:
```bash
# Test connectivity (replace with your container IP)
ping <container-ip>

# Test HTTP
curl -v http://<container-ip>/

# Test from container itself (should work)
ssh root@<container-ip> "curl http://localhost/"
```

## Current Status (from container)
✅ Caddy service: Running
✅ Backend API: Running on port 3000
✅ Caddy listening: Port 80 on all interfaces (*:80)
✅ Frontend: Deployed and accessible locally
✅ API: Working through Caddy proxy

## Next Steps
1. Verify you can ping your container IP from your browser's machine
2. Check Proxmox firewall settings
3. Verify LXC container network bridge configuration
4. Try accessing via Proxmox host IP if direct container IP doesn't work

