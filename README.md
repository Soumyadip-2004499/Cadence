# Cadence — Desktop Listening Room

A refined desktop music streaming web app permanently locked to your curated **Google Drive** music library.

## Highlights

- **Permanent Locked Library** — Automatically streams directly from the configured Google Drive folder in [server/config.ts](server/config.ts). Visitors cannot paste custom links, and the backend proxy enforces an allowlist of file IDs from that folder.
- **Live Sync & Rich Metadata** — Click **Refresh** (in the sidebar, Library view, Preferences, or `Ctrl+K`) whenever you upload new songs to the Drive folder. Extracts embedded ID3/MP4 tags, cover art, bitrates, sample rates, and matching `.lrc` synced lyrics automatically.
- **Circular Radial Theme Reveal** — Light and dark mode transitions expand radially from the toggle button using the native View Transitions API (with a `clip-path` fallback).
- **Desktop Studio Layout** — Fixed navigation rail, collapsible right inspector (**Queue** with drag-and-drop reorder, synced **Lyrics**, **5-Band EQ**), inline bottom player console, and a fullscreen **Now Playing Studio** (**Sleeve**, **Braun-style Vinyl Turntable**, and **Spectrum** bars/waveform).

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / Pause |
| `←` / `→` | Seek ±5 seconds |
| `Shift + ←` / `→` | Previous / Next track |
| `↑` / `↓` | Volume ±5% |
| `M` | Mute |
| `S` | Shuffle |
| `R` | Repeat mode (Off / All / One) |
| `F` | Fullscreen Now Playing |
| `Q` | Toggle right Queue / Lyrics / EQ panel |
| `L` | Like current track |
| `T` | Toggle Dark / Light mode |
| `Ctrl+K` / `⌘K` | Quick search & command palette |

## Run Locally

```bash
npm install
npm run build
npm start
```

Serves both the built desktop app (`dist/`) and the locked streaming API on `http://localhost:3001` (or `PORT`).
