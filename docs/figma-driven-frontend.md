# Figma 驱动前端改造方案 — AETHER 宇宙剧场

> 目标：让 `FtbRZXvzlCp4Sq9e322cQQ`（Maestro AETHER Music Player）成为 **AI 可直接消费的设计稿**：
> 组件化 + 变体 + 令牌绑定 + 动效规格化，使 coding agent 能通过 Figma REST API / Dev Mode MCP
> 读取设计稿，直接生成/同步 React + SCSS 代码。
>
> 本文档基于仓库历史材料编写（已归档到 `docs/_archive/figma-history/`）：
> `figma-aether-spec.md`（v1 规格）、`figma-aether-v2-plan.md`（v2 设计语言）、
> `figma-v3-command.md`（v3 脚本稿，已废）。当前构建权威：
> `.superdesign/init/`（代码端组件盘点）+ `.mcp.json`（已配置官方 `figma-remote` MCP）。
>
> 📌 **本文档描述的是「把这一份稿子改到位」的手写方案**（v4 已完成，见 `docs/d-series-status.md`）。
> 若目标是**换一份没被人读过的新老稿**，走通用化管线：`docs/figma-legacy-retrofit.md`
> （读 → 聚类出组件候选 → 生成 use_figma 段 → 物化），工具在 `scripts/figma-retrofit-*`。

---

## 0. 现状盘点（为什么现在还不能 AI 驱动）

| 维度     | 现状                                | 问题                                                                                                                                  |
| -------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 文件结构 | 单 frame `AETHER — Canvas` 1440×900 | 没有 Pages 分层，AI 无法区分「令牌 / 组件 / 屏幕」                                                                                    |
| 组件化   | 无组件，全是普通 frame              | AI 拿到的是扁平节点树，无法识别可复用单元、无法生成 React 组件                                                                        |
| 变体     | 无                                  | 交互状态（hover/active/playing…）在画布里没有表达，代码状态映射全靠猜                                                                 |
| 令牌     | 有 AETHER 变量组（颜色为主）        | 变量没绑定到节点（很多是脚本硬编码的 hex）；spacing/radius 只是名字里的数字，不是 number 变量；无 effect styles；无 typography styles |
| 动效     | 无（零原型连线）                    | Figma 里唯一的动效载体是原型交互，现在完全没建                                                                                        |
| 命名     | 部分语义化，混有机器名              | AI 读图靠命名，命名就是给 AI 看的文档                                                                                                 |
| 覆盖范围 | 只有「正在播放」主视图              | 缺 SourceSelect / Search / Liked / Settings / 登录 / 空态 / 错误态等屏幕                                                              |

**结论**：当前文件是「给设计师看的渲染图」，不是「给 AI 看的组件库」。改造核心 = 把一张图拆成
四层结构（Foundations → Components → Screens → Motion）。

---

## 1. 文件结构：拆成 4 个 Page（AI 按 Page 分阶段读取）

```
📄 Maestro AETHER Music Player
├─ 01 · Foundations     # 令牌 + 设计系统说明（AI 第一步读这里）
├─ 02 · Components      # 组件库（component set + variants）
├─ 03 · Screens         # 屏幕，全部用组件实例组装，禁止裸画
└─ 04 · Motion          # 原型 flows + MOTION SPEC 表 + storyboard
```

- **`01 · Foundations`** 顶部放一个 **README frame**：用纯文本写清文件结构、命名规范、令牌清单、
  动效编码约定、代码映射表（Figma 变量 ↔ CSS 变量）。AI 每次审计第一件事就是读它。
- **`03 · Screens`** 里的 frame 全部由 `02` 的组件实例构成（组件可以改属性，但结构来自库）——
  这样 AI 才能从屏幕反查出"哪些是组件、哪些是实例参数"。

---

## 2. 令牌层：从「一组颜色」升级为「完整设计系统」

### 2.1 变量集合与层级

Figma Variables 必须分两层 + 别名链，AI 才能理解语义：

```
AETHER/Color/primitive/*      # 原始色：neon-cyan #00E5FF / electric-purple #5B2BFF …
AETHER/Color/semantic/*       # 语义色，alias 到 primitive：
                              #   accent → primitive/neon-cyan
                              #   accent-hover → 衍生色
                              #   text/main|dim|muted
                              #   glass/fill|stroke
                              #   status/liked → heart-red …
                              #   platform/qq|netease|deezer|spotify
AETHER/Spacing/*              # NUMBER 变量：2/4/8/12/16/24/32/48/64/96（现在是名字带数字，要改成真 number 变量）
AETHER/Radius/*               # NUMBER 变量：8/12/16/20/24
AETHER/Type/*                 # Typography 变量（或直接建 Text Styles，两者都做）
AETHER/Motion/duration/*      # NUMBER 变量：fast 120 / base 240 / slow 400 / xslow 700（ms）
```

### 2.2 必补的三类 Styles（变量之外的样式资产）

| 类型          | 内容                                                                               | 为什么 AI 需要                                                                                         |
| ------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Text Styles   | `AETHER/Display-44`、`Title-28`、`Body-16`、`Caption-12`、`Mono-10`（含字重/字距） | 字体是变量管不了的属性，API/MCP 能列出 styles，AI 才能映射到 SCSS                                      |
| Effect Styles | `glass-card`、`glass-overlay`、`glow-cyan`、`glow-purple`                          | 现在玻璃是「fill 透明度 + 描边」模拟的，没有 style；真玻璃要 background blur，必须用 Effect Style 定义 |
| Grid/布局     | 8pt 网格说明（README 里写）                                                        | 代码端 spacing 全靠它对齐                                                                              |

