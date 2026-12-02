// ─────────────────────────────────────────────────────────────
// AETHER 组件 → Figma 节点计划（**纯函数**）
//
// 输入：docs/figma-component-refs/spec.json（Playwright 采来的真机规格）
//       scripts/figma-component-recipes.mjs（配方表：组件 ↔ React 实现 ↔ 建议 Figma 名）
// 输出：一个「节点计划」JSON —— 插件照着它在 Figma 里把节点建出来。
//
// 为什么单独一个库：**插件跑在 Figma 沙箱里，不能 import** ⇒ 生成器只能把结果
// **内联**进 code.js。所以这段逻辑必须先在仓库里被单测覆盖，不能等到 Figma 里才发现错。
//
// ── 关键决策 ───────────────────────────────────────────────
//
// ① **建 COMPONENT（不是 FRAME）**
//    FRAME 没有 `description` 属性（实测 `'description' in frame === false`）⇒
//    契约段只能塞隐藏 TEXT 子节点。而 COMPONENT 有 `description` ⇒ 契约直接写进去，
//    和现有 35 个组件（都是 COMPONENT_SET）一个路子 ⇒ 采集段照样提得到。
//
// ② **字体：CSS 字体栈 → Figma 字体名**
//    Figma 的 TEXT 节点要的是 `{family, style}`，CSS 给的是一串栈：
//    · `Inter, "PingFang SC", system-ui, sans-serif` → Inter / SemiBold
//    · `ui-monospace, SFMono-Regular, Menlo, ...`  → JetBrains Mono（app 自己加载的那个）
//      ⚠️ `ui-monospace` 是 CSS 泛型名，Figma 里**没有**这个字体 ⇒ 必须映射。
//
// ③ **中英混排要分段设字体**
//    Inter **没有中文字形** ⇒ 整个 TEXT 节点都用 Inter 的话，中文在 Figma 里是豆腐块。
//    ⇒ 按字符把「CJK 段」和「拉丁段」切开，CJK 段用 PingFang SC。
//    （Figma 官方 API：`textNode.setRangeFontName(start, end, fontName)`）
//
// ④ **带框/底色的文字 ⇒ 先垫矩形再放文字**
//    `<kbd>`（带边框）、按钮（带底色）都是这样：文字节点画不出「盒子」。
//    ⇒ 先建一个 RECTANGLE（用元素的完整外框 boxRect），再建文字节点。
// ─────────────────────────────────────────────────────────────
import { buildContractBody, buildCarrierText } from './figma-contract-payload.mjs';

// ── 字体 ──────────────────────────────────────────────────────

/** CSS font-weight → Figma font style 名。 */
export const WEIGHT_TO_STYLE = {
  100: 'Thin',
  200: 'ExtraLight',
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'SemiBold',
  700: 'Bold',
  800: 'ExtraBold',
  900: 'Black',
};

export function weightToStyle(weight) {
  const w = Number.parseInt(String(weight ?? '400'), 10);
  return WEIGHT_TO_STYLE[w] ?? 'Regular';
}

/** 等宽栈判定。`ui-monospace` 是 CSS 泛型名，Figma 里没有 ⇒ 映射到 app 自己用的那个。 */
const MONO_RE = /(jetbrains\s+mono|ui-monospace|sfmono|menlo|monaco|consolas|courier)/i;

/** 中文兜底字体（macOS 自带，Figma 桌面端有）。 */
export const CJK_FAMILY = 'PingFang SC';

/**
 * CSS 字体栈 + 字重 → Figma 的 `{family, style}`。
 *
 * @param {string} stack computed style 的 font-family（整串栈）
 * @param {string|number} weight computed style 的 font-weight
 */
