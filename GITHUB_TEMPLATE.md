# Homebrew Installer Setup Guide

This is a reusable guide for creating a Homebrew installer for any project. Replace placeholders with your project-specific information.

## Project Information

**Project Name:** `YOUR_PROJECT_NAME`  
**GitHub Username:** `YOUR_GITHUB_USERNAME`  
**Repository Name:** `YOUR_REPO_NAME`  
**Project URL:** `https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPO_NAME`  
**API Keys/Secrets:** (See configuration section below)

## Repository Structure

```
YOUR_REPO_NAME/
├── README.md
├── install.sh              # Your installer script
├── .gitignore
├── LICENSE
└── Formula/
    └── your-project-installer.rb
```

## Step 1: Create GitHub Repository

1. Go to https://github.com/new
2. Repository name: `YOUR_REPO_NAME`
3. Description: "Installer script for YOUR_PROJECT_NAME"
4. Set to **Public**
5. **Don't** initialize with README
6. Click "Create repository"

## Step 2: Setup Local Repository

```bash
# Create directory structure
mkdir -p YOUR_REPO_NAME/Formula
cd YOUR_REPO_NAME

# Initialize git
git init
git branch -M main

# Add remote
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPO_NAME.git
```

## Step 3: Create Installer Script

Create `install.sh` with your installation logic. Key requirements:

- Must check for root/sudo access
- Should handle errors gracefully
- Include helpful error messages
- Support both Intel and Apple Silicon Macs (if applicable)

Example structure:
```bash
#!/bin/sh
set -e  # Exit on error

# Configuration
YOUR_API_KEY="${YOUR_API_KEY:-}"  # Optional: Use environment variable
YOUR_API_URL="https://api.example.com/v1"
FALLBACK_VERSION="1.0.0"

# Your installation logic here
```

## Step 4: Create Homebrew Formula

Create `Formula/your-project-installer.rb`:

```ruby
# typed: false
# frozen_string_literal: true

class YourProjectInstaller < Formula
  desc "Installer script for YOUR_PROJECT_NAME"
  homepage "https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPO_NAME"
  url "https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPO_NAME/archive/refs/tags/v1.0.0.tar.gz"
  version "1.0.0"
  sha256 "" # Calculate after creating release tag
  license "MIT"  # Update with your license

  def install
    bin.install "install.sh" => "your-project-install"
    chmod 0755, bin/"your-project-install"
  end

  def post_install
    ohai "YOUR_PROJECT_NAME installer requires root privileges."
    ohai "You will be prompted for your password to continue."
    puts ""
    
    installer_path = bin/"your-project-install"
    unless system "sudo", installer_path.to_s
      opoo "Installation was cancelled or failed."
      puts ""
      puts "You can run the installer manually later with:"
      puts "  sudo your-project-install"
      puts ""
    end
  end

  test do
    assert_predicate bin/"your-project-install", :exist?
    output = shell_output("#{bin}/your-project-install 2>&1", 1)
    assert_match "YOUR_PROJECT_NAME", output
  end

  def caveats
    <<~EOS
      YOUR_PROJECT_NAME installer has been installed.
      
      If installation was cancelled, you can run it manually with:
        sudo your-project-install
    EOS
  end
end
```

## Step 5: Create Release Tag and Calculate SHA256

```bash
# Add and commit files
git add install.sh README.md .gitignore Formula/your-project-installer.rb
git commit -m "Initial commit: YOUR_PROJECT_NAME installer"
git push -u origin main

# Create release tag
git tag v1.0.0
git push origin v1.0.0

# Calculate SHA256
curl -L https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPO_NAME/archive/refs/tags/v1.0.0.tar.gz | shasum -a 256
```

Update the `sha256` line in your formula with the calculated value.

## Step 6: Configuration for API Keys and URLs

### Option 1: Environment Variables (Recommended)

In your `install.sh`, use environment variables:

```bash
# Configuration
API_KEY="${YOUR_PROJECT_API_KEY:-}"
API_URL="${YOUR_PROJECT_API_URL:-https://api.example.com/v1}"
```

Users set them before running:
```bash
export YOUR_PROJECT_API_KEY="your-key-here"
sudo -E your-project-install  # -E preserves environment
```

### Option 2: Configuration File

Create a config file that users can edit:

```bash
CONFIG_FILE="/etc/your-project.conf"
if [ -f "$CONFIG_FILE" ]; then
    source "$CONFIG_FILE"
fi
```