### 2.3 绑定纪律（最重要的一条）

- **所有节点颜色必须引用变量，禁止硬编码 hex**（现在 v3 脚本大量直接 setFills）。
- AI 审计时通过 `fillStyleId` / `boundVariables` 判断"这个值来自哪个 token"；
  绑定不完整 = AI 拿到一堆孤儿颜色，无法生成语义化 CSS。

### 2.4 代码映射（单一事实源）

| Figma                          | 代码端                            |
| ------------------------------ | --------------------------------- |
| `AETHER/Color/semantic/accent` | `--accent`（`base/_tokens.scss`） |
| `AETHER/Spacing/8`             | `--space-2`                       |
| `AETHER/Radius/16`             | `--radius-md`                     |
| `AETHER/Type/Display-44`       | `.display-44` 或组件样式          |

把这张表写进 README frame + 仓库文档，AI 每次同步先读它。现有代码端的
`--accent / --space-* / --radius-* / --ease-*` 命名尽量与 Figma 侧对齐，或提供映射表。

---

## 3. 组件化：从代码盘点反推组件清单

`.superdesign/init/` 已经把代码端组件盘点好了，反过来就是 Figma 该建的组件。

### 3.1 原子组件（Primitives）

| 组件               | Variant 属性                                                                                                        | 对应代码                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `Icon/Button`      | tone=`glass\|neon\|outline`，size=`28\|40\|64`，state=`default\|hover\|active\|disabled\|focus`，boolean `iconOnly` | `.titlebar-btn`、控制按钮  |
| `Badge/Platform`   | platform=`qq\|netease\|deezer\|spotify`，state=`idle\|active\|liked`                                                | 平台徽章（Q/N/D/S）        |
| `Tag/Hud`          | tone=`cyan\|purple\|dim`，boolean `live`                                                                            | `NEURAL FEED`、`HI-RES` 等 |
| `Progress/Seekbar` | state=`idle\|hover\|dragging`，value=0–100%（实例可换）                                                             | 底部进度条                 |
| `Text/…`           | 直接用 Text Styles                                                                                                  | —                          |

### 3.2 复合组件（由原子实例组装，用 component properties 暴露参数）

| 组件                 | 关键属性                                              | 状态变体                                    |
| -------------------- | ----------------------------------------------------- | ------------------------------------------- |
| `Cover/Art`          | 图片（instance swap 槽位）、boolean `playing`         | 播放中呼吸光晕 vs 静止                      |
| `Track/Info`         | text 属性：曲名/艺术家/专辑                           | —                                           |
| `Lyrics/Line`        | text 属性                                             | state=`prev\|current\|next`（+ 青色指示条） |
| `Card/Reco`          | text：曲名/艺术家，number：match%                     | state=`default\|hover`                      |
| `Controls/Transport` | boolean `shuffle`、`repeat(off\|all\|one)`、`playing` | playing / paused（播放键变体）              |
| `Panel/Glass`        | boolean `header`、text 标题                           | —                                           |

### 3.3 组件化纪律（AI 友好度决定项）

1. **每个组件：auto-layout + 令牌绑定 + description 写动效/交互说明**。description 是 AI 最爱的字段。
2. **变体不是越多越好**：每个组件 ≤2–3 个 variant property，每个属性 ≤4–6 个值。
   正交变体会爆组合数（3×3×4=36 个变体），AI 和人都维护不动。布尔/文本/换图用
   **component properties**（boolean / text / instance swap）解决，不堆变体。
3. **变体命名 = 代码状态命名**：`state=default|hover|active|disabled` 直接对应 CSS
   `:hover / .active / [disabled]`，AI 无需翻译。
4. **同一组件的变体之间图层名必须一致**（Smart Animate 匹配 + AI diff 的前提）。
5. **每个组件一个 description 模板**：

   ```
   Used in: Screens/03 · NowPlaying
   States: default | hover | active | disabled
   Motion: press → 120ms scale(0.96) ease-out; hover glow via glow-cyan effect style
   Tokens: AETHER/Color/semantic/accent, AETHER/Radius/full
   ```

---

## 4. 动效规格化（AI 不落下动效的关键）

Figma 没有关键帧时间线，动效必须用 **三层编码** 表达，AI 才能完整读取：

### 4.1 层一：变体即关键帧 + 原型连线（机器可读的动效）

- 每个动效 = 一组变体 + 原型 interaction（trigger=`whileHover` / `onTap`，
  transition=`Smart Animate`，duration + easing 填真实值）。
- **REST API 的 file JSON 里节点带 `interactions` 字段**（transition 参数、连线方向都在里面），
  Dev Mode MCP 也能查原型信息 —— 这是 AI 读动效的主通道。
- 硬前提：Smart Animate 要求跨变体图层名一致，所以第 3.3 条的命名纪律同时也是动效纪律。

### 4.2 层二：MOTION SPEC 表（人 + AI 都读的文本规格）

放在 `04 · Motion` 页，每行一条，格式固定、机器可解析：

