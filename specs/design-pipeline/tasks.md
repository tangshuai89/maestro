# 设计溯源流水线（Editorial）— 实施计划 · Plan 1：设计源与离线令牌管道

> 历史计划。视觉后来换成封面故事，下面的 Editorial 内容和文件清单已经作废，现状看 `spec.md` 和本文末尾的执行记录。

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 Editorial 规范落成 `design/` 设计源 → 生成物（`tokens.css` / `tailwind.tokens.cjs` / `component-props.ts` / `trace.json`）→ 两条门禁（`design:check` / `design:hardcoded`）并接进 CI。

**Architecture:** `design/tokens.json`、`components.json`、`screens.json` 是唯一源；纯函数库 `scripts/lib/design-tokens.mjs`（命名映射 + 渲染）、`scripts/lib/design-registry.mjs`（读入 + 校验 + trace）、`scripts/lib/design-check.mjs`、`scripts/lib/design-hardcoded.mjs` 被 CLI 与测试共用；CLI 写 `design/generated/*` 或做门禁；`design/DESIGN.md` 里的 `--var` / token / `comp:` 引用由 `design:check` 校验存在。

**Tech Stack:** Node 20 ESM（`.mjs`）+ 内置 `node:test`；零第三方依赖。

## Global Constraints

- 设计源唯一：数值只出现在 `design/tokens.json`；`design/generated/*` 由脚本产出、**不手改**。
- 命名映射只有一份实现 `scripts/lib/design-tokens.mjs`，生成器与检查器共用（spec §2.1）。
- 本计划**不修改渲染层业务代码**（`packages/renderer/src/**` 不动）；渲染层接入归 Plan 3。
- 脚本一律 ESM `.mjs`；测试用 `node --test scripts/<name>.test.mjs`。
- 不调用 `figma-remote`；Figma 写入只在 Figma 桌面端本地插件（归 Plan 2）。
- 不 commit / push：按仓库规则要用户明确说；每个 Task 末的检查点只报告 `git status -s`。
- 注释与输出用中文（与仓库现有脚本一致）。

## 范围（Plan 1 / 3）

| 计划                 | 内容                                                                                            | 对应 spec                          |
| -------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------- |
| **Plan 1（本文件）** | 设计源包 + 令牌/注册表生成 + `design:check` / `design:hardcoded` + CI 接线                      | §2、§4 生成层、§5 前两条           |
| Plan 2（后续）       | Figma 生成插件（四页）+ `figma-state.json` 回读 + `design:figma-drift`                          | §3、§5 第三条                      |
| Plan 3（后续）       | 渲染层按屏重写（player → search → liked → states）+ `design:visual` + 旧 AETHER 门禁摘除 + 清理 | §4 代码侧、§5 第四条、§6 第 3–5 步 |

---

## File Structure

| 文件                                | 动作         | 职责                                                                   |
| ----------------------------------- | ------------ | ---------------------------------------------------------------------- |
| `design/tokens.json`                | 新建         | 令牌（颜色亮/暗、4 组字体栈、9 级字阶、间距、圆角）                    |
| `design/components.json`            | 新建         | 12 个组件：ID / 变体轴 / code / Figma 组件集名                         |
| `design/screens.json`               | 新建         | 6 屏：稿图 / 主题 / Figma 帧名                                         |
| `design/rewrite-allowlist.json`     | 新建         | 重写期 code 缺失白名单 `{ max, ids }`                                  |
| `design/hardcoded-allowlist.json`   | 新建         | 旧代码硬编码颜色白名单 `{ legacy: [...] }`                             |
| `design/DESIGN.md`                  | 复制并改抬头 | 人读规范；`--var` / token / `comp:` 引用受校验                         |
| `design/screens/*.png`              | 复制         | 12 张稿图（1440 / 1280）                                               |
| `design/mock/*`                     | 复制         | HTML/CSS 参考原型（不参与生成与校验）                                  |
| `scripts/lib/design-tokens.mjs`     | 新建         | 映射函数 + CSS / Tailwind / TS 渲染                                    |
| `scripts/lib/design-registry.mjs`   | 新建         | 读入 / 校验 / buildTrace / generateAll / codePathOf / compactFrameName |
| `scripts/lib/design-check.mjs`      | 新建         | `runAllChecks({ repoRoot })` 组合校验                                  |
| `scripts/lib/design-hardcoded.mjs`  | 新建         | `stripComments` / `scanText` / `isAllowlisted`                         |
| `scripts/design-build-css.mjs`      | 新建         | CLI：写 `design/generated/` 四个文件                                   |
| `scripts/design-check.mjs`          | 新建         | 门禁 CLI                                                               |
| `scripts/design-hardcoded.mjs`      | 新建         | 门禁 CLI                                                               |
| `scripts/design-tokens.test.mjs`    | 新建         | Task 2 测试                                                            |
| `scripts/design-registry.test.mjs`  | 新建         | Task 3 测试                                                            |
| `scripts/design-check.test.mjs`     | 新建         | Task 4 测试                                                            |
| `scripts/design-hardcoded.test.mjs` | 新建         | Task 5 测试                                                            |
| `package.json`                      | 修改         | 3 个 `design:*` script + `test:ci` 追加 4 个测试与 2 条门禁            |

---

### Task 1: `design/` 设计源包

**Files:**

- Create: `design/tokens.json`、`design/components.json`、`design/screens.json`、`design/rewrite-allowlist.json`、`design/hardcoded-allowlist.json`
- Create: `design/DESIGN.md`、`design/screens/*.png`（12 张）、`design/mock/*`（11 个文件：6 HTML + 3 CSS + covers.js + render.mjs）

**Interfaces:**

- Produces: 供 Task 3/4 读取的 `tokens.json` / `components.json` / `screens.json` / `rewrite-allowlist.json`；供 Task 5 读取的 `hardcoded-allowlist.json`。

- [x] **Step 1: 建目录并从 `.superdesign/editorial/` 复制基线资产**

```bash
cd /Users/tangshuai/maestro
mkdir -p design/screens design/mock
cp .superdesign/editorial/*.png design/screens/
cp .superdesign/editorial/editorial.css .superdesign/editorial/board.css .superdesign/editorial/liked.css .superdesign/editorial/covers.js .superdesign/editorial/render.mjs design/mock/
cp .superdesign/editorial/player.html .superdesign/editorial/search.html .superdesign/editorial/liked.html .superdesign/editorial/states.html .superdesign/editorial/dark-player.html .superdesign/editorial/dark-search.html design/mock/
cp .superdesign/editorial/DESIGN.md design/DESIGN.md
ls design/screens | wc -l   # 期望 12
```

- [x] **Step 2: 写 `design/tokens.json`**