### Option 3: Prompt During Installation

```bash
if [ -z "$API_KEY" ]; then
    read -p "Enter your API key: " API_KEY
fi
```

### Option 4: Homebrew Formula Environment

In your formula, you can set environment variables:

```ruby
def post_install
  # Set environment variables if needed
  ENV["YOUR_PROJECT_API_KEY"] = ENV.fetch("YOUR_PROJECT_API_KEY", "")
  
  ohai "YOUR_PROJECT_NAME installer requires root privileges."
  # ... rest of post_install
end
```

## Step 7: Update Formula and Push

```bash
# Update formula with SHA256
git add Formula/your-project-installer.rb
git commit -m "Update formula with SHA256"
git push
```

## Step 8: User Installation

Users install with:

```bash
brew tap YOUR_GITHUB_USERNAME/your-project https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPO_NAME
brew install your-project-installer
```

## Step 9: Updating the Formula

When you update your installer:

1. Update `install.sh`
2. Commit and push
3. Create new release tag: `git tag v1.0.1 && git push origin v1.0.1`
4. Calculate new SHA256
5. Update formula version and SHA256
6. Commit and push

Users update with: `brew upgrade your-project-installer`

## Common Patterns

### Checking for Dependencies

```bash
# Check for Homebrew
if ! command -v brew >/dev/null 2>&1; then
    echo "Homebrew not found"
    exit 1
fi

# Check for specific tools
if ! command -v curl >/dev/null 2>&1; then
    echo "curl required"
    exit 1
fi
```

### Architecture Detection

```bash
ARCH=$(uname -m)
if [ "$ARCH" = "arm64" ]; then
    BINARY="your-app-arm64"
elif [ "$ARCH" = "x86_64" ]; then
    BINARY="your-app-x86_64"
fi
```

### Error Handling

```bash
function cleanup() {
    rm -rf "$TMP_DIR"
    exit 1
}

trap cleanup ERR

# Your installation code
```

### Logging

```bash
LOG_FILE="/var/log/your-project.log"

function log() {
    echo "[$(date)] $1" >> "$LOG_FILE"
}

log "Starting installation"
```

## Testing Checklist

- [ ] Formula installs without errors
- [ ] Script runs with sudo
- [ ] Script handles missing dependencies
- [ ] Script handles API key errors gracefully
- [ ] Works on both Intel and Apple Silicon
- [ ] Uninstall process works (if applicable)
- [ ] Logs are created correctly
- [ ] Services start correctly (if applicable)

## Troubleshooting

### Formula won't install
- Check SHA256 matches the tarball
- Verify URL is correct
- Run: `brew audit --strict Formula/your-project-installer.rb`

### Script not found after install
- Check: `brew list your-project-installer`
- Verify: `ls -la $(brew --prefix)/bin/your-project-install`

### API key not working
- Verify environment variable is set: `echo $YOUR_PROJECT_API_KEY`
- Check script has access: `sudo -E your-project-install`

## Security Best Practices

1. **Never commit API keys** to the repository
2. Use environment variables or secure config files
3. Validate API keys before making requests
4. Use HTTPS for all API calls
5. Sanitize user input
6. Set appropriate file permissions

## Example .gitignore

```
# macOS
.DS_Store
.AppleDouble
.LSOverride

# Archives
*.zip
*.tar.gz
*.dmg

# Temporary files
*.tmp
*.log
*~

# IDE
.vscode/
.idea/
*.swp
*.swo

# Secrets (NEVER commit these)
*.key
*.pem
.env
config.local
```

## Quick Reference

**Repository URL:** `https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPO_NAME`  
**Tap Command:** `brew tap YOUR_GITHUB_USERNAME/your-project https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPO_NAME`  
**Install Command:** `brew install your-project-installer`  
**Manual Install:** `curl -sL https://raw.githubusercontent.com/YOUR_GITHUB_USERNAME/YOUR_REPO_NAME/main/install.sh | sudo bash`

## Additional Resources

- [Homebrew Formula Cookbook](https://docs.brew.sh/Formula-Cookbook)
- [Homebrew Documentation](https://docs.brew.sh/)
- [GitHub API Documentation](https://docs.github.com/en/rest)

---

**Note:** Replace all placeholders (YOUR_PROJECT_NAME, YOUR_GITHUB_USERNAME, etc.) with your actual project information before using this guide.

