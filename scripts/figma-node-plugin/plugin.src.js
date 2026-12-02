// ─────────────────────────────────────────────────────────────
// AETHER — Figma **节点构建**插件（源码；code.js 是它的生成物）
//
// 干什么：把 `docs/figma-component-refs/spec.json` 采来的**真机规格**，
//        在 Figma 里重建出对应的 COMPONENT 节点（`02 · Components` 页）。
//
// 为什么需要它：仓库里有 24 个代码组件在设计稿上**没有节点**（specs/figma-diff 的乙层）。
//   回填时不能凭想象画 —— 画出来的稿子只是猜测，不会兑现成代码。
//   ⇒ 先用 Playwright 真跑一遍拿规格（scripts/figma-component-capture.mjs），
//     再由本插件把规格**照着建出来**。
//
// ⚠️ 与 `figma-write-plugin`（契约写入）的区别：
//   · 那个：改**已存在**节点的 description / 隐藏 TEXT 载体
//   · 这个：**新建**节点（createFrame / createRectangle / createText / createNodeFromSvg）
//   ⇒ 两个插件分开，避免把已验证的写入通道搅浑。
//
// 为什么是「本地开发插件」而不是 MCP 写工具：
//   · 官方：「Creating a development plugin is supported on any plan」
//   · 写入权限 = 你自己对文件的编辑权，不看席位、不吃 MCP 配额
//   ⇒ 不必等席位升级。
//
// ⚠️ 运行前提（与写入插件同一套实测踩过的坑）：
//   ① 必须用 **Figma 桌面 App**（浏览器版读不到本地 manifest.json）
//   ② 必须处于 **Design 模式**
//   ③ 目标文件必须 **editable**
//   ④ 改 TEXT 节点内容前必须 **loadFontAsync**
//
// 幂等：目标页上**已有同名 COMPONENT** ⇒ 跳过，不重复建、不覆盖。
//
// 关联：scripts/lib/figma-node-plan.mjs（计划生成）· scripts/figma-node-plan.mjs（生成器）
//       · scripts/figma-component-capture.mjs（规格采集）· specs/figma-diff/tasks.md I8
// ─────────────────────────────────────────────────────────────

// ⚠️ 下面这行由生成器替换（不要手改 code.js，要改 plugin.src.js）
const PLAN = __PLAN__;

// ⚠️ 下面这行由生成器替换 —— 构建号（= 计划内容的哈希前 8 位）
//    用来一眼看出 Figma 跑的是磁盘上这份还是缓存里的旧版
//    （Figma 会缓存已导入的开发插件！改完 code.js 必须重新导入）。
const BUILD = '__BUILD__';

const BUILD_NOTE = 'AETHER 节点构建';

/** 字体解析缓存：同一个 (family, style) 只 load 一次。 */
const fontCache = new Map();

/** 计划里用到的字体与实际加载到的字体不一致 ⇒ 记下来，通知里点名。 */
const fontFallbacks = [];

// ─────────────────────────────────────────────────────────────
// 颜色 / 阴影
// ─────────────────────────────────────────────────────────────

/** {r,g,b,a} → Figma 的 SolidPaint。 */
function solidPaint(c, opacity) {
  if (!c) return [];
  const a = c.a === undefined ? 1 : c.a;
  return [
    {
      type: 'SOLID',
      color: { r: c.r / 255, g: c.g / 255, b: c.b / 255 },
      opacity: opacity === undefined || opacity === null ? a : a * opacity,
    },
  ];
}

/**
 * 解析 CSS `box-shadow` → Figma 的 DROP_SHADOW effect。
 *
 * 只认常见的 `rgba(r,g,b,a) Xpx Ypx Zpx` 形态（采集端 computed style 就是这个形态）。
 * 认不出 ⇒ 返回 null（**不猜**：猜错的阴影比没有阴影更糟）。
 */
function parseShadow(shadow) {
  if (!shadow) return null;
  const m = /rgba?\(([^)]+)\)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px/.exec(shadow);
  if (!m) return null;
  const p = m[1].split(',').map((s) => parseFloat(s.trim()));
  const alpha = p.length > 3 ? p[3] : 1;
  return {
    type: 'DROP_SHADOW',
    color: { r: (p[0] || 0) / 255, g: (p[1] || 0) / 255, b: (p[2] || 0) / 255 },
    opacity: alpha,
    offset: { x: parseFloat(m[2]) || 0, y: parseFloat(m[3]) || 0 },
    radius: parseFloat(m[4]) || 0,
    spread: 0,
    visible: true,
    blendMode: 'NORMAL',
  };
}

// ─────────────────────────────────────────────────────────────
// 字体
// ─────────────────────────────────────────────────────────────

