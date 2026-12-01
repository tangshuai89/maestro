# Maestro

[English](./README.md) · **简体中文** · [日本語](./README.ja.md)

> 你的跨平台「音乐大脑」。登录网易云音乐、QQ 音乐、Spotify、Deezer，把你在
> **每个平台的红心歌曲**都汇总到一起，用大模型（**DeepSeek**，使用**你自己**
> 的 API Key）推荐下一首值得心动的歌——当你想点红心时，就在**所有有版权的
> 平台上同时加红心**；从此再也不会因为「本地区无版权 / 无法播放」而卡住。

以 **Electron + React + NestJS** 构建，桌面客户端优先。

> 🟢 **状态：日常使用的功能已齐全，只剩一个外部卡点。**
> 四个平台适配器、统一搜索、跨平台匹配引擎、可导入的统一库、DeepSeek 推荐、
> **自然语言歌单**（意图驱动检索 + 离线评测门禁）、红心 fan-out（单曲 + 专辑）、
> **AETHER 剧场视图**与 Mini / Lite 两种播放视图、桌面歌词浮窗、歌单工具
> （管理 / 搜索一键加歌 / 导出 / 链接导入）、播放队列面板、播放历史与搜索历史、
> 全局热键 + 系统媒体控件（macOS「正在播放」）、**自动更新**、加密备份、
> 首次启动引导，均已合入 master。**唯一已知阻塞：Spotify Premium 全曲播放卡在
> `POST /v1/widevine-license/v1/audio/license 500`** —— castLabs Electron fork
> 是 dev VMP 签名，Spotify 的生产 license 服务器拒收。修复方法 = **Apple Developer
> Account（$99/年）+ castLabs EVS（免费）VMP 签名**，见
> [NEXT-ITERATION.md](./NEXT-ITERATION.md) 第 0 节「Apple Dev + EVS」。

---

## 产品理念

每个流媒体平台都只握有你口味的一部分、也只握有全球曲库的一部分——而且都不
完整。你在 QQ 音乐上很爱的一首歌，网易云上没有；Spotify 推的一首歌，在你所
在地区又没版权。Maestro 把这四个平台当作**一个属于你自己的曲库**：

```
   ┌── 连接 ────────────────────────────────────────────────┐
   │  网易云 · QQ 音乐 · Spotify · Deezer                    │
   └───────────────┬────────────────────────────────────────┘
                   │  从每个平台拉取「红心 / 喜欢」的歌
                   ▼
   ┌── 汇总 ────────────────────────────────────────────────┐
   │  合并、去重，形成一个统一的「你喜欢的音乐」曲库         │
   └───────────────┬────────────────────────────────────────┘
                   │  送入 DeepSeek（你的 API Key）
                   ▼
   ┌── 推荐 ────────────────────────────────────────────────┐
   │  大模型推荐你接下来可能会爱的歌                         │
   └───────────────┬────────────────────────────────────────┘
                   │  你按下 ❤
                   ▼
   ┌── 全平台加红心 ────────────────────────────────────────┐
   │  在每一个有版权的平台上都加上 ❤                        │
   └───────────────┬────────────────────────────────────────┘
                   │  播放
                   ▼
   ┌── 永不撞墙 ────────────────────────────────────────────┐
   │  多平台同时搜索，从真正有版权的那个平台播放            │
   │  → 不再出现「无法播放」的断点                          │
   └────────────────────────────────────────────────────────┘
```

### 设计原则

- **桌面客户端优先。** 所有登录凭据与你的 DeepSeek API Key 都保存在**本地**，
  不会上传到任何 Maestro 服务器（也根本没有这样的服务器）。
- **汇总的数据归你所有。** 各平台的红心歌曲合并成唯一一份、只有你持有的曲库。
- **自带 AI Key。** 推荐通过 DeepSeek 完成，用你自己提供的 Key——成本与数据
  都由你掌控。
- **处处考虑版权。** ❤ 只会分发到有版权的平台；播放与搜索会自动回退到真正
  能提供该曲目的平台。

---

## 状态与进度

图例：✅ 已完成 · 🚧 部分 / 进行中 · 📋 计划中 · ⚠️ 受限

### 各平台能力

