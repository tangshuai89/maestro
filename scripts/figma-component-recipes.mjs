// ─────────────────────────────────────────────────────────────
// AETHER 组件 → Figma 节点回填：**配方表**（机器可读）
//
// 解决的问题：设计稿里 35 个组件（+ 15 屏）都齐了，但**代码里还有 24 个组件
// 在设计稿上没有任何节点**（specs/figma-diff 的「乙层」）。回填它们需要两样东西：
//
//   ① **怎么把这个组件打开**（触发路径）—— 大部分 modal 不是路由可达的，
//      是"点某个按钮才出现" ⇒ 没有配方就只能靠人肉在 Figma 里对着描述脑补。
//   ② **打开时它长什么样**（视觉规格）—— 由 scripts/figma-component-capture.mjs
//      真跑一遍 Playwright 截出来 + 从**活着的 DOM** 读 computed style 取精确数值。
//
// ⚠️ **这份表是「怎么打开」的唯一事实源**：capture 脚本照它跑，
//    以后要补组件就往这里加一条，不要把路径散落到脚本里。
//
// ── 数据来源（都是 2026-10-30 实测的，不是猜的）────────────────
//
//   Titlebar（components/layout/Titlebar.tsx）
//     .search-btn    → onOpenSearch      → App.tsx:681 打开 SearchPanel
//     .queue-btn     → onOpenQueue       → App.tsx:749 打开 QueuePanel
//                      ⚠️ queueCount===0 时**按钮 disabled** ⇒ 队列面板必须先播一首歌
//     .shortcut-btn  → onOpenShortcuts   → App.tsx:764 打开 ShortcutModal
//     .recent-btn    → onOpenRecent      → App.tsx:731 打开 RecentlyPlayedModal
//
//   SearchPanel（components/search/SearchPanel.tsx）
//     .sp-search-input           → 搜索输入框
//     .sp-item .sp-row           → 结果行（点行 = 播放；App.tsx:689 会关掉搜索面板）
//     .sp-add-btn                → 「加入歌单」→ SearchPanel.tsx:784 打开 AddToPlaylistDialog
//     .sp-nl-entry（第一个）      → onOpenNL    → App.tsx:772 打开 NLPlaylistModal
//     .sp-nl-entry（第二个）      → onOpenRemote→ App.tsx:791 打开 RemotePlaylistModal
//
//   NLPlaylistModal（components/modals/NLPlaylistModal.tsx）
//     歌单管理入口 → NLPlaylistModal.tsx:399 打开 PlaylistManagerModal
//
//   7 个 modal **全部**用 shadcn `ui/Dialog`（Radix）⇒ 一律渲染成
//   `[role="dialog"]`（portal 里）⇒ `ready` 统一用它。
//
// ── 关于「数据」────────────────────────────────────────────
//
//   每个 recipe 可以带 `fixtures`：URL 子串 → 响应体。用来把组件从
//   「空态」推到「有内容的态」—— 空态的规格（框有多大、字多少）不是
//   真实使用时的规格。
//
//   ⚠️ 但**有些状态机器造不出来**（要真实 DeepSeek key / 真实登录态）。
//   那些 recipe 的 `note` 里写明了「截到的是哪个态」，别把空态当设计稿。
// ─────────────────────────────────────────────────────────────

/** 一条假搜索结果（形状对齐 api.ts 的 UnifiedSearchItem / UnifiedSourceInfo）。 */
const FIXTURE_TRACK = {
  id: 'fixture-track-1',
  title: '示例曲目',
  artist: '示例歌手',
  album: '示例专辑',
  duration: 215,
  coverUrl: '',
  likedPlatforms: [],
  sources: [
    {
      platform: 'deezer',
      trackId: 'dz-fixture-1',
      hasCopyright: true,
      url: '',
      duration: 215,
    },
  ],
  bestSource: 'deezer',
  versions: [
    {
      id: 'fixture-track-1-v1',
      duration: 215,
      title: '示例曲目',
      artist: '示例歌手',
      album: '示例专辑',
      coverUrl: '',
      bestSource: 'deezer',
      sources: [
        {
          platform: 'deezer',
          trackId: 'dz-fixture-1',
          hasCopyright: true,
          url: '',
          duration: 215,
        },
      ],
    },
  ],
};

