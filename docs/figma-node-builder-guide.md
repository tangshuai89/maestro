# 把代码组件回填成 Figma 节点 —— 操作指引

> 关联：`specs/figma-diff/tasks.md` I8 · `scripts/figma-node-plugin/` ·
> `scripts/figma-node-plan.mjs` · `scripts/figma-component-capture.mjs`
>
> 这份指引是**给人照着做**的，不是给 agent 读的。

---

## 一句话

设计稿里有 **35 个组件 + 15 屏**，但仓库里还有 **24 个代码组件在设计稿上没有任何节点**
（specs/figma-diff 的「乙层」）。这份流程把其中 7 个弹窗**照着真机截图**建出来 ——
**不凭想象画**，因为画出来的稿子只是猜测，不会兑现成代码。

---

## 为什么不是「直接画」

回填设计稿最大的坑是**凭想象画**：画得好看，但跟代码里的实际规格对不上 ⇒
设计稿变成一个永远不会被兑现的承诺。

⇒ 这条流程分三步，每一步的产出都可验证：

```
① Playwright 真跑一遍        →  规格（截图 + computed style 的精确数值）
        scripts/figma-component-capture.mjs
                    ↓
② 规格 → 节点计划（纯函数）  →  要建什么、建在哪、多大、什么颜色
        scripts/lib/figma-node-plan.mjs
                    ↓
③ 插件在 Figma 里照着建      →  COMPONENT 节点 + 契约段写进 description
        scripts/figma-node-plugin/
```

第 ① 步的数字**逐字节可复现**（`spec.json` 连跑两次完全一样）⇒
第 ② ③ 步建出来的东西也是可复现的。

---

## 前置条件

| #   | 条件                                    | 为什么                                                    |
| --- | --------------------------------------- | --------------------------------------------------------- |
| 1   | **Figma 桌面 App**（不是浏览器版）      | 「Import plugin from manifest」要读本地文件，浏览器读不到 |
| 2   | 你对 AETHER 文件有**编辑权**            | 插件以你的权限写；文件是 view-only 就写不进去             |
| 3   | 当前处于 **Design 模式**，不是 Dev Mode | Dev Mode 是只读检视视图，插件的写操作直接返回错误         |
| 4   | 仓库里的产物是**最新的**                | `npm run figma:node:plan:check` 会验证这一点              |

> **Dev Mode 怎么切**：Figma 顶部工具栏的模式切换，或按 `Shift+D`。
> **`Shift+D` 是双向开关**，不是单向入口。

---

## 三步

### 第 1 步 · 采规格

```bash
npm run build:renderer      # 必须先构建（插件跑的是 dist）
npm run figma:capture       # 真跑一遍，产出截图 + 规格
```

产物在 `docs/figma-component-refs/`：

- `spec.json` —— **机器可读的规格**（几何 / 圆角 / 内边距 / 色值 / 字号 / 字重）
- `spec.md` —— 人读的规格表
- `shots/<id>.png` —— 弹窗本体截图（**建节点就照这个画**）
- `shots/<id>-page.png` —— 整页截图（看它在剧场里的样子）

> **只想跑一个组件**：`npm run figma:capture -- shortcut-modal`
>
> **⚠️ 采集会清空产物目录** —— 某个配方失败时磁盘上不会留旧图，
> 这样「文件都在」就等于「这次都采到了」，不会混进上一轮的旧真相。

### 第 2 步 · 生成节点计划

```bash
npm run figma:node:plan
```

输出：

- `scripts/figma-node-plan.json` —— 要建什么（机器可读）
- `scripts/figma-node-plugin/code.js` —— 内联了计划的插件产物

> **构建号**（计划内容的哈希前 8 位）会印在插件通知里 ——
> 用来一眼看出 Figma 跑的是磁盘上这份还是**缓存里的旧版**。

### 第 3 步 · 在 Figma 里跑

1. Figma 桌面 App → 打开 AETHER 文件
2. `Plugins` → `Development` → **`Import plugin from manifest…`**
3. 选 `scripts/figma-node-plugin/manifest.json`
4. 切到 **Design 模式**
5. `Plugins` → `Development` → **AETHER Node Builder**