/**
 * 找一个能加载的字体。
 *
 * ⚠️ 官方：loadFontAsync **不会**从网络下载字体 ⇒ 只能用编辑器里已有的。
 *   manifest 文档说「we preload the Inter font for use in plugins」⇒ Inter 基本能成。
 *   PingFang SC 是 macOS 自带 ⇒ 桌面端有。
 */
async function pickAnyFont() {
  const tries = [
    { family: 'Inter', style: 'Regular' },
    { family: 'PingFang SC', style: 'Regular' },
    { family: 'JetBrains Mono', style: 'Regular' },
  ];
  for (const f of tries) {
    try {
      await figma.loadFontAsync(f);
      return f;
    } catch (e) {
      /* 下一个 */
    }
  }
  try {
    const available = await figma.listAvailableFontsAsync();
    for (const f of available ?? []) {
      const name = f?.fontName;
      if (!name) continue;
      try {
        await figma.loadFontAsync(name);
        return name;
      } catch (e) {
        /* 下一个 */
      }
    }
  } catch (e) {
    /* listAvailableFontsAsync 不可用 */
  }
  return null;
}

/**
 * 解析计划里要的字体 → 实际能用的。
 *
 * 降级链：精确 (family, style) → 同 family 的 Regular → 任意可用字体。
 * 降级了要**记下来**（通知里点名）—— 不然用户以为字重是对的。
 */
async function resolveFont(family, style) {
  const key = family + '|' + style;
  if (fontCache.has(key)) return fontCache.get(key);

  const familyFallbacks = ['Regular', 'Medium', 'SemiBold', 'Bold', 'Light'];
  let resolved = null;
  for (const s of [style, ...familyFallbacks]) {
    try {
      await figma.loadFontAsync({ family, style: s });
      resolved = { family, style: s };
      break;
    } catch (e) {
      /* 下一个 */
    }
  }
  if (!resolved) {
    resolved = await pickAnyFont();
    // ⚠️ **连兜底都没有时也要记**（actual=null）：
    //    这时每个文字节点都会建失败 ⇒ 用户必须知道是「整个文件没有可用字体」，
    //    而不是看到一堆莫名其妙的文字节点失败。
    fontFallbacks.push({ family, style, actual: resolved ?? null });
  } else if (resolved.style !== style) {
    fontFallbacks.push({ family, style, actual: resolved });
  }
  fontCache.set(key, resolved);
  return resolved;
}

// ─────────────────────────────────────────────────────────────
// 建节点
// ─────────────────────────────────────────────────────────────

/** 建一个矩形。 */
function buildRect(child) {
  const r = figma.createRectangle();
  r.name = child.name;
  r.resize(Math.max(1, child.w), Math.max(1, child.h));
  r.x = child.x;
  r.y = child.y;
  if (child.fill) r.fills = solidPaint(child.fill, child.opacity);
  else r.fills = [];
  if (child.stroke) {
    r.strokes = solidPaint(child.stroke);
    r.strokeWeight = child.stroke.width || 1;
  } else {
    r.strokes = [];
  }
  r.cornerRadius = child.radius || 0;
  if (child.opacity !== null && child.opacity !== undefined) r.opacity = child.opacity;
  const sh = parseShadow(child.shadow);
  if (sh) r.effects = [sh];
  return r;
}

/** 建一个文字节点（含中英分段字体）。 */
async function buildText(child) {
  const t = figma.createText();
  t.name = child.name;
  // ⚠️ **官方要求：改 fontName / characters 前必须先 loadFontAsync**
  //    （「Calling this function is necessary to modify any property of a text node
  //      that may cause the rendered text to change, including .characters」）
  //    ⇒ **不能先写个占位字体**（那会抛 "Font not loaded"）。
  //    ⇒ 顺序必须是：加载字体 → 设 fontName → 设 characters → 设字号/行高。
  const primary = await resolveFont(child.font.family, child.font.style);
  if (!primary) throw new Error(`没有可用字体（${child.font.family} ${child.font.style}）`);
  t.fontName = primary;
  t.characters = child.text;
  // ⚠️ **中英分段**：Inter 没有中文字形 ⇒ 整段都用 Inter 的话中文是豆腐块。
  //    ⇒ CJK 段换成 PingFang SC（setRangeFontName 要在 characters 设好之后调）。
  for (const run of child.runs ?? []) {
    if (run.family === primary.family) continue;
    const rf = await resolveFont(run.family, primary.style);
    if (!rf) continue;
    try {
      t.setRangeFontName(run.start, run.end, rf);
    } catch (e) {
      /* 某些版本对越界 range 会抛；跳过这一段 */
    }
  }
  t.fontSize = child.font.size;
  if (child.font.lineHeight !== null && child.font.lineHeight !== undefined) {
    t.lineHeight =
      child.font.lineHeightUnit === 'ratio'
        ? { value: child.font.lineHeight, unit: 'PERCENT' }
        : { value: child.font.lineHeight, unit: 'PIXELS' };
  }
  if (child.font.letterSpacing)
    t.letterSpacing = { value: child.font.letterSpacing, unit: 'PIXELS' };
  if (child.color) t.fills = solidPaint(child.color);
  t.textAutoResize = 'NONE';
  t.resize(Math.max(1, child.w), Math.max(1, child.h));
  t.x = child.x;
  t.y = child.y;
  if (child.align && child.align !== 'start') {
    t.textAlignHorizontal = child.align === 'center' ? 'CENTER' : 'RIGHT';
  }
  return t;
}

