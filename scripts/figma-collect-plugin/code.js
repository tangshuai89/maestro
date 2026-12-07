// ─────────────────────────────────────────────────────────────
// AETHER — 快照采集插件（源码；code.js 是它的生成物）
//
// 干什么：把**当前打开的 Figma 文件**读成一份快照 JSON，复制到剪贴板，
//        人工落盘成 `scripts/figma-snapshot.json` —— 这是 `figma:diff` 的输入。
//
// 为什么要有这个插件（2026-10-30）：
//   快照必须**从 Figma 现状采集**，否则 `figma:diff` 读的是旧数据
//   ⇒ 刚写进设计稿的契约看不见、差异清单也不更新 —— **现场看不出任何异常**
//   （这就是 `figma:payload:check` 存在的原因：它只证明「产物与旧快照同步」，
//     证明不了「Figma 里真的写了什么」）。
//
//   原先的采集路径是 Figma MCP 的 `use_figma` —— **吃套餐配额**
//   （Starter / View / Collab 20 次/月）⇒ 每回一次采集就少一次。
//   ⇒ 改走**本地开发插件**：权限 = 你自己对文件的编辑权，
//     **零配额**、零网络、零 IO（与写入插件同一条路，已经实测跑通）。
//
// ⚠️ 运行前提（与写入插件相同，都是实测踩过的坑）：
//   ① 必须用 **Figma 桌面 App**（浏览器版读不到本地 manifest.json）
//   ② 必须处于 **Design 模式**（Dev Mode 下插件只读）
//   ③ 目标文件必须是 **editable**
//
// ⚠️ **只读**：本插件只遍历、只读属性，不创建 / 修改 / 删除任何节点。
//
// ⚠️ **落盘走本机接收器，不是剪贴板**（2026-10-30 实测）：
//   `figma.clipboard.writeText` 在 Figma 桌面 App 里**直接失败**
//   ⇒ 原先「复制到剪贴板 → 人肉 pbpaste > 文件」的最后一步断了。
//   ⇒ 改走 Figma 官方文档明确支持的一条路：manifest 的
//     `networkAccess.devAllowedDomains` 可以写 `http://localhost:<port>`
//     （官方原文：「During development, the plugin can access a
//      local/development web server」）⇒ 插件把 JSON POST 给本机接收器，
//     接收器校验后**直接落盘** `scripts/figma-snapshot.json` —— 零人工、零配额。
//   剪贴板 / console 仍保留为兜底（三条路依次降级，通知里会说明走通了哪条）。
//
// 关联：scripts/figma-snapshot-seg.js（SEG1 = 唯一的采集实现）
//       · scripts/figma-snapshot-receiver.mjs（本机接收器 = 端口的单一事实源）
//       · scripts/figma-collect-plugin.mjs（生成器）
//       · scripts/figma-collect-plugin.test.mjs（mock Figma API 真跑）
//       · docs/figma-contract-write-guide.md
// ─────────────────────────────────────────────────────────────

/**
 * 插件构建号（由 `scripts/figma-collect-plugin.mjs` 注入）。
 *
 * ⚠️ 为什么需要它：Figma 桌面端会**缓存已导入的开发插件**，改了磁盘上的 code.js
 *    再跑一次，可能跑的仍是旧代码（实测：修了 fileKey 的 bug，重新跑插件仍然
 *    报同一个错 ⇒ 插件被缓存了）。
 *    ⇒ 通知里印出构建号 ⇒ 一眼看出「Figma 跑的是不是磁盘上这份」。
 *    （构建号 = 输入的哈希 ⇒ 内容变则号变，不会出现两个版本同号。）
 */
const PLUGIN_BUILD = 'f42fb0c5';

