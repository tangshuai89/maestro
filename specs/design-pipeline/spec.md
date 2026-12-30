# 设计溯源流水线

> 状态：2026-12-17 与用户逐节确认（范围 / 路线 / 三节设计）；**2026-12-25 按新决策修订，见 §0**；2026-12-30 `design/` 换成封面故事。
> 范围：**设计源 → 代码 → 门禁** 一条单向主链。Figma 不在主链上（§3）。
> 旧 AETHER Figma 文件、旧主题样式、那套 100+ 门禁脚本**全部弃用、不迁移**。

## 0. 2026-12-25 改了什么

依据：决策记录《Maestro：前端界面重写，后端保留算法、按需改接口》。

| 项目     | 原来                                        | 现在                                                     |
| -------- | ------------------------------------------- | -------------------------------------------------------- |
| 视觉     | 杂志 Editorial（`.superdesign/editorial/`） | 封面故事（`design/mock/`）                               |
| 颜色     | 亮、暗两套写死的值                          | 从封面算，令牌里放默认值和取色参数（§2.1）               |
| 字号间距 | 窗口 1340px 处一刀切成两档                  | 随窗口连续变化                                           |
| Figma    | 主链的一环                                  | 默认不做，有人要在 Figma 里改稿时再做                    |
| 门禁     | 4 条                                        | 3 条，少了 Figma 漂移                                    |
| 页面重写 | 本流水线分四屏做                            | 归 `specs/frontend-rewrite/`，这里只管设计源、生成和门禁 |

`design/` 已经换成封面故事（§6 第 2 步）。稿子原来在 `.superdesign/round5/`，现在只留 `design/mock/` 这一份。

## 1. 背景与目标

AETHER 时代的问题：Figma 稿是手画的扁平稿，组件/变体/变量是事后用脚本往上补的；
「设计 ↔ 代码」之间靠 100+ 个脚本、手动桌面插件步骤和一堆漂移门禁事后同步，
图稿本身并不是源头（快照里 25/35 契约还是 draft、dump 被手改过）。

这次重做样式，从第一张稿开始就让设计成为可追溯的源头：

```
design/ 设计源（tokens.json + components.json + screens.json + DESIGN.md）
   ├─→ design:build:css    → CSS 变量 / Tailwind 主题
   └─→ 门禁                → design:check / design:hardcoded / design:visual
```

**目标**：改一个字号、间距或默认颜色只动 `tokens.json` 一处；加一个组件在 `components.json` 登记后
三个环节（代码 / 变体 / 视觉基线）由门禁共同看住；任取一个 CSS 变量或 React 组件都能经
`trace.json` 反查 design ID。

**非目标（范围外）**：页面重写、播放逻辑搬迁、接口增改、删除旧界面（都归 `specs/frontend-rewrite/`）；figma-remote。

## 2. 设计源：`design/`

仓库根下新建 `design/`，唯一设计源。所有派生物由脚本产出，不手改：

```
design/
  DESIGN.md          # 人读规范，正文引用 ID
  tokens.json        # 机读令牌和取色参数（唯一数值来源）
  components.json    # 组件注册表：ID / 变体轴 / 代码文件 / Figma 组件名
  screens.json       # 画面注册表：ID / 分组 / 主题 / 窗口大小 / 在参考稿里的位置
  mock/              # 可渲染的参考稿，读 generated/ 里的令牌和画面清单
  rewrite-allowlist.json  # 重写期允许 code 路径尚未存在的组件 ID 白名单（只许缩不许涨）
  generated/         # 脚本产物（不手改）：tokens.css、tailwind.tokens.cjs、component-props.ts、palette-params.ts、screens.js、trace.json
```

做 Figma 时才会多出 `generated/figma-payload.json`、`generated/figma-plugin/` 和回读快照 `figma-state.json`。

约束：

- **数值只出现在 `tokens.json`，`tokens.json` 的值只由脚本写出去**。`mock/` 不是源头，与规范不一致时以 tokens 为准。
- **真实专辑封面和曲库不进仓库**。参考稿里的歌是编的（`mock/data.js`），封面按歌名生成（`mock/sleeve.js`）。
  本机有 `.superdesign/tmp/round5/data.js` 时参考稿改用真实曲库，这个目录被 git 忽略。
- **稿图不进仓库**，要看就从参考稿现出：`node design/mock/render.mjs`，写到 `.superdesign/tmp/design-mock/`。
  75 张图一改全改，放进 git 只会越积越大。

### 2.1 `tokens.json`

节选：

