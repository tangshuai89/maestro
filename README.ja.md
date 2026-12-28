# Maestro

[English](./README.md) · [简体中文](./README.zh-CN.md) · **日本語**

> あなたのためのクロスプラットフォーム「音楽脳」。NetEase Cloud Music、
> QQ Music、Spotify、Deezer にログインし、**各プラットフォームでいいね
> （♥）した曲**をすべて集約。大規模言語モデル（**DeepSeek**、あなた
> **自身**の API キーを使用）が次に好きになりそうな曲を提案します。そして
> ♥ を押したら、**権利のあるすべてのプラットフォームに一括で ♥ を付与**。
> 「お住まいの地域では利用できません／権利がありません」で音楽が止まること
> は、もうありません。

**Electron + React + NestJS** によるデスクトップファーストのクライアント。

> **ステータス：ソースから実行する個人用ツール。機能は完成済みで、UI を再設計中
> です。** Maestro は自分がプラットフォームをまたいで音楽を聴くために作ったもの
> で、他のエンジニアが読んだりローカルで動かしたりできるように公開しています。
> パッケージ版の配布はなく、プラットフォーム機能の追加予定もありません。
>
> **既知の制限：** Spotify Premium のフル尺再生は動作しません（Widevine license
> リクエストが HTTP 500 を返します）。修正の予定はありません。
>
> アカウントを接続する前に[個人利用と免責事項](#個人利用と免責事項)をお読み
> ください。

---

## コンセプト

各ストリーミングサービスは、あなたの好みの一部と、世界のカタログの一部しか
持っておらず、そのどちらも完全ではありません。QQ Music で大好きな曲が
NetEase には無い。Spotify のおすすめがあなたの地域では権利を持たない。
Maestro は、この 4 つのプラットフォームを**あなた自身が所有する 1 つの
ライブラリ**として扱います。

```
   ┌── 接続 ────────────────────────────────────────────────┐
   │  NetEase · QQ Music · Spotify · Deezer                  │
   └───────────────┬────────────────────────────────────────┘
                   │  各プラットフォームから「いいね（♥）」曲を取得
                   ▼
   ┌── 集約 ────────────────────────────────────────────────┐
   │  統合・重複排除した「好きな曲」ライブラリを 1 つに      │
   └───────────────┬────────────────────────────────────────┘
                   │  DeepSeek に送信（あなたの API キー）
                   ▼
   ┌── レコメンド ──────────────────────────────────────────┐
   │  LLM が次に好きになりそうな曲を提案                     │
   └───────────────┬────────────────────────────────────────┘
                   │  あなたが ♥ を押す
                   ▼
   ┌── どこでも ♥ ──────────────────────────────────────────┐
   │  権利のあるすべてのプラットフォームに ♥ を付与         │
   └───────────────┬────────────────────────────────────────┘
                   │  再生
                   ▼
   ┌── 行き止まりなし ──────────────────────────────────────┐
   │  全プラットフォームを同時に検索し、実際に権利を持つ    │
   │  ものから再生 → 「利用不可」の断絶が起きない           │
   └────────────────────────────────────────────────────────┘
```

### 設計方針

- **デスクトップクライアント優先。** すべての認証情報と DeepSeek API キーは
  **ローカル**に保存され、Maestro のサーバー（そもそも存在しません）に送信
  されることはありません。
- **集約データはあなたのもの。** 各プラットフォームのいいね曲が、あなただけ
  が持つ単一のライブラリになります。
- **AI キーは持ち込み式。** レコメンドはあなたが用意した DeepSeek キーで実行。
  コストとデータはあなたが管理します。
- **常に著作権を考慮。** ♥ は権利のあるプラットフォームにのみ展開され、再生と
  検索は実際にその曲を提供できるプラットフォームへ自動でフォールバックします。

---

## ステータスと進捗

凡例：✅ 完了 · 🚧 一部／進行中 · 📋 予定 · ⚠️ 制約あり

### プラットフォーム別の機能

| 機能                       |     NetEase      |            QQ Music             |                Spotify                 |         Deezer          |
| -------------------------- | :--------------: | :-----------------------------: | :------------------------------------: | :---------------------: |
| ログイン                   |  ✅ QR スキャン  | ✅ cookie（埋め込みウィンドウ） |             ✅ OAuth PKCE              | ✅ 匿名（ログイン不要） |
| フル尺再生                 |        ✅        |   ✅（標準 / 320 / ロスレス）   | ✅ Premium · 🚧 Free = 30 秒プレビュー | 🚧 30 秒プレビューのみ  |
| ラジオ／レコメンド配信     | ✅ パーソナル FM |     🚧 キーワード擬似ラジオ     |           🚧 短いプレビュー            |     ✅ 編集チャート     |
| 検索                       |        ✅        |               ✅                |              🚧 制限あり               |           ✅            |
| ローカルいいね／興味なし   |        ✅        |               ✅                |                   ✅                   |           ✅            |
| ♥ をプラットフォームへ反映 |        ✅        |               ✅                |                   ✅                   |           ✅            |
| 既存のいいね曲をインポート |        ✅        |               ✅                |                   ✅                   |           ✅            |

### 横断的なプロダクト機能

| 機能                                                                                                                        |                    状態                    |
| --------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------: |
| マルチソースプレーヤー基盤（Electron / React / Nest）                                                                       |                     ✅                     |
| プラットフォーム別ログインとセッション永続化                                                                                |                     ✅                     |
| サーバーサイド音声プロキシ（実 URL は UI に出さない）                                                                       |                     ✅                     |
| **AETHER シアタービュー**（1440×900 ホログラムオービットカバー + 歌詞ストリーム + エナジーコア + ネビュラ背景、Figma 駆動） |                ✅ (PR #56)                 |
| **3 つの再生ビュー**：シアター / Mini プレーヤー / Lite                                                                     |                     ✅                     |
| **デスクトップ歌詞オーバーレイ**                                                                                            |                     ✅                     |
| ライト / ダーク / システムテーマ                                                                                            |                     ✅                     |
| **統合マルチソース検索と再生フォールバック**                                                                                |                     ✅                     |
| **クロスプラットフォーム曲照合**（ISRC + タイトル/アーティスト/尺 あいまい；アーティスト別名は `@maestro/common` 経由）     |                     ✅                     |
| **統合いいね曲ライブラリ**（インポート + 重複排除；バッジ数は共有 normalizer で一致）                                       |                     ✅                     |
| **アルバム検索・詳細 + アルバム ♥ ファンアウト**                                                                            |   ✅（ファンアウト書き込み v1: NetEase）   |
| **DeepSeek BYO キー AI レコメンド**                                                                                         |                     ✅                     |
| **自然言語プレイリスト**（DeepSeek 意図解析 → 検索、CI にオフライン評価ゲート）                                             |                     ✅                     |
| **権利のある全プラットフォームへの ♥ 一括付与**                                                                             |                     ✅                     |
| **プレイリストツール**：管理（改名 / 追加 / 削除 / すべて再生）、検索から追加、`.txt` 書き出し、リンクからインポート        |                     ✅                     |
| **再生キューパネル · 再生履歴 · 検索履歴**                                                                                  |                     ✅                     |
| **グローバルホットキー + システムメディアコントロール**（ヘッドセットキー / macOS「再生中」）                               |                     ✅                     |
| **自動アップデート**（electron-updater；dmg の手動ダウンロード不要に）                                                      |                     ✅                     |
| **暗号化バックアップ**（ライブラリとセッション状態）                                                                        |                     ✅                     |
| **初回起動ガイド**（3 ステップ、スキップ可）+ ショートカット早見パネル                                                      |                     ✅                     |
| **shadcn/ui + Tailwind コンポーネント基盤**（`components/ui/`、`__sandbox/` でスモーク）                                    |                     ✅                     |
| **Spotify アダプター**（OAuth PKCE + 読み取り + ♥ 書き戻し + WPS フル尺 Premium）                                           | ⚠️ dev 完了 · **license 500** が本番を阻害 |
| フロントエンド構成：CSS/tsx 分離 + SCSS 7-1 + 巨石分割                                                                      |                ✅ (PR #13)                 |
| **castLabs Electron fork**（Widevine CDM + dev VMP —— **本番 VMP は EVS 必須**）                                            |       ✅ (PR #39) / v31→v43 (PR #52)       |
| **Figma 駆動デザインパイプライン**（契約書き戻しプラグイン + Code Connect 50/50 ノード + `figma:diff` ゲート）              |                     ✅                     |
| **本番パッケージング**（自己完結 dmg：NestJS サイドカー + サーバーランタイム依存同梱 + `verify-pack` CI ゲート）            |        ✅ · EVS VMP 署名は予定なし         |

**日常利用の機能は揃っています。** プロダクトを定義づける中核機能（統合検索、
照合エンジン、ライブラリ、DeepSeek レコメンド、♥ 一括付与）はエンドツーエンド
で動作し、デスクトップ統合レイヤー（メディアキー、グローバルホットキー、自動
アップデート）も着地しました。Spotify Premium の
フル尺再生は既知の制限で、今後も対応しません。手動確認の項目は
`specs/acceptance-backlog.md` で追跡しています。

---

## アーキテクチャ

```
┌──────────────────────────────────────────────────────────────┐
│  レンダラー (React + Vite、:5273 優先；占有時は空きポートに   │
│  フォールバックし packages/renderer/.dev-port に実ポートを公開)│
│   - Vite-dev が /api/*, /music/*, /auth/*, /reco/* を :3200  │
│     にプロキシ                                                │
│   - <audio> src = /music/stream/{provider}/{id}              │
│   - ジャケット配色抽出、テーマ、ソース切替                    │
│                                                               │
│   src/                                                        │
│     App.tsx        シンな合成レイヤー                          │
│     hooks/         集中フック —— usePlayer がオーディオコア   │
│                    （+ auth · lyrics · reco · playlist ·      │
│                    volume · theme · cover-art · media-        │
│                    session · desktop-lyrics · app-update ·    │
│                    spotify-wps · deezer-editorials）          │
│     components/    common / layout / mini / modals /          │
│                    onboarding / search / settings /           │
│                    source-select / ui (shadcn) / views        │
│     lib/           format · storage · coverColor · 歌詞/いいね│
│                    キャッシュ · spotify-wps · backup-crypto   │
│     styles/        SCSS 7-1 partials + Tailwind ユーティリティ│
│                    —— main.scss 単一エントリ                  │
└───────────────────────────────┬──────────────────────────────┘
                                │ HTTP（cookie セッション）
┌───────────────────────────────▼──────────────────────────────┐
│  NestJS サーバー (:3200)                                      │
│   common/   ConfigService · StorageService · SessionService  │
│   auth/     QQ cookie · NetEase QR · Spotify OAuth-PKCE       │
│   music/    プロバイダー別ストラテジー + 音声プロキシ         │
│             + カバープロキシ                                  │
│   library/  インポート + 統合ライブラリ（読み / 書き）         │
│   match/    クロスプラットフォーム曲解析（ISRC + あいまい）   │
│   reco/     DeepSeek BYO キー レコメンド + NL プレイリスト    │
│             意図検索                                          │
│   like/     ♥ ファンアウト                                    │
│                                                               │
│   全プロバイダーが共通の MusicProvider インターフェースを実装  │
│   （common/provider.ts）、music/<name>.provider.ts に配置    │
└───────────────────────────────┬──────────────────────────────┘
                                │ HTTPS（各プラットフォーム認証情報付き）
       ┌──────────────┬─────────┴──────────┬──────────────┐
       ▼              ▼                     ▼              ▼
  music.163.com   y.qq.com            Spotify Web API  api.deezer.com
  （weapi AES/RSA） （検索 + GetVkey）  （OAuth PKCE）   （公開 API）
```

**Electron メインプロセス**はさらに、埋め込みログインウィンドウ（実際の
Chromium セッションで QQ Music のログイン cookie を取得；NetEase ログイン
—— NetEase のリスク制御がサーバーサイド QR ポーリングを拒否するため）、
パッケージビルドのサイドカー管理、**デスクトップ歌詞オーバーレイウィンドウ**
（`desktop-lyrics/`）、**グローバルホットキー**（`global-shortcuts.ts`、
メディアキー以外のみ登録）、**システムメディアコントロール / macOS
「再生中」**（Media Session API 経由）、そして**自動アップデート**
（`updater.ts`、electron-updater）をホストします。セッションといいね／
興味なしの状態は `packages/server/.storage/state.json`（git 管理外）に
永続化されます。

---

## プロジェクト構成

```
packages/
  electron/   Electron メインプロセス
              src/main.ts · preload.ts
              updater.ts           自動アップデート（electron-updater）
              global-shortcuts.ts  グローバルホットキー（メディアキー以外）
              desktop-lyrics/      デスクトップ歌詞オーバーレイ
              auth/                埋め込みログインウィンドウ（QQ cookie / NetEase）
              dev-port.ts          vite が公開する dev ポートを読む
              + castLabs Electron fork が Widevine CDM + VMP 署名を担当
  renderer/   React フロントエンド
              src/
                App.tsx                  合成レイヤー（<TheaterView/> をマウント）
                main.tsx                 エントリ
                api.ts                   データ層
                hooks/                   usePlayer（オーディオコア）· useSpotifyWpsPlayer
                                         （castLabs fork 経由の Premium フル尺）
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
                  mini/          MiniPlayer      ← Apple Music 風ミニバー
                  modals/        NLPlaylistModal · PlaylistManagerModal
                                 · AddToPlaylistDialog · QueuePanel
                                 · RecentlyPlayedModal · LikedLibraryModal
                                 · RecoKeyModal · NeteaseCookieModal · SettingsModal
                  onboarding/    FirstRunGuide   ← 3 ステップ、スキップ可
                  search/        SearchPanel · AlbumResults · SourceChip
                                 · providerLogos
                  settings/      AccountsList · ChannelPriorityList
                                 · LibraryManager · SourceHealthSection
                                 · UpdateSection
                  source-select/ SourceSelect
                  ui/            shadcn/ui プリミティブ（Button · Dialog · Input
                                 · Textarea · Tooltip）、__sandbox/ でスモーク
                  views/         TheaterView（AETHER 主画面）· LiteView
                lib/         format · storage · coverColor · 歌詞/いいねキャッシュ
                             · spotify-wps · backup-crypto · debug (wpsLog/Error)
                styles/      main.scss + SCSS 7-1 partials + Tailwind ユーティリティ
  server/     NestJS バックエンド
              src/
                common/   config · storage · session · provider レジストリ
                          · timeout（withTimeout、5s 単一プラットフォーム）
                          · lyrics · normalizer（fuzzyKey / stripFeatTags /
                            cjkUnify、renderer groupLibraryItems と共有）
                auth/     auth コントローラ + QQ / NetEase / Spotify ストラテジー
                music/    music コントローラ + 4 プロバイダー + 音声/カバー プロキシ
                          + netease-crypto（weapi AES/RSA）+ キュレーション別名表
                          + library-import + lyrics aggregate + WPS source picker
                library/  いいねインポート + 統合ライブラリ（読み / 書き）
                match/    クロスプラットフォーム曲解析（ISRC + あいまい）
                reco/     DeepSeek レコメンドエンジン + NL プレイリスト検索
                like/     ♥ ファンアウト
  common/     @maestro/common —— 跨パッケージ型 / normalizer / artistAlias / インターフェース
specs/        機能ごとに 1 ディレクトリ（50+：nl-playlist · desktop-lyrics
              · auto-update · shadcn-migration · packaging · d1–d11 デザイン
              シリーズ · ……）、それぞれに spec.md（+ tasks.md）
tests/        e2e + ビジュアルリグレッション（Playwright）スイート

# ツールとデザインパイプライン
.nvmrc             Node 24（CI も同じバージョン）
.mcp.json          figma-remote MCP（AI が Figma を読み / 書き）
components.json    shadcn/ui 設定
figma-code-connect.json  Code Connect マッピング（スナップショット 50 ノードを全網羅、CI ゲート）
.claude/ · .codex/ · .opencode/  各種 agent 設定（Claude Code / Codex / OpenCode）
.superdesign/      デザインブリーフ + デザイン稿（A/B ドラフト HTML + PNG）— AETHER ビジュアルソース
docs/              長文ドキュメント：aether-theater-v4-spec · figma-driven-frontend
                   · d-series-status · visual-regression · cross-script-matching ……
                   （一回限りの監査・スナップショットは docs/_archive/ へ）
scripts/           test.sh · lint.sh · figma-aether-v4-* ビルドスクリプト
                   · figma-collect-plugin/ + figma-write-plugin/（Figma デスクトップ
                   プラグイン）· figma-snapshot-receiver.mjs · figma-diff.mjs
                   · check-*.mjs 各種リポジトリゲート · server-runtime-deps.cjs（パッケージング）
CHANGELOG.md       変更記録（Keep a Changelog）
CLAUDE.md          AI エージェントの single source of truth（AGENTS.md がここを指す）

.env.example       開発環境変数（すべて任意、妥当なデフォルトあり）
```

---

## セットアップ

```bash
# Node 24 が必要（.nvmrc 参照 —— CI も同じバージョン）。npm workspaces を使用。
npm install

cp .env.example .env    # 任意 —— 各変数に妥当な開発デフォルトあり
```

## 開発

```bash
npm run dev
# 並行実行：
#   nest start --watch   → サーバー :3200
#   vite                 → レンダラー :5273（占有時は空きポートへ）
#   electron             → 3 秒後にウィンドウを開く
```

Vite 開発サーバーは `/api/*`（`/api` プレフィックスを除去）、`/music/*`、
`/auth/*`、`/reco/*` を `:3200` の NestJS にプロキシします。そのため開発時は
アプリ全体が同一オリジンとなり、1 つのセッション cookie を共有します。

`:5273` が占有されている場合、Vite は空きポートにフォールバックし、実際の
ポートを `packages/renderer/.dev-port` に書き込みます。Electron は自分で
探らずこのファイルを読みます（単一の情報源：
`packages/renderer/scripts/dev-port.mjs`）。

## テスト

```bash
npm test                # 全実行（packages/*/src/**/*.test.ts を自動検出）
npm run typecheck       # 全 workspaces の tsc --noEmit
npm run lint            # ESLint（renderer / server / common）
npm test -- --watch     # ファイル変更で自動再実行
npm test -- --ci        # 最初の失敗で終了（CI モード）
npm run test:coverage   # 行カバレッジゲート（≥60%）
npm run test:ci         # CI が実行する全内容：スイート + すべてのリポジトリゲート
```

カバレッジは workspace ごとに収集され —— server / common は c8、renderer は
`@vitest/coverage-v8`（ソースマップで行を正規化）—— 最後に 1 つの lcov
レポートへマージされます。テストスイート以外に、`test:ci` はリポジトリの
各ゲートも実行します：トークン drift、ハードコード色スキャン、README 三言語
ピュリティ、Figma Code Connect カバレッジ + 契約ペイロード検査、
`figma:diff`、受け入れ証拠の生存チェック、パック検証器のセルフテスト。

テストはサンドボックス対応：e2e は `listen()` で本ポートを取らず、
`src/test-helpers/in-process-http.ts` 経由で NestJS HTTP ハンドラを直接駆動
します。`bind()` が拒否される環境（CI / デフォルト sandbox）でも
`npm test` が完走できます。

## 環境変数

開発時はすべて任意で、サーバーは妥当なデフォルトにフォールバックします。

| 変数                 | デフォルト                                    | 備考                                                                   |
| -------------------- | --------------------------------------------- | ---------------------------------------------------------------------- |
| `PORT`               | `3200`                                        | NestJS ポート                                                          |
| `RENDERER_BASE`      | `http://localhost:5273`                       | ログイン後のリダイレクト基点                                           |
| `RENDERER_ORIGINS`   | `http://localhost:5273,http://localhost:3000` | CORS 許可リスト                                                        |
| `SESSION_SECRET`     | 開発用プレースホルダ                          | Cookie 署名鍵 —— **本番では設定必須**                                  |
| `SESSION_TTL_MS`     | 30 日                                         | セッション有効期間                                                     |
| `STORAGE_DIR`        | `.storage`                                    | `state.json` の保存先                                                  |
| `NETEASE_MUSIC_U`    | –                                             | 開発専用：NetEase `MUSIC_U` cookie を注入                              |
| `NETEASE_QR_POLL_MS` | `1500`                                        | QR ポーリング間隔                                                      |
| `DEEPSEEK_API_KEY`   | –                                             | **実行時にあなたが提供**（BYO キー）—— サーバーは session から読み取る |

---

## 各ソースへのログイン

- **NetEase Cloud Music** —— 「登录」をクリックし、NetEase のスマホアプリで
  QR コードをスキャンして確認。サーバーが NetEase の `/api/login/qrcode/*`
  エンドポイントを直接叩き、成功時に `Set-Cookie` から `MUSIC_U` を取得します。
  「`MUSIC_U` を手動貼り付け」のフォールバックもあり。cookie は約 30 日有効で、
  `301` が返り始めたら再スキャンしてください。
- **QQ Music** —— 「登录」をクリック（デスクトップアプリのみ）。Maestro が
  埋め込みの QQ Music ログインウィンドウを開き、実際のログイン cookie
  （`qm_keyst` / `qqmusic_key` / `uin`）を取得します。QQ Connect OAuth は
  **不使用**、AppID/シークレット不要。以降、検索とフル尺再生（標準 / 320 kbps
  / ロスレス）が可能。ロスレスには QQ Music の会員が必要です。
- **Deezer** —— ログイン不要。匿名の公開編集チャートで 30 秒プレビューを再生。
- **Spotify** —— 「登录」をクリック、OAuth PKCE フロー。いいね読み取り +
  ♥ 書き戻し（`PUT /v1/me/tracks`）は Premium 不要。フル尺再生も castLabs
  Electron fork 上の Web Playback SDK でエンドツーエンド接続済み（Premium
  必須）ですが、**現在は動作しません**：fork の無料ビルドは dev VMP 署名で、
  Spotify の本番 license サーバーが拒否します（HTTP 500）。Spotify を接続する
  前に[個人利用と免責事項](#個人利用と免責事項)をお読みください。

---

## 本番ビルド

```bash
npm run build   # tsc server + vite renderer + tsc electron
```

成果物：

- `packages/server/dist/` —— コンパイル済み NestJS（単体実行可：`node packages/server/dist/main.js` で :3200 を起動）
- `packages/renderer/dist/` —— Vite の静的バンドル
- `packages/electron/dist/` —— コンパイル済み Electron main + preload

### macOS `.dmg` パッケージング

```bash
# アプリアイコン + トレイ glyph（build/icon.icns, build/trayTemplate*.png）。
# 既にコミット済み。scripts/gen-icons.cjs を変更したときだけ再実行。
cd packages/electron && npm run gen-icons

# まず全部ビルド、それからパッケージ。dev 中はコード署名を無効化
# （electron-builder は Developer ID 証明書を探してストールするため）。
npm run build
cd packages/electron && CSC_IDENTITY_AUTO_DISCOVERY=false npm run pack
# → packages/electron/release/*.dmg
```

パッケージ後の動作：

- **サイドカー**：Electron main が `resources/server/main.js` を NestJS サイド
  カーとして子プロセス起動し、`:3200/music/deezer/editorials` を準備完了まで
  ポーリングしてからウィンドウを開きます。終了時（Cmd+Q / トレイ「退出」）に
  サイドカーを kill します。
- **自己完結サーバー依存**：`scripts/server-runtime-deps.cjs` がサーバーの
  ランタイム依存を隔離された production install として `pack-server-deps/` に
  組み立て、アプリに同梱します —— dmg はワークスペースで巻き上げられた
  リポジトリルートの `node_modules` に依存しません。
- **API ベース**：preload が `window.electronAPI.apiBase` を公開し、renderer
  の `api.ts` が dev の `localhost:3200` フォールバックより優先します。
- **extraResources**：`renderer/`、`server/`（コンパイル済み dist + ランタイム
  依存）、`build/`（アイコン）を `.app/Contents/Resources/` にコピー。
- **トレイ**：メニューバーのトレイアイコンに 再生/一時停止、前/次の曲、
  ウィンドウ表示、終了。メインウィンドウを閉じるとトレイに隠れる（再生は続く）。
  App を終了するには Cmd+Q またはトレイの「退出」項目を使う必要があります。
- **自動アップデート**：パッケージ版は electron-updater（`updater.ts`）で更新を
  確認し、バックグラウンドでダウンロード、再起動でインストールします ——
  リリース後に dmg を手動で落とす必要はもうありません。更新の状態は
  Settings（`UpdateSection`）に表示されます。
- **パッケージ検証**：`scripts/verify-pack.sh` は ❌ があれば失敗し、
  `packaged-app` CI ワークフローとして macOS 上で実行されます —— 壊れた
  dmg がリリースに届くことはありません。

---

## 次のイテレーション

完全な計画と受入基準は [NEXT-ITERATION.md](./NEXT-ITERATION.md) を参照。
概観：

**残りの項目**

1. **UI の再設計** —— 進行中。再生・照合・レコメンドのロジックは残します。
2. **手動受け入れバックログ** —— `specs/acceptance-backlog.md` で
   `@manual` / `@blocked` / `@deferred` に分類して追跡。

**予定なし**

- Spotify Premium のフル尺再生と、それに必要な署名作業
- 新しいプラットフォーム、特定プラットフォーム向けの新機能

**最近出荷済み**（かつてこのリストにあり、現在は master にマージ済み）

- 自動アップデート · グローバルホットキー · システムメディアコントロール /
  macOS「再生中」
- デスクトップ歌詞オーバーレイ · Mini プレーヤー · Lite ビュー
- 再生履歴 · 検索履歴 · 再生キューパネル · ショートカット早見
- プレイリスト管理（改名 / 追加 / 削除 / すべて再生）· 検索から追加 ·
  `.txt` 書き出し · リンクからプレイリストをインポート
- 自然言語プレイリスト（オフライン評価ゲート付き）· アルバム検索/詳細 +
  アルバム ♥ ファンアウト
- 初回起動ガイド · 暗号化バックアップ · Settings の仕上げ（DeepSeek キー
  リセット、ライブラリ管理、ソース接続ヘルス、チャンネル優先度ドラッグ
  並び替え）
- 自己完結 dmg（サーバーランタイム依存同梱）+ `verify-pack` CI ゲート
- 有料コンテンツ識別（vipLocked）+ vipLocked 候補をスキップする
  クロスプラットフォーム fallback · 異文字メタデータ統合（検索側は厳格
  ポリシー、`docs/cross-script-matching.md` 参照）

---

## 個人利用と免責事項

Maestro は、自分のマシンと自分のアカウントで、個人が非商用で使うことを想定して
います。各サービスの規約と現地の法律は、利用者自身の責任で守ってください。

- **提携関係なし。** 独立したプロジェクトであり、NetEase Cloud Music、QQ Music、
  Spotify、Deezer、DeepSeek と提携しておらず、承認も受けていません。名称、ロゴ、
  コンテンツは各所有者に帰属します。
- **非公式インターフェース。** NetEase Cloud Music と QQ Music には、非公開の Web
  インターフェースでアクセスします。いつでも動かなくなる可能性があり、利用が規約
  違反になったり、アカウントに影響が出たりするおそれがあります。
- **Spotify。** 自分で登録した client ID を設定するまで無効です。Spotify の
  [Developer Policy](https://developer.spotify.com/policy)（2027 年 1 月 7 日発効版）
  は、他サービスのストリームやコンテンツとの統合も、Spotify コンテンツを AI
  モデルに取り込むことも認めていません。Maestro の統合ライブラリ、クロスプラット
  フォーム再生、DeepSeek レコメンドは、その両方に該当します。ポリシーを守る場合は
  Spotify を接続しないでください。
- **無保証。** 本ソフトウェアは現状のまま提供されます。

---

## プライバシーとセキュリティ

これは**ローカルファーストの個人用ツール**です。プラットフォームの cookie
（`MUSIC_U`、QQ ログイン cookie、Spotify リフレッシュトークン）、セッション、
DeepSeek API キー、統合ライブラリは、あなた自身のマシン上の
`packages/server/.storage/` に**平文**で保存され、**git 管理外**です。
バックアップ機能（`backup-crypto`）はエクスポートを暗号化するため、この
平文が外に出ることはありません。Maestro が運営するサービス（存在しません）
へアップロードされるものは一切ありません。`.storage/` はパスワードファイルと
同様に扱ってください。

## ライセンス

[MIT](./LICENSE)。対象は本リポジトリ自身のコードのみで、各サービスのコンテンツ、
名称、ロゴは含みません。移植したコードは
[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) に記載しています。