```json
{
  "version": 1,
  "tokens": {
    "color.paper": { "type": "color", "value": { "light": "#f2ede3", "dark": "#17140f" } },
    "color.paper-2": { "type": "color", "value": { "light": "#eae4d7", "dark": "#211c16" } },
    "color.ink": { "type": "color", "value": { "light": "#16130f", "dark": "#ece4d3" } },
    "color.ink-2": { "type": "color", "value": { "light": "#5a5448", "dark": "#b3a996" } },
    "color.ink-3": { "type": "color", "value": { "light": "#8c8576", "dark": "#7e7566" } },
    "color.rule": {
      "type": "color",
      "value": { "light": "rgba(22, 19, 15, 0.18)", "dark": "rgba(236, 228, 211, 0.14)" }
    },
    "color.rule-2": {
      "type": "color",
      "value": { "light": "rgba(22, 19, 15, 0.36)", "dark": "rgba(236, 228, 211, 0.28)" }
    },
    "color.vermilion": { "type": "color", "value": { "light": "#c8402c", "dark": "#e0543a" } },
    "font.serif": {
      "type": "fontFamily",
      "value": "\"Songti SC\", \"Source Han Serif SC\", \"Noto Serif SC\", \"STSong\", serif"
    },
    "font.didot": {
      "type": "fontFamily",
      "value": "\"Didot\", \"Bodoni Moda\", \"Big Caslon\", Georgia, serif"
    },
    "font.sans": {
      "type": "fontFamily",
      "value": "\"PingFang SC\", \"Noto Sans SC\", \"Microsoft YaHei\", -apple-system, sans-serif"
    },
    "font.mono": {
      "type": "fontFamily",
      "value": "\"SF Mono\", \"JetBrains Mono\", \"IBM Plex Mono\", Menlo, monospace"
    },
    "type.display": {
      "type": "textStyle",
      "font": "serif",
      "weight": 600,
      "size": 76,
      "compactSize": 54,
      "lineHeight": 1.08
    },
    "type.title": {
      "type": "textStyle",
      "font": "serif",
      "weight": 600,
      "size": 46,
      "compactSize": 38,
      "lineHeight": 1.1
    },
    "type.query": {
      "type": "textStyle",
      "font": "serif",
      "weight": 600,
      "size": 40,
      "lineHeight": 1.1
    },
    "type.numeral": {
      "type": "textStyle",
      "font": "didot",
      "weight": 400,
      "size": 104,
      "compactSize": 80,
      "lineHeight": 0.95
    },
    "type.lyric-now": {
      "type": "textStyle",
      "font": "serif",
      "weight": 600,
      "size": 38,
      "compactSize": 30,
      "lineHeight": 1.3
    },
    "type.lyric": {
      "type": "textStyle",
      "font": "serif",
      "weight": 400,
      "size": 24,
      "compactSize": 20,
      "lineHeight": 1.4
    },
    "type.row-title": {
      "type": "textStyle",
      "font": "serif",
      "weight": 400,
      "size": 17,
      "lineHeight": 1.4
    },
    "type.ui": {
      "type": "textStyle",
      "font": "sans",
      "weight": 400,
      "size": 14,
      "lineHeight": 1.5
    },
    "type.meta": {
      "type": "textStyle",
      "font": "sans",
      "weight": 400,
      "size": 12,
      "lineHeight": 1.5
    },
    "space.1": { "type": "dimension", "value": 4 },
    "space.2": { "type": "dimension", "value": 8 },
    "space.3": { "type": "dimension", "value": 12 },
    "space.4": { "type": "dimension", "value": 16 },
    "space.5": { "type": "dimension", "value": 20 },
    "space.6": { "type": "dimension", "value": 24 },
    "space.7": { "type": "dimension", "value": 28 },
    "space.8": { "type": "dimension", "value": 32 },
    "space.12": { "type": "dimension", "value": 48 },
    "space.14": { "type": "dimension", "value": 56 },
    "space.page-x": { "type": "dimension", "value": 56, "compactValue": 40 },
    "radius.button": { "type": "dimension", "value": 2 }
  }
}
```

> 说明：DESIGN.md §2.3 的 Title 行同时写了 46（红心库）与 40（搜索词），这里拆成 `type.title`（46）与 `type.query`（40）两个文字样式；其余 7 级同名保留。§2.3 的 8 级 → 9 个 `textStyle` token。

- [x] **Step 3: 写 `design/components.json`、`design/screens.json`、`design/rewrite-allowlist.json`、`design/hardcoded-allowlist.json`**

`design/components.json`：

```json
{
  "components": {
    "masthead": {
      "title": "报头",
      "code": "src/ds/layout/Masthead.tsx",
      "figma": "Masthead",
      "variants": {}
    },
    "cover": {
      "title": "封面",
      "code": "src/ds/player/Cover.tsx",
      "figma": "Cover",
      "variants": {}
    },
    "fact-row": {
      "title": "资料行",
      "code": "src/ds/player/FactRow.tsx",
      "figma": "FactRow",
      "variants": {}
    },
    "lyric-line": {
      "title": "歌词行",
      "code": "src/ds/lyrics/LyricLine.tsx",
      "figma": "LyricLine",
      "variants": { "tone": ["normal", "near", "current", "unsync", "empty", "loading"] }
    },
    "sync-row": {
      "title": "同步行",
      "code": "src/ds/side/SyncRow.tsx",
      "figma": "SyncRow",
      "variants": { "state": ["ok", "run", "off", "fail"] }
    },
    "reco-row": {
      "title": "推荐行",
      "code": "src/ds/side/RecoRow.tsx",
      "figma": "RecoRow",
      "variants": {}
    },
    "queue-row": {
      "title": "队列行",
      "code": "src/ds/side/QueueRow.tsx",
      "figma": "QueueRow",
      "variants": {}
    },
    "track-row": {
      "title": "列表行",
      "code": "src/ds/ui/TrackRow.tsx",
      "figma": "Row",
      "variants": { "state": ["default", "playing", "hover"] }
    },
    "album-card": {
      "title": "专辑卡",
      "code": "src/ds/ui/AlbumCard.tsx",
      "figma": "AlbumCard",
      "variants": {}
    },
    "transport": {
      "title": "传输条",
      "code": "src/ds/transport/Transport.tsx",
      "figma": "Transport",
      "variants": { "playing": ["false", "true"], "loading": ["false", "true"] }
    },
    "button": {
      "title": "按钮",
      "code": "src/ds/ui/Button.tsx",
      "figma": "Button",
      "variants": { "tone": ["primary", "ghost", "text"] }
    },
    "chip": {
      "title": "标签",
      "code": "src/ds/ui/Chip.tsx",
      "figma": "Chip",
      "variants": { "tone": ["neutral", "warn", "ghost"] }
    }
  }
}
```

> 为什么新组件放 `src/ds/`：旧的 `src/components/ui/Button.tsx` 还在仓库里，新设计系统用自己的命名空间，`design:check` 才能用「文件是否存在」判断重写进度；旧目录等 Plan 3 替换后再清理。

`design/screens.json`：

```json
{
  "screens": [
    {
      "id": "player",
      "title": "播放 · 亮",
      "theme": "light",
      "png": "screens/player.png",
      "compactPng": "screens/player-1280.png",
      "figma": "Player · Light · 1440"
    },
    {
      "id": "search",
      "title": "搜索 · 亮",
      "theme": "light",
      "png": "screens/search.png",
      "compactPng": "screens/search-1280.png",
      "figma": "Search · Light · 1440"
    },
    {
      "id": "liked",
      "title": "红心库 · 亮",
      "theme": "light",
      "png": "screens/liked.png",
      "compactPng": "screens/liked-1280.png",
      "figma": "Liked · Light · 1440"
    },
    {
      "id": "states",
      "title": "状态板",
      "theme": "light",
      "png": "screens/states.png",
      "compactPng": "screens/states-1280.png",
      "figma": "States · Light · 1440"
    },
    {
      "id": "dark-player",
      "title": "播放 · 夜读",
      "theme": "dark",
      "png": "screens/dark-player.png",
      "compactPng": "screens/dark-player-1280.png",
      "figma": "Player · Dark · 1440"
    },
    {
      "id": "dark-search",
      "title": "搜索 · 夜读",
      "theme": "dark",
      "png": "screens/dark-search.png",
      "compactPng": "screens/dark-search-1280.png",
      "figma": "Search · Dark · 1440"
    }
  ]
}
```

`design/rewrite-allowlist.json`（12 个组件的 code 文件都还没写；Plan 3 每落地一个就删一条，`max` 跟着降）：

```json
{
  "max": 12,
  "ids": [
    "masthead",
    "cover",
    "fact-row",
    "lyric-line",
    "sync-row",
    "reco-row",
    "queue-row",
    "track-row",
    "album-card",
    "transport",
    "button",
    "chip"
  ]
}
```

`design/hardcoded-allowlist.json`（旧 AETHER 遗留文件，路径相对 `packages/renderer/`，以 `/` 结尾是目录前缀；重写删旧文件时同步删条目）：

```json
{
  "_comment": "重写期遗留文件白名单；只许删不许加。旧文件被替换后同步移除对应条目。",
  "legacy": [
    "src/styles/",
    "src/components/modals/",
    "src/components/views/",
    "src/components/search/",
    "src/components/source-select/",
    "src/hooks/useReco.ts",
    "src/lib/coverColor.ts",
    "src/lib/placeholderCover.ts",
    "src/lib/lyricsShare.ts",
    "src/lib/debug.ts"
  ]
}
```

- [x] **Step 4: 改 `design/DESIGN.md` 抬头与变更记录**

把复制来的 DESIGN.md 抬头的这四行：

```markdown
> 2026-12-17 拍板：重写基线采用杂志编辑方向。规范存放于 MiniMax 资料空间
> `/Maestro/设计/DESIGN.md`，稿图在 `/Maestro/设计/screens/`（1440×900 与 1280×800 两档）；
> 可渲染源码（HTML / CSS / covers.js / render.mjs）留在仓库 `.superdesign/editorial/`。
> 所有尺寸单位 px；颜色只走 CSS 变量，不在组件里写死色值。
```

换成：

```markdown
> 2026-12-17 拍板：重写基线采用杂志编辑方向。**仓库 `design/` 是规范源**
> （`DESIGN.md` + `tokens.json` + `components.json` + `screens.json`），稿图在 `design/screens/`，
> 可渲染参考原型在 `design/mock/`；MiniMax 资料空间 `/Maestro/设计/` 为镜像。
> 所有尺寸单位 px；颜色只走 CSS 变量，不在组件里写死色值。
```

