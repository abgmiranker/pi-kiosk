#!/usr/bin/env bash
# Pi Kiosk Agent — Installation Script
# Run as root on Raspberry Pi OS (Bookworm or Bullseye)
#
# Usage:
#   sudo bash install.sh --server-url http://192.168.1.100:3000 --mqtt-url mqtt://192.168.1.10:1883

set -euo pipefail

INSTALL_DIR="/opt/pi-kiosk/pi-agent"
CONFIG_DIR="/etc/pi-agent"
SERVICE_FILE="/etc/systemd/system/pi-agent.service"
NODE_MIN_VERSION="20"

# ─── Argument parsing ─────────────────────────────────────────────────────────
SERVER_URL=""
MQTT_BROKER_URL=""
MQTT_USERNAME=""
MQTT_PASSWORD=""

while [[ $# -gt 0 ]]; do
  case $1 in
    --server-url)      SERVER_URL="$2";      shift 2 ;;
    --mqtt-url)        MQTT_BROKER_URL="$2"; shift 2 ;;
    --mqtt-username)   MQTT_USERNAME="$2";   shift 2 ;;
    --mqtt-password)   MQTT_PASSWORD="$2";   shift 2 ;;
    *) echo "Unknown argument: $1"; exit 1 ;;
  esac
done

if [[ -z "$SERVER_URL" || -z "$MQTT_BROKER_URL" ]]; then
  echo "Usage: sudo bash install.sh --server-url <url> --mqtt-url <url>"
  echo "       [--mqtt-username <user>] [--mqtt-password <pass>]"
  exit 1
fi

# ─── Root check ───────────────────────────────────────────────────────────────
if [[ $EUID -ne 0 ]]; then
  echo "Please run as root (sudo bash install.sh ...)"
  exit 1
fi

echo "==> Pi Kiosk Agent installer"
echo "    Server URL  : $SERVER_URL"
echo "    MQTT broker : $MQTT_BROKER_URL"

# ─── Install system dependencies ──────────────────────────────────────────────
echo "==> Updating packages…"
apt-get update -qq

echo "==> Installing Chromium and X11 tools…"
apt-get install -y -qq chromium-browser x11-xserver-utils unclutter

# ─── Install Node.js (if too old or missing) ──────────────────────────────────
CURRENT_NODE_VERSION=$(node --version 2>/dev/null | sed 's/v//' | cut -d. -f1 || echo "0")
if [[ "$CURRENT_NODE_VERSION" -lt "$NODE_MIN_VERSION" ]]; then
  echo "==> Installing Node.js $NODE_MIN_VERSION LTS…"
  curl -fsSL https://deb.nodesource.com/setup_${NODE_MIN_VERSION}.x | bash -
  apt-get install -y -qq nodejs
fi

echo "==> Node.js $(node --version)"

# ─── Copy agent files ─────────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "==> Installing agent to $INSTALL_DIR…"
mkdir -p "$INSTALL_DIR"
cp -r "$SCRIPT_DIR/dist"         "$INSTALL_DIR/dist"
cp    "$SCRIPT_DIR/package.json" "$INSTALL_DIR/package.json"

# Install production dependencies only
cd "$INSTALL_DIR"
npm install --omit=dev --quiet

# ─── Write configuration ──────────────────────────────────────────────────────
echo "==> Writing config to $CONFIG_DIR/pi-agent.env…"
mkdir -p "$CONFIG_DIR"

cat > "$CONFIG_DIR/pi-agent.env" <<EOF
MQTT_BROKER_URL=$MQTT_BROKER_URL
SERVER_URL=$SERVER_URL
CACHE_DIR=$CONFIG_DIR
EOF

if [[ -n "$MQTT_USERNAME" ]]; then
  echo "MQTT_USERNAME=$MQTT_USERNAME" >> "$CONFIG_DIR/pi-agent.env"
fi
if [[ -n "$MQTT_PASSWORD" ]]; then
  echo "MQTT_PASSWORD=$MQTT_PASSWORD" >> "$CONFIG_DIR/pi-agent.env"
fi

chmod 600 "$CONFIG_DIR/pi-agent.env"

# ─── Disable screen blanking ──────────────────────────────────────────────────
echo "==> Disabling screen blanking…"
mkdir -p /etc/X11/xorg.conf.d
cat > /etc/X11/xorg.conf.d/10-blanking.conf <<'EOF'
Section "ServerFlags"
    Option "BlankTime"  "0"
    Option "StandbyTime" "0"
    Option "SuspendTime" "0"
    Option "OffTime" "0"
EndSection
EOF

# ─── Install systemd service ──────────────────────────────────────────────────
echo "==> Installing systemd service…"
cp "$SCRIPT_DIR/pi-agent.service" "$SERVICE_FILE"

# Update paths in service file to match install dir
sed -i "s|/opt/pi-kiosk/pi-agent|$INSTALL_DIR|g" "$SERVICE_FILE"

systemctl daemon-reload
systemctl enable pi-agent.service
systemctl restart pi-agent.service

echo ""
echo "✓ Pi Kiosk Agent installed and started"
echo "  View logs: journalctl -u pi-agent -f"
echo ""