```
组件            触发            动画                时长    缓动                       备注
Btn/Play       tap            scale 0.96→1         120ms   cubic-bezier(.34,1.56,.64,1)  spring 回弹
Btn/Play       playing        glow pulse ∞          2400ms  ease-in-out                循环
Lyrics/Line    track time     行切换 fade+slide-up   240ms   cubic-bezier(.16,1,.3,1)    stagger 40ms
Card/Reco      hover          lift y-2 + glow        160ms   ease-out
Panel/Glass    open           蒙层淡入 + 面板 fade-up 240ms   ease-out
Cover/Art      audio          breathing 呼吸缩放      1.4s    ease-in-out               驱动: bass-intensity
Progress/Bar   drag           滑块跟随                实时    linear                    驱动: pointer
```

### 4.3 层三：参数驱动动效（Figma 画不出来的，必须写成 spec）

音频反应类（封面呼吸、光晕脉动、EQ 条）没有输入状态，Figma 无法表达。
在 SPEC 表「驱动」列标注数据源（如 `bass-intensity` CSS 变量），
AI 会把它实现为 CSS/JS 而不是试图从设计稿里"猜"。

### 4.4 先覆盖的核心动效清单（P2 阶段）

1. 播放键 tap 回弹 + playing 态 glow pulse
2. 歌词行进（prev→current→next 滑动 + 左侧条）
3. 卡片 hover lift
4. 面板 open/close（蒙层 + 位移淡入）
5. 进度条 hover/drag 反馈
6. 封面 audio-reactive breathing（参数驱动）
7. 平台徽章激活 glow
8. 按钮 press 缩放（所有 Icon/Button 共用）

---

## 5. 覆盖范围：补齐缺失屏幕

代码端实际有 8 个渲染分支（`.superdesign/init/routes.md`），Figma 只有主视图。补齐：

| 屏幕/模态                                               | 优先级  | 备注                                                                |
| ------------------------------------------------------- | ------- | ------------------------------------------------------------------- |
| NowPlaying 主视图                                       | ✅ 已有 | 拆组件后重建为实例组装                                              |
| 主视图状态变体                                          | P1      | playing / paused / buffering / no-lyrics / 空库                     |
| SourceSelect 选源页                                     | P1      | 首启全屏页                                                          |
| Search 搜索弹层                                         | P2      | Modal 壳复用                                                        |
| Liked / Settings / RecoKey / 登录（含 cookie fallback） | P2      | Modal 壳复用，wireframe 级组件化即可                                |
| ErrorPanel / 错误态                                     | P2      | 玻璃壳 + 语义色                                                     |
| 窗口三档尺寸                                            | P3      | 桌面应用可缩放：1280 / 1440 / 1920 各一 frame，auto-layout 约束正确 |

> 注意：代码端现在是「双视觉世界」（Glass Cosmic 壳 + Monster Beats 主视图皮肤，见
> `.superdesign/init/theme.md`）。AETHER 是新的统一方向，但**壳组件（Titlebar、Modal、SourceSelect）**
> 也要在 Figma 里以 AETHER 视觉建一遍，否则 AI 只能驱动主视图，壳还得手写。

---

## 6. 流程打通：设计稿怎么变成代码

1. **读取**：coding agent 通过 `figma-remote` MCP（`.mcp.json` 已配）或 REST API
   `GET /v1/files/:key` 拉取节点树 + 变量 + styles + interactions。
2. **审计**：检查命名/绑定/组件/动效是否符合本文档规范，输出差异清单。
3. **同步令牌**：Figma variables → `base/_tokens.scss` 的 CSS 变量（按 2.4 映射表），
   或写脚本从变量 JSON 生成 SCSS。
4. **同步组件**：变体 → React 组件 props/状态；命名一致的变体直接映射 `:hover/.active` 等。
5. **实现动效**：按 MOTION SPEC 表逐条实现（CSS transition / animation / RAF 参数驱动）。
6. **闭环**：.superdesign 组件映射持续同步，防止设计↔代码漂移。

---

## 7. 分阶段执行（不要一次全做）

| 阶段            | 内容                                                                                     | 产出                  |
| --------------- | ---------------------------------------------------------------------------------------- | --------------------- |
| **P0 · 结构**   | 拆 4 个 Page；README frame；全量语义化重命名；变量绑定补全（消灭硬编码 hex）             | AI 可审计的文件       |
| **P1 · 组件化** | 提取原子 5 + 复合 6 组件，含状态变体；主视图重建为实例组装；补 SourceSelect + 主视图状态 | 组件库 + 组件化主视图 |
| **P2 · 动效**   | 8 条核心动效的变体连线 + MOTION SPEC 表 + storyboard                                     | 动效规格化            |
| **P3 · 补屏**   | 全部 modal / 空态 / 错误态 / 三档尺寸                                                    | 覆盖全部代码分支      |
| **P4 · 打通**   | MCP/REST 审计脚本化；变量导出 SCSS；双视觉世界收敛；首个 AI 同步试点                     | Figma → 代码闭环      |

---

## 8. 执行方式建议

- P0–P1 可以用 `use_figma`（现有 v3 脚本同款管线）半自动执行：脚本创建组件 set、
  批量绑定变量、批量重命名 —— 但**组件变体设计（哪些状态、怎么组合）建议先人工定稿**，
  这决定 AI 后续读到的"语义模型"，不值得让脚本拍脑袋。