```json
{
  "version": 2,
  "tokens": {
    "color.page": { "type": "color", "value": { "light": "#ece2cd", "dark": "#1b1815" } },
    "font.serif": { "type": "fontFamily", "value": "'Songti SC', 'Source Han Serif SC', serif" },
    "type.row": {
      "type": "textStyle",
      "font": "serif",
      "weight": 600,
      "size": 18,
      "lineHeight": 1.35
    },
    "type.title": {
      "type": "textStyle",
      "font": "serif",
      "weight": 900,
      "size": { "min": 27, "max": 108, "vw": 6.6, "vh": 11.2 },
      "lineHeight": 1.1
    },
    "space.4": { "type": "dimension", "value": 16 },
    "space.pad": { "type": "dimension", "value": { "min": 24, "max": 56, "vw": 3.4 } }
  },
  "palette": {
    "contrast": { "ink": { "on": "page", "min": 7 } },
    "page": { "cover-dark": { "L": [0.17, 0.4], "C": 0.105 } }
  }
}
```

- 类别：`color.*`、`font.*`（字体栈）、`type.*`（字阶；`font` 字段引用 `font.<name>` 的 `<name>`）、
  `space.*` / `radius.*`（`dimension`）。
- **颜色 = 默认值 + 取色参数**：
  - 每个页面颜色在 `tokens.json` 里有亮、暗两个默认值，封面颜色没算出来、或者算出来不能用时用它；
  - 有封面时，由程序从封面算出同名变量，写在页面元素上，盖掉默认值。算法照 `design/mock/palette.js`；
  - 对比度下限放在 `palette.contrast`，算法和门禁读同一份：正文 7，小字和强调字 5，图形用的强调色 3.2，播放键上的图标 3。
    小字定 5 是给鼠标停在列表行上时留的余量，那时还要有 4.5；
  - 底色的亮度和彩度范围放在 `palette.page`（OKLCH）。封面右边缘是纯色时直接用那个颜色，不受范围限制，只要求对比度。
- **字号和间距随窗口连续变化**：令牌写最小值、最大值和随窗口宽度的比例（`vw`），生成 `clamp()`；
  还要受高度限制的再写 `vh`，取两者里小的。固定不变的直接写数字。不再有 `compactSize` / `compactValue` 和 1340px 那一档。
- **命名映射（生成器与检查器共用同一个函数，杜绝旧管线 P1 那种两处映射不一致）**：
  - `color.<name>` → CSS `--<name>`（`color.page` → `--page`，`color.accent-text` → `--accent-text`）
  - `font.<name>` → CSS `--<name>`（`--serif` / `--serif-ja` / `--sans-ko` / `--sans` / `--wordmark`）
  - `type.<name>` → CSS `--fs-<name>`、`--lh-<name>`；Figma Text Style `Maestro/Type/<name>`
  - `space.<name>` → CSS `--space-<name>`；`radius.<name>` → CSS `--radius-<name>`
  - Figma 变量名：`Maestro/color/<name>`、`Maestro/space/<name>`、`Maestro/radius/<name>`
- 映射里的 Figma 名字只有做 §3 时才用得上，生成器保留不删。

### 2.2 `components.json`

```json
{
  "components": {
    "lyric-line": {
      "title": "一句歌词",
      "code": "src/ds/lyrics/LyricLine.tsx",
      "figma": "LyricLine",
      "variants": { "tone": ["normal", "current", "hover"] }
    }
  }
}
```

- 字段：`title`（中文名）、`code`（相对 `packages/renderer/` 的路径，以 `src/` 开头，生成器拼前缀 `packages/renderer/`）、`figma`（Figma 组件集名）、
  `variants`（变体轴 → 取值；无变体为 `{}`）。
- 重写期：`code` 路径尚不存在的组件必须列在 `rewrite-allowlist.json`；`design:check` 对该白名单只允许缩小。
- 现在登记了 35 个，都还没写，所以全在白名单里。写完一个，`design:check` 会要求把它从白名单删掉。

### 2.3 `screens.json`

```json
{
  "screens": [
    {
      "id": "player-reason",
      "group": "播放页",
      "title": "队列来自推荐，下一首带理由",
      "theme": "light",
      "size": [1440, 900],
      "page": "index.html",
      "view": "player",
      "sub": "reason",
      "song": 8
    }
  ]
}
```

- 一共 75 张。`specs/frontend-rewrite/feature-map.md` 按这里的编号写，改编号要两边一起改。
- `page`、`view`、`sub`、`song` 是这张画面在参考稿里的位置，`trace.json` 会拼成能直接打开的地址。
- 视口：平时看 1440×900，窗口大小相关的看 960×640、1200×800、1920×1200。
- Figma 帧命名（只有做 §3 时才用）：`<编号> · <Light|Dark> · <宽>×<高>`。