**成功的样子**：

```
AETHER 节点构建：新建 7 · 跳过 0 · 失败 0　构建号 xxxxxxxx
```

节点会出现在 **`02 · Components`** 页，名字是 `Modal/Shortcut`、`Modal/QueuePanel` 等。

> **⚠️ Figma 会缓存已导入的开发插件** —— 改了 `plugin.src.js` 之后，
> **必须重新导入一次**（第 2 步），否则跑的还是旧代码。
> 看通知里的**构建号**就能确认跑的是哪一版。

---

## 幂等与「跑第二遍会看到什么」

插件**只建不存在的节点**：目标页上已有同名 COMPONENT ⇒ 跳过，不重复建、不覆盖人工内容。

⇒ 再跑一次会看到 `新建 0 · 跳过 7` —— **这是成功**，不是失败。

---

## 怎么验证建对了（重要）

**别只信通知。** 跑完插件后**重新采集一次**：

```bash
npm run figma:capture
```

⇒ 快照里应该多出 7 个组件（35 → 42），且每个都有 `AI_CONTRACT` 段。
这是**端到端闭环**：设计稿 → 采集 → 仓库看到的确实是新的。

再跑 `npm run figma:diff --gate` ⇒ 生效差异应该还是 **0**。

---

## 造出来的东西可信吗

| 方面             | 结论                                                                   |
| ---------------- | ---------------------------------------------------------------------- |
| 几何 / 色值      | ✅ 来自 computed style，**精确数值**，不是目测                         |
| 文字内容         | ✅ 来自 DOM 的真实文本                                                 |
| 图标             | ✅ SVG 用 `figma.createNodeFromSvg()` 原样导入                         |
| **字体**         | ⚠️ 见下节                                                              |
| 文字框的精确排版 | ⚠️ 是**绝对定位**重建，不是 auto-layout ⇒ 尺寸对，但改文案不会自动回流 |

### ⚠️ 字体：Inter 没有中文字形

Figma 的 TEXT 节点**不会自动逐字回退字体** ⇒ 整段都用 Inter 的话，中文是豆腐块。

⇒ 插件按字符把文字切成「CJK 段 / 拉丁段」，CJK 段换成 `PingFang SC`
（macOS 自带，Figma 桌面端有）。拉丁段用 `Inter`，等宽的 `<kbd>` 用 `JetBrains Mono`。

如果某个字体在 Figma 里加载不到，插件会**降级**并在通知里点名：

```
字体降级 2 处：Inter/SemiBold→Inter/Regular
```

降级意味着**字重和设计稿不一致** —— 值得看一眼。

---

## 还没做的

- **auto-layout**：现在是绝对定位重建。改文案不会自动回流。
- **code-connect 映射**：这 7 个组件**还没有映射**（节点刚建出来，采集还没跑）⇒
  等重新采集拿到 nodeId 后再补映射，props 就能自动派生（现在契约里的 props 是手抄的）。
- **另外 17 个组件**：`settings/` 5 · `ui/` 5 · 散件 7 —— 同样的流程，补配方即可。
- **`ui/` 5 个原子组件**：建议**不建**（它们是 shadcn 自带的库，登记进 code-connect 映射表就够了），
  在产品文件里另建一套「按钮」反而更糟。

---

## 排查

| 现象                                 | 原因与处理                                           |
| ------------------------------------ | ---------------------------------------------------- |
| 通知说「找不到 Figma Node Builder」  | manifest 没导入，或导入的是**旧缓存** ⇒ 重新 Import  |
| 「新建 0 · 跳过 7」                  | ✅ 幂等命中，不是失败                                |
| 「字体降级 N 处」                    | Figma 里缺那个字体的字重 ⇒ 看一眼字重对不对          |
| 插件通知没出现                       | 不在 Design 模式（Dev Mode 下插件只读）              |
| 采集后快照组件数没变                 | 插件没跑成功 / 节点没建在 `02 · Components` 页       |
| `figma:node:plan:check` 报「不同步」 | 代码变了但计划没重新生成 ⇒ `npm run figma:node:plan` |