并在「变更记录」表的 `2026-12-17` 行下面加一行：

```markdown
| 2026-12-17 | 迁入 design/ | 设计源迁至仓库 `design/`；`tokens.json` / `components.json` / `screens.json` 成为机读源 |
```

- [x] **Step 5: 验证 JSON 可解析、稿图数量对**

Run:

```bash
node -e "for (const f of ['tokens','components','screens','rewrite-allowlist','hardcoded-allowlist']) { JSON.parse(require('fs').readFileSync('design/'+f+'.json','utf8')); console.log('ok', f); }"
```

Expected: 5 行 `ok ...`；`ls design/screens | wc -l` 为 12。

- [x] **Step 6: 检查点（不 commit）**

Run: `git status -s`
Expected: 只多出 `?? design/`（以及原有的其他未跟踪目录）。

---

### Task 2: `scripts/lib/design-tokens.mjs` —— 命名映射与渲染

**Files:**

- Create: `scripts/lib/design-tokens.mjs`
- Test: `scripts/design-tokens.test.mjs`

**Interfaces:**

- Produces:
  - `parseTokenId(id) → { category, name }`（非法/未知类别抛 `Error`）
  - `cssVarsOf(id) → string[]`
  - `figmaVariableName(id) → string | null`（仅 color/space/radius）
  - `figmaTextStyleName(id) → string | null`（仅 type）
  - `renderTokensCss({ tokens }) → string`
  - `renderTailwind({ tokens }) → string`（CJS：`module.exports = {...}`）
  - `renderComponentProps(components) → string`（TS）

- [x] **Step 1: 写失败测试 `scripts/design-tokens.test.mjs`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseTokenId,
  cssVarsOf,
  figmaVariableName,
  figmaTextStyleName,
  renderTokensCss,
  renderTailwind,
  renderComponentProps,
} from './lib/design-tokens.mjs';

const fixture = {
  tokens: {
    'color.paper': { type: 'color', value: { light: '#f2ede3', dark: '#17140f' } },
    'color.ink-2': { type: 'color', value: { light: '#5a5448', dark: '#b3a996' } },
    'font.serif': { type: 'fontFamily', value: '"Songti SC", serif' },
    'type.display': {
      type: 'textStyle',
      font: 'serif',
      weight: 600,
      size: 76,
      compactSize: 54,
      lineHeight: 1.08,
    },
    'type.row-title': { type: 'textStyle', font: 'serif', weight: 400, size: 17, lineHeight: 1.4 },
    'space.page-x': { type: 'dimension', value: 56, compactValue: 40 },
    'radius.button': { type: 'dimension', value: 2 },
  },
};

test('parseTokenId 拆分 id 并拒绝未知类别', () => {
  assert.deepEqual(parseTokenId('color.paper'), { category: 'color', name: 'paper' });
  assert.deepEqual(parseTokenId('type.lyric-now'), { category: 'type', name: 'lyric-now' });
  assert.throws(() => parseTokenId('motion.fast'), /未知 token 类别/);
  assert.throws(() => parseTokenId('paper'), /非法 token id/);
});

test('cssVarsOf 按 spec §2.1 映射', () => {
  assert.deepEqual(cssVarsOf('color.paper'), ['--paper']);
  assert.deepEqual(cssVarsOf('color.ink-2'), ['--ink-2']);
  assert.deepEqual(cssVarsOf('font.serif'), ['--serif']);
  assert.deepEqual(cssVarsOf('type.lyric-now'), ['--fs-lyric-now', '--lh-lyric-now']);
  assert.deepEqual(cssVarsOf('space.page-x'), ['--space-page-x']);
  assert.deepEqual(cssVarsOf('radius.button'), ['--radius-button']);
});

test('figmaVariableName / figmaTextStyleName', () => {
  assert.equal(figmaVariableName('color.paper'), 'Editorial/color/paper');
  assert.equal(figmaVariableName('space.page-x'), 'Editorial/space/page-x');
  assert.equal(figmaVariableName('font.serif'), null);
  assert.equal(figmaTextStyleName('type.lyric-now'), 'Editorial/Type/lyric-now');
  assert.equal(figmaTextStyleName('color.paper'), null);
});