| 能力                 |   网易云   |         QQ 音乐         |             Spotify              |      Deezer       |
| -------------------- | :--------: | :---------------------: | :------------------------------: | :---------------: |
| 登录                 |  ✅ 扫码   |  ✅ cookie（内嵌窗口）  |          ✅ OAuth PKCE           | ✅ 匿名（免登录） |
| 播放完整曲目         |     ✅     | ✅（标准 / 320 / 无损） | ✅ Premium · 🚧 Free = 30 秒预览 |  🚧 仅 30 秒预览  |
| 电台 / 推荐流        | ✅ 私人 FM |     🚧 关键词伪电台     |            🚧 短预览             |   ✅ 编辑精选榜   |
| 搜索                 |     ✅     |           ✅            |             🚧 有限              |        ✅         |
| 本地红心 / 不喜欢    |     ✅     |           ✅            |                ✅                |        ✅         |
| 红心回写到平台       |     ✅     |           ✅            |                ✅                |        ✅         |
| 导入你已有的红心歌曲 |     ✅     |           ✅            |                ✅                |        ✅         |

### 贯穿性产品功能

| 功能                                                                                             |                 状态                 |
| ------------------------------------------------------------------------------------------------ | :----------------------------------: |
| 多音源播放器骨架（Electron / React / Nest）                                                      |                  ✅                  |
| 各平台登录与会话持久化                                                                           |                  ✅                  |
| 服务端音频代理（真实 URL 永不进入前端）                                                          |                  ✅                  |
| **AETHER 剧场视图**（1440×900 全息轨道封面 + 歌词流 + 能量核心 + 星云背景，Figma 驱动）          |             ✅ (PR #56)              |
| **三种播放视图**：剧场 / Mini 迷你条 / Lite                                                      |                  ✅                  |
| **桌面歌词浮窗**                                                                                 |                  ✅                  |
| 明 / 暗 / 系统主题                                                                               |                  ✅                  |
| **跨源统一搜索与播放回退**                                                                       |                  ✅                  |
| **跨平台曲目匹配**（ISRC + 标题/艺人/时长模糊；艺人别名经 `@maestro/common` 桥接）               |                  ✅                  |
| **统一红心曲库**（导入 + 去重；徽章数通过共享 normalizer 端到端对齐）                            |                  ✅                  |
| **专辑搜索 / 详情 + 专辑 ❤ fan-out**                                                             |    ✅（fan-out 写入 v1：网易云）     |
| **DeepSeek 自带 Key AI 推荐**                                                                    |                  ✅                  |
| **自然语言歌单**（DeepSeek 意图 → 检索，CI 挂离线评测门禁）                                      |                  ✅                  |
| **红心分发到所有有版权的平台**                                                                   |                  ✅                  |
| **歌单工具**：管理弹窗（改名 / 加歌 / 移除 / 播放全部）、搜索一键加歌、导出 `.txt`、粘贴链接导入 |                  ✅                  |
| **播放队列面板 · 播放历史 · 搜索历史**                                                           |                  ✅                  |
| **全局热键 + 系统媒体控件**（耳机媒体键 / macOS「正在播放」）                                    |                  ✅                  |
| **自动更新**（electron-updater；发版后不用手动下 dmg）                                           |                  ✅                  |
| **加密备份**（曲库与会话状态）                                                                   |                  ✅                  |
| **首次启动引导**（3 步可跳过）+ 快捷键速查面板                                                   |                  ✅                  |
| **shadcn/ui + Tailwind 组件基座**（`components/ui/`，`__sandbox/` 冒烟）                         |                  ✅                  |
| **Spotify 适配器**（OAuth PKCE + 读取 + 红心回写 + WPS Premium 全曲）                            | ⚠️ dev 完成 · **license 500** 在生产 |
| 前端架构：CSS/tsx 解耦 + SCSS 7-1 + 拆巨石                                                       |             ✅ (PR #13)              |
| **castLabs Electron fork**（Widevine CDM + dev VMP — **生产 VMP 走 EVS**）                       |    ✅ (PR #39) / v31→v43 (PR #52)    |
| **Figma 驱动设计管线**（契约写回插件 + Code Connect 50/50 节点 + `figma:diff` 门禁）             |                  ✅                  |
| **生产打包**（自包含 dmg：NestJS sidecar + 服务端运行时依赖随包 + `verify-pack` CI 门禁）        |     ✅ · 🚧 EVS VMP 签名（外部）     |

**日常使用的功能已齐全。** 定义本产品的核心功能（统一搜索、匹配引擎、统一库、
DeepSeek 推荐、红心分发）均端到端可用，桌面集成层（媒体键、全局热键、自动
更新）也已落地。剩余的是一个外部卡点（Apple Developer + castLabs EVS 签名，
解锁 Spotify Premium 全曲），以及 `specs/acceptance-backlog.md` 与
[NEXT-ITERATION.md](./NEXT-ITERATION.md) 里跟踪的手测项。

---

## 架构

```
┌──────────────────────────────────────────────────────────────┐
│  渲染层 Renderer (React + Vite，优先 :5273；被占则自动换空闲  │
│  端口并写入 packages/renderer/.dev-port 供 electron 读取)     │
│   - Vite-dev 把 /api/*, /music/*, /auth/*, /reco/* 代理到 :3200│
│   - <audio> src = /music/stream/{provider}/{id}              │
│   - 封面取色、主题、音源切换                                  │
│                                                               │
│   src/                                                        │
│     App.tsx        轻组合层                                   │
│     hooks/         聚焦的 hooks —— usePlayer 持有音频核心     │
│                    （+ auth · lyrics · reco · playlist ·      │
│                    volume · theme · cover-art · media-        │
│                    session · desktop-lyrics · app-update ·    │
│                    spotify-wps · deezer-editorials）          │
│     components/    common / layout / mini / modals /          │
│                    onboarding / search / settings /           │
│                    source-select / ui (shadcn) / views        │
│     lib/           format · storage · coverColor · 歌词/红心  │
│                    缓存 · spotify-wps · backup-crypto         │
│     styles/        SCSS 7-1 partials + Tailwind 工具类        │
│                    —— 单一 main.scss 入口                     │
└───────────────────────────────┬──────────────────────────────┘
                                │ HTTP（cookie 会话）
┌───────────────────────────────▼──────────────────────────────┐
│  NestJS 服务端 (:3200)                                         │
│   common/   ConfigService · StorageService · SessionService  │
│   auth/     QQ cookie · 网易云扫码 · Spotify OAuth-PKCE       │
│   music/    各平台策略 + 音频代理 + 封面代理                  │
│   library/  导入 + 统一库（读 / 写）                          │
│   match/    跨平台曲目解析（ISRC + 模糊）                     │
│   reco/     DeepSeek 自带 Key 推荐 + NL 歌单意图检索          │
│   like/     ❤ 分发到所有有版权的平台                          │
│                                                               │
│   所有 provider 实现统一的 MusicProvider 接口                  │
│   （common/provider.ts），各自落在 music/<name>.provider.ts   │
└───────────────────────────────┬──────────────────────────────┘
                                │ HTTPS（携带各平台凭据）
       ┌──────────────┬─────────┴──────────┬──────────────┐
       ▼              ▼                     ▼              ▼
  music.163.com   y.qq.com            Spotify Web API  api.deezer.com
  （weapi AES/RSA） （搜索 + GetVkey）   （OAuth PKCE）  （公开 API）
```

**Electron 主进程**还额外承载：内嵌登录窗口（用真实 Chromium 会话捕获 QQ 音乐
登录 cookie；网易云登录窗口——网易云风控拒服务端扫码轮询）、打包产物的
sidecar 管理、**桌面歌词浮窗**（`desktop-lyrics/`）、**全局热键**
（`global-shortcuts.ts`，只注册非媒体键）、**系统媒体控件 / macOS「正在播放」**
（经 Media Session API）、以及**自动更新**（`updater.ts`，electron-updater）。
会话与红心 / 不喜欢状态持久化到 `packages/server/.storage/state.json`
（git 忽略）。

---

## 目录结构

```
packages/
  electron/   Electron 主进程
              src/main.ts · preload.ts
              updater.ts           自动更新（electron-updater）
              global-shortcuts.ts  全局热键（只注册非媒体键）
              desktop-lyrics/      桌面歌词浮窗
              auth/                内嵌登录窗口（QQ cookie / 网易云）
              dev-port.ts          读取 vite 发布的 dev 端口
              + castLabs Electron fork 承载 Widevine CDM + VMP 签名
  renderer/   React 前端
              src/
                App.tsx                  组合层（挂 <TheaterView/>）
                main.tsx                 入口
                api.ts                   数据层
                hooks/                   usePlayer（音频核心）· useSpotifyWpsPlayer
                                         （经 castLabs fork 播 Premium 全曲）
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
                  mini/          MiniPlayer      ← Apple Music 式迷你条
                  modals/        NLPlaylistModal · PlaylistManagerModal
                                 · AddToPlaylistDialog · QueuePanel
                                 · RecentlyPlayedModal · LikedLibraryModal
                                 · RecoKeyModal · NeteaseCookieModal · SettingsModal
                  onboarding/    FirstRunGuide   ← 3 步引导，可跳过
                  search/        SearchPanel · AlbumResults · SourceChip
                                 · providerLogos
                  settings/      AccountsList · ChannelPriorityList
                                 · LibraryManager · SourceHealthSection
                                 · UpdateSection
                  source-select/ SourceSelect
                  ui/            shadcn/ui 基础组件（Button · Dialog · Input
                                 · Textarea · Tooltip），__sandbox/ 里有冒烟
                  views/         TheaterView（AETHER 主界面）· LiteView
                lib/         format · storage · coverColor · 歌词/红心缓存
                             · spotify-wps · backup-crypto · debug (wpsLog/Error)
                styles/      main.scss + SCSS 7-1 partials + Tailwind 工具类
  server/     NestJS 后端
              src/
                common/   config · storage · session · provider 注册
                          · timeout（withTimeout，5s 单平台）· lyrics
                          · normalizer（fuzzyKey / stripFeatTags / cjkUnify，
                            与 renderer groupLibraryItems 共用）
                auth/     auth 控制器 + QQ / 网易云 / Spotify 策略
                music/    music 控制器 + 4 个 providers + 音频/封面代理
                          + netease-crypto（weapi AES/RSA）+ 策展别名表
                          + library-import + lyrics aggregate + WPS source picker
                library/  红心导入 + 统一库（读 / 写）
                match/    跨平台曲目解析（ISRC + 模糊）
                reco/     DeepSeek 推荐引擎 + NL 歌单检索
                like/     红心 fan-out
  common/     @maestro/common —— 跨包类型 / normalizer / artistAlias / 接口
specs/        每个特性一个目录（50+：nl-playlist · desktop-lyrics
              · auto-update · shadcn-migration · packaging · d1–d11 设计
              系列 · ……），各带 spec.md（+ tasks.md）
tests/        e2e + 视觉回归（Playwright）套件

# 工具与设计管线
.nvmrc             Node 24（CI 同版本）
.mcp.json          figma-remote MCP（AI 可读 / 写 Figma 设计稿）
components.json    shadcn/ui 配置
figma-code-connect.json  Code Connect 映射（快照 50 节点全覆盖，CI 门禁）
.claude/ · .codex/ · .opencode/  各家 agent 配置（Claude Code / Codex / OpenCode）
.superdesign/      设计简报 + 设计稿（A/B 草稿 HTML + PNG）— AETHER 视觉来源
docs/              长文档：aether-theater-v4-spec · figma-driven-frontend
                   · d-series-status · visual-regression · cross-script-matching ……
                   （一次性审计 / 快照归档在 docs/_archive/）
scripts/           test.sh · lint.sh · figma-aether-v4-* 构建脚本
                   · figma-collect-plugin/ + figma-write-plugin/（Figma 桌面
                   插件）· figma-snapshot-receiver.mjs · figma-diff.mjs
                   · check-*.mjs 各道仓库门禁 · server-runtime-deps.cjs（打包）
CHANGELOG.md       变更记录（Keep a Changelog）
CLAUDE.md          AI agent 的单一事实来源（AGENTS.md 指向它）

.env.example       开发环境变量（均可选，含合理默认值）
```

---

## 安装

```bash
# 需要 Node 24（见 .nvmrc —— CI 同版本）。使用 npm workspaces。
npm install

cp .env.example .env    # 可选 —— 每个变量都有合理的开发默认值
```

## 开发

```bash
npm run dev
# 并行运行：
#   nest start --watch   → 服务端 :3200
#   vite                 → 渲染层 :5273（被占则自动换空闲端口）
#   electron             → 3 秒后打开窗口
```

Vite 开发服务器会把 `/api/*`（剥掉 `/api` 前缀）、`/music/*`、`/auth/*`、
`/reco/*` 代理到 `:3200` 的 NestJS，因此开发时整个应用同源，共享同一个会话 cookie。

若 `:5273` 被占用，Vite 会自动换用空闲端口，并把实际端口写进
`packages/renderer/.dev-port`；Electron 读这个文件而不是自己探测
（单一事实来源：`packages/renderer/scripts/dev-port.mjs`）。

## 测试

```bash
npm test                # 全量跑（自动发现 packages/*/src/**/*.test.ts）
npm run typecheck       # 全 workspaces tsc --noEmit
npm run lint            # ESLint（renderer / server / common）
npm test -- --watch     # 文件改动自动重跑
npm test -- --ci        # 首个失败即退出（CI 模式）
npm run test:coverage   # 行覆盖率门槛（≥60%）
npm run test:ci         # CI 跑的全部内容：套件 + 所有仓库门禁
```

覆盖率按 workspace 分别采集——server / common 用 c8，renderer 用
`@vitest/coverage-v8`（source map 对齐后的行级数据）——最后合并成一份
lcov 报告。除测试套件外，`test:ci` 还跑仓库各道门禁：token drift、
硬编码色值扫描、README 三语纯度、Figma Code Connect 覆盖率 + 契约
payload 校验、`figma:diff`、验收证据存活检查、打包校验器的自测。

测试对 sandbox 友好：e2e 不走 `listen()` 真端口，而是通过
`src/test-helpers/in-process-http.ts` 在进程内直接驱动 NestJS HTTP handler，
所以即便 `bind()` 被拒（CI / sandbox 默认）也能完整跑 `npm test`。

## 环境变量

开发时所有变量都可选，服务端会回退到合理默认值。

| 变量                 | 默认值                                        | 说明                                                   |
| -------------------- | --------------------------------------------- | ------------------------------------------------------ |
| `PORT`               | `3200`                                        | NestJS 端口                                            |
| `RENDERER_BASE`      | `http://localhost:5273`                       | 登录后重定向基址                                       |
| `RENDERER_ORIGINS`   | `http://localhost:5273,http://localhost:3000` | CORS 白名单                                            |
| `SESSION_SECRET`     | 开发占位符                                    | Cookie 签名密钥 —— **生产必须设置**                    |
| `SESSION_TTL_MS`     | 30 天                                         | 会话有效期                                             |
| `STORAGE_DIR`        | `.storage`                                    | `state.json` 存放位置                                  |
| `NETEASE_MUSIC_U`    | –                                             | 仅开发：注入网易云 `MUSIC_U` cookie                    |
| `NETEASE_QR_POLL_MS` | `1500`                                        | 扫码轮询间隔                                           |
| `DEEPSEEK_API_KEY`   | –                                             | **运行时由你提供**（自带 Key）—— 服务端从 session 里读 |

---

## 各音源登录方式

- **网易云音乐** —— 点「登录」，用网易云手机 App 扫码确认。服务端直连网易云
  `/api/login/qrcode/*` 端点，成功时从 `Set-Cookie` 捕获 `MUSIC_U`；另有
  「手动粘贴 `MUSIC_U`」兜底入口。cookie 约 30 天有效，接口开始返回 `301`
  时重新扫码即可。
- **QQ 音乐** —— 点「登录」（仅桌面 App）。Maestro 打开内嵌 QQ 音乐登录窗口，
  捕获真实登录 cookie（`qm_keyst` / `qqmusic_key` / `uin`）—— **不走** QQ 互联
  OAuth，无需 AppID/Secret。随后可搜索 + 播放完整曲目（标准 / 320 kbps /
  无损），无损需 QQ 音乐会员。
- **Deezer** —— 免登录。匿名公开编辑精选榜，播放 30 秒预览。
- **Spotify** —— 点「登录」，OAuth PKCE 流。红心读取 + ❤ 写回
  （`PUT /v1/me/tracks`）不需要 Premium；全曲播放也已在 castLabs Electron
  fork 上经 Web Playback SDK 端到端接通（需 Premium）—— 当前**卡在生产
  Widevine license 服务器（HTTP 500）**：fork 的免费构建是 dev VMP 签名，
  Spotify 生产服务器拒收。修复 = **Apple Developer Account（$99/年）+
  castLabs EVS（免费）VMP 签名**，见 [NEXT-ITERATION.md §0](./NEXT-ITERATION.md)。

---

## 生产构建

```bash
npm run build   # tsc server + vite renderer + tsc electron
```

产物：

- `packages/server/dist/` —— 编译后的 NestJS（可独立跑：`node packages/server/dist/main.js` 起 :3200）
- `packages/renderer/dist/` —— Vite 静态包
- `packages/electron/dist/` —— 编译后的 Electron main + preload

### 打 macOS `.dmg`

```bash
# App 图标 + 托盘 glyph（build/icon.icns, build/trayTemplate*.png）。
# 已经 commit 进去了，只在改了 scripts/gen-icons.cjs 时才需要重跑。
cd packages/electron && npm run gen-icons

# 先全量构建，再打包。开发阶段关掉 code sign
# （electron-builder 不然会卡在找 Developer ID 证书上）。
npm run build
cd packages/electron && CSC_IDENTITY_AUTO_DISCOVERY=false npm run pack
# → packages/electron/release/*.dmg
```

打包后的运行方式：

- **Sidecar**：Electron main 把 `resources/server/main.js` 作为 NestJS sidecar
  起子进程，轮询 `:3200/music/deezer/editorials` 直到就绪再开窗。退出时
  （Cmd+Q / 托盘「退出」）kill sidecar。
- **自包含服务端依赖**：`scripts/server-runtime-deps.cjs` 把服务端运行时依赖做
  一次隔离的 production install 装进 `pack-server-deps/`，随包分发——dmg 不
  依赖仓库根目录被提升的 workspace `node_modules`。
- **API 基址**：preload 暴露 `window.electronAPI.apiBase`；renderer 的
  `api.ts` 优先用它，dev 下回退到 `localhost:3200`。
- **extraResources**：`renderer/`、`server/`（编译后的 dist + 运行时依赖）、
  `build/`（图标）都拷进 `.app/Contents/Resources/`。
- **托盘**：菜单栏托盘图标，提供 播放/暂停、上一首/下一首、显示主窗、退出。
  关闭主窗时隐藏到托盘（播放继续）；只有 Cmd+Q 或托盘「退出」才真正退出 App。
- **自动更新**：打包产物经 electron-updater（`updater.ts`）检查更新、后台下载、
  重启安装——发版后不用再手动下 dmg。更新状态在 Settings 里可见
  （`UpdateSection`）。
- **打包验收**：`scripts/verify-pack.sh` 有 ❌ 即失败，并作为 `packaged-app`
  CI workflow 在 macOS 上运行——坏 dmg 到不了 release。

---

## 下一期计划

完整计划与验收标准见 [NEXT-ITERATION.md](./NEXT-ITERATION.md)。概览：

**剩余事项**

1. **Apple Developer + castLabs EVS 签名** —— 唯一硬卡点。解锁 Spotify
   Premium 全曲（当前 Widevine license 500）与 macOS code-sign / notarize。
   属外部付费事项，不是工程问题。
2. **手测验收清单** —— `specs/acceptance-backlog.md` 里按
   `@manual` / `@blocked` / `@deferred` 分类跟踪。
3. **`--text-dim` 拍板 + 视觉回填** —— Figma 0.55（WCAG AA）vs 代码 0.4，
   视觉 token 回填等这个决定（见 NEXT-ITERATION.md）。

**近期已交付**（原在本清单，现已入 master）

- 自动更新 · 全局热键 · 系统媒体控件 / macOS「正在播放」
- 桌面歌词浮窗 · Mini 迷你条 · Lite 视图
- 播放历史 · 搜索历史 · 播放队列面板 · 快捷键速查
- 歌单管理（改名 / 加歌 / 移除 / 播放全部）· 搜索一键加歌 · 导出 `.txt`
  · 粘贴链接导入歌单
- 自然语言歌单（带离线评测门禁）· 专辑搜索/详情 + 专辑 ❤ fan-out
- 首次启动引导 · 加密备份 · Settings 打磨（DeepSeek key 重置、库管理、
  源连接健康、渠道优先级拖拽排序）
- 自包含 dmg（服务端运行时依赖随包）+ `verify-pack` CI 门禁
- 付费内容识别（vipLocked）+ 跨平台 fallback 跳过 vipLocked 候选 ·
  跨脚本元数据合并（搜索侧严口径，见 `docs/cross-script-matching.md`）

---

## 隐私与安全

这是一个**本地优先的个人工具**。平台 cookie（`MUSIC_U`、QQ 登录 cookie、
Spotify refresh token）、会话、你的 DeepSeek API Key、以及统一库，都以**明文**
保存在你自己机器上的 `packages/server/.storage/` 目录里，且**已被 git 忽略**。
备份功能（`backup-crypto`）对导出加密，不会暴露这些明文。没有任何数据会
上传到 Maestro 运营的服务（因为并不存在这样的服务）。请把 `.storage/` 当作
密码文件一样对待。

## 许可证

MIT
