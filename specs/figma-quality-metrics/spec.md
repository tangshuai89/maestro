# 设计稿质量指标 + 棘轮（`figma:quality`）

> 一句话：**把「设计稿到底组件化到什么程度」变成可度量的数字，并把这些数字钉成只许升不许降的棘轮。**
>
> 目标 1（设计稿完全 AI 化：variant / instance / property 一个不少、screen 用组件搭）
> 现在**卡在"没有尺子"**：仓库里的门禁量的是「有没有」（有没有契约、有没有映射），
> 不是「组件化得好不好」。

关联：`docs/HANDOFF-2026-12-05.md` §5 第 1 步 / §9 ·
`@/Users/tangshuai/knowledge/decisions/ADR-132-maestro-渲染层从固定画布迁移到流式布局.md` ·
`specs/figma-diff/`（快照采集与四腿比对的既有链路）· `specs/d4-token-drift/`（C7）·
`specs/token-adoption/`（硬编码颜色棘轮的既有范式）

---

## 1. 现状与问题（2026-12-05 实测）

### 1.1 现在的快照里有什么、没什么

`scripts/figma-snapshot.json`（`capturedAt` = **2026-10-30**）只有 8 个顶层键：

```
capturedAt · fileKey · pages · components · screens · motion · counts
```

| 组件 / 屏 | 键                                                                                               |
| --------- | ------------------------------------------------------------------------------------------------ |
| component | `name` `nodeId` `type` `variants` `contract` `hasDescription` `hasContract` `descriptionPreview` |
| screen    | `name` `nodeId` `type` `contract` `hasDescription` `hasContract` `descriptionPreview`            |

⇒ **组件化程度的数据一条都没有**：实例数、变量绑定率、auto-layout 比例、组件属性、detach 实例，
全都采不到 —— 因为采集段（`scripts/figma-snapshot-seg.js`，SEG1）**不下钻子树**，
只读组件集本身的元信息。

### 1.2 现有门禁为什么量不到

| 门禁                              | 量的是                       | 量不到                     |
| --------------------------------- | ---------------------------- | -------------------------- |
| `check-token-drift.mjs`           | token 变量有没有漂           | 变量**被绑到多少个节点上** |
| `figma-code-connect-validate.mjs` | 组件有没有映射、props 对不对 | 屏里有没有真的用**实例**   |
| `figma-diff.mjs`                  | 契约 / 映射 / 动效的差异     | 组件化**程度**本身         |
| `scan-hardcoded-colors.mjs`       | 代码里的硬编码颜色           | 设计稿的结构               |

⇒ **存在性 ≠ 质量**。「有 35 个组件、25 个带契约」不能证明「屏幕是用组件搭起来的」。

### 1.3 采集侧的真实约束（决定了方案形状）

| 约束     | 事实                                                               | 影响                                                           |
| -------- | ------------------------------------------------------------------ | -------------------------------------------------------------- |
| 配额     | `use_figma`（Figma 云端 MCP）Starter **20 次/月**                  | 不能拿它做高频采集 ⇒ 走**本机插件**（零配额、零网络）          |
| 套餐     | REST `file_variables:read` 要 **Enterprise**，CI 跑不了            | 新门禁**不能**建立在 REST 审计脚本上                           |
| 插件缓存 | Figma 桌面端缓存已导入的开发插件                                   | 改完 SEG1 必须重生成 `code.js`（构建号印在通知里，用来认版本） |
| 人工门   | 采集要在 Figma 桌面 App / Design 模式 / 文件 editable 下手动跑一次 | 基线数字**必须**来自真实采集，不能先编                         |

---

## 2. 目标与范围

**做**：

1. 采集段（SEG1）补采**组件化程度**的数据，落进快照的 `quality` 段。
2. 一个纯函数库，把 `quality` 段算成**带分母的比率**，并给出「这份快照够不够新」的判定。
3. 一个棘轮：这些比率**只许升不许降**；下降必须写明理由。

**不做**（留给后续步骤）：

- ❌ 不改设计稿（这一步只读）
- ❌ 不改渲染层布局（ADR-132 的迁移在第 3 步）
- ❌ 不碰 `packages/server/src/reco/**`（NL 检索与本专题无关）
- ❌ 不新建 REST 审计腿（要 Enterprise 套餐，CI 跑不了）

---

## 3. 指标口径（**分母必须照抄，否则数字不可比**）

> 口径是这个专题的**全部难点**。分母不写死，棘轮就只是"两个随手挑的数字在比大小"。

