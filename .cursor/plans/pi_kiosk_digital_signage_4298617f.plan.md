---
name: Pi Kiosk Digital Signage
overview: Build a self-hosted digital signage system with a Node.js/Next.js control plane server and a lightweight Node.js agent on each Raspberry Pi. The server manages content, devices, and playlists; each Pi agent registers itself via MQTT (integrating with the existing factory broker), drives Chromium in kiosk mode, and accepts remote commands over MQTT.
todos:
  - id: scaffold-monorepo
    content: "Scaffold monorepo: npm workspaces root package.json, server/ and pi-agent/ directories with package.json and tsconfig.json"
    status: completed
  - id: prisma-schema
    content: Define Prisma schema (Device, ContentItem, Playlist, PlaylistItem) and run initial migration
    status: completed
  - id: mqtt-integration
    content: "Implement MQTT integration in Next.js server: subscribe to device status topics, publish content-update and reboot commands"
    status: completed
  - id: api-routes
    content: "Implement REST API routes: devices, content upload/library, playlists, assign playlist to device"
    status: completed
  - id: display-page
    content: "Build /display/[deviceId] player page: fullscreen image/SPA renderer with MQTT.js (WebSocket transport) listener for live updates"
    status: completed
  - id: dashboard-ui
    content: "Build admin dashboard: device list with status, content library, playlist builder, assign + reboot actions"
    status: completed
  - id: pi-agent
    content: "Implement pi-agent: MQTT client connection, heartbeat publisher, Chromium launcher/manager, reboot handler, local config cache"
    status: completed
  - id: pi-setup
    content: Write Pi setup script and systemd service unit file for the agent
    status: completed
isProject: false
---

# Pi Kiosk Digital Signage System

## Architecture Overview

```mermaid
flowchart TD
    subgraph server [Local Server - NAS/PC]
        CP["Control Plane (Next.js)"]
        DB["SQLite Database"]
        FS["Content Storage (local filesystem)"]
        CP --- DB
        CP --- FS
    end

    subgraph pi1 [Raspberry Pi 1]
        A1["Pi Agent (Node.js daemon)"]
        C1["Chromium (kiosk mode)"]
        A1 --> C1
    end

    subgraph pi2 [Raspberry Pi 2]
        A2["Pi Agent (Node.js daemon)"]
        C2["Chromium (kiosk mode)"]
        A2 --> C2
    end

    CP <-->|"MQTT (tcp)"| BROKER["MQTT Broker (existing factory)"]
    A1 <-->|"MQTT (tcp)"| BROKER
    A2 <-->|"MQTT (tcp)"| BROKER
    C1 <-->|"MQTT (ws) + HTTP"| BROKER
    C2 <-->|"MQTT (ws) + HTTP"| CP
```

**Flow:** All device messaging goes through the existing factory MQTT broker. The Pi agent publishes status and subscribes to command topics. The server subscribes to status topics to update the DB and publishes commands (content updates, reboot) to device-specific topics. Chromium's display page connects to the broker via MQTT over WebSockets (mqtt.js in browser) to receive live content updates without a server roundtrip.

## Monorepo Structure

```
pi-kiosk/
├── server/               # Next.js control plane
│   ├── src/
│   │   ├── app/          # Next.js App Router (UI + API routes)
│   │   │   ├── api/      # REST API
│   │   │   ├── display/[deviceId]/  # Kiosk player page (fullscreen)
│   │   │   └── dashboard/           # Admin UI
│   │   ├── lib/          # DB, mqtt client, content helpers
│   │   └── types/        # Shared TypeScript types
│   ├── content/          # Uploaded images + SPA bundles
│   ├── prisma/           # Prisma schema + migrations (SQLite)
│   └── package.json
├── pi-agent/             # Lightweight Pi daemon
│   ├── src/
│   │   ├── index.ts      # Entry point, systemd service
│   │   ├── mqtt.ts       # MQTT client, topic subscriptions, reconnect logic
│   │   ├── chromium.ts   # Launch/reload Chromium via child_process
│   │   └── system.ts     # Reboot, OS/network info (hostname, IP, MAC)
│   └── package.json
├── package.json          # npm workspaces root
└── README.md
```

## Component Details

### Server (Next.js + TypeScript)

**Database (Prisma + SQLite) - key models:**
- `Device` — id, name, hostname, ipAddress, macAddress, lastSeen, status, assignedPlaylistId
- `ContentItem` — id, name, type (`image` | `spa`), filePath/url, createdAt
- `Playlist` — id, name
- `PlaylistItem` — playlistId, contentItemId, durationSeconds, order

