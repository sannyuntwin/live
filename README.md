# Live Football Broadcast Controller (WebRTC)

## Run

1. Install dependencies:
   - `npm install`
2. Start signaling server:
   - `npm run signal`
3. In another terminal, start web app:
   - `npm run dev`

## Open

- Dashboard: `http://localhost:5173/`
- Camera device publisher: `http://localhost:5173/camera.html`

Open `camera.html` on multiple devices/phones (same network, reachable host) to publish multiple feeds.

## UX Workflow

- In dashboard, click any camera to set it as `PVW` (preview).
- Press `Take Live` to move preview to `PGM` (program output).
- Use `Add Camera` in sidebar to open a QR + join-link modal for fast phone onboarding.

## Environment

- `VITE_SIGNAL_URL` (optional): full websocket URL (for example `ws://192.168.1.20:8080`)
- `VITE_SIGNAL_PORT` (optional): used when `VITE_SIGNAL_URL` is not set
- `SIGNAL_PORT` (optional): signaling server port (default `8080`)

## Architecture

- `signaling-server/server.js`: WebSocket signaling backend for dashboard/camera registration, SDP exchange, ICE exchange, and session lifecycle.
- `src/services/webrtc.js`: dashboard WebRTC receiver manager (auto-watch all active cameras).
- `src/camera-client.js`: camera publisher client (captures local camera and streams to dashboard watchers).

## Latency Notes

- Direct WebRTC P2P paths (no transcoding in the signaling server).
- `max-bundle`, pooled ICE candidates, and motion-oriented sender settings.
- Dashboard latency indicator uses current ICE candidate-pair RTT estimate.
