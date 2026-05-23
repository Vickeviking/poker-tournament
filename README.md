# Poker Tournament TV Dashboard

Fullscreen tournament control for casual home poker nights. Runs on a TV (via Raspberry Pi / iPad screen share), controlled from a phone/iPad.

Tracks blinds, timer, rebuys, add-on checkpoint, prize pool, payouts, and per-player contributions in `kr`. Blind values are displayed in **chips**, the prize pool / contributions / payouts are displayed in **money**, and the chip↔kr ratio is shown on the setup screen.

## Stack
- Vite + React + TypeScript
- Tailwind v4
- Framer Motion
- Zustand with localStorage persistence (state survives refreshes)

## Local dev
```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # builds static dist/
npm run preview  # serves built dist
```

## Deploy on gunnar (Raspberry Pi 5)
```bash
./deploy.sh
```
Builds locally, ships `dist/` to `gunnar:/opt/poker-tournament/`, runs an nginx Docker container on port `8080`.

App URL: `http://gunnar.tail4f7463.ts.net:8080/` (via Tailscale)  
LAN URL: `http://192.168.0.215:8080/`

## Reset
Open the app, hit **Reset defaults** on the setup screen (clears localStorage), or run `localStorage.clear()` in devtools.