### 2.4 `trace.json`（生成）

由注册表 + 产物自动生成，把名字绑在一起（Figma 那一列只有做 §3 时才用）：

```
token      design id "color.page"  ↔ CSS var "--page"  ↔ Figma 变量 "Maestro/color/page"
component  design id "lyric-line"  ↔ 代码 "packages/renderer/src/ds/lyrics/LyricLine.tsx" ↔ Figma 组件集 "LyricLine"
screen     design id "player"      ↔ 参考稿 "mock/index.html#view=player&…" ↔ Figma 帧 "player · Light · 1440×900"
```

`DESIGN.md` 里的引用写成行内代码（token 写 `color.page`，组件写 `comp:lyric-line`），由 `design:check` 校验存在。

## 3. Figma 侧生成（默认不做）

> 2026-12-25 起不在主链上：现在没有人在 Figma 里改稿，生成了也只是多一份要同步的东西。
> 等有人要在 Figma 里改稿时再做，同时加回门禁 `design:figma-drift`：提交的 `figma-state.json` 与
> `tokens.json` / `components.json` / `screens.json` 的变量名、模式、组件集、变体名、帧名对得上，
> 对不上就提示「重跑插件 → 导出 → 提交」。下面的页数和帧数按当时的清单来。

- **新文件**：新建一个空白 Figma 文件 `Maestro · Editorial`（唯一一次手动创建）；之后内容全部由本地插件写入。
  走 Figma 桌面端 Design 模式的本地开发插件（`Plugins → Development → Import plugin from manifest`），
  不走 figma-remote、不需要 MCP 席位、不耗 MCP 配额。
- **产物**：`design:build:figma` 产出 `design/generated/figma-plugin/`（`manifest.json` + `code.js`，payload 内联），
  在 Figma 桌面端导入并运行一次。
- **文件四页**：
  1. `01 · Foundations` — README 帧（读法、token 清单、溯源说明）、色板（Light / Dark 两个变量 mode 的实例）、
     字阶样张（Text Styles）、间距与圆角标尺（Number 变量）。
  2. `02 · Components` — 每个 Component Set 一个：Auto Layout、变体齐全、填充/描边全部绑定变量；
     description 写 `ds:<id> · code:<path>` 契约；有文案的组件用 TEXT 组件属性而非烘死文本。
  3. `03 · Screens` — 12 帧（`<Screen> · <Light|Dark> · <1440|1280>`），全部用组件实例拼、Auto Layout 撑开；
     亮暗主题使用变量 collection 的显式 mode 覆盖，不复制两套颜色。
  4. `04 · Handoff` — trace 对照表（token ↔ CSS 变量 ↔ Figma 变量；组件 ↔ 代码 ↔ 组件集；屏 ↔ 稿图 ↔ 帧）。
- **幂等 + 全量重建**：插件建出的页面带生成标记，重跑时整页重建（`01`/`03`/`04` 一起重建，`02` 的组件集按注册表重建），
  不做增量改画布，避免手改造成漂移。
- **回读**：插件带导出命令，把当前文件的变量名/模式、组件集/变体、帧名导出为 `design/figma-state.json` 提交入仓；
  CI 只对比这份快照（`design:figma-drift`），不直连 Figma。
- **字体**：Songti SC / Didot / PingFang SC / SF Mono 必须在 Figma 本机字体列表里。插件启动先跑字体探测，
  缺失的逐个列出清单；字体样式名先查后写，不凭记忆写（旧坑：`JetBrains Mono` 没有 `Semi Bold`）。
- **不可自动化步骤（人工，Figma 桌面端）**：新建空白文件 → 导入本地插件 → 点运行 → 跑导出并提交 `figma-state.json`。

## 4. 代码侧

- **只自动生成一层**：`design:build:css` 产出 `design/generated/` 里的 `tokens.css`
  （`:root` 亮色默认值、`[data-theme="dark"]` 暗色默认值，颜色另外注册成 `@property`，换歌时才能渐变）与
  `tailwind.tokens.cjs`（被 `tailwind.config.js` 引用来扩展 theme）；另产出 `component-props.ts`
  （由 `components.json` 的变体轴推导的 props 枚举类型）和 `palette-params.ts`（取色模块读的参数）。
