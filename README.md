# Maestro

**English** · [简体中文](./README.zh-CN.md) · [日本語](./README.ja.md)

> Your cross-platform music brain. Log into NetEase Cloud Music, QQ Music,
> Spotify and Deezer, pull your **liked ("hearted") songs** from every
> platform, let a large language model (**DeepSeek**, using _your own_ API
> key) recommend what to fall in love with next — and when you heart a
> track, heart it **everywhere it's licensed**, so "sorry, unavailable in
> your region / no rights" never stops the music again.

Built with **Electron + React + NestJS** as a desktop-first client.

> **Status: a personal, run-from-source tool. The features are complete; the UI
> is being redesigned.** I built Maestro for my own cross-platform listening and
> share it so other engineers can read it or run it locally. There are no
> packaged releases, and no new platform features are planned.
>
> **Known limitation:** Spotify Premium full-track playback doesn't work (the
> Widevine license request returns HTTP 500), and fixing it isn't planned.
>
> Read [Personal use and disclaimer](#personal-use-and-disclaimer) before you
> connect any account.

---

## The idea

Streaming platforms each hold a slice of your taste and a slice of the
world's catalogue — and neither slice is complete. A song you love on QQ
Music is missing from NetEase; a Spotify recommendation has no rights in
your region. Maestro treats all four platforms as **one library you own**:

```
   ┌── Connect ──────────────────────────────────────────────┐
   │  NetEase · QQ Music · Spotify · Deezer                   │
   └───────────────┬─────────────────────────────────────────┘
                   │  pull "liked / hearted" songs from each
                   ▼
   ┌── Aggregate ────────────────────────────────────────────┐
   │  one unified, de-duplicated library of what you love     │
   └───────────────┬─────────────────────────────────────────┘
                   │  send to DeepSeek (your API key)
                   ▼
   ┌── Recommend ────────────────────────────────────────────┐
   │  the LLM proposes the next songs you might love          │
   └───────────────┬─────────────────────────────────────────┘
                   │  you press ❤
                   ▼
   ┌── Heart everywhere ─────────────────────────────────────┐
   │  add the ❤ on every platform that has the rights         │
   └───────────────┬─────────────────────────────────────────┘
                   │  play
                   ▼
   ┌── Never hit a dead end ─────────────────────────────────┐
   │  search all platforms at once; play from whichever one   │
   │  actually holds the license → no "unavailable" gaps      │
   └─────────────────────────────────────────────────────────┘
```

### Design principles

- **Desktop client first.** All credentials and your DeepSeek API key live
  locally on your machine — nothing is sent to a Maestro server (there
  isn't one).
- **You own the aggregation.** Your liked songs from all platforms become a
  single library that only you hold.
- **Bring your own AI key.** Recommendations run through DeepSeek with a key
  you supply; you control the cost and the data.
- **Copyright-aware everywhere.** A ❤ fans out only to platforms that hold
  the rights; playback and search silently fall back to whichever platform
  can actually serve the track.

---

## Status & progress

Legend: ✅ done · 🚧 partial / in progress · 📋 planned · ⚠️ constrained

### Per-platform capabilities

| Capability                       |    NetEase    |            QQ Music            |              Spotify               |       Deezer        |
| -------------------------------- | :-----------: | :----------------------------: | :--------------------------------: | :-----------------: |
| Log in                           |  ✅ QR scan   |  ✅ cookie (embedded window)   |           ✅ OAuth PKCE            |    ✅ anonymous     |
| Play full track                  |      ✅       |   ✅ (std / 320 / lossless)    | ✅ Premium · 🚧 Free = 30s preview |   🚧 30s preview    |
| Radio / station feed             | ✅ private FM | 🚧 keyword-seeded pseudo-radio |          🚧 short preview          | ✅ editorial charts |
| Search                           |      ✅       |               ✅               |             🚧 limited             |         ✅          |
| Local like / dislike             |      ✅       |               ✅               |                 ✅                 |         ✅          |
| Sync ❤ back to the platform      |      ✅       |               ✅               |                 ✅                 |         ✅          |
| Import your existing liked songs |      ✅       |               ✅               |                 ✅                 |         ✅          |

### Cross-cutting product features

| Feature                                                                                                                           |                Status                 |
| --------------------------------------------------------------------------------------------------------------------------------- | :-----------------------------------: |
| Multi-source player shell (Electron / React / Nest)                                                                               |                  ✅                   |
| Per-platform login & session persistence                                                                                          |                  ✅                   |
| Server-side audio proxy (URLs never reach the UI)                                                                                 |                  ✅                   |
| **AETHER Theater view** (1440×900 holographic orbit cover + lyric stream + energy-core transport + nebula backdrop, Figma-driven) |              ✅ (PR #56)              |
| **Three playback views**: Theater / Mini player / Lite                                                                            |                  ✅                   |
| **Desktop lyrics overlay**                                                                                                        |                  ✅                   |
| Light / dark / system theme                                                                                                       |                  ✅                   |
| **Unified multi-source search & playback fallback**                                                                               |                  ✅                   |
| **Cross-platform track matching** (ISRC + fuzzy title/artist/duration; artist aliases bridged via `@maestro/common`)              |                  ✅                   |
| **Unified liked-songs library** (import + de-dup; badge counts aligned end-to-end via shared normalizer)                          |                  ✅                   |
| **Album search & detail + album ❤ fan-out**                                                                                       |    ✅ (fan-out write v1: NetEase)     |
| **DeepSeek BYO-key AI recommendations**                                                                                           |                  ✅                   |
| **Natural-language playlists** (DeepSeek intent → retrieval, offline eval gate in CI)                                             |                  ✅                   |
| **Heart fan-out to all licensed platforms**                                                                                       |                  ✅                   |
| **Playlist tools**: manager (rename / add / remove / play-all), add-from-search, export `.txt`, import from link                  |                  ✅                   |
| **Queue panel · play history · search history**                                                                                   |                  ✅                   |
| **Global hotkeys + system media controls** (headset keys / macOS Now Playing)                                                     |                  ✅                   |
| **Auto-update** (electron-updater; no more manual dmg downloads)                                                                  |                  ✅                   |
| **Encrypted backup** of the library & session state                                                                               |                  ✅                   |
| **First-run guide** (3 steps, skippable) + shortcut cheatsheet                                                                    |                  ✅                   |
| **shadcn/ui + Tailwind component base** (`components/ui/`, smoke-tested in `__sandbox/`)                                          |                  ✅                   |
| **Spotify adapter** (OAuth PKCE + read + ❤ write-back + WPS full-track for Premium)                                               | ⚠️ dev done · **license 500** in prod |
| Frontend architecture: CSS/tsx decoupling + SCSS 7-1 + monolith split                                                             |              ✅ (PR #13)              |
| **castLabs Electron fork** (Widevine CDM + dev VMP — **prod VMP via EVS** required)                                               |    ✅ (PR #39) / v31→v43 (PR #52)     |
| **Figma-driven design pipeline** (contract write-back plugin + Code Connect 50/50 nodes + `figma:diff` gates)                     |                  ✅                   |
| **Production packaging** (self-contained dmg: NestJS sidecar + bundled server runtime deps + `verify-pack` CI gate)               |   ✅ · EVS VMP signing not planned    |

**Feature-complete for daily driving.** The defining product features
(unified search, match engine, library, DeepSeek recommendations, heart
fan-out) all work end-to-end, and the desktop-integration layer (media
keys, global hotkeys, auto-update) has landed. Spotify Premium
full-track playback is a known limitation that won't be worked on. Hands-on
checks are tracked in `specs/acceptance-backlog.md`.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│  Renderer (React + Vite, prefers :5273; if taken, falls back │
│  to a free port and publishes it to packages/renderer/.dev-port)│
│   - Vite-dev proxies /api/*, /music/*, /auth/*, /reco/*      │
│   - <audio> src = /music/stream/{provider}/{id}              │
│   - Cover-art colour extraction, theming, source switcher    │
│                                                              │
│   src/                                                       │
│     App.tsx        thin composition layer                    │
│     hooks/         focused hooks — usePlayer owns the audio  │
│                    core (+ auth · lyrics · reco · playlist · │
│                    volume · theme · cover-art · media-       │
│                    session · desktop-lyrics · app-update ·   │
│                    spotify-wps · deezer-editorials)          │
│     components/    common / layout / mini / modals /         │
│                    onboarding / search / settings /          │
│                    source-select / ui (shadcn) / views       │
│     lib/           format · storage · coverColor · lyrics &  │
│                    liked caches · spotify-wps · backup-crypto│
│     styles/        SCSS 7-1 partials + Tailwind utilities    │
│                    — single main.scss entry                  │
└───────────────────────────────┬──────────────────────────────┘
                                │ HTTP (cookie session)
┌───────────────────────────────▼──────────────────────────────┐
│  NestJS server (:3200)                                        │
│   common/   ConfigService · StorageService · SessionService  │
│   auth/     QQ cookie + NetEase QR + Spotify OAuth-PKCE      │
│   music/    per-provider strategy + audio proxy + cover proxy│
│   library/  import + unified library (read / write)          │
│   match/    cross-platform track resolution (ISRC + fuzzy)   │
│   reco/     DeepSeek BYO-key recommendations + NL-playlist   │
│             intent retrieval                                 │
│   like/     fan-out ❤ across licensed platforms              │
│                                                              │
│   All providers implement a common MusicProvider interface    │
│   (common/provider.ts) and live in music/<name>.provider.ts  │
└───────────────────────────────┬──────────────────────────────┘
                                │ HTTPS (with per-platform creds)
       ┌──────────────┬─────────┴──────────┬──────────────┐
       ▼              ▼                     ▼              ▼
  music.163.com   y.qq.com            Spotify Web API  api.deezer.com
  (weapi AES/RSA)  (search + GetVkey)  (OAuth PKCE)   (public API)
```

The **Electron main process** additionally hosts: the embedded login
windows (QQ Music cookie capture via a real Chromium session; NetEase
login, because NetEase risk control rejects server-side QR polling), the
packaged-build sidecar management, a **desktop-lyrics overlay window**
(`desktop-lyrics/`), **global hotkeys** (`global-shortcuts.ts` — non-media
keys only), **system media controls / macOS Now Playing** (via the Media
Session API), and **auto-update** (`updater.ts`, electron-updater).
Sessions and liked/disliked state persist to
`packages/server/.storage/state.json` (git-ignored).

---

## Project structure

```
packages/
  electron/   Electron main process
              src/main.ts · preload.ts
              updater.ts           auto-update (electron-updater)
              global-shortcuts.ts  global hotkeys (non-media keys only)
              desktop-lyrics/      desktop-lyrics overlay window
              auth/                embedded login windows (QQ cookie / NetEase)
              dev-port.ts          reads the dev port published by vite
              + castLabs Electron fork for Widevine CDM + VMP signing
  renderer/   React front-end
              src/
                App.tsx                  composition layer (mounts <TheaterView/>)
                main.tsx                 entry
                api.ts                   data layer
                hooks/                   usePlayer (audio core) · useSpotifyWpsPlayer
                                         (Premium full-track via the castLabs fork)
                                         · useAuth · useLyrics · useReco
                                         · usePlaylist · useVolume · useTheme
                                         · useCoverArt · useMediaSession
                                         · useDesktopLyrics · useAppUpdate
                                         · useDeezerEditorials
                components/
                  common/        Modal · ErrorPanel · AuthErrorPanel
                                 · RecoLoading · PlayerNotice
                  layout/        Titlebar · SourceMenu · QualityMenu
                                 · DeezerPresetSelect
                  mini/          MiniPlayer      ← Apple Music-style mini bar
                  modals/        NLPlaylistModal · PlaylistManagerModal
                                 · AddToPlaylistDialog · QueuePanel
                                 · RecentlyPlayedModal · LikedLibraryModal
                                 · RecoKeyModal · NeteaseCookieModal · SettingsModal
                  onboarding/    FirstRunGuide   ← 3-step, skippable
                  search/        SearchPanel · AlbumResults · SourceChip
                                 · providerLogos
                  settings/      AccountsList · ChannelPriorityList
                                 · LibraryManager · SourceHealthSection
                                 · UpdateSection
                  source-select/ SourceSelect
                  ui/            shadcn/ui primitives (Button · Dialog · Input
                                 · Textarea · Tooltip), smoke-tested in __sandbox/
                  views/         TheaterView (AETHER main view) · LiteView
                lib/         format · storage · coverColor · lyrics/liked caches
                             · spotify-wps · backup-crypto · debug (wpsLog/Error)
                styles/      main.scss + SCSS 7-1 partials + Tailwind utilities
  server/     NestJS back-end
              src/
                common/   config · storage · session · provider registry
                          · timeout (withTimeout, 5s per platform) · lyrics
                          · normalizer (fuzzyKey/stripFeatTags/cjkUnify,
                            shared with renderer groupLibraryItems)
                auth/     auth controller + QQ / NetEase / Spotify strategies
                music/    music controller + 4 providers + audio / cover proxy
                          + netease-crypto (weapi AES/RSA) + curated alias tables
                          + library-import + lyrics aggregate + WPS source picker
                library/  liked-songs import + unified library (read / write)
                match/    cross-platform track resolution (ISRC + fuzzy)
                reco/     DeepSeek recommendation engine + NL-playlist retrieval
                like/     heart fan-out
  common/     @maestro/common — cross-package types / normalizer / artistAlias / interfaces
specs/        one directory per feature (50+: nl-playlist · desktop-lyrics
              · auto-update · shadcn-migration · packaging · d1–d11 design
              series · …), each with spec.md (+ tasks.md)
tests/        e2e + visual-regression (Playwright) suites

# Tooling & design pipeline
.nvmrc             Node 24 (CI runs the same version)
.mcp.json          figma-remote MCP (AI can read / write Figma design files)
components.json    shadcn/ui config
figma-code-connect.json  Code Connect mappings (all 50 snapshot nodes, CI-gated)
.claude/ · .codex/ · .opencode/  agent configs (Claude Code / Codex / OpenCode)
.superdesign/      design briefs + drafts (A/B mockup HTML + PNG) — AETHER visual source
docs/              long-form docs: aether-theater-v4-spec · figma-driven-frontend
                   · d-series-status · visual-regression · cross-script-matching …
                   (one-off audits & snapshots live in docs/_archive/)
scripts/           test.sh · lint.sh · figma-aether-v4-* build scripts
                   · figma-collect-plugin/ + figma-write-plugin/ (Figma desktop
                   plugins) · figma-snapshot-receiver.mjs · figma-diff.mjs
                   · check-*.mjs repo gates · server-runtime-deps.cjs (packaging)
CHANGELOG.md       notable changes (Keep a Changelog)
CLAUDE.md          single source of truth for AI agents (AGENTS.md points here)

.env.example       Dev env vars (all optional, sensible defaults)
```

---

## Setup

```bash
# Requires Node 24 (see .nvmrc — CI runs the same version). Uses npm workspaces.
npm install

cp .env.example .env    # optional — every var has a sane dev default
```

## Development

```bash
npm run dev
# concurrently:
#   nest start --watch   → server on :3200
#   vite                 → renderer on :5273 (or the next free port)
#   electron             → opens the window after 3s
```

The Vite dev server proxies `/api/*` (with the `/api` prefix stripped),
`/music/*`, `/auth/*` and `/reco/*` to NestJS on `:3200`, so the whole app
is same-origin in dev and one session cookie is shared.

If `:5273` is occupied, Vite falls back to a free port and publishes the
actual one to `packages/renderer/.dev-port`; Electron reads that file
instead of probing on its own (single source of truth:
`packages/renderer/scripts/dev-port.mjs`).

## Tests

```bash
npm test                # full suite (auto-discovers packages/*/src/**/*.test.ts)
npm run typecheck       # tsc --noEmit across all workspaces
npm run lint            # ESLint across renderer / server / common
npm test -- --watch     # re-run on file change
npm test -- --ci        # bail on first failure (CI mode)
npm run test:coverage   # line-coverage gate (≥60%)
npm run test:ci         # what CI runs: the suite + every repo gate
```

Coverage is collected per workspace — c8 for server / common,
`@vitest/coverage-v8` for the renderer (source-mapped line data) — and
merged into one lcov report. Beyond the test suite, `test:ci` also runs
the repo's gates: token drift, hardcoded-color scan, README i18n purity,
Figma Code Connect coverage + contract-payload checks, `figma:diff`,
acceptance-evidence liveness, and the pack verifier's self-tests.

Tests are sandbox-friendly: e2e tests don't `listen()` on real sockets —
they drive NestJS via an in-process HTTP handler (`src/test-helpers/in-process-http.ts`)
so `npm test` runs cleanly even when bind() is denied.

## Environment

Every variable is optional in dev; the server falls back to sensible
defaults.

| Var                  | Default                                       | Notes                                                                |
| -------------------- | --------------------------------------------- | -------------------------------------------------------------------- |
| `PORT`               | `3200`                                        | NestJS port                                                          |
| `RENDERER_BASE`      | `http://localhost:5273`                       | Post-login redirect base                                             |
| `RENDERER_ORIGINS`   | `http://localhost:5273,http://localhost:3000` | CORS allow-list                                                      |
| `SESSION_SECRET`     | dev placeholder                               | Cookie signing key — **set in prod**                                 |
| `SESSION_TTL_MS`     | 30 days                                       | Session lifetime                                                     |
| `STORAGE_DIR`        | `.storage`                                    | Where `state.json` lives                                             |
| `NETEASE_MUSIC_U`    | –                                             | Dev-only: inject a NetEase `MUSIC_U` cookie                          |
| `NETEASE_QR_POLL_MS` | `1500`                                        | QR poll interval                                                     |
| `DEEPSEEK_API_KEY`   | –                                             | **You supply this at runtime** (BYO key) — server reads from session |

---

## Logging in to each source

> **Note** — the app UI ships with Chinese button labels, so they are quoted
> verbatim below: **登录** = Log in, tray **退出** = Quit.

- **NetEase Cloud Music** — click **登录**, scan the QR code with the NetEase
  phone app, confirm. The server drives NetEase's `/api/login/qrcode/*`
  endpoints and captures `MUSIC_U` from the `Set-Cookie` on success. A
  manual "paste `MUSIC_U`" fallback is available. The cookie lives ~30
  days; when calls start returning `301`, scan again.
- **QQ Music** — click **登录** (desktop app only). Maestro opens an embedded
  QQ Music login window and captures the real login cookie
  (`qm_keyst` / `qqmusic_key` / `uin`) — **no** QQ Connect OAuth, no
  AppID/secret. Search + full-track playback (standard / 320 kbps / lossless)
  work; lossless needs a QQ Music membership.
- **Deezer** — no login. Anonymous public editorial charts stream 30-second
  previews.
- **Spotify** — click **登录**, OAuth PKCE flow. Liked-songs read + ❤ write
  (`PUT /v1/me/tracks`) work without Premium; full-track play also wired
  end-to-end via the Web Playback SDK on the castLabs Electron fork
  (Premium required), but it **doesn't work today**: the fork's free build is
  dev-VMP-signed and Spotify's production license server rejects it (HTTP 500).
  Read [Personal use and disclaimer](#personal-use-and-disclaimer) before
  connecting Spotify.

---

## Build for production

```bash
npm run build   # tsc server + vite renderer + tsc electron
```

This produces:

- `packages/server/dist/` — compiled NestJS (runs standalone: `node packages/server/dist/main.js` serves `:3200`)
- `packages/renderer/dist/` — static Vite bundle
- `packages/electron/dist/` — compiled Electron main + preload

### Package a macOS `.dmg`

```bash
# App icon + tray glyph (build/icon.icns, build/trayTemplate*.png).
# Committed already; only re-run if you change scripts/gen-icons.cjs.
cd packages/electron && npm run gen-icons

# Build everything first, then pack. Disable code signing during dev
# (electron-builder otherwise stalls looking for a Developer ID cert).
npm run build
cd packages/electron && CSC_IDENTITY_AUTO_DISCOVERY=false npm run pack
# → packages/electron/release/*.dmg
```

How the packaged app runs:

- **Sidecar**: Electron main spawns `resources/server/main.js` as a NestJS
  sidecar, polls `:3200/music/deezer/editorials` until ready, then opens the
  window. On quit (Cmd+Q / tray "退出" / Quit) the sidecar is killed.
- **Self-contained server deps**: `scripts/server-runtime-deps.cjs` assembles
  an isolated production install of the server's runtime dependencies into
  `pack-server-deps/`, which is bundled into the app — the dmg needs nothing
  from the repo's hoisted workspace `node_modules`.
- **API base**: preload exposes `window.electronAPI.apiBase`; the renderer's
  `api.ts` prefers it over the dev `localhost:3200` fallback.
- **extraResources**: `renderer/`, `server/` (compiled dist + runtime deps)
  and `build/` (icons) are copied into `.app/Contents/Resources/`.
- **Tray**: a menubar tray icon with play/pause, prev/next, show-window and
  quit. Closing the main window hides it to the tray (playback continues);
  the app only exits via Cmd+Q or the tray "退出" / Quit item.
- **Auto-update**: packaged builds check for updates via electron-updater
  (`updater.ts`), download in the background and install on restart — no
  more manual dmg downloads. Update state surfaces in Settings
  (`UpdateSection`).
- **Verified packaging**: `scripts/verify-pack.sh` fails the build on any
  ❌ and runs as the `packaged-app` CI workflow on macOS, so a broken dmg
  can't reach a release.

---

## Next iteration

See [NEXT-ITERATION.md](./NEXT-ITERATION.md) for the full plan with
acceptance criteria. At a glance:

**Remaining**

1. **UI redesign** — in progress. The playback, matching and recommendation
   logic stays.
2. **Manual acceptance backlog** — hands-on items tracked in
   `specs/acceptance-backlog.md` (`@manual` / `@blocked` / `@deferred`
   classified).

**Not planned**

- Spotify Premium full-track playback, and the signing work it depends on
- New platforms or new platform-specific features

**Recently shipped** (was on this list, now in master)

- Auto-update · global hotkeys · system media controls / macOS Now Playing
- Desktop-lyrics overlay · Mini player · Lite view
- Play history · search history · queue panel · shortcut cheatsheet
- Playlist manager (rename / add / remove / play-all) · add-from-search ·
  export `.txt` · import playlist from link
- Natural-language playlists with an offline eval gate · album
  search/detail + album ❤ fan-out
- First-run guide · encrypted backup · settings polish (DeepSeek key reset,
  library management, source health, channel priority)
- Self-contained dmg (server runtime deps bundled) + `verify-pack` CI gate
- Paid-content detection (vipLocked) with fallback that skips vipLocked
  candidates · cross-script metadata merging (strict policy on the search
  side — see `docs/cross-script-matching.md`)

---

## Personal use and disclaimer

Maestro is meant for personal, non-commercial use on your own machine, with your
own accounts. You are responsible for following each service's terms and your
local law.

- **Not affiliated.** This is an independent project. It isn't affiliated with
  or endorsed by NetEase Cloud Music, QQ Music, Spotify, Deezer or DeepSeek.
  Their names, logos and content belong to their owners.
- **Unofficial interfaces.** NetEase Cloud Music and QQ Music are accessed
  through undocumented web interfaces. They can stop working at any time, and
  using them may break those services' terms or put your account at risk.
- **Spotify.** Off until you add a client ID that you registered yourself.
  Spotify's [Developer Policy](https://developer.spotify.com/policy) (version
  effective January 7, 2027) doesn't allow an app to be integrated with streams
  or content from another service, or Spotify content to be ingested into an AI
  model. Maestro's unified library, cross-platform fallback and DeepSeek
  recommendations do both. If you want to stay within that policy, leave Spotify
  disconnected.
- **No warranty.** The software is provided as is.

---

## Privacy & security

This is a **local-first personal tool**. Platform cookies (`MUSIC_U`,
QQ login cookies, Spotify refresh tokens), sessions, your DeepSeek API
key and the unified library are stored in plaintext under
`packages/server/.storage/` on your own machine and are **git-ignored**.
Backups are encrypted (`backup-crypto`) so exports don't expose that
plaintext. Nothing is uploaded to any Maestro-operated service; there is
none. Treat `.storage/` like a password file.

## License

[MIT](./LICENSE). It covers this repository's own code, not the streaming services'
content, names or logos. Ported code is listed in
[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