- 每个阶段结束用 get_screenshot + 一次 REST 审计验证「AI 视角」下文件是否合格。

## 9. 实现状态（v4 构建包已就绪）

| 文件                                     | 内容                                                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------------------- |
| `scripts/figma-v4-command.md`            | 主控指令（喂给 Claude Code 的完整执行手册）                                                 |
| `scripts/figma-aether-v4-foundations.js` | SEG0 页面拆分 + SEG1 变量 + SEG2 样式 + SEG3 README                                         |
| `scripts/figma-aether-v4-components.js`  | 10 组件集 + 变体 + 组件属性 + Card/Glass 槽位                                               |
| `scripts/figma-aether-v4-screens.js`     | NowPlaying 三态 + SourceSelect，全实例组装                                                  |
| `scripts/figma-aether-v4-motion.js`      | 组件原型连线 + 屏幕流转 + MOTION SPEC 表                                                    |
| `scripts/figma-aether-v4-audit.mjs`      | REST 审计（`FIGMA_TOKEN=xxx node scripts/figma-aether-v4-audit.mjs`；`--fixture` 离线自测） |
| `scripts/figma-v4-typecheck.mjs`         | 段代码类型校验（@figma/plugin-typings，改脚本后必跑）                                       |
| `scripts/figma-v4-smoke.mjs`             | mock 运行时冒烟（13+1 段顺序执行 + 结构/绑定断言；`FIGMA_FIXTURE_DUMP` 导出审计 fixture）   |
| `scripts/figma-aether-v4-snapshot.js`    | 只读现状快照（Step 0 与执行后核对）                                                         |

执行方式：把 `figma-v4-command.md` 喂给 Claude Code（use_figma 管线），按步骤跑完 13 段，
跑 `audit.mjs` 验收。v3 画布归档到 `99 · Archive` 页，不覆盖旧稿。

**执行状态（2026-08-20）**：✅ v4-ABC 剧场版已重建完成——13 步全执行（motion 连线受平台
限制仅计数），孤儿组件已清理，真实文件 REST 审计 **23/25 通过、0 FAIL、2 SKIP**（变量需带
file_variables scope 的 token 复验；原型连线为平台限制需 UI 手动，清单在命令手册「完成后」节）。
执行中确认的沙箱规则已同步进命令手册与 smoke mock。设计基准：`99 · Archive` 的 AETHER THEATER
三稿（v3 Canvas 已由用户删除，见 docs/aether-theater-v4-spec.md）。

**P0 升级（2026-08-20 下午）**：① SVG 线性图标系统——8 个 lucide 风格图标组件
（Icon/Prev…Icon/Search，stroke 绑定 text-main），Button/Icon 与 Core/Play 的 Unicode 字符
已替换为图标实例 + INSTANCE_SWAP 槽位；② Radius 变量绑定——新增 Radius/10、14（共 7 个），
按钮/徽章/推荐卡/标签圆角全部绑定，Spacing 绑定 itemSpacing；③ Token 导出——
`scripts/figma-export-tokens.mjs` 将变量 dump 生成 `_tokens.generated.scss`（颜色/间距/圆角/
动效 51 个 CSS 变量，spacing/radius 带 px）。审计新增 cornerRadius 绑定与图标检查（32/34）。

**验证补充（2026-08-20）**：49 变量已用只读 use_figma（插件 API）逐组确认（10+17+10+5+7）；
原型连线经 `reactions` 探测确认无法脚本化（NODE action 已废弃，interactions 不可读），
12 条连线为 Figma UI 手动项（清单与参数在命令手册）；Playing 屏幕已做结构性对比验证——
8 个剧场元素全部就位且与基准位置一致。
尚未覆盖（后续阶段）：Modal 类屏幕（Search/Liked/Settings/登录）、1280/1920 尺寸帧、变量→SCSS 自动导出。
**Monster Beats 视觉已删除**（主视图迁到 AETHER TheaterView）；Figma 99 · Archive 保留 v3 Monster Beats 视觉稿作为设计基准，顶部加 `Archive README` frame 标注（脚本 `figma-aether-v4-archive-readme.js`）。

**D1 增量（2026-09-10）—— Modal/Full 屏幕补齐**：基于 v4-ABC 剧场稿，在 03 · Screens 增 6 屏：
`Screen/Search/Modal`、`Screen/Liked/Modal`、`Screen/Settings/Full`、`Screen/RecoKey/Modal`、
`Screen/AuthError/Full`、`Screen/EmptyState/Full`。**全部用 v4 已建 11 组件集 + 8 SVG icon

- Scene/Backdrop 实例组装，禁裸画**；每屏 description 段写 AI CONTRACT（react 路径 /
  a11y / states / motion / tokens / bindings），与 spec/d1-screens/design.md 一致。
  不引新组件（避免又一轮 components SEG1-4 回归）；原型连线不在 D1 范围（仍走 Figma UI 手动）。

* 交付物：`scripts/figma-aether-v4-screens-d1.js`（6 段）+ `figma-v4-d1-command.md`（执行手册）
  - `figma-aether-v4-audit-d1.mjs`（增量审计：6 frame 存在 + AI_CONTRACT description +
    03 页自有填充绑定 ≥70% + 6 屏 x 坐标不冲突）+ `figma-v4-smoke-d1.mjs`（mock 端到端）