- **参考稿用的画面清单**也由它产出（`screens.js`），出图和自查脚本读同一份。
- **取色是运行时的事**：取色模块把算出来的颜色写成同名 CSS 变量，组件只认变量，不关心颜色是默认的还是算的。
- **组件代码不自动生成**：重写时照 DESIGN.md + mock 手写或 agent 写，但只能用生成的变量和 token 类：
  - 文件路径 = `components.json` 的 `code` 字段；
  - 变体轴 = 组件 props（如 `LyricLine.tone`、`TrackRow.state`、`Button.tone`），
    枚举与 `component-props.ts` 一致；
  - 组件根元素带 `data-ds="<id>"`（如 `data-ds="lyric-line"`），供视觉回归与排查定位。
- **旧代码边界**：旧界面在切换之前原样不动，新界面不引用它的样式。切换那天一次删掉，见 `specs/frontend-rewrite/`。
- **清理另行处理**：旧 `.superdesign/`、旧 AETHER 文档是独立清理项，不在这里顺手删。

## 5. 门禁（3 条，全部可在 CI 里跑）

| 名称               | 检查什么                                                                                                                                                                                                                                                      | 触发      | 失败输出                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ----------------------- |
| `design:check`     | `tokens.json` 重建出的 CSS / Tailwind / props 类型与提交一致；`trace.json` 每条引用可解析；DESIGN.md 引用的 token / `comp:` ID 存在；默认颜色不低于对比度下限；画面指向的参考稿页面存在；`components.json` 的 `code` 路径存在（重写期查白名单，白名单只许缩） | 每次 PR   | 具体 ID 与缺失处        |
| `design:hardcoded` | 渲染层源码禁止裸 hex / rgb / hsl 颜色（`tokens.css` 与白名单除外），必须 `var(--…)` 或 tailwind token 类                                                                                                                                                      | 每次 PR   | 文件行号 + 建议 token   |
| `design:visual`    | Playwright 截真实应用，四种窗口（960×640、1200×800、1440×900、1920×1200）× 亮暗，与基线比对；同时查文字重叠、内容撑破、对比度，做法照 `design/mock/check.mjs`                                                                                                 | UI 改动时 | 差异图 + 对应 screen id |

- `design:visual` 必须能抓出坏改动：故意改坏几处，要红。
- 旧的 AETHER 门禁不再维护，也不迁到新界面：`tokens:check`（AETHER dump 对比）、`figma:diff`、`layout:ratchet`、
  `figma:quality`、`figma:payload` 相关项等。旧界面还在用，所以切换之前留在 `test:ci` 里，切换那天一起摘掉。

## 6. 落地顺序

1. **建 `design/` 源**：✅ 2026-12-17 完成，内容是 Editorial（`tasks.md` 的 Plan 1）。
2. **把 `design/` 换成封面故事**：✅ 2026-12-30 完成，记录在 `tasks.md` 末尾。取色模块还没写进渲染层，跟播放页一起做。
3. **写新界面，先播放页**：归 `specs/frontend-rewrite/`。每做完一页，挂进 `design:visual` 基线。
4. **切换**：功能对照表每一行都有着落以后，一次换成新界面，同时删旧界面、旧样式、旧门禁，更新 `test:ci`。
5. **（可选）Figma**：有人要在 Figma 里改稿时做 §3。

## 7. 完成判据

- 改一个字号、间距或默认颜色：只动 `tokens.json` → `design:build:css` → CSS / Tailwind 一致；
- 加一个组件：登记进 `components.json` → 有代码文件 + props 对应变体 + 视觉基线，
  缺一项被 `design:check` / `design:visual` 拦下；
- 任取一个 CSS 变量或组件，都能从 `trace.json` 查回 design ID；
- 随机抽 60 张封面，算出来的颜色都不低于 §2.1 的对比度下限（CI 里用随机色块，`scripts/design-palette.test.mjs`；真实封面在本机跑 `design/mock/check.mjs`）；
- 3 条门禁在 CI 里都能跑，旧门禁已经摘掉。

## 8. 风险与边界

- **颜色看封面**：对比度能保证，好不好看不能。随机 60 张里有 3 张不够好看（Claude 的主观判断）。
  算出来太脏或太艳时要退回默认值，这个兜底稿子里还没做，接真实播放器时补。
- **字体**：标题用 macOS 自带的宋体（Songti SC）。现在只打 macOS 包，没有问题；以后要上别的系统，得带上开源替代字体。
- **mock 漂移**：颜色、字号、页边距和画面清单直接读生成物，不会漂；单个组件的内部间距和行高仍写在 mock 的 CSS 里，
  以后以真实组件为准，不回头改 mock。
- **旧资产**：旧 AETHER Figma 文件归档不删。