| 指标                                                 | 分子                                                             | 分母                                                                                               |
| ---------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 实例化覆盖率                                         | 屏内 `INSTANCE` 节点数                                           | 屏内**可组件化节点**数（`FRAME` / `INSTANCE` / `COMPONENT` / `COMPONENT_SET` / `TEXT` / `VECTOR`） |
| 主组件不可解析数（detach / 远程 / 软删除**不可分**） | `getMainComponentAsync()` 返回 `null` 的 `INSTANCE` 数           | 屏内 `INSTANCE` 总数                                                                               |
| 变量绑定率 · fill                                    | `boundVariables.fills` 非空的节点数                              | **有可见 fill** 的节点数                                                                           |
| 变量绑定率 · stroke                                  | `boundVariables.strokes` 非空的节点数                            | **有可见 stroke** 的节点数                                                                         |
| 变量绑定率 · 间距                                    | `itemSpacing` / `padding*` 有绑定的容器数                        | `layoutMode !== 'NONE'` 的容器数                                                                   |
| 变量绑定率 · 圆角                                    | `cornerRadius` / `topLeftRadius` 等有绑定的节点数                | **有圆角**的节点数                                                                                 |
| auto-layout 比例                                     | `layoutMode !== 'NONE'` 的容器数                                 | 容器总数（`FRAME` / `COMPONENT` / `COMPONENT_SET` / `INSTANCE`）                                   |
| 组件属性                                             | `TEXT` / `BOOLEAN` / `INSTANCE_SWAP` / `VARIANT` / `SLOT` 各多少 | 每个组件集取**各变体并集**，并记「定义在哪个变体」                                                 |
| 变体轴分布                                           | 变体名 `key=value` 的轴名直方图                                  | 组件集总数                                                                                         |

### 3.1 口径里的坑（都已按官方 typings 核实）

- **`fills` / `strokes` 是数组，`itemSpacing` / `padding*` / `cornerRadius` 是单值**
  （`@figma/plugin-typings@1.143.0` → `plugin-api.d.ts:6704`）。
- **独立圆角节点上 `cornerRadius` 不出现**，而是 `topLeftRadius` / `topRightRadius` /
  `bottomLeftRadius` / `bottomRightRadius` 四个字段（同文件 `:6699`）⇒ 四种都要认。
- **`figma.mixed`**：`fills` / `cornerRadius` 在各 paint / 各角不同时会返回 `figma.mixed`
  ⇒ 判定"有没有 fill"时必须先排除 `figma.mixed`，否则 `mixed` 会被当成"有"。
- **detach 判定**：`InstanceNode.getMainComponentAsync(): Promise<ComponentNode | null>`
  （`:11465`）—— 主组件 detach 后返回 `null`。
  ⚠️ 但 `null` **不等于一定是 detach**：官方注释写明远程组件、软删除组件同样返回 `null`
  （`:6382`）。⇒ 口径叫「**主组件不可解析**」，并在报告里注明本文件是否存在远程组件。
- **组件属性有 5 种**：`ComponentPropertyType = 'BOOLEAN' | 'TEXT' | 'INSTANCE_SWAP' | 'VARIANT' | 'SLOT'`
  （`:11340`）。`componentPropertyDefinitions` 挂在 `ComponentPropertiesMixin`（`:9920`），
  `ComponentSetNode`（`:11379`）与 `ComponentNode`（`:11404`）**都有**。
  ⇒ `VARIANT` 就是变体轴；`SLOT` 的可用性**取决于套餐**（第 4 步要查官方文档，不凭记忆用）。

### 3.2 装饰层白名单

纯装饰层（背景、光环、粒子——不承载信息、不参与交互）不算"可组件化节点"。
⚠️ 白名单**第 3 步才定**（与 ADR-132 §7「例外白名单的边界」一起定）。
⇒ 本阶段先按"全部节点"记基线，**白名单落地时要重记基线**（口径切换 ⇒ 数字不可比）。

---

## 4. 数据形状与向后兼容

快照新增顶层键 `quality`：