* Mock 冒烟：**23/23 通过**（6 段 + 17 ASSERT 断言），audit-d1 fixture 跑通 17/17
* 真实执行：用户在自己 Claude Code + use_figma 环境跑，6 段顺序 SEG1-6，x 坐标不冲突
* 关键约束：03 · Screens 累计 ≥10 个 Screen/ frame（4 v4 + 6 D1）；不破坏 v4-audit 23/25 基线
* 下一步：D5（Code Connect 补 5 映射：Modal/RecoKeyModal/SettingsModal/LikedLibraryModal/SearchPanel）

**D2 增量（2026-09-10）—— 视觉双世界收敛（文档收尾）**：之前评估 D2 是 P0 缺口（"双视觉混用"），
但 2026-09-10 重新盘点代码发现 `MonsterBeatsView.tsx` / `_monster-beats.scss` / `mb-*` 类**已全部删除**，
主视图迁到 `TheaterView.tsx`（AETHER 剧场稿），`_transport.scss` 等全部用 `var(--*)` 令牌。
**实际 D2 = 文档与 Figma Archive 同步**：

- 改 5 个文件：`.superdesign/init/{theme,components,extractable-components}.md` + `App.tsx` 注释 + 本文件
- Figma 99 · Archive 顶部加 `Archive README` frame（脚本 `figma-aether-v4-archive-readme.js`）——红色 outline + 警告文字 + 指向 03 · Screens AETHER 剧场稿的链接
- 视觉回归保护（Playwright 截图 baseline）属 P3，不在 D2 范围

**D4 增量（2026-09-20）—— 变量 ↔ SCSS 双向漂移闭环**：把 §2.4 的映射表从"文档约定"变成
**CI 可执行的门禁**。之前只有单向手跑导出，且比对脚本自带第二套命名映射（`toCssName()` vs 导出
脚本的 `kebab()`），对同一变量给出不同名字 —— 实测 51 处**全假 FAIL**，等于门禁根本不存在。

- **单一映射实现**：新增 `scripts/lib/aether-tokens.mjs`（render / parse / 遮蔽分析），
  `figma-export-tokens.mjs` 与 `check-token-drift.mjs` 共用同一份，消灭"两套映射"这个根因
  （与 `packages/common/src/normalizer.ts` 同一条教训）。
- **两条腿**：① Figma → SCSS（dump 渲染物与提交的 `_tokens.generated.scss` 逐字节比）；
  ② SCSS → Figma（扫 `_tokens.scss` 手写声明，报"遮蔽"与"代码独有"）。
- **三级判定**：FAIL（真漂移）/ WARN（遮蔽、代码独有，不阻断）/ OK。豁免要写进
  `scripts/token-drift-allowlist.json` 且**必须带 reason**。
- **CI**：离线腿接进 `npm run test:ci`（每次 push/PR，无 secret）；实时腿在
  `.github/workflows/token-drift.yml`（仅手动触发，2026-12-28 起不再定时），无 `FIGMA_TOKEN` 时跳过而非失败。
- **实时拉取不用等 PAT**：本次通过 Figma MCP `use_figma` 只读段（OAuth）直接取到 52 个变量 +
  渲染后的 SCSS；该段已固化为 `scripts/figma-tokens-dump-seg.js`，并配 mock 冒烟
  `figma-v4-smoke-tokens-seg.mjs`（断言渲染结果与仓库生成物逐字节一致）。
  REST 路径 `scripts/figma-tokens-pull.mjs` 也在，缺 scope 时退出码 3 降级。
  **实测结论（spec §8）**：手上两条 PAT 一条 401（失效）、一条 `/v1/me` 200 但
  `variables/local` 403（缺 `file_variables:read`，属 Enterprise 能力）——
  所以 CI 的实时腿要么换带 scope 的 token，要么改走 MCP 手动刷新。

**D10 增量（2026-09-20）—— MOTION SPEC 机器可读化**：让 AI 读 Figma 时能直接 parse 动效规格，
而不是只看一张人读的表格。

- **载体纠偏**：原计划写进 `MOTION SPEC` frame 的 **description** —— FRAME 没有这个属性
  （实测 `'description' in frame === false`，写会抛 `no such property 'description' on FRAME node`，
  REST 也不返回）。改为 frame 内的**隐藏 TEXT 子节点** `MOTION_SPEC`（node `508:2`，
  `visible=false` + `fills=[]`），与 D1 的 `AI_CONTRACT` 同一套做法。原文档"方案 A"还用
  `require('fs')` 读仓库文件 —— use_figma 沙箱没有 fs，那段代码在真实 Figma 里跑不起来。
- **写入方式**：`scripts/figma-aether-v4-motion-spec-write.js` 改成**生成器** —— 读
  `specs/motion-spec.json`，用 `JSON.stringify()` 生成内联字面量，打印出可直接粘贴的
  use_figma code。手动抄 6.3KB JSON 这条路就此封掉。
- **验证**：写完回读 `charsLen=6295 / djb2=6c55cc64` 与本地预期完全一致（机械校验）；
  再用 `FIGMA_TOKEN=xxx node scripts/figma-aether-v4-audit-d10.mjs` 走 REST 复核 **20/20 全绿**
  （含「Figma ↔ 仓库 spec id 集合一致」）。该审计只需 `file_content:read`，不需要
  `file_variables`，普通 PAT 就能跑。