export function resolveFigmaFont(stack, weight) {
  const s = String(stack ?? '');
  let family;
  if (MONO_RE.test(s)) family = 'JetBrains Mono';
  else if (/inter/i.test(s)) family = 'Inter';
  else family = (s.split(',')[0] || 'Inter').replace(/["']/g, '').trim() || 'Inter';
  return { family, style: weightToStyle(weight) };
}

/** CJK 字符判定（含扩展 A / 兼容 / 全角）。 */
const CJK_RE = /[⺀-鿿豈-﫿︰-﹏＀-￯]/;

/**
 * 把一段文字按「CJK / 非 CJK」切成若干段。
 *
 * @returns {{start:number,end:number,family:string}[]}
 */
export function splitRuns(text, family) {
  const s = String(text ?? '');
  const runs = [];
  let cur = null;
  for (let i = 0; i < s.length; i++) {
    const f = CJK_RE.test(s[i]) ? CJK_FAMILY : family;
    if (!cur || cur.family !== f) {
      cur = { start: i, end: i + 1, family: f };
      runs.push(cur);
    } else {
      cur.end = i + 1;
    }
  }
  return runs;
}

// ── 契约 ──────────────────────────────────────────────────────

/**
 * 各组件的 props 签名 —— **手抄自组件源码的 Props interface**（不是猜的）。
 *
 * ⚠️ 这 7 个组件**还没有 code-connect 映射**（节点还没建 ⇒ 采集拿不到 nodeId）⇒
 *    等价签名没法从映射表派生 ⇒ 这里手抄，并在契约里标 `draft: true`。
 *    等节点建好、快照重新采集拿到 nodeId 后，映射补上，props 就能自动派生。
 */
export const PROPS_BY_COMPONENT = {
  'Modal/Shortcut': '{ open: boolean, onClose: function }',
  'Modal/RecentlyPlayed':
    '{ open: boolean, onClose: function, entries: PlayHistoryItem[], loading?: boolean, onPlay: function, onClear: function }',
  'Modal/QueuePanel':
    '{ open: boolean, onClose: function, items: UnifiedSearchItem[] | undefined, currentIndex: number, onJump: function, onRemove: function }',
  'Modal/NLPlaylist':
    '{ open: boolean, onClose: function, onPlay: function, onAppendQueue?: function, onNeedKey?: function, queueLength?: number }',
  'Modal/RemotePlaylist':
    '{ open: boolean, onClose: function, onPlay: function, onAppendQueue?: function }',
  'Modal/PlaylistManager':
    '{ open: boolean, onClose: function, playlist: Playlist | null, ops: object, onPlay: function }',
  'Modal/AddToPlaylist': '{ open: boolean, onClose: function, track: UnifiedSearchItem | null }',
};

/**
 * 契约段正文（走**共享实现** `buildContractBody` / `buildCarrierText` ⇒
 * 与采集段、写回插件逐字一致 —— 格式分叉的话，采集段就提不出来，而且现场看不出异常）。
 */
export function buildContract(recipe) {
  const props = PROPS_BY_COMPONENT[recipe.figmaName] ?? '{}';
  const body = buildContractBody({
    react: recipe.reactPath,
    props,
    // 7 个都是 Radix Dialog ⇒ role=dialog；Escape 是 Radix Dialog 的**默认**行为
    //（onOpenChange 在 Esc 时触发 ⇒ onClose）⇒ 这一条是实现事实，不是设计猜测。
    a11y: '{ role: dialog, keyboard: [Escape] }',
    states: [],
    tokens: [],
    bindings: [],
    draft: true,
  });
  return buildCarrierText(body);
}

// ── 节点 ──────────────────────────────────────────────────────

/** 元素名（给 Figma 节点用；class 太长就截断）。 */
function nodeName(n, suffix) {
  const raw = n.cls && n.cls.trim() ? n.cls.trim().split(/\s+/).slice(0, 2).join(' ') : n.tag;
  const base = raw || n.tag;
  return suffix ? `${base} · ${suffix}` : base;
}

/**
 * 一个采集节点 → 一个或多个 Figma 节点。
 *
 * @returns {object[]} 0~2 个节点（带框/底色的文字会额外垫一个矩形）
 */
export function planNodesFor(n) {
  const out = [];

  if (n.kind === 'svg') {
    out.push({
      kind: 'svg',
      name: nodeName(n),
      x: n.rect.x,
      y: n.rect.y,
      w: n.rect.w,
      h: n.rect.h,
      svg: n.svg,
    });
    return out;
  }

  if (n.kind === 'rect') {
    out.push({
      kind: 'rect',
      name: nodeName(n),
      x: n.rect.x,
      y: n.rect.y,
      w: n.rect.w,
      h: n.rect.h,
      fill: n.fill ?? null,
      stroke: n.stroke ?? null,
      radius: n.radius ?? 0,
      opacity: n.opacity ?? null,
      shadow: n.shadow ?? null,
    });
    return out;
  }

  // kind === 'text'
  // 带框/底色 ⇒ 先垫一个矩形（用元素的**完整外框**），再放文字
  if (n.fill || n.stroke) {
    const box = n.boxRect ?? n.rect;
    out.push({
      kind: 'rect',
      name: nodeName(n, '底'),
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
      fill: n.fill ?? null,
      stroke: n.stroke ?? null,
      radius: n.radius ?? 0,
      opacity: n.opacity ?? null,
      shadow: null,
    });
  }

  const font = resolveFigmaFont(n.font?.stack, n.font?.weight);
  out.push({
    kind: 'text',
    name: nodeName(n),
    x: n.rect.x,
    y: n.rect.y,
    w: n.rect.w,
    h: n.rect.h,
    text: n.text,
    color: n.color ?? null,
    font: {
      ...font,
      size: n.font?.size ?? 12,
      lineHeight: n.font?.lineHeight ?? null,
      lineHeightUnit: n.font?.lineHeightUnit ?? 'normal',
      letterSpacing: n.font?.letterSpacing ?? 0,
    },
    runs: splitRuns(n.text, font.family),
    align: n.align ?? 'left',
    opacity: n.opacity ?? null,
  });
  return out;
}

/**
 * 一个组件（配方 + 采集结果）→ 一个组件计划。
 */
export function buildComponentPlan(recipe, spec) {
  const children = [];
  for (const n of spec?.nodes ?? []) children.push(...planNodesFor(n));
  return {
    name: recipe.figmaName,
    title: recipe.title,
    reactPath: recipe.reactPath,
    page: '02 · Components',
    frame: {
      w: spec?.dialog?.w ?? 0,
      h: spec?.dialog?.h ?? 0,
      fill: spec?.dialogRoot?.fill ?? null,
      radius: spec?.dialogRoot?.radius ?? 0,
      stroke: spec?.dialogRoot?.stroke ?? null,
    },
    children,
    contract: buildContract(recipe),
    source: {
      recipe: recipe.id,
      viewport: spec?.viewport ?? null,
      note: recipe.note ?? '',
    },
  };
}

/**
 * 整份节点计划。
 *
 * @param {object} spec docs/figma-component-refs/spec.json
 * @param {Array} recipes 配方表
 */
export function buildNodePlan(spec, recipes) {
  const byId = new Map((spec?.recipes ?? []).map((r) => [r.id, r]));
  const components = [];
  const skipped = [];
  for (const recipe of recipes) {
    const s = byId.get(recipe.id);
    if (!s || !s.ok) {
      skipped.push({ id: recipe.id, reason: s ? 'capture-failed' : 'not-captured' });
      continue;
    }
    components.push(buildComponentPlan(recipe, s));
  }
  return {
    generatedFrom: 'docs/figma-component-refs/spec.json',
    targetPage: '02 · Components',
    components,
    skipped,
    stats: {
      components: components.length,
      nodes: components.reduce((a, c) => a + c.children.length, 0),
      skipped: skipped.length,
    },
  };
}