```jsonc
{
  "quality": {
    "schema": 1,              // 口径版本；口径变了就 +1（⇒ 基线必须重记）
    "screens": {
      "Screen/Search": {
        "nodes": 128, "byType": { "FRAME": 40, "TEXT": 61, ... },
        "componentizableNodes": 120,          // 实例化覆盖率的分母
        "containers": 40, "autoLayoutContainers": 0,
        "instances": 0,
        "unresolvedMainComponents": 0,        // getMainComponentAsync() → null
        "unresolvedLookupFailed": 0,          // 解析抛错 / 返回 undefined
        "fillEligible": 96, "fillBound": 0,
        "strokeEligible": 12, "strokeBound": 0,
        "spacingEligible": 0, "spacingBound": 0,
        "radiusEligible": 33, "radiusBound": 0
      }
    },
    "components": {
      "Hologram/Cover": {
        "variants": 3, "axes": { "tone": 2, "state": 1 },
        "properties": { "Label": { "type": "TEXT", "definedIn": ["Hologram/Cover"] } },
        "nodes": 42, "byType": { ... },
        "componentizableNodes": 42,
        "containers": 6, "autoLayoutContainers": 0,
        "instances": 0, "unresolvedMainComponents": 0, "unresolvedLookupFailed": 0,
        "fillEligible": 30, "fillBound": 0, "strokeEligible": 4, "strokeBound": 0,
        "spacingEligible": 0, "spacingBound": 0, "radiusEligible": 8, "radiusBound": 0
      }
    },
    "totals": {
      "screens":    { /* 与上面同结构：所有屏的汇总 */ },
      "components": { /* 与上面同结构：所有组件集变体子树的汇总 */ }
    }
  }
}
```

规则：

1. **只落聚合值**，不进逐节点明细 ⇒ 快照体积可控、diff 可读。
2. **向后兼容**：旧快照**没有** `quality` 键 ⇒ 指标脚本必须报「**需要重新采集**」，
   **不得当 0**（当成 0 ⇒ 棘轮会把"没采"误判成"退化"，或者反过来把 0 当成基线）。
3. `schema` 变了 ⇒ 基线必须重记（口径不同 ⇒ 数字不可比）。
4. **`totals` 分屏与组件集两路，不混在一起** —— 两者的分母不同
   （屏算"屏内节点"，组件集算"组件内部内容"）⇒ 混算出来的比率没有意义。
   棘轮只比 `totals`（逐屏数字进报告，不棘轮）。
5. 组件集的内容统计是**变体子树**的汇总（组件集本身是壳，不算进内容）。

---

## 5. 棘轮

- 比率类指标：**只许升不许降**（实例化覆盖率、auto-layout 比例、四项变量绑定率）。
- 计数类指标（组件属性数、变体轴数）：**只许增不减**。
- 要下调 ⇒ 必须写 `reason`（照 `scripts/figma-diff-allowlist.json` 的范式：没有 reason 视为未登记 ⇒ 不放行）。
- 预算文件：`scripts/figma-quality-budget.json`，由 `--write-budget` 生成，**不要手改**。

---

## 6. 边界与已知死结

| 死结                         | 现状                                               | 出路                                                                       |
| ---------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------- |
| CI 跑不了真采集              | 采集要 Figma 桌面 + 人工跑一次                     | CI 只比「**仓库里那份快照**的指标 vs 预算」⇒ 快照必须可信 ⇒ 必须真机采一次 |
| `use_figma` 配额 20 次/月    | 不能拿云端 MCP 做常规采集                          | 全走本机插件（零配额）                                                     |
| REST 变量审计要 Enterprise   | `figma-aether-v4-audit.mjs` 的 live 腿在 CI 跑不了 | 不把新门禁建立在它上面                                                     |
| detach 与"远程/软删除"不可分 | 插件 API 只能给出 `null`                           | 口径写成「主组件不可解析」，并在报告里注明远程组件情况                     |

---

## 7. 验收

- [x] 采集段能产出 `quality` 段，且**只落聚合值**（`scripts/figma-snapshot-seg.js` · commit `de40b5d`）
- [x] 指标库是**纯函数**（不碰 fs、不 spawn）⇒ 可离线构造坏数据单测
      （`scripts/lib/figma-quality-metrics.mjs`）
- [x] 缺 `quality` 的旧快照 ⇒ 报「需要重新采集」（**不是 0**）⇒ CLI exit 2
- [x] 单测覆盖每条口径（含 `figma.mixed`、独立圆角四个字段、`getMainComponentAsync` 返回 `null`）
- [x] **≥3 条反向验证**：删绑定 / 删 instance / 删 auto-layout ⇒ 门禁必须红（实做 7 条）
- [ ] 真实 Figma 重新采集一次，报告当前基线数字（**PR-B**，卡在人工采集）
- [x] 报告里写清「detach」的实际可判定口径（不假装插件能直接读出）