- **顺带修正**：`figma-d10-fixture.js` 原来给 FRAME 塞 `description` —— mock 比真实宽松，
  正是 D1/D2 那类"mock 全绿、真跑全炸"的翻版，已改成同构的 TEXT 子节点。

**D5_NEW 增量（2026-09-20）—— 10 个新 component set 落地 + Code Connect 110/110**：
`02 · Components` 从 14 个组件集增到 **24 个**（新 10 个 / 28 变体：
Modal/Shell · Modal/ErrorPanel · Modal/RecoLoading · SourceChip · Layout/QualityMenu ·
Layout/SourceMenu · Layout/DeezerPresetSelect · Screen/SourceSelect · Titlebar ·
Modal/NeteaseCookie），`figma-code-connect.json` 的 10 个 `TBD-FIGMA` 占位全部换成真实 nodeId。

- **执行方式变了**：这 10 个组件集原本的计划是"用户在 Claude Code 里喂 use_figma"，
  实际由 Codex 通过 Figma MCP 直接执行（OAuth 已通，**不需要 PAT scope**）。
- **动笔前的只读探测抓到 3 个会让整段回滚的 bug**（mock 全绿也测不出来）：
  ① 引用了不存在的变量 `Color/semantic/accent-soft`（会退成品红哨兵，D2 踩过同一个坑）→
  改成 `accent` 变量 + 55% 透明度；② 在 COMPONENT 上调 `setProperties`（那是 INSTANCE 的方法）
  → 改用 `addComponentProperty` 的默认值；③ `componentPropertyReferences` 设早于 `appendChild`
  → 按沙箱规则 3 调正顺序。
- **mock 三处同构化**：变量清单改读真实 dump（不再手写）、`setProperties` 加类型守卫、
  `componentPropertyReferences` 加"必须先挂进组件树"守卫，并新增「无品红哨兵」断言。
- **注入器修副作用**：`figma-code-connect-inject.mjs` 原用 `JSON.stringify` 整文件重写，
  10 个字段的替换膨胀成 477 行 diff（混入格式化）；改成定点替换后只有 21 行。
- **验收**：`--strict` **110/110 PASS**；v4 全量审计 34/36（与基线逐项一致，未破）；
  回读 28 变体 / description 齐全 / 品红哨兵 0 处。

**D7 增量（2026-09-20）—— NowPlaying 三屏改变体**：`03 · Screens` 上
`Screen/NowPlaying/Playing|Paused|Buffering` 原本是**三个独立 frame**，帧间只能 dissolve；
改为组件集 **`Screen/NowPlaying`**（`516:1884`）的三个变体后，才具备 Smart Animate 逐层补间的前提
（Smart Animate 靠**跨状态图层名一致**匹配 —— 三屏的 8 个顶层子层名本来就完全一致）。

- **转换**：`createComponentFromNode` ×3 → `combineAsVariants`，变体名 `state=Playing|Paused|Buffering`，
  定位回原 Playing 的 (0,0)，并写 AI_CONTRACT description（含图层名清单）。
- **风险先查后动**：改类型会换 node id（`314:x` → `516:x`），仓库内**无硬引用**；
  审计 `MIN_SCREENS = 4`（18→15 不破）；03 页**没有 frame 级连线**，连线都在屏幕内部实例上，
  所以手连的线不会被毁。
- **连线一条没丢**：REST `?depth=7` 扫描，转换前后都是 **57** 个带连线节点（逐页相同）。
  ⚠️ 顺带踩到一次测量陷阱：转换后变体内实例深一层，用 `?depth=5` 会少读到 9 条，看着像丢了 ——
  实际是 depth 截断，`?depth=7` 复验一致。
- **验收**：v4 审计 34/36（屏幕数 18→15、"原型连线 64 条"与 03 页绑定率 58% 均未变）。
- **只交付前提**：变体间连线本身**仍要手工连**（插件 API 写不了 interactions），
  且旧文档里"第 10-12 条与 3 条自动轮播"经实测**目前在文件里并不存在**
  （AFTER_TIMEOUT 只在 `99 · Archive` 的 AETHER THEATER 三帧上），已在
  `docs/prototype-wiring-checklist.md` 顶部加状态更正。

**D8 增量（2026-09-20）—— 桌面尺寸适配改写：不是"尺寸帧"，是"紧凑档 + 内容减法"**：
计划里 D8 是"做 1280/1920 两个尺寸帧"。实量后发现这个前提不成立：

- 代码是**固定 1440×900 画布 + `transform: scale()`**（`TheaterView.tsx:175`），不是流式重排；
  而 1440 稿的**最小可用宽度是 1330px**（封面簇右边缘 670 + 歌词宽 560 + 右边距 60），
  窗口默认却只有 **1200**、最小 **960** —— 改成重排必然压住（1200 压 70px、960 压 310px），
  这就是"动不动这个压住那个"的真实根因。
- 1920 档**不需要设计帧**：缩放在大窗口是 1.29×，9px 小字实际渲染 11.6px，比设计稿还清楚。
  真正不可读的是 960×800 时的 0.67×（9px → 6px）。