test('renderTokensCss 产出 :root / 暗色 / compact 三块', () => {
  const css = renderTokensCss(fixture);
  assert.match(css, /:root \{\n  --paper: #f2ede3;\n  --ink-2: #5a5448;/);
  assert.match(css, /  --serif: "Songti SC", serif;/);
  assert.match(css, /  --fs-display: 76px;\n  --lh-display: 1\.08;/);
  assert.match(css, /  --space-page-x: 56px;\n  --radius-button: 2px;\n\}/);
  assert.match(css, /\[data-theme="dark"\] \{\n  --paper: #17140f;\n  --ink-2: #b3a996;\n\}/);
  assert.match(
    css,
    /@media \(max-width: 1340px\) \{\n  :root \{\n    --fs-display: 54px;\n    --space-page-x: 40px;\n  \}\n\}/,
  );
});

test('renderTailwind 导出 CJS 映射', () => {
  const js = renderTailwind(fixture);
  assert.match(js, /module\.exports = \{/);
  assert.match(js, /'paper': 'var\(--paper\)'/);
  assert.match(js, /serif: 'var\(--serif\)'/);
  assert.match(js, /'display': \['var\(--fs-display\)', \{ lineHeight: 'var\(--lh-display\)' \}\]/);
  assert.match(js, /'page-x': 'var\(--space-page-x\)'/);
  assert.match(js, /'button': 'var\(--radius-button\)'/);
});

test('renderComponentProps 生成组件 id 与变体联合类型', () => {
  const ts = renderComponentProps({
    masthead: {
      title: '报头',
      code: 'src/ds/layout/Masthead.tsx',
      figma: 'Masthead',
      variants: {},
    },
    'lyric-line': {
      title: '歌词行',
      code: 'src/ds/lyrics/LyricLine.tsx',
      figma: 'LyricLine',
      variants: { tone: ['normal', 'current'] },
    },
  });
  assert.match(
    ts,
    /export const designComponentIds = \[\n  'masthead',\n  'lyric-line',\n\] as const;/,
  );
  assert.match(ts, /'lyric-line': \{\n  tone: 'normal' \| 'current';\n  \};/);
  assert.doesNotMatch(ts, /'masthead': \{/); // 无变体的组件不进 DesignComponentVariants
});
```

- [x] **Step 2: 运行测试确认失败**

Run: `node --test scripts/design-tokens.test.mjs`
Expected: FAIL `Cannot find module .../scripts/lib/design-tokens.mjs`

- [x] **Step 3: 写 `scripts/lib/design-tokens.mjs`**

```js
// ─────────────────────────────────────────────────────────────
// 设计令牌：命名映射 + 渲染（生成器与检查器共用这一份实现）
// 对应 specs/design-pipeline/spec.md §2.1
// ─────────────────────────────────────────────────────────────
export const CATEGORIES = ['color', 'font', 'type', 'space', 'radius'];

export function parseTokenId(id) {
  const i = id.indexOf('.');
  if (i <= 0 || i === id.length - 1) throw new Error(`非法 token id: ${id}`);
  const category = id.slice(0, i);
  const name = id.slice(i + 1);
  if (!CATEGORIES.includes(category)) throw new Error(`未知 token 类别: ${id}`);
  return { category, name };
}

export function cssVarsOf(id) {
  const { category, name } = parseTokenId(id);
  if (category === 'color' || category === 'font') return [`--${name}`];
  if (category === 'type') return [`--fs-${name}`, `--lh-${name}`];
  return [`--${category}-${name}`];
}

export function figmaVariableName(id) {
  const { category, name } = parseTokenId(id);
  return category === 'color' || category === 'space' || category === 'radius'
    ? `Editorial/${category}/${name}`
    : null;
}

export function figmaTextStyleName(id) {
  const { category, name } = parseTokenId(id);
  return category === 'type' ? `Editorial/Type/${name}` : null;
}

const px = (n) => (typeof n === 'number' ? `${n}px` : String(n));
const nameOf = (id) => parseTokenId(id).name;
const byCategory = (tokens, category) =>
  Object.entries(tokens).filter(([id]) => id.startsWith(`${category}.`));

export function renderTokensCss(doc) {
  const t = doc.tokens;
  const out = [
    '/* AUTO-GENERATED by scripts/design-build-css.mjs from design/tokens.json — 不要手改 */',
    ':root {',
  ];
  for (const [id, def] of byCategory(t, 'color'))
    out.push(`  ${cssVarsOf(id)[0]}: ${def.value.light};`);
  for (const [id, def] of byCategory(t, 'font')) out.push(`  ${cssVarsOf(id)[0]}: ${def.value};`);
  for (const [id, def] of byCategory(t, 'type')) {
    const [fs, lh] = cssVarsOf(id);
    out.push(`  ${fs}: ${px(def.size)};`);
    out.push(`  ${lh}: ${def.lineHeight};`);
  }
  for (const [id, def] of byCategory(t, 'space'))
    out.push(`  ${cssVarsOf(id)[0]}: ${px(def.value)};`);
  for (const [id, def] of byCategory(t, 'radius'))
    out.push(`  ${cssVarsOf(id)[0]}: ${px(def.value)};`);
  out.push('}', '', '[data-theme="dark"] {');
  for (const [id, def] of byCategory(t, 'color'))
    out.push(`  ${cssVarsOf(id)[0]}: ${def.value.dark};`);
  out.push('}');

  const compact = [];
  for (const [id, def] of byCategory(t, 'type')) {
    if (def.compactSize != null) compact.push(`--fs-${nameOf(id)}: ${px(def.compactSize)};`);
  }
  for (const cat of ['space', 'radius']) {
    for (const [id, def] of byCategory(t, cat)) {
      if (def.compactValue != null) compact.push(`${cssVarsOf(id)[0]}: ${px(def.compactValue)};`);
    }
  }
  if (compact.length > 0) {
    out.push(
      '',
      '@media (max-width: 1340px) {',
      '  :root {',
      ...compact.map((l) => `    ${l}`),
      '  }',
      '}',
    );
  }
  out.push('');
  return out.join('\n');
}

export function renderTailwind(doc) {
  const t = doc.tokens;
  const out = [
    '/* AUTO-GENERATED by scripts/design-build-css.mjs from design/tokens.json — 不要手改 */',
    'module.exports = {',
    '  colors: {',
  ];
  for (const [id] of byCategory(t, 'color'))
    out.push(`    '${nameOf(id)}': 'var(${cssVarsOf(id)[0]})',`);
  out.push('  },', '  fontFamily: {');
  for (const [id] of byCategory(t, 'font'))
    out.push(`    ${nameOf(id)}: 'var(${cssVarsOf(id)[0]})',`);
  out.push('  },', '  fontSize: {');
  for (const [id] of byCategory(t, 'type')) {
    const [fs, lh] = cssVarsOf(id);
    out.push(`    '${nameOf(id)}': ['var(${fs})', { lineHeight: 'var(${lh})' }],`);
  }
  out.push('  },', '  spacing: {');
  for (const [id] of byCategory(t, 'space'))
    out.push(`    '${nameOf(id)}': 'var(${cssVarsOf(id)[0]})',`);
  out.push('  },', '  borderRadius: {');
  for (const [id] of byCategory(t, 'radius'))
    out.push(`    '${nameOf(id)}': 'var(${cssVarsOf(id)[0]})',`);
  out.push('  },', '};', '');
  return out.join('\n');
}

export function renderComponentProps(components) {
  const ids = Object.keys(components);
  const withVariants = ids.filter((id) => Object.keys(components[id].variants ?? {}).length > 0);
  const out = [
    '// AUTO-GENERATED by scripts/design-build-css.mjs from design/components.json — 不要手改',
    'export const designComponentIds = [',
    ...ids.map((id) => `  '${id}',`),
    '] as const;',
    '',
    'export type DesignComponentId = (typeof designComponentIds)[number];',
    '',
    'export const designComponentVariants = {',
    ...withVariants.map((id) => {
      const axes = Object.entries(components[id].variants)
        .map(([axis, values]) => `'${axis}': [${values.map((v) => `'${v}'`).join(', ')}]`)
        .join(', ');
      return `  '${id}': { ${axes} },`;
    }),
    '} as const;',
    '',
    'export type DesignComponentVariants = {',
    ...withVariants.map((id) => {
      const axes = Object.entries(components[id].variants)
        .map(([axis, values]) => `  ${axis}: ${values.map((v) => `'${v}'`).join(' | ')};`)
        .join('\n');
      return `  '${id}': {\n${axes}\n  };`;
    }),
    '};',
    '',
  ];
  return out.join('\n');
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `node --test scripts/design-tokens.test.mjs`
Expected: 6 个 test 全部 PASS。

- [x] **Step 5: 检查点（不 commit）**

Run: `git status -s`
Expected: 新增 `scripts/lib/design-tokens.mjs`、`scripts/design-tokens.test.mjs`。

---

### Task 3: 注册表读入 + 生成物 CLI（`design:build:css`）

**Files:**

- Create: `scripts/lib/design-registry.mjs`
- Create: `scripts/design-build-css.mjs`
- Test: `scripts/design-registry.test.mjs`
- Modify: `package.json`（加 `design:build:css`）

**Interfaces:**

- Consumes: Task 2 的 `cssVarsOf` / `figmaVariableName` / `figmaTextStyleName` / `renderTokensCss` / `renderTailwind` / `renderComponentProps`；Task 1 的 `design/*.json`。
- Produces:
  - `readDesign(designDir) → { dir, tokens, components, screens, rewriteAllowlist }`
  - `codePathOf(component) → string`（`packages/renderer/` + `component.code`）
  - `compactFrameName(figmaName) → string`（`… · 1440` → `… · 1280`，没有 1440 抛错）
  - `validateDesign(design) → string[]`（schema 层错误；无错误返回 `[]`）
  - `buildTrace(design) → { version: 1, tokens: [...], components: [...], screens: [...] }`
  - `generateAll(design) → Record<'tokens.css' | 'tailwind.tokens.cjs' | 'component-props.ts' | 'trace.json', string>`

- [x] **Step 1: 写失败测试 `scripts/design-registry.test.mjs`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import {
  readDesign,
  codePathOf,
  compactFrameName,
  validateDesign,
  buildTrace,
  generateAll,
} from './lib/design-registry.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('仓库里的 design/ 通过 schema 校验', () => {
  const design = readDesign(join(REPO, 'design'));
  assert.deepEqual(validateDesign(design), []);
  assert.ok(Object.keys(design.tokens).length >= 30);
  assert.equal(Object.keys(design.components).length, 12);
  assert.equal(design.screens.length, 6);
});

test('codePathOf / compactFrameName', () => {
  assert.equal(
    codePathOf({ code: 'src/ds/ui/Button.tsx' }),
    'packages/renderer/src/ds/ui/Button.tsx',
  );
  assert.equal(compactFrameName('Player · Light · 1440'), 'Player · Light · 1280');
  assert.throws(() => compactFrameName('Player · Light'), /1440/);
});

test('buildTrace 绑定三个名字空间', () => {
  const design = readDesign(join(REPO, 'design'));
  const trace = buildTrace(design);
  const paper = trace.tokens.find((t) => t.id === 'color.paper');
  assert.deepEqual(paper.cssVars, ['--paper']);
  assert.equal(paper.figmaVariable, 'Editorial/color/paper');
  const display = trace.tokens.find((t) => t.id === 'type.display');
  assert.equal(display.figmaTextStyle, 'Editorial/Type/display');
  const lyric = trace.components.find((c) => c.id === 'lyric-line');
  assert.equal(lyric.code, 'packages/renderer/src/ds/lyrics/LyricLine.tsx');
  assert.equal(lyric.figma, 'LyricLine');
  const player = trace.screens.find((s) => s.id === 'player');
  assert.deepEqual(player.figmaFrames, ['Player · Light · 1440', 'Player · Light · 1280']);
});

test('generateAll 返回四个生成物', () => {
  const design = readDesign(join(REPO, 'design'));
  const files = generateAll(design);
  assert.deepEqual(Object.keys(files).sort(), [
    'component-props.ts',
    'tailwind.tokens.cjs',
    'tokens.css',
    'trace.json',
  ]);
  assert.match(files['tokens.css'], /:root \{/);
  assert.match(files['tokens.css'], /--paper: #f2ede3;/);
  assert.match(files['tokens.css'], /--fs-display: 76px;/);
});

test('validateDesign 抓常见错误', () => {
  const bad = {
    tokens: {
      'color.ink': { type: 'color', value: { light: '#fff' } }, // 缺 dark
      'type.bad': { type: 'textStyle', font: 'nope', weight: 400, size: 12, lineHeight: 1 }, // font 不存在
      'space.x': { type: 'dimension', value: '8px' }, // 不是数字
    },
    components: {
      bad_id: { title: 'x', code: 'components/x.tsx', figma: 'X', variants: { tone: [] } },
    },
    screens: [
      { id: 'a', title: 'a', theme: 'blue', png: 'a.png', compactPng: 'b.png', figma: 'A' },
    ],
    rewriteAllowlist: { max: 1, ids: ['a', 'b'] },
  };
  const errs = validateDesign(bad);
  assert.ok(errs.some((e) => /color\.ink.*light.*dark/.test(e)));
  assert.ok(errs.some((e) => /type\.bad.*font "nope"/.test(e)));
  assert.ok(errs.some((e) => /space\.x.*必须是数字/.test(e)));
  assert.ok(errs.some((e) => /组件 id 非法/.test(e)));
  assert.ok(errs.some((e) => /code 必须以 src\/ 开头/.test(e)));
  assert.ok(errs.some((e) => /变体轴 tone/.test(e)));
  assert.ok(errs.some((e) => /theme 必须是 light\|dark/.test(e)));
  assert.ok(errs.some((e) => /超过 max/.test(e)));
});
```

- [x] **Step 2: 运行测试确认失败**

Run: `node --test scripts/design-registry.test.mjs`
Expected: FAIL `Cannot find module .../scripts/lib/design-registry.mjs`

- [x] **Step 3: 写 `scripts/lib/design-registry.mjs`**

```js
// ─────────────────────────────────────────────────────────────
// design/ 注册表：读入、schema 校验、trace 与生成物拼装
// 对应 specs/design-pipeline/spec.md §2.2–2.4、§4
// ─────────────────────────────────────────────────────────────
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  parseTokenId,
  cssVarsOf,
  figmaVariableName,
  figmaTextStyleName,
  renderTokensCss,
  renderTailwind,
  renderComponentProps,
} from './design-tokens.mjs';

const COMPONENT_ID_RE = /^[a-z][a-z0-9-]*$/;
const TYPE_BY_CATEGORY = {
  color: 'color',
  font: 'fontFamily',
  type: 'textStyle',
  space: 'dimension',
  radius: 'dimension',
};

export function readDesign(designDir) {
  const read = (name) => JSON.parse(readFileSync(join(designDir, name), 'utf8'));
  return {
    dir: designDir,
    tokens: read('tokens.json').tokens,
    components: read('components.json').components,
    screens: read('screens.json').screens,
    rewriteAllowlist: read('rewrite-allowlist.json'),
  };
}

export function codePathOf(component) {
  return `packages/renderer/${component.code}`;
}

export function compactFrameName(figmaName) {
  if (!figmaName.includes('1440')) throw new Error(`figma 帧名缺 1440: ${figmaName}`);
  return figmaName.replace('1440', '1280');
}

export function validateDesign(design) {
  const errors = [];
  const { tokens, components, screens, rewriteAllowlist } = design;

  for (const [id, def] of Object.entries(tokens)) {
    let category;
    try {
      ({ category } = parseTokenId(id));
    } catch (e) {
      errors.push(e.message);
      continue;
    }
    if (!def || typeof def !== 'object') {
      errors.push(`${id}: 缺少定义`);
      continue;
    }
    if (def.type !== TYPE_BY_CATEGORY[category]) {
      errors.push(`${id}: type 应为 ${TYPE_BY_CATEGORY[category]}，实际 ${def.type}`);
      continue;
    }
    if (category === 'color') {
      if (!def.value?.light || !def.value?.dark)
        errors.push(`${id}: color 需要 value.light 与 value.dark`);
    } else if (category === 'font') {
      if (typeof def.value !== 'string' || !def.value.trim())
        errors.push(`${id}: fontFamily 需要非空字符串 value`);
    } else if (category === 'type') {
      if (!(`font.${def.font}` in tokens))
        errors.push(`${id}: font "${def.font}" 不在 tokens.json`);
      for (const k of ['weight', 'size', 'lineHeight']) {
        if (typeof def[k] !== 'number') errors.push(`${id}: ${k} 必须是数字`);
      }
      if (def.compactSize != null && typeof def.compactSize !== 'number')
        errors.push(`${id}: compactSize 必须是数字`);
    } else {
      if (typeof def.value !== 'number') errors.push(`${id}: value 必须是数字`);
      if (def.compactValue != null && typeof def.compactValue !== 'number')
        errors.push(`${id}: compactValue 必须是数字`);
    }
  }

  const figmaNames = new Set();
  for (const [id, c] of Object.entries(components)) {
    if (!COMPONENT_ID_RE.test(id)) errors.push(`组件 id 非法: ${id}`);
    if (typeof c.code !== 'string' || !c.code.startsWith('src/'))
      errors.push(`组件 ${id}: code 必须以 src/ 开头`);
    if (typeof c.figma !== 'string' || !c.figma) errors.push(`组件 ${id}: 缺 figma`);
    else if (figmaNames.has(c.figma)) errors.push(`组件 ${id}: figma 名 ${c.figma} 重复`);
    else figmaNames.add(c.figma);
    if (!c.variants || typeof c.variants !== 'object' || Array.isArray(c.variants)) {
      errors.push(`组件 ${id}: variants 必须是对象`);
    } else {
      for (const [axis, values] of Object.entries(c.variants)) {
        if (
          !Array.isArray(values) ||
          values.length === 0 ||
          values.some((v) => typeof v !== 'string' || !v)
        ) {
          errors.push(`组件 ${id}: 变体轴 ${axis} 必须是非空字符串数组`);
        }
      }
    }
  }

  const screenIds = new Set();
  for (const s of screens) {
    if (screenIds.has(s.id)) errors.push(`屏幕 id 重复: ${s.id}`);
    screenIds.add(s.id);
    if (!['light', 'dark'].includes(s.theme)) errors.push(`屏幕 ${s.id}: theme 必须是 light|dark`);
    for (const k of ['png', 'compactPng', 'figma']) {
      if (typeof s[k] !== 'string' || !s[k]) errors.push(`屏幕 ${s.id}: 缺 ${k}`);
    }
  }

  if (
    !rewriteAllowlist ||
    typeof rewriteAllowlist.max !== 'number' ||
    !Array.isArray(rewriteAllowlist.ids)
  ) {
    errors.push('rewrite-allowlist.json 需要 { max: number, ids: string[] }');
  } else if (rewriteAllowlist.ids.length > rewriteAllowlist.max) {
    errors.push(
      `rewrite-allowlist: ids ${rewriteAllowlist.ids.length} 条超过 max ${rewriteAllowlist.max}`,
    );
  }

  return errors;
}

export function buildTrace(design) {
  return {
    version: 1,
    tokens: Object.entries(design.tokens).map(([id, def]) => ({
      id,
      type: def.type,
      cssVars: cssVarsOf(id),
      figmaVariable: figmaVariableName(id),
      figmaTextStyle: figmaTextStyleName(id),
    })),
    components: Object.entries(design.components).map(([id, c]) => ({
      id,
      title: c.title,
      code: codePathOf(c),
      figma: c.figma,
      variants: c.variants,
    })),
    screens: design.screens.map((s) => ({
      id: s.id,
      title: s.title,
      theme: s.theme,
      png: s.png,
      compactPng: s.compactPng,
      figmaFrames: [s.figma, compactFrameName(s.figma)],
    })),
  };
}

export function generateAll(design) {
  return {
    'tokens.css': renderTokensCss({ tokens: design.tokens }),
    'tailwind.tokens.cjs': renderTailwind({ tokens: design.tokens }),
    'component-props.ts': renderComponentProps(design.components),
    'trace.json': `${JSON.stringify(buildTrace(design), null, 2)}\n`,
  };
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `node --test scripts/design-registry.test.mjs`
Expected: 5 个 test 全部 PASS。

- [x] **Step 5: 写 CLI `scripts/design-build-css.mjs`**

```js
#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
// design:build:css —— 从 design/*.json 生成：
//   design/generated/tokens.css
//   design/generated/tailwind.tokens.cjs
//   design/generated/component-props.ts
//   design/generated/trace.json
// 用法: npm run design:build:css
// ─────────────────────────────────────────────────────────────
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readDesign, generateAll } from './lib/design-registry.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const designDir = join(ROOT, 'design');
const outDir = join(designDir, 'generated');

const design = readDesign(designDir);
const files = generateAll(design);
mkdirSync(outDir, { recursive: true });
for (const [name, content] of Object.entries(files)) {
  writeFileSync(join(outDir, name), content);
}
console.log(`design:build:css → ${Object.keys(files).join(', ')}`);
```

- [x] **Step 6: 在 `package.json` 的 `"scripts"` 里加一行，并运行生成**

在 `"scripts"` 对象中加（位置不限，保持 JSON 合法）：

```json
"design:build:css": "node scripts/design-build-css.mjs",
```

Run:

```bash
npm run design:build:css
ls design/generated
```

Expected: 打印 `design:build:css → tokens.css, tailwind.tokens.cjs, component-props.ts, trace.json`；目录里 4 个文件。

- [x] **Step 7: 检查点（不 commit）**

Run: `git status -s`
Expected: 新增 `scripts/lib/design-registry.mjs`、`scripts/design-build-css.mjs`、`scripts/design-registry.test.mjs`、`design/generated/`，`package.json` 被修改。

---

### Task 4: 门禁 1 `design:check`

**Files:**

- Create: `scripts/lib/design-check.mjs`
- Create: `scripts/design-check.mjs`
- Test: `scripts/design-check.test.mjs`
- Modify: `package.json`（加 `design:check`）

**Interfaces:**

- Consumes: Task 2/3 的 `readDesign` / `validateDesign` / `generateAll` / `codePathOf` / `compactFrameName` / `cssVarsOf`。
- Produces: `runAllChecks({ repoRoot }) → { errors: string[], design }`。

- [x] **Step 1: 写失败测试 `scripts/design-check.test.mjs`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateAll } from './lib/design-registry.mjs';
import { runAllChecks } from './lib/design-check.mjs';

function makeFixture() {
  const root = mkdtempSync(join(tmpdir(), 'design-check-'));
  const design = {
    tokens: {
      'color.paper': { type: 'color', value: { light: '#f2ede3', dark: '#17140f' } },
      'font.serif': { type: 'fontFamily', value: 'serif' },
      'type.display': {
        type: 'textStyle',
        font: 'serif',
        weight: 600,
        size: 76,
        compactSize: 54,
        lineHeight: 1.08,
      },
      'space.1': { type: 'dimension', value: 4 },
    },
    components: {
      demo: {
        title: '示例',
        code: 'src/ds/Demo.tsx',
        figma: 'Demo',
        variants: { tone: ['a', 'b'] },
      },
    },
    screens: [
      {
        id: 'player',
        title: '播放',
        theme: 'light',
        png: 'screens/player.png',
        compactPng: 'screens/player-1280.png',
        figma: 'Player · Light · 1440',
      },
    ],
    rewriteAllowlist: { max: 1, ids: ['demo'] },
  };
  const d = join(root, 'design');
  mkdirSync(join(d, 'screens'), { recursive: true });
  mkdirSync(join(d, 'generated'), { recursive: true });
  writeFileSync(join(d, 'tokens.json'), JSON.stringify({ version: 1, tokens: design.tokens }));
  writeFileSync(join(d, 'components.json'), JSON.stringify({ components: design.components }));
  writeFileSync(join(d, 'screens.json'), JSON.stringify({ screens: design.screens }));
  writeFileSync(join(d, 'rewrite-allowlist.json'), JSON.stringify(design.rewriteAllowlist));
  writeFileSync(join(d, 'screens/player.png'), 'x');
  writeFileSync(join(d, 'screens/player-1280.png'), 'x');
  writeFileSync(join(d, 'DESIGN.md'), '颜色 `--paper` 与 `color.paper` 与 `comp:demo`。\n');
  for (const [name, content] of Object.entries(generateAll({ ...design, dir: d }))) {
    writeFileSync(join(d, 'generated', name), content);
  }
  // fixture 默认处于「重写期」：Demo.tsx 不存在、demo 在白名单里
  mkdirSync(join(root, 'packages/renderer/src/ds'), { recursive: true });
  return { root, designDir: d, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}

test('全绿：fixture 通过 runAllChecks', () => {
  const f = makeFixture();
  try {
    const { errors } = runAllChecks({ repoRoot: f.root });
    assert.deepEqual(errors, []);
  } finally {
    f.cleanup();
  }
});

test('生成物与源不一致时报错', () => {
  const f = makeFixture();
  try {
    writeFileSync(join(f.designDir, 'generated/tokens.css'), '/* stale */\n');
    const { errors } = runAllChecks({ repoRoot: f.root });
    assert.ok(errors.some((e) => /design\/generated\/tokens\.css 与源不一致/.test(e)));
  } finally {
    f.cleanup();
  }
});

test('白名单：缺 code 的组件必须在白名单；已有 code 还留在白名单要报错', () => {
  const f = makeFixture();
  try {
    let { errors } = runAllChecks({ repoRoot: f.root });
    assert.deepEqual(errors, []); // demo 缺 code 但在 allowlist 里，允许
    // 移出白名单 → 必须报缺 code
    writeFileSync(join(f.designDir, 'rewrite-allowlist.json'), JSON.stringify({ max: 1, ids: [] }));
    ({ errors } = runAllChecks({ repoRoot: f.root }));
    assert.ok(errors.some((e) => /组件 demo 的代码文件不存在/.test(e)));
    // 把文件放回去但仍在白名单 → 报 stale
    writeFileSync(join(f.root, 'packages/renderer/src/ds/Demo.tsx'), 'x');
    writeFileSync(
      join(f.designDir, 'rewrite-allowlist.json'),
      JSON.stringify({ max: 1, ids: ['demo'] }),
    );
    ({ errors } = runAllChecks({ repoRoot: f.root }));
    assert.ok(errors.some((e) => /已有代码文件/.test(e)));
  } finally {
    f.cleanup();
  }
});

test('DESIGN.md 引用不存在的 CSS 变量 / token 报错', () => {
  const f = makeFixture();
  try {
    writeFileSync(
      join(f.designDir, 'DESIGN.md'),
      '不存在的 `--nope` 与 `color.nope` 与 `comp:nope`。\n',
    );
    const { errors } = runAllChecks({ repoRoot: f.root });
    assert.ok(errors.some((e) => /不存在的 CSS 变量 --nope/.test(e)));
    assert.ok(errors.some((e) => /不存在的 token color\.nope/.test(e)));
    assert.ok(errors.some((e) => /不存在的组件 comp:nope/.test(e)));
  } finally {
    f.cleanup();
  }
});
```

- [x] **Step 2: 运行测试确认失败**

Run: `node --test scripts/design-check.test.mjs`
Expected: FAIL `Cannot find module .../scripts/lib/design-check.mjs`

- [x] **Step 3: 写 `scripts/lib/design-check.mjs`**

```js
// ─────────────────────────────────────────────────────────────
// design:check 的组合校验（纯函数 + fs 读取；CLI 在 scripts/design-check.mjs）
// 对应 specs/design-pipeline/spec.md §5 design:check
// ─────────────────────────────────────────────────────────────
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  readDesign,
  validateDesign,
  generateAll,
  codePathOf,
  compactFrameName,
} from './design-registry.mjs';
import { cssVarsOf } from './design-tokens.mjs';

export function checkGeneratedFresh(design, outDir) {
  const errors = [];
  const expected = generateAll(design);
  for (const [name, content] of Object.entries(expected)) {
    const file = join(outDir, name);
    if (!existsSync(file)) {
      errors.push(`缺少生成物 design/generated/${name} —— 跑 npm run design:build:css`);
    } else if (readFileSync(file, 'utf8') !== content) {
      errors.push(`design/generated/${name} 与源不一致 —— 跑 npm run design:build:css`);
    }
  }
  return errors;
}

export function checkCodePaths(design, repoRoot) {
  const errors = [];
  const allow = design.rewriteAllowlist;
  if (!allow || typeof allow.max !== 'number' || !Array.isArray(allow.ids)) {
    return ['rewrite-allowlist.json 需要 { max: number, ids: string[] }'];
  }
  const allowIds = new Set(allow.ids);
  if (allowIds.size > allow.max) {
    errors.push(`rewrite-allowlist: ids ${allowIds.size} 条超过 max ${allow.max}`);
  }
  for (const id of allowIds) {
    if (!(id in design.components)) errors.push(`rewrite-allowlist 含未知组件: ${id}`);
  }
  for (const [id, c] of Object.entries(design.components)) {
    const rel = codePathOf(c);
    const exists = existsSync(join(repoRoot, rel));
    if (!exists && !allowIds.has(id)) {
      errors.push(
        `组件 ${id} 的代码文件不存在: ${rel}（登记进 rewrite-allowlist，或把 code 改对）`,
      );
    }
    if (exists && allowIds.has(id)) {
      errors.push(`rewrite-allowlist 的 ${id} 已有代码文件（${rel}），删掉这条白名单`);
    }
  }
  return errors;
}

export function checkScreensAssets(design, designDir) {
  const errors = [];
  for (const s of design.screens) {
    for (const rel of [s.png, s.compactPng]) {
      if (typeof rel === 'string' && rel && !existsSync(join(designDir, rel))) {
        errors.push(`屏幕 ${s.id} 的稿图缺失: design/${rel}`);
      }
    }
    try {
      compactFrameName(s.figma);
    } catch (e) {
      errors.push(`屏幕 ${s.id}: ${e.message}`);
    }
  }
  return errors;
}

export function checkDesignDocRefs(design, designDocPath) {
  const errors = [];
  if (!existsSync(designDocPath)) return errors;
  const text = readFileSync(designDocPath, 'utf8');
  const tokenIds = new Set(Object.keys(design.tokens));
  const cssVars = new Set();
  for (const id of tokenIds) for (const v of cssVarsOf(id)) cssVars.add(v);

  for (const m of text.matchAll(/`([^`\n]+)`/g)) {
    const span = m[1].trim();
    if (/^--[a-z0-9-]+$/.test(span)) {
      if (!cssVars.has(span)) errors.push(`DESIGN.md 引用了不存在的 CSS 变量 ${span}`);
    } else if (/^(color|font|type|space|radius)\.[a-z0-9-]+$/.test(span)) {
      if (!tokenIds.has(span)) errors.push(`DESIGN.md 引用了不存在的 token ${span}`);
    } else {
      const comp = span.match(/^comp:([a-z0-9-]+)$/);
      if (comp && !(comp[1] in design.components)) {
        errors.push(`DESIGN.md 引用了不存在的组件 comp:${comp[1]}`);
      }
    }
  }
  return errors;
}

export function runAllChecks({ repoRoot }) {
  const designDir = join(repoRoot, 'design');
  const design = readDesign(designDir);
  const errors = [
    ...validateDesign(design),
    ...checkGeneratedFresh(design, join(designDir, 'generated')),
    ...checkCodePaths(design, repoRoot),
    ...checkScreensAssets(design, designDir),
    ...checkDesignDocRefs(design, join(designDir, 'DESIGN.md')),
  ];
  return { errors, design };
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `node --test scripts/design-check.test.mjs`
Expected: 4 个 test 全部 PASS。

- [x] **Step 5: 写门禁 CLI `scripts/design-check.mjs` 并在 `package.json` 加 `design:check`**

`scripts/design-check.mjs`：

```js
#!/usr/bin/env node
// design:check —— 设计源一致性门禁（schema / 生成物新鲜度 / code 落点 / 白名单 / 稿图 / DESIGN.md 引用）
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAllChecks } from './lib/design-check.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { errors } = runAllChecks({ repoRoot: ROOT });

if (errors.length > 0) {
  console.error(`design:check — FAIL（${errors.length} 项）`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log('design:check — PASS');
```

在 `package.json` 的 `"scripts"` 里加：

```json
"design:check": "node scripts/design-check.mjs",
```

- [x] **Step 6: 全量验证（真实仓库必须 PASS）**

Run:

```bash
npm run design:build:css     # 确保生成物最新（Task 3 已产）
npm run design:check
```

Expected: `design:check — PASS`（如果报 DESIGN.md 引用了不存在的 `--xxx` / token，按报错修正 DESIGN.md 的引用或 tokens.json，不要放松校验）。

- [x] **Step 7: 检查点（不 commit）**

Run: `git status -s`
Expected: 新增 `scripts/lib/design-check.mjs`、`scripts/design-check.mjs`、`scripts/design-check.test.mjs`；`package.json` 修改。

---

### Task 5: 门禁 2 `design:hardcoded`

**Files:**

- Create: `scripts/lib/design-hardcoded.mjs`
- Create: `scripts/design-hardcoded.mjs`
- Test: `scripts/design-hardcoded.test.mjs`
- Modify: `package.json`（加 `design:hardcoded`）

**Interfaces:**

- Consumes: Task 1 的 `design/hardcoded-allowlist.json`。
- Produces:
  - `stripComments(text) → string`（块注释与行注释换成空格，保留换行）
  - `scanText(text) → { match, line, col }[]`
  - `isAllowlisted(relToRenderer, allowlist) → boolean`（`legacy` 里 `/` 结尾按前缀，否则精确匹配）

- [x] **Step 1: 写失败测试 `scripts/design-hardcoded.test.mjs`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scanText, isAllowlisted, stripComments } from './lib/design-hardcoded.mjs';

test('scanText 找 hex/rgb/hsl，忽略行注释与块注释', () => {
  const src = [
    '.a { color: #fff; background: rgba(0, 0, 0, .5); }',
    '  // 说明 #000 不算',
    '/* #123456 也不算 */',
    '.b { color: hsl(10 20% 30%); }',
    '.c { color: var(--ink); border: 1px solid var(--rule); }',
  ].join('\n');
  const hits = scanText(src);
  assert.deepEqual(
    hits.map((h) => h.match),
    ['#fff', 'rgba(', 'hsl('],
  );
  assert.equal(hits[0].line, 1);
  assert.equal(hits[2].line, 4);
});

test('stripComments 保留行号', () => {
  const out = stripComments('a // x\n/* y\nz */\nb');
  assert.equal(out.split('\n').length, 4);
  assert.doesNotMatch(out, /x|y|z/);
});

test('isAllowlisted：目录前缀 / 精确文件', () => {
  const allow = { legacy: ['src/styles/', 'src/lib/debug.ts'] };
  assert.equal(isAllowlisted('src/styles/base/_themes.scss', allow), true);
  assert.equal(isAllowlisted('src/lib/debug.ts', allow), true);
  assert.equal(isAllowlisted('src/lib/coverColor.ts', allow), false);
  assert.equal(isAllowlisted('src/stylesx/a.ts', allow), false);
});
```

- [x] **Step 2: 运行测试确认失败**

Run: `node --test scripts/design-hardcoded.test.mjs`
Expected: FAIL `Cannot find module .../scripts/lib/design-hardcoded.mjs`

- [x] **Step 3: 写 `scripts/lib/design-hardcoded.mjs`**

```js
// ─────────────────────────────────────────────────────────────
// 硬编码颜色扫描（纯函数部分）
// 规则：颜色只能来自生成令牌（var(--x) / tailwind token 类）；
//       #hex / rgb() / rgba() / hsl() / hsla() 都算硬编码；
//       注释里的色值不算（文档用途）。
// ─────────────────────────────────────────────────────────────
const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/g;

export function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|\s)\/\/[^\n]*/gm, (m, lead) => lead + ' '.repeat(m.length - lead.length));
}

export function scanText(text) {
  const clean = stripComments(text);
  const hits = [];
  for (const m of clean.matchAll(COLOR_RE)) {
    const index = m.index ?? 0;
    const before = clean.slice(0, index);
    const line = before.split('\n').length;
    const col = index - before.lastIndexOf('\n');
    hits.push({ match: m[0], line, col });
  }
  return hits;
}

export function isAllowlisted(relToRenderer, allowlist) {
  for (const entry of allowlist.legacy ?? []) {
    if (entry.endsWith('/') ? relToRenderer.startsWith(entry) : relToRenderer === entry)
      return true;
  }
  return false;
}
```

- [x] **Step 4: 运行测试确认通过**

Run: `node --test scripts/design-hardcoded.test.mjs`
Expected: 3 个 test 全部 PASS。

- [x] **Step 5: 写门禁 CLI `scripts/design-hardcoded.mjs` 并在 `package.json` 加 `design:hardcoded`**

`scripts/design-hardcoded.mjs`：

```js
#!/usr/bin/env node
// design:hardcoded —— 渲染层源码禁止硬编码颜色（旧文件由 design/hardcoded-allowlist.json 豁免）
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanText, isAllowlisted } from './lib/design-hardcoded.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RENDERER = join(ROOT, 'packages/renderer');
const SCAN_ROOT = join(RENDERER, 'src');
const ALLOW = JSON.parse(readFileSync(join(ROOT, 'design/hardcoded-allowlist.json'), 'utf8'));
const EXT = /\.(scss|css|ts|tsx)$/;
const SKIP = /(\.test\.|\.spec\.|\.d\.ts$)/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name !== 'node_modules' && name !== '__tests__') walk(full, out);
    } else if (EXT.test(name) && !SKIP.test(name)) {
      out.push(full);
    }
  }
  return out;
}

const violations = [];
for (const file of walk(SCAN_ROOT)) {
  const rel = relative(RENDERER, file).split('\\').join('/');
  if (isAllowlisted(rel, ALLOW)) continue;
  for (const hit of scanText(readFileSync(file, 'utf8'))) {
    violations.push(`packages/renderer/${rel}:${hit.line}:${hit.col}  ${hit.match}`);
  }
}

if (violations.length > 0) {
  console.error(
    `design:hardcoded — FAIL（${violations.length} 处，改用 var(--token) 或 tailwind token 类）：`,
  );
  for (const v of violations) console.error(`  ${v}`);
  process.exit(1);
}
console.log('design:hardcoded — PASS（0 处硬编码颜色）');
```

在 `package.json` 的 `"scripts"` 里加：

```json
"design:hardcoded": "node scripts/design-hardcoded.mjs",
```

- [x] **Step 6: 在真实仓库运行门禁**

Run: `npm run design:hardcoded`
Expected: `design:hardcoded — PASS`。
如果报了不在白名单里的旧文件，把**缺失的旧路径**补进 `design/hardcoded-allowlist.json` 的 `legacy`（仅限旧 AETHER 遗留文件，不要为新建文件加白名单）。

- [x] **Step 7: 检查点（不 commit）**

Run: `git status -s`

---

### Task 6: `package.json` 收口 + `test:ci` 接线 + 全量验证

**Files:**

- Modify: `package.json`（`test:ci` 追加 4 个 `--test` 文件与 2 条门禁）

**Interfaces:**

- Consumes: 前五个 Task 的全部脚本与测试。

- [x] **Step 1: 改 `package.json` 的 `test:ci`**

找到 `test:ci` 字符串的结尾：

```
... && node scripts/figma-collector-typecheck.mjs"
```

在其后追加（仍在同一个双引号字符串内）：

```
 && node --test scripts/design-tokens.test.mjs scripts/design-registry.test.mjs scripts/design-check.test.mjs scripts/design-hardcoded.test.mjs && node scripts/design-check.mjs && node scripts/design-hardcoded.mjs
```

- [x] **Step 2: 跑 4 个新测试文件**

Run:

```bash
node --test scripts/design-tokens.test.mjs scripts/design-registry.test.mjs scripts/design-check.test.mjs scripts/design-hardcoded.test.mjs
```

Expected: 全部 PASS（tokens 6 · registry 5 · check 4 · hardcoded 3）。

- [x] **Step 3: 跑两条新门禁**

Run:

```bash
npm run design:check
npm run design:hardcoded
```

Expected: 两条都 PASS。

- [x] **Step 4: 验证 `package.json` 合法、`test:ci` 可扩展（不跑整条，只校验语法）**

Run:

```bash
node -e "JSON.parse(require('fs').readFileSync('package.json','utf8')); console.log('package.json ok')"
```

- [x] **Step 5: 检查点（不 commit）+ 报告**

Run: `git status -s`
向用户报告：新增 / 修改文件清单、4 个测试与 2 条门禁的输出、未提交。
**不要** `git add` / `git commit`——等用户明确说 commit。

---

## Self-review 记录（写计划时自查）

- **Spec 覆盖**：spec §2（design/ 源、tokens/components/screens/trace）→ Task 1/2/3；§4 生成层（tokens.css / tailwind.tokens.cjs / component-props.ts）→ Task 2/3；§5 前两条门禁 → Task 4/5；§6 第 4 步的「挂进 test:ci」在本计划只挂 `design:check` + `design:hardcoded`（旧 AETHER 门禁摘除与 `design:visual` 归 Plan 3；`design:figma-drift` 归 Plan 2）。
- **类型一致性**：`code` 字段统一以 `src/` 开头（相对 `packages/renderer/`），`codePathOf` 拼 `packages/renderer/`；`compactFrameName` 只接受含 `1440` 的帧名；Token id 用 kebab-case（`type.lyric-now` → `--fs-lyric-now`）。
- **无占位符**：本计划所有步骤都有可直接落盘的文件内容或命令；不需要引用外部文档补全。

## 后续计划（不在本计划执行）

- **Plan 2 — Figma 生成与漂移门禁**：`scripts/lib/design-figma-plan.mjs`（注册表 → Figma plan，含颜色解析）、`scripts/design-figma-plugin/`（本地插件：变量/文本样式/组件集/四页屏幕 + 导出 `figma-state.json`）、`scripts/design-build-figma.mjs`（`design:build:figma`）、`scripts/design-figma-drift.mjs`（`design:figma-drift`）、mock 冒烟测试；需要用户在 Figma 桌面端执行四步人工操作（新建空白文件 `Maestro · Editorial` → 导入插件 → 运行 → 导出并提交 `figma-state.json`）。

- **Plan 3 — 渲染层按屏重写与视觉基线**：按 `design/DESIGN.md` + `design/mock/` 重写 `src/ds/**` 12 个组件与 player / search / liked / states 四屏，接入 `design/generated/tokens.css` 与 `tailwind.tokens.cjs`，逐屏加入 `design:visual` Playwright 基线，摘除旧 AETHER 门禁（`tokens:check` / `figma:diff` / `layout:ratchet` / `figma:quality` 等），最后单独确认清理旧样式与旧脚本。
  - Plan 3 接线注意（终审遗留）：① `design:hardcoded` 目前**没有** `tokens.css` 豁免（生成物在 `design/generated/` 所以不触发）——若 Plan 3 把 `tokens.css` 放进 `packages/renderer/src/styles/`，要给生成文件显式豁免，不要写进 legacy 白名单；② 删旧文件时同步删 `design/hardcoded-allowlist.json` 的对应条目，并相应下调 `rewrite-allowlist.json`。

## 执行记录（Plan 1，2026-12-17）

- **6/6 任务完成**（SDD 子代理逐任务执行 + 每任务 spec/quality 评审）；改动在**工作区未提交**（按仓库规则 commit 等用户明确说）。
- 产物：`design/`（`tokens.json` 33 token / `components.json` 12 组件 / `screens.json` 6 屏 / 两份白名单 / `DESIGN.md` / `screens/` 12 稿 / `mock/` 11 文件）+ `design/generated/` 4 个生成物；`scripts/lib/design-{tokens,registry,check,hardcoded}.mjs`；`scripts/design-{build-css,check,hardcoded}.mjs`；4 个测试文件。
- 验证：4 个测试文件 21/21 通过；`npm run design:build:css` 幂等（4 生成物 sha256 不变）；`npm run design:check` PASS；`npm run design:hardcoded` PASS（扫 64 个渲染层文件、白名单跳过 57 个、0 违规）；`package.json` 的 `test:ci` 末尾已追加「4 个 `node --test` 文件 + 2 条门禁」；全量 `npm test` 通过（exit 0；renderer 65 文件 / 810 测试全绿，server / electron 全绿）。
- 最终整分支评审：PASS（1 条 Important：DESIGN.md 正文缺 token / `comp:` ID；3 条建议 Minor）。修复波次已处理这 4 条并经 scoped 复审确认全部 ADDRESSED、无新 Critical/Important 破坏；其余 Minors（`COLOR_RE` 大小写/长度边界、Tailwind/TS 键引号防御、`Object.hasOwn`、`validateDesign` 顶层形状守卫等）记 deferred。
- 实现与计划的 3 处偏差（已评审认可）：`tokens.json` 把 Title 行拆为 `type.title`(46)/`type.query`(40)，共 9 个 textStyle；新组件代码路径用 `src/ds/**` 避开旧 `src/components/ui/Button.tsx`；`design/DESIGN.md` 正文补齐 token ID 与 12 个 `comp:` 引用（spec §2.4 要求）。

## 执行记录（换成封面故事，2026-12-30）

对应 `spec.md` §6 第 2 步。

- [x] 颜色默认值、取色参数、连续字号和间距：`design/tokens.json`（37 个令牌 + `palette`）
- [x] 生成器：`scripts/lib/design-tokens.mjs`、`scripts/lib/design-registry.mjs`，新增 `palette-params.ts` 和 `screens.js`
- [x] 门禁加两项：默认颜色对比度、参考稿页面存在（`scripts/lib/design-check.mjs`）
- [x] 组件表 35 个、画面表 75 张：`design/components.json`、`design/screens.json`
- [x] 参考稿：`design/mock/`，曲库换成编的，颜色和字号改读生成物
- [x] 规范：`design/DESIGN.md`
- [x] 取色测试：`scripts/design-palette.test.mjs`，60 张随机色块 × 4 种配色
- [ ] 取色模块写进渲染层，读 `palette-params.ts`（跟播放页一起做）
- [ ] 颜色太脏或太艳时退回默认值（跟播放页一起做）