/**
 * 一条假播放历史（形状对齐 packages/common/src/playHistory.ts）。
 *
 * ⚠️ `playedAt` 用**相对当下**的时间戳：界面把它渲染成相对时间
 *    （RecentlyPlayedModal.tsx:53 `relativeTime`），写死一个固定 epoch
 *    会截出「10 个月前」这种一眼假的态。
 *
 * ⚠️ **为什么挑「小时桶」**：`relativeTime` 的分桶是
 *    `刚刚(<1min) / N 分钟前(1-60min) / N 小时前(1-24h) / N 天前(1-30d)`。
 *    「分钟」桶只有 1 分钟宽 ⇒ 跨分钟边界重跑就不一样；
 *    「小时」桶有 **1 小时**宽 ⇒ 产物在 1 小时内重跑字节一致。
 *    ⇒ 用小时桶（两个条目都落在小时桶里）。
 */
const NOW = Date.now();
const HOUR = 3_600_000;
const FIXTURE_HISTORY = {
  entries: [
    {
      id: 'deezer:dz-fixture-1',
      platform: 'deezer',
      trackId: 'dz-fixture-1',
      title: '示例曲目',
      artist: '示例歌手',
      album: '示例专辑',
      duration: 215,
      playedAt: NOW - 2 * HOUR,
    },
    {
      id: 'deezer:dz-fixture-2',
      platform: 'deezer',
      trackId: 'dz-fixture-2',
      title: '另一首示例',
      artist: '另一位歌手',
      album: '另一张专辑',
      duration: 189,
      playedAt: NOW - 5 * HOUR,
    },
  ],
};

/**
 * 假歌单列表。
 *
 * ⚠️ **必须是裸数组**：`api.ts:386` 的 `listPlaylists(): Promise<Playlist[]>` 直接
 *    `json<Playlist[]>` ⇒ 服务端 `nl-playlist.controller.ts:114` 返回的就是
 *    **裸 `Playlist[]`**，不是 `{items:[...]}`。
 *    （第一次写成了 `{items:[...]}` ⇒ 歌单列表整个渲染不出来 ⇒
 *      「管理」按钮不存在 ⇒ PlaylistManagerModal 打不开、AddToPlaylistDialog 也空。
 *      ⇒ 形状错了，截出来的"规格"是假的 —— 这就是为什么 fixture 必须对着源码写。）
 */
const FIXTURE_PLAYLISTS = [
  {
    id: 'pl-fixture-1',
    name: '深夜通勤',
    tracks: [FIXTURE_TRACK],
    source: 'nl',
    prompt: '适合凌晨散步的歌',
    createdAt: 1767225600000,
    updatedAt: 1767225600000,
  },
  {
    id: 'pl-fixture-2',
    name: '清醒一下',
    tracks: [],
    source: 'manual',
    createdAt: 1767139200000,
    updatedAt: 1767139200000,
  },
];

/** 假搜索响应（形状对齐 api.ts 的 UnifiedSearchResult）。 */
const FIXTURE_SEARCH = {
  q: '示例',
  total: 1,
  page: 1,
  pageSize: 20,
  items: [FIXTURE_TRACK],
};