/** 建一个 SVG 节点。 */
function buildSvg(child) {
  const n = figma.createNodeFromSvg(child.svg);
  n.name = child.name;
  n.resize(Math.max(1, child.w), Math.max(1, child.h));
  n.x = child.x;
  n.y = child.y;
  return n;
}

// ─────────────────────────────────────────────────────────────
// 主流程
// ─────────────────────────────────────────────────────────────

/** 在页面里按名字找节点（只找顶层与一层子节点，够用且快）。 */
function findByName(page, name) {
  const direct = page.children?.find((c) => c.name === name);
  if (direct) return direct;
  for (const c of page.children ?? []) {
    const hit = (c.children ?? []).find((x) => x.name === name);
    if (hit) return hit;
  }
  return null;
}

async function main() {
  const report = { created: [], skipped: [], failed: [], fontFallbacks: [] };

  // 目标节点在别的页上 ⇒ 必须先载入所有页（dynamic-page 模式的硬要求）
  try {
    await figma.loadAllPagesAsync();
  } catch (e) {
    report.failed.push({ name: '(loadAllPagesAsync)', error: String(e) });
  }

  // 找目标页（找不到就建一个）
  const targetName = PLAN.targetPage ?? '02 · Components';
  let page = (figma.root.children ?? []).find((p) => p.name === targetName);
  if (!page) {
    page = figma.createPage();
    page.name = targetName;
  }

  for (const comp of PLAN.components ?? []) {
    try {
      // 幂等：同名节点已存在 ⇒ 跳过（不重复建、不覆盖）
      const existing = findByName(page, comp.name);
      if (existing) {
        report.skipped.push({ name: comp.name, reason: 'already-exists', id: existing.id });
        continue;
      }

      // COMPONENT（不是 FRAME）：COMPONENT 有 `description` ⇒ 契约直接写进去
      const frame = figma.createComponent();
      frame.name = comp.name;
      frame.resize(Math.max(1, comp.frame.w), Math.max(1, comp.frame.h));
      if (comp.frame.fill) frame.fills = solidPaint(comp.frame.fill);
      else frame.fills = [];
      if (comp.frame.stroke) {
        frame.strokes = solidPaint(comp.frame.stroke);
        frame.strokeWeight = comp.frame.stroke.width || 1;
      }
      frame.cornerRadius = comp.frame.radius || 0;
      frame.clipsContent = true;
      page.appendChild(frame);

      for (const child of comp.children ?? []) {
        try {
          let node;
          if (child.kind === 'rect') node = buildRect(child);
          else if (child.kind === 'svg') node = buildSvg(child);
          else if (child.kind === 'text') node = await buildText(child);
          else continue;
          frame.appendChild(node);
        } catch (e) {
          report.failed.push({
            name: `${comp.name} / ${child.name}`,
            error: String(e && e.message ? e.message : e),
          });
        }
      }

      // 契约写进 description（COMPONENT 有这个属性）
      frame.description = comp.contract;

      report.created.push({
        name: comp.name,
        id: frame.id,
        nodes: (comp.children ?? []).length,
        size: `${comp.frame.w}x${comp.frame.h}`,
      });
    } catch (e) {
      report.failed.push({
        name: comp.name,
        error: String(e && e.message ? e.message : e),
      });
    }
  }

  report.fontFallbacks = fontFallbacks;

  const summary =
    `AETHER 节点构建：新建 ${report.created.length} · 跳过 ${report.skipped.length} · 失败 ${report.failed.length}` +
    `　构建号 ${BUILD}`;
  figma.notify(summary);
  console.log('[aether-node-builder] ' + JSON.stringify(report));

  const failedNames = report.failed.map((f) => f.name).join('、');
  const fbNote = report.fontFallbacks.length
    ? `　字体降级 ${report.fontFallbacks.length} 处：${report.fontFallbacks
        .map((f) =>
          f.actual
            ? `${f.family}/${f.style}→${f.actual.family}/${f.actual.style}`
            : `${f.family}/${f.style}→**无任何可用字体**`,
        )
        .join('、')}`
    : '';
  figma.closePlugin((failedNames ? `${summary}　失败：${failedNames}` : summary) + fbNote);
}

main().catch((e) => {
  figma.notify(`AETHER 节点构建异常：${String(e && e.message ? e.message : e)}`);
  figma.closePlugin(`AETHER 节点构建异常：${String(e && e.message ? e.message : e)}`);
});