/**
 * 接收器地址。
 *
 * ⚠️ 端口必须与 `scripts/figma-snapshot-receiver.mjs` 的 DEFAULT_PORT 一致 ——
 *    不一致时 `scripts/figma-collect-plugin.mjs`（生成器）会**报错**，
 *    不会悄悄产出一个连不上的插件。
 * ⚠️ **只能用 `localhost`，不能用 IP**（2026-10-30 实测）：
 *    Figma 的 manifest 校验器会直接拒绝 IP 形式的域名 ——
 *    「Invalid value for allowedDomains. 'http://127.0.0.1:4771' must be a
 *    valid URL」。官方文档里给的也是 `http://localhost:3000` 这类写法。
 *    ⇒ 接收器改成**双栈监听**（`::`），`localhost` 落到 ::1 或 127.0.0.1 都通。
 */
const RECEIVER_URLS = ['http://localhost:4771/snapshot'];

/**
 * 把 JSON POST 给本机接收器。
 *
 * ⚠️ `Content-Type: text/plain` 是**故意的**：
 *    `application/json` 会触发 CORS 预检（OPTIONS），插件沙箱里预检不一定被放行；
 *    `text/plain` 属于「简单请求」⇒ 不触发预检 ⇒ 一次 POST 就到位。
 *    接收器那边自己 JSON.parse，不依赖 Content-Type。
 *
 * @returns {Promise<{ok:boolean, url?:string, error?:string, info?:object}>}
 */
async function postSnapshot(json) {
  const errs = [];
  for (const url of RECEIVER_URLS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: json,
      });
      if (!res.ok) {
        errs.push(`${url} → HTTP ${res.status}`);
        continue;
      }
      let info = null;
      try {
        info = await res.json();
      } catch {
        // 响应不是 JSON 也没关系 —— 接收器已经写盘了。
      }
      return { ok: true, url, info };
    } catch (e) {
      errs.push(`${url} → ${String(e && e.message ? e.message : e)}`);
    }
  }
  return { ok: false, error: errs.join(' | ') };
}

/**
 * 采集：跑共享的 SEG1 段（只读遍历）⇒ 返回快照 JSON 字符串。
 *
 * ⚠️ SEG1 的源码**只有一份**：`scripts/figma-snapshot-seg.js`。
 *    生成器把它的 SEG1 原样贴进下面这个函数体 ⇒ 采集口径不可能漂移。
 *    （SEG1 是**裸脚本体**：顶层有 `await`、结尾 `return JSON.stringify(out)`，
 *      所以必须嵌在 async 函数里 —— 不能用 eval/new Function，
 *      Figma 沙箱不允许。）
 */
