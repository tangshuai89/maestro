# 设计稿质量指标 + 棘轮 — Tasks

> 专题：`specs/figma-quality-metrics/spec.md`
> 目标：**把「设计稿到底组件化到什么程度」变成可度量的数字，并钉成只许升不许降的棘轮。**
>
> 上位计划：`docs/HANDOFF-2026-12-05.md` §5 第 1 步 / §9（本专题 = 第 1 步的 PR-A / PR-B / PR-C）

## Phase A — 采集与指标工具（✅ 已完成 · commit `de40b5d` · 分支 `feat/figma-quality-metrics`）

- [x] **A1** `specs/figma-quality-metrics/spec.md` — 口径 + 数据形状 + 棘轮 + 死结
- [x] **A2** `specs/figma-quality-metrics/tasks.md` — 任务跟踪
- [x] **A3** SEG1（`scripts/figma-snapshot-seg.js`）补采 `quality` 段
  - [x] 每屏：节点数 / 类型分布 / 容器数 / auto-layout 数
  - [x] 每屏：`INSTANCE` 数、**主组件不可解析**数（`getMainComponentAsync()` → `null`）、调用失败数
  - [x] 每屏：fill / stroke / 间距 / 圆角 四项「可绑定数 vs 已绑定数」
  - [x] 每组件集：变体数、轴分布、组件属性（并集 + 定义在哪个变体）
  - [x] 每组件集：变体子树的内容统计
  - [x] **只落聚合值**（不进逐节点明细）
  - [x] `schema` 版本号进快照（口径变了 ⇒ 基线必须重记）
- [x] **A4** 重生成 `scripts/figma-collect-plugin/code.js`（`node scripts/figma-collect-plugin.mjs`）
- [x] **A5** `scripts/lib/figma-quality-metrics.mjs` —— **纯函数**核心
  - [x] 从 `quality` 段算出带分母的比率（分母照抄 spec §3）
  - [x] `quality` 缺失 ⇒ 报「**需要重新采集**」（不是 0）
  - [x] `schema` 不认识 ⇒ 报错（口径不可比）
  - [x] `figma.mixed` 排除、独立圆角四字段、`getMainComponentAsync` 三态（null / undefined / 正常）
- [x] **A6** `scripts/figma-quality-metrics.test.mjs` —— 单测 + **反向验证**
  - [x] 每条口径一条用例（含 `figma.mixed` / 独立圆角 / `null` 与 `undefined` 的区别）
  - [x] **反向验证①**：删掉一个变量绑定 ⇒ 绑定率下降 ⇒ 门禁必须红
  - [x] **反向验证②**：删掉一个 instance ⇒ 实例化覆盖率下降 ⇒ 门禁必须红
  - [x] **反向验证③**：把 auto-layout 改回 NONE ⇒ auto-layout 比例下降 ⇒ 门禁必须红
  - [x] **反向验证④**：缺 `quality` ⇒ 必须报「需要重新采集」（不得当成 0 放行）
- [x] **A7** 扩 `scripts/figma-collect-plugin.test.mjs` 的 mock Figma API
  - [x] 补 `layoutMode` / `boundVariables` / `componentPropertyDefinitions` / `INSTANCE`
  - [x] 补 `getMainComponentAsync()`（可返回 `null` / `undefined` / 正常）
- [x] **A8** 采集段接类型检查：`@figma/plugin-typings` 进 root devDependency + `tsc --checkJs`
      （mock 兜不住 API 拼写 —— 拼错要到 Figma 里才暴露）

## Phase B — 基线 + 棘轮门禁（**需要人工先跑一次采集**）

> ⚠️ 本阶段**卡在人工门**：基线数字必须来自真实采集，不能先编预算再补数字。

- [ ] @manual **B0**【人工】Figma 桌面 → Design 模式 → Plugins → Development →
      **AETHER Snapshot Collector** → 跑一次 ⇒ 新快照落盘（含 `quality` 段）
- [ ] @todo **B1** 落新快照（`capturedAt` 更新）
- [ ] @todo **B2** `scripts/figma-quality-budget.json`（`--write-budget` 生成，**不要手改**）
- [ ] @todo **B3** `scripts/figma-diff.mjs` 加第 5 条腿 `quality`
  - [ ] @todo 旧快照缺 `quality` ⇒ **exit 2 并打印「需要重新采集」**（不得当成 0 差异）
  - [ ] @todo `--only quality` 单独跑
- [ ] @todo **B4** 接进 `test:ci`
- [ ] @todo **B5** 报告当前基线数字（实例化覆盖率 / 主组件不可解析数 / 四项绑定率 /
      auto-layout 比例 / 组件属性数 / 变体轴分布）
- [ ] @todo **B6** 下调必须写 `reason`（照 `scripts/figma-diff-allowlist.json` 范式）

## Phase C — C7：token dump 只许机器产出

> 单独一个 PR：dump 的形状/顺序一变就会打红现在绿着的 `tokens:check`（57/57），
> 不能和质量指标混在一个 PR 里试错。

- [ ] @todo **C1** 采集插件同时直写 `scripts/figma-tokens-dump.json`
      （形状必须与 `scripts/figma-export-tokens.mjs` 期望的一致）
- [ ] @todo **C2** `scripts/figma-snapshot-receiver.mjs` 加第二条落盘路径 + 各自校验
- [ ] @todo **C3** `npm run tokens:check` 仍 **57/57**
- [ ] @todo **C4** `specs/d4-token-drift/tasks.md` **C7** 勾掉

## 并行支线 — 布局棘轮（零 Figma 依赖，✅ 已完成 · commit `0ef922a` · 分支 `feat/layout-ratchet`）

- [x] **L1** `scripts/layout-ratchet.mjs` —— 三个指标（`canvasScaleFiles` / `canvasScaleViews` /
      `absoluteByFile`），基线 **14 文件 · 7 视图 · 76 处绝对定位**
- [x] **L2** `scripts/layout-ratchet-budget.json`（`--write-budget` 生成）
- [x] **L3** `scripts/layout-ratchet.test.mjs` —— 12 条用例，含 **6 条反向验证**
      （超预算 / 未登记新文件 / 画布文件数 / 画布视图数 / 改小预算 / 缺预算文件）
- [x] **L4** 提取 `scripts/lib/scss-scan.mjs` —— 剥注释与测试文件排除**共用一份实现**
      （颜色门禁输出逐字节回归一致）
- [x] **L5** 接进 `test:ci`
- [ ] @deferred **L6** 装饰层白名单 —— 与决策记录《渲染层从固定画布迁移到流式布局》第 7 节「例外白名单的边界」一起定（第 3 步）

## 纪律

- 门禁全绿 ≠ 做完：每个 `[x]` 要能指到 **文件 / 测试名 / commit**。
- 存在性指标 ≠ 质量指标：不要用「组件数 / 有契约 / 有映射」汇报成果。
- 新门禁必须带反向验证；**不许为过门禁加豁免**。
- 一轮一个 PR；只 add 自己改的路径；commit / push 需用户明确说。
- 改 NL 检索（`packages/server/src/reco/**`）与本专题无关，不要碰。