// ─────────────────────────────────────────────────────────────
// 配方表
//
// step 的 kind：
//   { click }             点一下（元素必须可见可点）
//   { fill, text }        填输入框
//   { waitFor }           等元素可见
//   { waitMs }            干等（给动效/网络一点时间）
//
// ready：截图前必须出现的选择器（默认 `[role="dialog"]`）
// clip ：截哪个 —— 'dialog' = 弹窗本体（默认）；'page' = 整个视口
// ─────────────────────────────────────────────────────────────
export const RECIPES = [
  {
    id: 'shortcut-modal',
    figmaName: 'Modal/Shortcut',
    reactPath: 'packages/renderer/src/components/modals/ShortcutModal.tsx',
    title: '快捷键速查',
    shell: 'shadcn Dialog（Radix）',
    steps: [{ click: '.shortcut-btn' }],
    fixtures: {},
    note: '**静态内容**，无数据依赖 ⇒ 规格最可信，可直接当基准。',
  },
  {
    id: 'recently-played-modal',
    figmaName: 'Modal/RecentlyPlayed',
    reactPath: 'packages/renderer/src/components/modals/RecentlyPlayedModal.tsx',
    title: '最近播放',
    shell: 'shadcn Dialog（Radix）',
    steps: [{ click: '.recent-btn' }],
    fixtures: { '/music/history': FIXTURE_HISTORY },
    note: '数据来自 `GET /music/history` ⇒ `{ entries: [...] }`（**不是裸数组**）。',
  },
  {
    id: 'queue-panel',
    figmaName: 'Modal/QueuePanel',
    reactPath: 'packages/renderer/src/components/modals/QueuePanel.tsx',
    title: '播放队列',
    shell: 'shadcn Dialog（Radix）',
    steps: [
      { click: '.search-btn' },
      { waitFor: '.sp-search-input' },
      { fill: '.sp-search-input', text: '示例' },
      { waitFor: '.sp-item .sp-row' },
      { click: '.sp-item .sp-row' },
      { waitMs: 600 },
      { click: '.queue-btn' },
    ],
    fixtures: { '/music/search': FIXTURE_SEARCH },
    note: '⚠️ `.queue-btn` 在 `queueCount===0` 时是 **disabled** ⇒ 必须先播一首歌把队列填上。',
  },
  {
    id: 'nl-playlist-modal',
    figmaName: 'Modal/NLPlaylist',
    reactPath: 'packages/renderer/src/components/modals/NLPlaylistModal.tsx',
    title: '自然语言歌单',
    shell: 'shadcn Dialog（Radix）',
    steps: [
      { click: '.search-btn' },
      { waitFor: '.sp-nl-entry' },
      { click: '.sp-nl-entry >> nth=0' },
    ],
    fixtures: {},
    note: '⚠️ 截到的是**空态（还没发请求）**：真正跑 DeepSeek 需要用户自己的 key ⇒ 生成态机器造不出来。',
  },
  {
    id: 'remote-playlist-modal',
    figmaName: 'Modal/RemotePlaylist',
    reactPath: 'packages/renderer/src/components/modals/RemotePlaylistModal.tsx',
    title: '远端歌单导入',
    shell: 'shadcn Dialog（Radix）',
    steps: [
      { click: '.search-btn' },
      { waitFor: '.sp-nl-entry' },
      { click: '.sp-nl-entry >> nth=1' },
    ],
    fixtures: {},
    note: '⚠️ 截到的是**空态（还没填链接）**。',
  },
  {
    id: 'playlist-manager-modal',
    figmaName: 'Modal/PlaylistManager',
    reactPath: 'packages/renderer/src/components/modals/PlaylistManagerModal.tsx',
    title: '歌单管理',
    shell: 'shadcn Dialog（Radix）',
    steps: [
      { click: '.search-btn' },
      { waitFor: '.sp-nl-entry' },
      { click: '.sp-nl-entry >> nth=0' },
      { waitFor: '[role="dialog"]' },
      // NL 弹窗里每个歌单行尾的「管理」按钮（NLPlaylistModal.tsx:328）
      // ⚠️ 文案就是「管理」两个字，**不是**「歌单管理」。
      //    用 :text-is 精确匹配 —— 用 text= 会把「管理」当子串乱命中。
      { click: 'button:text-is("管理")' },
    ],
    fixtures: { '/library/playlists': FIXTURE_PLAYLISTS },
    note: '⚠️ 这是**叠在 NL 弹窗之上的第二层弹窗** ⇒ 截图时底下那层还在（Z 序要对）。「我的歌单」区块只在 `pl.playlists.length > 0` 时渲染 ⇒ fixture 必须非空。',
  },
  {
    id: 'add-to-playlist-dialog',
    figmaName: 'Modal/AddToPlaylist',
    reactPath: 'packages/renderer/src/components/modals/AddToPlaylistDialog.tsx',
    title: '加入歌单',
    shell: 'shadcn Dialog（Radix）',
    steps: [
      { click: '.search-btn' },
      { waitFor: '.sp-search-input' },
      { fill: '.sp-search-input', text: '示例' },
      { waitFor: '.sp-item .sp-add-btn' },
      { click: '.sp-item .sp-add-btn' },
    ],
    fixtures: {
      '/music/search': FIXTURE_SEARCH,
      '/library/playlists': FIXTURE_PLAYLISTS,
    },
    note: '歌单列表来自 server `/library/playlists`（**无 `/music` 前缀**，见 api.ts:465 注释）。',
  },
];

/** 按 id 取配方。 */
export function getRecipe(id) {
  return RECIPES.find((r) => r.id === id) ?? null;
}