**API routes:**
- `GET/POST /api/devices` — list, register
- `GET/PATCH/DELETE /api/devices/:id` — status, rename, reboot trigger
- `POST /api/devices/:id/assign` — assign playlist
- `GET/POST /api/content` — library management
- `POST /api/content/upload` — multipart image/SPA zip upload
- `GET/POST /api/playlists` — CRUD

**MQTT topic structure** (all under `kiosk/` namespace to avoid collisions with other factory traffic):

| Direction | Topic | Payload | Notes |
|---|---|---|---|
| Pi → Broker | `kiosk/devices/:id/status/register` | `{ hostname, ip, mac, os }` | Published on connect; `retain=true` so server gets it on reconnect |
| Pi → Broker | `kiosk/devices/:id/status/heartbeat` | `{ timestamp }` | Every 30s |
| Server → Broker | `kiosk/devices/:id/command/content-update` | `{ playlist }` | `retain=true` so Pi gets last assignment on reconnect |
| Server → Broker | `kiosk/devices/:id/command/reboot` | `{}` | One-shot, no retain |

The server runs an `mqtt` (Node.js) client in a singleton module (`lib/mqtt.ts`) started at Next.js server boot. It subscribes to `kiosk/devices/+/status/#` to handle registration and heartbeat for all devices.

**Display page (`/display/:deviceId`):**
- Server-rendered React page; uses **mqtt.js** in the browser with WebSocket transport (`ws://BROKER_HOST:9001`) — requires the broker to have WebSocket listener enabled (standard in Mosquitto)
- Subscribes to `kiosk/devices/:deviceId/command/content-update` with `retain=true` so it immediately gets the current assignment on load
- Displays content in a loop: images as fullscreen `<img>`, SPAs in a fullscreen `<iframe>` (or direct URL redirect)
- Receives `content-update` messages and transitions immediately

**Admin Dashboard (`/dashboard`):**
- Device list with online/offline badges, last-seen timestamps
- Content library (upload images, register SPA URLs or upload SPA zip)
- Playlist builder (ordered items with per-item duration)
- Assign playlist to device
- Reboot button per device

### Pi Agent (Node.js + TypeScript)

- Runs as a **systemd service** that starts on boot
- Connects to the MQTT broker via `mqtt` npm package with auto-reconnect (`reconnectPeriod: 5000`)
- On connect: reads local IP and MAC from `system.ts` (via `os.networkInterfaces()`), publishes to `kiosk/devices/:id/status/register` with `retain=true`
- Publishes `kiosk/devices/:id/status/heartbeat` every 30s
- Subscribes to `kiosk/devices/:id/command/#` to receive orders:
  - `command/content-update` → updates local config cache (JSON file), calls `chromium.reload(newUrl)`
  - `command/reboot` → runs `sudo reboot`
- **Chromium management**: launches `chromium-browser --kiosk --noerrdialogs --disable-infobars http://SERVER/display/:deviceId`, tracks PID, relaunches if it crashes

**Config** (env file `/etc/pi-agent.env`):
```
MQTT_BROKER_URL=mqtt://192.168.1.x:1883
SERVER_URL=http://192.168.1.100:3000
DEVICE_ID=          # populated on first registration, persisted to disk
```

### Content Types

- **Images** — uploaded to `server/content/images/`, served at `/content/images/:filename`; display page cycles through playlist items using a timer
- **SPAs** — two sub-options:
  - *External URL* — iframe to an arbitrary URL
  - *Uploaded bundle* — zip extracted to `server/content/spa/:id/`, served as static files at `/content/spa/:id/index.html`

## Tech Stack

- **Server runtime**: Node.js 20 LTS
- **Framework**: Next.js 14 (App Router), TypeScript
- **Database ORM**: Prisma (SQLite)
- **MQTT**: `mqtt` npm package (server + Pi agent), `mqtt.js` via WebSocket transport (browser display page); existing factory broker (Mosquitto or equivalent) with WebSocket listener on port 9001
- **UI styling**: Tailwind CSS + shadcn/ui components
- **Pi agent**: Node.js + TypeScript, compiled to `dist/` and run via `node dist/index.js`
- **Process management on Pi**: systemd service unit file

## Key Implementation Notes

- The display page is intentionally thin — it just plays what the server tells it. No complex state lives on the Pi.
- Offline resilience: the agent caches the last-known display URL to a local file. If the broker is unreachable on boot, Chromium opens the cached URL (content was already loaded before). MQTT's `retain=true` on command topics means the Pi automatically re-receives its last assignment the moment the broker reconnects — no server-side re-push needed.
- The MQTT `kiosk/` topic prefix keeps kiosk traffic namespaced away from other factory topics on the shared broker.
- Uploads go to a local `content/` directory alongside the Next.js app; for this LAN-only setup, no object storage is needed.
- The Pi agent is a single compiled JS file — easy to distribute via `scp` or a simple install script.
