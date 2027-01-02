# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Client (React + Vite)
```bash
cd client
npm run dev        # dev server on http://localhost:5173
npm run build      # production build
npm run lint       # ESLint
npm run preview    # preview production build
```

### Server (Node.js Yjs WebSocket)
```bash
cd server
npm start          # starts WebSocket server on port 1234
```

Both must run simultaneously for full functionality. The client connects to the server at `ws://localhost:1234` by default (configurable via `VITE_WS_SERVER` env var).

## Architecture

MockPad is a CoderPad clone for technical interviews. It has two parts:

**`server/`** — a minimal Node.js WebSocket server using `y-websocket` that persists each room's Yjs document to disk via LevelDB (`./storage/`). No REST API — all state is Yjs.

**`client/`** — a React SPA with two routes: `/` (Home) and `/room/:roomId` (Room).

### Real-time Sync (Yjs)
Everything collaborative goes through a single `Y.Doc` per room, connected via `useYjs.js`:
- `doc.getText('monaco')` — the shared code editor text, bound to Monaco via `y-monaco`
- `doc.getMap('shared')` — all other shared room state: language, output, roles, timer, notes, interview type, paste events, countdown trigger
- `doc.getMap('whiteboardElements')` — Excalidraw elements, one entry per element ID (`whiteboard` holds the old single-string format, read only)

The `sharedMap` in `Room.jsx` is the central coordination primitive. All UI state changes that should be visible to other users go through `sharedMap.set(...)`.

### User Identity
Users are identified by a UUID stored in `sessionStorage` (`mockpad-user-id`). Username is auto-generated (e.g. "Swift Panda") and color is deterministically derived from the userId hash. All stored in `sessionStorage` — not persistent across browser sessions.

### Roles
Three roles per room: `interviewer`, `interviewee`, `viewer`. Roles are assigned automatically on Yjs sync (first person gets interviewer, second gets interviewee). Stored in `sharedMap.get('roles')` as a `{ userId → role }` map.

### Code Execution
Python (Pyodide) and JavaScript run in the browser; Java and C++ go to the public Judge0 CE instance (`https://ce.judge0.com`), no API key required. `useCodeRunner.js` picks between them. Room code is untrusted, so `client/src/runner/` runs it in a worker inside a sandboxed iframe with no network, and terminates the worker to stop a run. Output is synced to all peers via `sharedMap.set('output', result)`.

### Whiteboard
`Whiteboard.jsx` wraps Excalidraw with bidirectional Yjs sync. The merge rules live in `utils/whiteboardSync.js`: the higher element version wins, and an element missing from the scene is never treated as deleted, because Excalidraw empties its scene while starting. Freedraw `pressures` must be restored as `Float32Array` after JSON round-trips or strokes collapse to dots.

### Panel Layout
`Room.jsx` uses `react-resizable-panels` for the horizontal split (code/whiteboard left, output+notes right). The vertical split between Output and Notes is a custom `useVerticalResize` hook using raw mouse events (not the library).

### AI interview
`/interview` is a spoken practice interview for one person. The page (`client/src/components/interview/`, state in `call.js`) talks to `/api/interview` on the server (`server/interview/`), which holds the voice call with Muse, the board, the notes and the review. Nothing of it is stored on the server.
- `client/src/data/roundGuides.js` is the one source for the guide to each round, the tips in rooms and the cue line during an interview. Its steps must match `KINDS` in `server/interview/prompts.js` (a test checks the number). The note taken after each answer also says which step the interview is at.
- `mode` (`guided` or `real`) is fixed when the call begins and changes what the interviewer does; everything else in `interviewSettings.js` only changes the screen. In guided practice a silence shows a line and nobody speaks.
- Needs `MUSE_API_KEY` and `AI_ACCESS_CODE`, the same as AI coding. `INTERVIEW_MINUTES_PER_DAY` limits the cost (240 when not set). After 3 quiet minutes, or 1 behind another tab, the paid voice connection closes (`rest` in `session.js`) until the person does something. Without them the page says the interviewer cannot be reached.
- The AI never writes Mermaid text: it returns boxes and arrows, and `mermaidText.js` writes and escapes the rest. Pages it writes itself (`Demo.jsx`) run in a sandboxed frame without network access.

### Addresses and usage numbers
The site is `https://mockpad.rajatsavdekar.dev`; `server/origins.js` lists every address the server accepts. `utils/move.js` sends visitors of the old `mockpad-kappa.vercel.app` to the same page there, with what their browser had saved, and only while the new address answers. Do not replace it with a Vercel redirect: saved stories, sessions and reports would be left behind.

`server/telemetry.js` keeps daily counters and one anonymous line per session (`roomSessions.js` for rooms, `onFinish` for AI interviews) in `server/telemetry-data/`, shown at `/admin`. Visitors are counted in their own browser, so no ID is ever sent. Never record room IDs, names or content, and never give Umami a full address.

### Damaged and oversized rooms
One process serves every room, so nothing may do long work on one room in one go. `server/roomStore.js` loads and tidies stored rooms in small batches; do not call y-leveldb's own `getYDoc` or `flushDocument`, which froze the server for hours on a damaged room. A room that cannot be read is refused, never opened blank. `server/watchdog.js` ends a frozen process so pm2 starts it again, and records `Frozen` in the telemetry errors. When a room cannot be saved (`store.failing`, usually a full disk), `/health` says `"ok": false` so that the alert goes out, and `repairStorage` in `index.js` restarts the server once there is space: LevelDB loses whatever it takes after a failed write.

### Releases and people who are connected
A release restarts the server. Rooms reconnect by themselves within seconds. AI interviews are written to `telemetry-data/interviews-restart.json` on SIGTERM/SIGINT (`saveAll` in `server/interview/index.js`), read and deleted at the next start, and go on when their page returns. New interview state that must survive belongs in `save()` in `session.js`.