- **所以改的是"减法"不是"重排"**：三档 `regular ≥1280` / `compact 1100–1279`（歌词 5→3 行）/
  `narrow <1100`（换 960×800 紧凑画布，砍声波环与推荐卡、歌词只留当前行）。
- **Figma 侧**：`Screen/NowPlaying` 加 `density=narrow` 变体（`518:1881`，960×800），
  原有三变体补 `density=regular`；紧凑档各块**保持原生尺寸纵向堆叠** ——
  实测发现**实例内部不随实例 resize 缩放**，强行压小会把进度环的圆弧与时间码顶到歌词上。
- **代码侧**：新增 `lib/theaterLayout.ts`（纯函数，20 条单测）+ `data-density` 接入 +
  `_theater.scss` 的紧凑档规则；顺带清掉 `Ring/Progress` 的 `progress-arc` 噪声方框描边
  （1440 稿也有，非本档引入）。
- 未做：**真机视觉验收**（本环境无 GUI）；跨档切换是整张画布跳变，未做形变过渡。
- **顺带修掉一处真漂移**：快照 51 → 52，补上 D1/D2 期间新建的 `Color/semantic/status-error`
  （`#ff3b5c`）。
- **暴露两条待拍板项**（详见 `@/Users/tangshuai/maestro/specs/d4-token-drift/spec.md` §5）：
  `--text-dim` 手写层的 WCAG 覆盖（0.55）**被生成层 0.4 静默盖掉**，实际生效是 0.4；
  `--ease-spring` / `--ease-out` 手写行是等值死代码。
  → **2026-12-04 两条都已收口**：Figma 变量改 0.55、手写覆盖与死代码删除，遮蔽 0 条
  （`specs/token-adoption/tasks.md` S3-9、`specs/d4-token-drift/tasks.md` C1 / C6）。

**D4-C5 增量（2026-10-20）—— "让 token 真正被用起来"批 2**：
S3 系列（PR #92）把硬编码从 507 压到 140，但那 140 处恰好是**当年有意跳过的
"语义双关"组**。本批按上下文逐个定案，38 处换成真实令牌消费：

- **platform 徽标色 8 处** → `var(--platform-qq/netease/deezer/spotify)`
  （`TheaterView.tsx` 的 `PLATFORM_META` + `_liked-modal.scss` 的 `.lib-badge-*`）
  —— 顺带让 `--platform-deezer` **第一次有了消费者**
- **背景深空色** `#02020a`（13 处）→ `var(--primitive-bg-bottom)`、
  `#0a0518`（2 处）→ `var(--primitive-bg-top)`
- **霓虹青 / 电光紫 / 酸紫** → `var(--accent)` / `var(--accent-purple)` / `var(--ai)`
- **`#3b82f6`** → `var(--accent-blue)`（此前零消费）
- **shadcn bridge 玻璃层 2 处** → 改引用 `var(--glass-stroke)` /
  `var(--glass-fill-strong)`（单向引用无循环；顺手消掉"改 hex 要手动同步 HSL"的维护债）
- **`providerLogos.tsx` 12 处补豁免** —— S3-8 早写明该豁免但实际漏了（另外 3 个同源文件进了）。
  理由单独写：它用的是**官方品牌色**（网易云 `#e60026` / Spotify `#1db954`），
  与另外 3 个文件用的 AETHER provider 色**不是同值**

**账本**：硬编码 **140 → 90**（棘轮只降不升）；生成层令牌消费率 **24/57 → 27/57 (47%)**；
颜色类零消费只剩 3 个（`--text-muted` / `--success` / `--accent-warm`）。

**验证**：`tokens:check` 绿 · `typecheck` 绿 · `lint` 0 error · `token-integrity` 9/9 ·
vitest 85/85 · **`visual:test` 7/7 绿且一处基线未动**。另做**嵌套 var 专项验证**：
`color-mix(in srgb, var(--badge) 25%, transparent)` 里 `--badge` 本身是
`var(--platform-qq)`（嵌套 var）—— spec §2 警告过的 alpha 雷区，Chrome 实测与字面量
computed 值逐位相同，alpha 0.25 正确解析。

**剩余**：Tailwind 默认色阶批（**属 shadcn Phase 2 批 1，不是 AETHER 令牌** ——
两个专题撞在同一批文件上须合并做）；provider 健康状态色 / AI 理由色（设计稿没这套语义，
需先拍板归属）。

---

**D12 增量（2026-10-29）—— `figma:diff` 统一入口「设计稿变了，前端该改什么」**：

前面 D1–D11 各自解决一个对齐问题，但**没有一条能回答"现在该改哪些前端文件"**。
且 token 腿的 dump 停在 2026-10-13（之后 `renderer/src/styles/` 改了 26 次），
live workflow 无 `FIGMA_TOKEN` 时静默跳过 ⇒ **「设计稿变更 → 前端感知」的真实能力 ≈ 0**。

新增统一入口（专题见 `specs/figma-diff/`）：

- `scripts/figma-snapshot-seg.js` —— use_figma **只读**采集段：遍历 Components / Screens / Motion，
  **只取 `---...---` AI_CONTRACT 段**（精确提取，非截断）以控返回体。
  载体规则与 `audit-d1` / `audit-d10` 同源（COMPONENT 用 `.description`，FRAME 用隐藏 TEXT 子节点）。