async function collectSnapshot() {
  
// ── 共享实现（由 scripts/lib/figma-contract-section.js 内联）──
// ⚠️ **不要手改这段**：它来自共享实现，手改会让采集段与写入插件口径漂移（⇒ 静默漏写）。
const SECTION_FENCE = "---";

function extractContractSection(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const m = raw.match(/---([\s\S]*?)---/);
  return m ? m[1].trim() : '';
}

function hasContractSection(raw) {
  return extractContractSection(raw).length > 0;
}

function mergeContractSection(raw, section) {
  const existing = typeof raw === 'string' ? raw.trim() : '';
  const body = typeof section === 'string' ? section.trim() : '';
  if (!body) return existing;
  const block = `${SECTION_FENCE}\n${body}\n${SECTION_FENCE}`;
  if (!existing) return block;
  // 已经有契约段了 ⇒ 原样返回（不叠加、不覆盖）
  if (hasContractSection(existing)) return existing;
  return `${block}\n\n${existing}`;
}
// ── 只读遍历（不创建 / 不修改 / 不删除任何节点）──
const pageByName = (n) => figma.root.children.find((p) => p.name === n);
// 不做 findAllWithCriteriaAsync 特性探测：use_figma 运行时读不存在的属性会直接抛错
// （不返回 undefined），探测本身就会炸。setCurrentPageAsync 之后同步 API 即可用。
const findAll = async (node, types) => node.findAllWithCriteria({ types });

// 契约载体：COMPONENT(SET) 走 .description；FRAME 走隐藏 TEXT 子节点
const carrierOf = (node) =>
  node.description ||
  (node.children || []).find(
    (c) => c.type === 'TEXT' && (c.name === 'AI_CONTRACT' || c.name === 'MOTION_SPEC')
  )?.characters ||
  '';

// 只取 ---...--- 契约段（AI 要的是结构化那几行，不是散文）
//
// ⚠️ **extractContractSection 是共享实现**（scripts/lib/figma-contract-section.js），
//    由本文件 require 时内联进来 —— 采集段跑在 Figma 沙箱里不能 import，
//    但**源码只有一份**（写入插件那边也是同一份 toString() 内联）。
//    以前这里手写了一份提取正则，插件那边又手写了另一份「文本里含 AI_CONTRACT:」的判断，
//    三端口径不一致 ⇒ 插件以为写过了而采集段提不出来 ⇒ 静默漏写。
const contractOf = (node) => extractContractSection(carrierOf(node));

// 语义载体信息：有没有描述 / 有描述但没契约段时给一段预览
//
// 为什么必须带上：比对层的 descriptions 腿要判「这个节点到底有没有语义」。
// 只回传 contract（段内容）的话，"载体为空" 和 "载体有内容但没 ---段" 两种情况
// 会被混成同一种 —— 前者是真缺，后者是"写了散文没写契约"，处置方式不同。
// 预览只在「有载体但没契约段」时才回传（那正是需要人看的少数情况），
// 常规路径只多两个布尔量，返回体几乎不涨。
const semanticOf = (node) => {
  const raw = carrierOf(node);
  const hasDescription = Boolean(raw && raw.trim());
  const hasContract = Boolean(contractOf(node));
  return {
    hasDescription,
    hasContract,
    descriptionPreview:
      hasDescription && !hasContract ? String(raw).trim().slice(0, 120) : '',
  };
};

// ── 质量指标采集（组件化程度）────────────────────────────────
//
// 口径全部写死在 specs/figma-quality-metrics/spec.md §3 —— **分母必须照抄**，
// 否则两次采集的数字不可比，棘轮就只是「两个随手挑的数字在比大小」。
//
// ⚠️ 这段跑在 Figma 沙箱里 ⇒ 不能 import ⇒ 全部内联。
// ⚠️ 本文件是**模板字面量** ⇒ 反斜杠会被吃掉 ⇒ 这里的正则一律避开反斜杠
//    （轴名用 split('=') 而不是 /^([^=]+)=/）。
const QUALITY_SCHEMA = 1;

// 容器类型：能承载 auto-layout 的那些
const CONTAINER_TYPES = ['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE'];
// 可组件化节点：实例化覆盖率的分母
const COMPONENTIZABLE_TYPES = ['FRAME', 'INSTANCE', 'COMPONENT', 'COMPONENT_SET', 'TEXT', 'VECTOR'];

const isMixed = (v) => v !== undefined && v !== null && v === figma.mixed;

// 有可见 fill？（figma.mixed = 各 paint 不同 ⇒ 仍然「有 fill」）
const hasVisibleFill = (n) => {
  const f = n.fills;
  if (f === undefined || f === null) return false;
  if (isMixed(f)) return true;
  if (!Array.isArray(f)) return false;
  return f.some((p) => p && p.visible !== false);
};

const hasVisibleStroke = (n) => {
  const s = n.strokes;
  if (s === undefined || s === null) return false;
  if (isMixed(s)) return true;
  if (!Array.isArray(s)) return false;
  return s.some((p) => p && p.visible !== false);
};

// 有圆角？（独立圆角时 cornerRadius 是 figma.mixed ⇒ 仍然「有圆角」）
const hasRadius = (n) => {
  const r = n.cornerRadius;
  if (r === undefined || r === null) return false;
  if (isMixed(r)) return true;
  // ⚠️ 防御：figma.mixed 是 **Symbol**，Symbol 与数字比较会直接抛
  //    （"Cannot convert a Symbol value to a number"）⇒ 先确认是数字。
  if (typeof r !== 'number') return false;
  return r > 0;
};

// 变量绑定：fills/strokes 是数组，itemSpacing/padding*/cornerRadius 是单值
// （@figma/plugin-typings plugin-api.d.ts:6704）
const bvHasFill = (bv) => Boolean(bv && Array.isArray(bv.fills) && bv.fills.length > 0);
const bvHasStroke = (bv) => Boolean(bv && Array.isArray(bv.strokes) && bv.strokes.length > 0);
const bvHasSpacing = (bv) =>
  Boolean(
    bv &&
      (bv.itemSpacing !== undefined ||
        bv.paddingLeft !== undefined ||
        bv.paddingRight !== undefined ||
        bv.paddingTop !== undefined ||
        bv.paddingBottom !== undefined)
  );
// 独立圆角节点上 cornerRadius 不出现，而是四个角字段（plugin-api.d.ts:6699）
const bvHasRadius = (bv) =>
  Boolean(
    bv &&
      (bv.cornerRadius !== undefined ||
        bv.topLeftRadius !== undefined ||
        bv.topRightRadius !== undefined ||
        bv.bottomLeftRadius !== undefined ||
        bv.bottomRightRadius !== undefined)
  );

const newStats = () => ({
  nodes: 0,
  byType: {},
  componentizableNodes: 0,
  containers: 0,
  autoLayoutContainers: 0,
  instances: 0,
  unresolvedMainComponents: 0,
  unresolvedLookupFailed: 0,
  fillEligible: 0,
  fillBound: 0,
  strokeEligible: 0,
  strokeBound: 0,
  spacingEligible: 0,
  spacingBound: 0,
  radiusEligible: 0,
  radiusBound: 0,
});

// 合并统计（只加数字字段 + byType；非数字字段原样忽略）
const mergeStats = (into, one) => {
  for (const k of Object.keys(one)) {
    if (k === 'byType') {
      for (const t of Object.keys(one.byType)) {
        into.byType[t] = (into.byType[t] || 0) + one.byType[t];
      }
    } else if (typeof one[k] === 'number') {
      into[k] = (into[k] || 0) + one[k];
    }
  }
  return into;
};

// 遍历一棵子树，统计组件化程度（**只读**）
const collectStats = async (root) => {
  const stats = newStats();
  const walk = async (parent) => {
    const kids = parent.children || [];
    for (const child of kids) {
      stats.nodes += 1;
      stats.byType[child.type] = (stats.byType[child.type] || 0) + 1;
      if (COMPONENTIZABLE_TYPES.indexOf(child.type) !== -1) stats.componentizableNodes += 1;
      if (CONTAINER_TYPES.indexOf(child.type) !== -1) {
        stats.containers += 1;
        if (child.layoutMode && child.layoutMode !== 'NONE') stats.autoLayoutContainers += 1;
      }
      if (child.type === 'INSTANCE') {
        stats.instances += 1;
        // ⚠️ 主组件「不可解析」= detach / 远程组件 / 软删除（官方注释
        //    plugin-api.d.ts:6382 说远程与软删除同样返回 null）
        //    ⇒ 口径叫「不可解析」，**不假装**能直接读出 detach。
        let main;
        try {
          main =
            typeof child.getMainComponentAsync === 'function'
              ? await child.getMainComponentAsync()
              : undefined;
        } catch (e) {
          main = undefined;
        }
        if (main === null) stats.unresolvedMainComponents += 1;
        else if (main === undefined) stats.unresolvedLookupFailed += 1;
      }
      const bv = child.boundVariables;
      if (hasVisibleFill(child)) {
        stats.fillEligible += 1;
        if (bvHasFill(bv)) stats.fillBound += 1;
      }
      if (hasVisibleStroke(child)) {
        stats.strokeEligible += 1;
        if (bvHasStroke(bv)) stats.strokeBound += 1;
      }
      if (child.layoutMode && child.layoutMode !== 'NONE') {
        stats.spacingEligible += 1;
        if (bvHasSpacing(bv)) stats.spacingBound += 1;
      }
      if (hasRadius(child)) {
        stats.radiusEligible += 1;
        if (bvHasRadius(bv)) stats.radiusBound += 1;
      }
      await walk(child);
    }
  };
  await walk(root);
  return stats;
};

// 组件集 / 组件的质量指标
const collectComponentQuality = async (node) => {
  const variants = (node.children || []).filter((c) => c.type === 'COMPONENT');
  // 组件属性：各变体的 componentPropertyDefinitions **并集**
  // （componentPropertyDefinitions 挂在 ComponentPropertiesMixin 上，
  //   ComponentSetNode 与 ComponentNode 都有 —— plugin-api.d.ts:9920/11379/11404）
  const properties = {};
  for (const v of variants) {
    const defs = v.componentPropertyDefinitions || {};
    for (const pname of Object.keys(defs)) {
      const def = defs[pname];
      if (!properties[pname]) properties[pname] = { type: def.type, definedIn: [] };
      if (properties[pname].definedIn.indexOf(v.name) === -1) {
        properties[pname].definedIn.push(v.name);
      }
    }
  }
  // 变体轴分布（变体名是 key=value；裸名归到 (no-axis)）
  const axes = {};
  for (const v of variants) {
    const parts = String(v.name || '').split('=');
    const axis = parts.length > 1 ? parts[0] : '(no-axis)';
    axes[axis] = (axes[axis] || 0) + 1;
  }
  // 内容统计：变体子树（组件集本身是壳，不算进内容）
  const stats = newStats();
  for (const v of variants) {
    mergeStats(stats, await collectStats(v));
  }
  return { stats, variants: variants.length, axes, properties };
};

const pages = figma.root.children.filter((p) => p.type === 'PAGE');
// ⚠️ **fileKey：公开插件拿不到 figma.fileKey**（官方 API 文档原文：
//    「fileKey: string | undefined — Only private plugins and Figma-owned resources
//    (such as the Jira and Asana widgets) have access to this. To enable this
//    behavior, you need to specify enablePrivatePluginApi in your manifest.json.
//    For all other plugins, this property returns undefined.」）
//    ⇒ 本地开发插件属于「other plugins」⇒ figma.fileKey 恒为 undefined。
//    ⇒ 这里**自带常量**（MCP 路径下 figma.fileKey 由调用参数提供，优先用它）。
//    ⚠️ 常量必须与 figma-code-connect.json 的 $figmaFileKey 一致 ——
//       由 scripts/figma-collect-plugin.mjs 断言（漂移 ⇒ 直接报错）。
const EXPECTED_FILE_KEY = 'FtbRZXvzlCp4Sq9e322cQQ';
const out = { fileKey: figma.fileKey || EXPECTED_FILE_KEY, pages: [], components: [], screens: [], motion: null, quality: null };

// ⚠️ **quality 段**：设计稿组件化程度（实例化 / 变量绑定 / auto-layout / 组件属性）。
//    只落**聚合值**（不进逐节点明细）⇒ 快照体积可控、diff 可读。
//    ⚠️ 旧快照**没有**这个键 ⇒ 消费方必须报「需要重新采集」，**不得当成 0**。
out.quality = {
  schema: QUALITY_SCHEMA,
  screens: {},
  components: {},
  totals: { screens: newStats(), components: newStats() },
};

// ── 02 · Components ──────────────────────────────────────────
const compPage = pageByName('02 · Components');
if (compPage) {
  await figma.setCurrentPageAsync(compPage);
  const sets = await findAll(compPage, ['COMPONENT_SET']);
  const loose = await findAll(compPage, ['COMPONENT']);
  const setIds = new Set(sets.map((s) => s.id));

  for (const s of sets) {
    out.components.push({
      name: s.name,
      nodeId: s.id,
      type: 'COMPONENT_SET',
      variants: (s.children || []).map((c) => c.name),
      contract: contractOf(s),
      ...semanticOf(s),
    });
    const q = await collectComponentQuality(s);
    out.quality.components[s.name] = Object.assign({}, q.stats, {
      variants: q.variants,
      axes: q.axes,
      properties: q.properties,
    });
    mergeStats(out.quality.totals.components, q.stats);
  }
  // 不在 set 里的孤立 COMPONENT（单个变体被拉出来的情况）
  for (const c of loose) {
    if (setIds.has(c.id)) continue;
    const parentIsSet = c.parent && c.parent.type === 'COMPONENT_SET';
    if (parentIsSet) continue;
    out.components.push({
      name: c.name,
      nodeId: c.id,
      type: 'COMPONENT',
      variants: [c.name],
      contract: contractOf(c),
      ...semanticOf(c),
    });
    const q = await collectComponentQuality(c);
    out.quality.components[c.name] = Object.assign({}, q.stats, {
      variants: q.variants,
      axes: q.axes,
      properties: q.properties,
    });
    mergeStats(out.quality.totals.components, q.stats);
  }
}

// ── 03 · Screens ─────────────────────────────────────────────
const screenPage = pageByName('03 · Screens');
if (screenPage) {
  await figma.setCurrentPageAsync(screenPage);
  const frames = await findAll(screenPage, ['FRAME']);
  for (const f of frames) {
    if (!f.name.startsWith('Screen/')) continue;
    out.screens.push({
      name: f.name,
      nodeId: f.id,
      type: 'FRAME',
      contract: contractOf(f),
      ...semanticOf(f),
    });
    const st = await collectStats(f);
    out.quality.screens[f.name] = st;
    mergeStats(out.quality.totals.screens, st);
  }
}

// ── 04 · Motion · MOTION SPEC ────────────────────────────────
const motionPage = pageByName('04 · Motion');
if (motionPage) {
  await figma.setCurrentPageAsync(motionPage);
  const specFrame = (motionPage.children || []).find((n) => n.name === 'MOTION SPEC');
  if (specFrame) {
    const carrier = carrierOf(specFrame);
    // ⚠️ **也走共享实现**：MOTION SPEC 的 JSON 用的就是同一套「---」包裹约定，
    //    这里若手写第二份正则 ⇒ 约定一改（fence 换了写法）motion 腿会**静默失效**
    //    （提不出 JSON ⇒ spec 空 ⇒ 门禁看不出任何异常）。
    const body = extractContractSection(carrier);
    let motion = null;
    if (body) {
      try {
        const parsed = JSON.parse(body);
        motion = { spec: parsed.spec || [], version: parsed.MOTION_SPEC || null, rawLength: body.length };
      } catch (e) {
        motion = { spec: [], version: null, parseError: String(e && e.message ? e.message : e), rawLength: body.length };
      }
    }
    out.motion = motion || { spec: [], version: null, missing: true };
  }
}

out.pages = pages.map((p) => p.name);
out.counts = {
  components: out.components.length,
  screens: out.screens.length,
  motionEntries: out.motion ? out.motion.spec.length : 0,
};
return JSON.stringify(out);

}

