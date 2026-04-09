# Pi Kiosk

A self-hosted digital signage system for Raspberry Pi. A lightweight Node.js agent runs on each Pi, connects to your existing factory MQTT broker, and drives Chromium in kiosk mode. A Next.js control plane provides a web dashboard to manage devices, upload content, build playlists, and push updates in real time.

## Architecture

```
┌──────────────────────────────────────┐
│  Local Server (NAS / PC)             │
│  Next.js control plane + SQLite DB   │
└──────────┬───────────────────────────┘
           │ MQTT (TCP)
           ▼
┌──────────────────┐
│  MQTT Broker     │  (existing factory broker — Mosquitto or equivalent)
│  Port 1883 (TCP) │
│  Port 9001 (WS)  │  ← browser display pages connect here
└──────┬───────────┘
       │ MQTT (TCP)
       ▼
┌──────────────────────────────────────────┐
│  Raspberry Pi (each one)                 │
│  ┌────────────────┐  ┌─────────────────┐ │
│  │  Pi Agent      │  │  Chromium       │ │
│  │  (Node.js)     │→ │  (kiosk mode)   │ │
│  └────────────────┘  └─────────────────┘ │
└──────────────────────────────────────────┘
```

**MQTT topics** (all under `kiosk/` namespace):

| Topic | Direction | Purpose |
|---|---|---|
| `kiosk/devices/:id/status/register` | Pi → Broker | Device registration (retained) |
| `kiosk/devices/:id/status/heartbeat` | Pi → Broker | Keep-alive every 30s |
| `kiosk/devices/:id/command/content-update` | Server → Broker | Push playlist to device (retained) |
| `kiosk/devices/:id/command/reboot` | Server → Broker | Remote reboot |

## Monorepo Structure

```
pi-kiosk/
├── server/          # Next.js 16 control plane
│   ├── prisma/      # SQLite schema + migrations
│   ├── src/
│   │   ├── app/     # Next.js App Router (API + UI)
│   │   └── lib/     # DB, MQTT server, content helpers
│   └── content/     # Runtime content storage (images + SPA bundles)
└── pi-agent/        # Lightweight Pi daemon
    ├── src/
    └── dist/        # Compiled output (run by systemd)
```

## Server Setup

### 1. Configure environment

```bash
cd server
cp .env.example .env
# Edit .env — set MQTT_BROKER_URL, NEXT_PUBLIC_MQTT_WS_URL, NEXT_PUBLIC_SERVER_URL
```

### 2. Initialize database

```bash
cd server
npm run db:migrate
```

### 3. Run in development

```bash
# From repo root
npm run dev
```

Dashboard available at: `http://localhost:3000/dashboard`

### 4. Run in production

```bash
cd server
npm run build
npm start
```

Consider running with [PM2](https://pm2.keymetrics.io/) or systemd for process management.

### MQTT Broker requirements

- TCP listener on port 1883 (for server and Pi agents)
- **WebSocket listener on port 9001** (for browser display pages)

In Mosquitto, add to `mosquitto.conf`:
```
listener 1883
listener 9001
protocol websockets
```

## Pi Agent Setup

### Prerequisites

Build the agent on your development machine first:

```bash
cd pi-agent
npm install
npm run build
```

### Install on a Pi

Copy the `pi-agent/` directory (including `dist/`) to your Pi, then run:

```bash
sudo bash pi-agent/install.sh \
  --server-url  http://192.168.1.100:3000 \
  --mqtt-url    mqtt://192.168.1.10:1883
```

The installer:
- Installs `chromium-browser` and Node.js ≥ 20 if needed
- Writes config to `/etc/pi-agent/pi-agent.env`
- Installs and enables a `pi-agent` systemd service
- Disables screen blanking

Monitor the agent:
```bash
journalctl -u pi-agent -f
```

### Manual config (`/etc/pi-agent/pi-agent.env`)

```
MQTT_BROKER_URL=mqtt://192.168.1.10:1883
SERVER_URL=http://192.168.1.100:3000
CACHE_DIR=/etc/pi-agent
# MQTT_USERNAME=username
# MQTT_PASSWORD=password
```

The agent auto-generates a stable UUID on first run and stores it at `/etc/pi-agent/device-id`. It appears in the dashboard automatically once the MQTT connection is established.

## Dashboard Features

- **Devices** — online/offline status, last seen, IP/MAC, rename, assign playlist, remote reboot
- **Content** — upload images (JPG/PNG/GIF/WebP/SVG) or web apps (external URL or `.zip` bundle)
- **Playlists** — create playlists, add/remove/reorder content items, set per-item display duration

## Content Types

| Type | Upload | Display |
|---|---|---|
| Image | Upload file directly | Fullscreen `<img>` with `object-fit: contain` |
| Web App (SPA) | External URL _or_ `.zip` bundle | Fullscreen `<iframe>` |

For SPA zip bundles, the zip must contain `index.html` at its root.

## License

GPL-3.0 — see [LICENSE](LICENSE)