- `scripts/figma-snapshot.json` —— 人工落盘的快照（use_figma 无 fs 权限，这是唯一死结）。
- `scripts/lib/figma-snapshot.mjs` —— 四腿纯函数：`tokens` / `components` / `descriptions` / `motion`。
- `scripts/figma-diff.mjs` —— 主入口，`--json` / `--gate` / `--only` / `--snapshot` /
  `--token-dump` / `--code-connect` / `--allowlist`。
- `scripts/figma-diff.test.mjs` —— **68 个反向验证测试**（喂坏数据断言判据报出来）。
- `scripts/figma-diff.mutation.mjs` —— **37 条变异全部被抓住**（改坏判据 → 必须有测试红）。

**清单方向铁律**：主线段只放「Figma 要求前端改」的（`must` / `should`），
反向差异（仓库有、设计稿没有；映射指向不存在的组件）一律降为 `note` 并单列
「附注：设计稿侧待办（不占待办清单位置）」—— 与 2026-10-24 归档决策同一条边界。

**现状实测**：motion spec 20 条 vs 代码 39 个 `@keyframes`，spec 里提到的 keyframes 名字 **0 个**
⇒ D10 双向闭环从未跑通，本入口把它暴露为 `should`（补登记须同步 Figma，故不自动修）。

**接进 CI**：`test:ci` 追加 `figma-diff.test.mjs && figma-diff.mjs --gate`。
**快照缺失 = exit 2**（快照已提交进仓库，它不在 = 仓库坏了，不是"还没采集"）——
早先的"缺失就 exit 0 跳过"是**最直接的绕过路径**（`git rm` 快照就能让门禁变绿），已改。
变异验证脚本**不接进 `test:ci`**（它会原地改坏源码，与并行开发打架）⇒ 手动跑。

**判据经过两轮独立评审**（Claude Code 沙箱，各用自己的变异集）：
第一轮 11 条候选变异**存活 6 条** + 5 条判据漏洞；
第二轮又找出 **2 条存活 + 2 个新引入的回退 + 1 个退化输入** —— 全部已修，
且**每条都补成了变异项**。**"自己的盲区是自己的盲区"** 这条经验已写进
`specs/figma-diff/spec.md` §6.2.2。

> **评审之外自己审查时还发现一条**：code-connect 映射表**存在但 0 条映射** ⇒
> 全部组件变 `unmapped` ⇒ 而 `unmapped` 正好在豁免表里 ⇒ **门禁照样绿**。
> ⇒ 判据不是"文件在不在"，而是"**这张表里有没有它该有的东西**"（§5.3 ⑧）。

**写通道（2026-10-29 追加）—— 不需要 Figma 席位升级**：

`scripts/figma-write-plugin/` —— 本地开发插件把契约草案写回设计稿。
官方口径「Creating a development plugin is supported on any plan」——
**写入权限 = 你自己对文件的编辑权**，不看席位类型、不看套餐墙，**也不吃 MCP 配额**
（远程 MCP 的 `use_figma` 写画布要付费套餐 + Full 席位；桌面 MCP 根本不支持写画布；
REST 对文件内容是只读的）。

配套 `scripts/figma-contract-payload.mjs` 生成草案（`--check` 防漂移）、
`scripts/figma-contract-payload.test.mjs`（33 个反向验证）、
`scripts/figma-contract-payload.mutation.mjs`（12 条变异全被抓住）。

**2026-10-30 更新**：Code Connect 已补齐到 **50 条映射**（components 35/35 ·
screens 15/15）。Figma 桌面插件已真实运行：34 个目标节点都有合法契约，
实际内容与 payload 逐条哈希一致；二次运行 `应用 0 / 跳过 34` 是幂等成功。
快照回填后 **50/50 有契约**，payload 收口为 **0 条待写**，`figma:diff` 生效差异为 0。

「契约段」的定义**只有一份实现** —— `scripts/lib/figma-contract-section.js`：
采集段（CommonJS，require 时拼源码）与写入插件（生成器 `toString()` 内联）**共用**。
这是 2026-10-29 修 P1 时的决定：以前三处各写一份，口径漂移会**静默漏写**
（插件以为写过了、采集段提不出来 ⇒ 设计稿上永远没有契约，而 `figma:diff` 现场无异常）。
配套 `scripts/figma-contract-section.test.mjs`（22 个反向验证，含「三端口径一致」、
**结构性守卫**——fence 正则只许出现在共享实现区域内、**采集段端到端模拟**——真跑一遍 SEG1）
与 `scripts/figma-contract-section.mutation.mjs`（12 条变异全被抓住，含两条
「又手写了一份」的回归变异）。

⚠️ **比对层 `scripts/lib/figma-snapshot.mjs` 不参与这份实现**（别再往里加）：
它消费的是采集段**已提取好的契约原文**，只做 YAML 浅解析，根本不做 fence 提取 ⇒ 没有口径可漂移。

⚠️ **插件写的是「合并」不是「覆盖」** —— 契约段加在前面，人工写的散文原样保留
（真实快照里 21 个组件本来就有散文 description，覆盖会直接抹掉设计文档）。

逐步操作指引见 **`docs/figma-contract-write-guide.md`**。

**为什么没被 10-24 归档掉**：归档的是"一次性/持续对齐"（产出物是"设计稿与代码对齐"），
本入口属**驱动基础设施**——它不对齐任何东西，它**让变更可被感知**。