/** 本地时区 ISO 时间戳（与仓库现有快照的 capturedAt 格式一致）。 */
function localStamp() {
  const d = new Date();
  const tz = -d.getTimezoneOffset();
  const abs = Math.abs(tz);
  const pad = (n) => String(n).padStart(2, '0');
  const sign = tz >= 0 ? '+' : '-';
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

async function main() {
  // ⚠️ 必须先载入全部页面：manifest 是 dynamic-page ⇒ Figma 启动时**不**装载全部页，
  //    不先 loadAllPagesAsync 就读 `figma.root.children` 会漏页（与写入插件同一个坑）。
  await figma.loadAllPagesAsync();

  const raw = await collectSnapshot();
  const parsed = JSON.parse(raw);
  // ⚠️ **capturedAt 放第一个键**：仓库里那份快照（MCP 路径产出）就是 capturedAt 在前
  //    ⇒ 两条采集路径的产物**形状一致** ⇒ 换采集器不会把整个文件挪一遍键。
  //    （`parsed.capturedAt = …` 会把键追加到**最后** ⇒ 与仓库现状不一致 ⇒ 每次采集
  //      都产生一处无关 diff。）
  const snapshot = { capturedAt: localStamp(), ...parsed };
  const json = JSON.stringify(snapshot, null, 2);

  const components = snapshot.components ?? [];
  const screens = snapshot.screens ?? [];
  const all = [...components, ...screens];
  const withContract = all.filter((n) => n.hasContract).length;
  const withProse = all.filter((n) => n.hasDescription).length;
  const head =
    `采集完成：组件 ${components.length} · 屏 ${screens.length}` +
    ` · 带契约段 ${withContract}/${all.length} · 有语义 ${withProse}/${all.length}` +
    ` · build ${PLUGIN_BUILD}`;

  // ① 主路径：POST 给本机接收器 ⇒ **直接落盘**（零人工）
  let landed = false;
  let landedUrl = '';
  try {
    const r = await postSnapshot(json);
    if (r.ok) {
      landed = true;
      landedUrl = r.url;
    } else {
      console.log('[aether-snapshot-collector] ERROR 接收器落盘失败：' + r.error);
    }
  } catch (e) {
    console.log('[aether-snapshot-collector] ERROR 接收器落盘异常：' + String(e));
  }

  // ② 兜底一：剪贴板（人工 pbpaste 落盘）
  let clipboardOk = false;
  if (!landed) {
    try {
      // ⚠️ **类型逃逸是刻意的**：`figma.clipboard` **不在官方 typings 里** ——
      //    它要求 manifest 声明 `permissions: ["clipboardWrite"]`，
      //    而本插件的 permissions 是 `[]`（不写剪贴板权限）⇒ 真实 Figma 里
      //    这条路径会抛（2026-10-30 实测确实失败）⇒ 它只是**尽力而为**的兜底，
      //    真正的落盘路径是上面的本机接收器。
      //    ⇒ 这里必须用 any 逃逸，否则类型检查会红；
      //    但**不许**把它改回直接 `figma.clipboard`（那会让类型检查失去意义）。
      const clipboardApi = /** @type {any} */ (figma).clipboard;
      await clipboardApi.writeText(json);
      clipboardOk = true;
    } catch (e) {
      // ⚠️ 用 **ERROR** 前缀 —— 这一行**不是**快照 JSON。
      //    若与 JSON 用同一个前缀，机器抓「第一行以 [aether-snapshot-collector] 开头」
      //    就会抓到这行 ⇒ JSON.parse 炸。⇒ 前缀必须能区分。
      console.log('[aether-snapshot-collector] ERROR 剪贴板写入失败：' + String(e));
    }
  }

  // ③ 兜底二：完整 JSON 进 console（人工从 console 复制）
  console.log('[aether-snapshot-collector] ' + json);

  const notice = landed
    ? `${head} —— 已落盘 scripts/figma-snapshot.json`
    : clipboardOk
      ? `${head} —— 接收器没连上，JSON 已复制到剪贴板（请 pbpaste 落盘）`
      : `${head} —— 落盘与剪贴板都失败，请从 console 复制 JSON`;

  figma.notify(notice);
  figma.closePlugin(notice);
}

main().catch((e) => {
  const msg = `AETHER 快照采集异常：${String(e && e.message ? e.message : e)}`;
  figma.notify(msg);
  figma.closePlugin(msg);
});
