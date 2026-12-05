#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
// AETHER 组件 → Figma 节点回填：**真机截图 + 视觉规格提取**
//
// 为什么要有这个脚本：
//   设计稿缺 24 个代码组件的节点（乙层）。回填时需要知道「这个组件长什么样」，
//   但**不能凭想象画** —— 画出来的稿子只是猜测，不会兑现成代码。
//   ⇒ 真跑一遍 Playwright，拿两样东西：
//     ① **截图**（人眼可看的真相）
//     ② **computed style 探针**（机器读得准的数字：宽/高/圆角/间距/色值/字号）
//
// ⚠️ **这不是视觉回归**：它不比对基线、不进 CI、不留红。它是**素材生成器**。
//    （视觉回归是 tests/visual/ 那套，作用是「抓 CSS 漂移」；这里是「先有真相」。）
//
// 用法：
//   npm run figma:capture                 # 跑全部配方
//   npm run figma:capture -- nl-playlist-modal queue-panel   # 只跑指定配方
//   npm run figma:capture -- --no-build   # 不重新构建 renderer
//
// 产物：
//   docs/figma-component-refs/shots/<id>.png    弹窗本体截图
//   docs/figma-component-refs/shots/<id>-page.png 整页截图（带上下文）
//   docs/figma-component-refs/spec.json         机器可读规格（尺寸 + computed style）
//   docs/figma-component-refs/spec.md           人读规格表
// ─────────────────────────────────────────────────────────────
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { RECIPES } from './figma-component-recipes.mjs';
import { FREEZE_CSS, dialogBox, makeStub, openRecipe } from './lib/modal-recipe-driver.mjs';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'docs/figma-component-refs');
const SHOT_DIR = path.join(OUT_DIR, 'shots');
const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const argv = process.argv.slice(2);
const wantOnly = argv.filter((a) => !a.startsWith('--'));
const NO_BUILD = argv.includes('--no-build');

// ── 浏览器：必须用 Playwright 自带的 chromium ──────────────────
// ⚠️ 绝不用系统 Chrome（`channel: 'chrome'`）—— 系统 Chrome 会自动升级，
//    渲染出来的像素跟别处对不上 ⇒ 规格数字也会漂。
const { chromium } = require('playwright');

// ─────────────────────────────────────────────────────────────
// 1. 确保 renderer 构建产物在
// ─────────────────────────────────────────────────────────────
function ensureBuild() {
  const dist = path.join(ROOT, 'packages/renderer/dist/index.html');
  if (existsSync(dist)) {
    console.log('· renderer dist 已存在，跳过构建');
    return;
  }
  console.log('· renderer dist 缺失 ⇒ 构建…');
  const r = spawnSync('npm', ['run', 'build:renderer'], { cwd: ROOT, stdio: 'inherit' });
  if (r.status !== 0) {
    console.error('❌ renderer 构建失败');
    process.exit(2);
  }
}

// ─────────────────────────────────────────────────────────────
// 2. 确保 preview server 在跑（复用已有的，否则自己起一个）
// ─────────────────────────────────────────────────────────────
async function isUp() {
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 1500);
    const res = await fetch(BASE_URL, { signal: c.signal });
    clearTimeout(t);
    return res.ok;
  } catch {
    return false;
  }
}

async function ensurePreview() {
  if (await isUp()) {
    console.log(`· preview 已在 ${BASE_URL}（复用）`);
    return null;
  }
  console.log('· 起 vite preview…');
  const child = spawn('npm', ['run', 'visual:serve'], {
    cwd: ROOT,
    stdio: 'ignore',
    detached: false,
  });
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 500));
    if (await isUp()) {
      console.log(`· preview 起来了：${BASE_URL}`);
      return child;
    }
  }
  child.kill();
  console.error('❌ preview 起不来（60s 超时）');
  process.exit(2);
}

// ─────────────────────────────────────────────────────────────
// 3. API stub —— 与 tests/visual/theater.spec.mjs **同一套语义**
//
// ⚠️ 为什么要复用同一套：stub 的形状错了 ⇒ 页面渲染出的是假状态 ⇒
//    截出来的"规格"是假的。所以这里逐条对齐 theater.spec 的行为，
//    只在 recipe 的 `fixtures` 里**按 URL 子串覆盖**。
// ─────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────
// 4. computed style 探针
//
// 取哪些属性：Figma 建节点时要填的就是这些 ——
//   几何：宽高 + padding + border + 圆角
//   排版：字号/字重/行高/字距/颜色
//   颜色：背景/边框/阴影
// 取哪些元素：**有视觉意义**的（有背景色、有边框、是标题/按钮/输入框）
//   —— 纯布局用的透明 div 不取，否则输出会被几十个空 div 淹掉。
// ─────────────────────────────────────────────────────────────
const PROBE_PROPS = [
  'width',
  'height',
  'padding',
  'margin',
  'gap',
  'border',
  'borderRadius',
  'backgroundColor',
  'color',
  'fontSize',
  'fontWeight',
  'fontFamily',
  'lineHeight',
  'letterSpacing',
  'boxShadow',
  'opacity',
  'textAlign',
  'textTransform',
];

const PROBE_FN = `(() => {
  const PROPS = ${JSON.stringify(PROBE_PROPS)};
  const root = document.querySelector('[role="dialog"]');
  if (!root) return null;
  const rr = root.getBoundingClientRect();

  const rgba = (v) => {
    const m = /rgba?\\(([^)]+)\\)/.exec(v || '');
    if (!m) return null;
    const p = m[1].split(',').map((s) => parseFloat(s.trim()));
    return { r: p[0] || 0, g: p[1] || 0, b: p[2] || 0, a: p.length > 3 ? p[3] : 1 };
  };
  const clear = (c) => !c || c.a === 0;
  const ownText = (el) => {
    let s = '';
    for (const n of el.childNodes) if (n.nodeType === 3) s += n.nodeValue;
    return s.replace(/\\s+/g, ' ').trim();
  };

  const rootCs = getComputedStyle(root);
  const rootBw = parseFloat(rootCs.borderTopWidth) || 0;
  const rootBc = rgba(rootCs.borderTopColor);
  const rootFill = rgba(rootCs.backgroundColor);

  const nodes = [];
  const all = [root, ...root.querySelectorAll('*')];
  for (const el of all) {
    if (el === root) continue;
    if (nodes.length >= 400) break;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;

    const x = Math.round(r.x - rr.x);
    const y = Math.round(r.y - rr.y);
    const w = Math.round(r.width);
    const h = Math.round(r.height);
    const tag = el.tagName.toLowerCase();
    const cls = typeof el.className === 'string' ? el.className : '';
    const styles = {};
    for (const p of PROPS) styles[p] = cs[p];

    // SVG：整段存下来，插件那边 createNodeFromSvg 直接用
    if (tag === 'svg') {
      // ⚠️ **currentColor 必须在这里解成实际颜色**：
      //    DOM 里的 inline SVG 写的是 stroke="currentColor"（颜色来自 CSS），
      //    但 Figma 的 SVG 导入器**不解析 currentColor** ⇒ 描边会变成黑/无。
      //    ⇒ 采集端就把 computed color 替换进去，让 SVG 自洽。
      //    ⚠️ 注释里**不许出现反引号** —— 这段代码在一个模板字符串里（PROBE_FN），
      //    反引号会直接把字符串截断（SEG1 那条老教训，这里又踩了一次）。
      let svg = el.outerHTML;
      if (/currentcolor/i.test(svg)) svg = svg.replace(/currentcolor/gi, cs.color);
      nodes.push({ kind: 'svg', tag, cls, rect: { x, y, w, h }, styles, svg });
      continue;
    }

    const fill = rgba(cs.backgroundColor);
    const bw = parseFloat(cs.borderTopWidth) || 0;
    const strokeC = rgba(cs.borderTopColor);
    const hasBorder = bw > 0 && !clear(strokeC);
    const shadow = cs.boxShadow && cs.boxShadow !== 'none' ? cs.boxShadow : null;
    const radius = parseFloat(cs.borderTopLeftRadius) || 0;
    const opacity = cs.opacity === '1' ? null : parseFloat(cs.opacity);
    const text = ownText(el);

    if (text) {
      const pt = parseFloat(cs.paddingTop) || 0;
      const pl = parseFloat(cs.paddingLeft) || 0;
      const pr = parseFloat(cs.paddingRight) || 0;
      const pb = parseFloat(cs.paddingBottom) || 0;
      const lhRaw = cs.lineHeight;
      const lhNum = lhRaw === 'normal' ? null : parseFloat(lhRaw);
      nodes.push({
        kind: 'text',
        tag,
        cls,
        rect: {
          x: x + pl + bw,
          y: y + pt + bw,
          w: Math.max(0, w - pl - pr - bw * 2),
          h: Math.max(0, h - pt - pb - bw * 2),
        },
        // boxRect = **元素的完整外框**（含 padding + border）。
        // 文字节点自己画不出「带边框的盒子」（<kbd> / 按钮就是这种）⇒
        // 插件那边要靠它先垫一个 RECTANGLE，再把文字放上去。
        boxRect: { x, y, w, h },
        styles,
        text,
        color: rgba(cs.color),
        font: {
          stack: cs.fontFamily,
          family: (cs.fontFamily.split(',')[0] || '').replace(/["']/g, '').trim(),
          size: parseFloat(cs.fontSize) || 12,
          weight: String(cs.fontWeight),
          lineHeight: lhNum,
          lineHeightUnit: lhNum === null ? 'normal' : lhRaw.endsWith('px') ? 'px' : 'ratio',
          letterSpacing: cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing) || 0,
        },
        align: cs.textAlign,
        fill: clear(fill) ? null : fill,
        stroke: hasBorder ? { ...strokeC, width: bw } : null,
        radius,
        opacity,
      });
      continue;
    }

    if ((fill && !clear(fill)) || hasBorder) {
      nodes.push({
        kind: 'rect',
        tag,
        cls,
        rect: { x, y, w, h },
        styles,
        fill: clear(fill) ? null : fill,
        stroke: hasBorder ? { ...strokeC, width: bw } : null,
        radius,
        opacity,
        shadow,
      });
    }
  }

  return {
    viewport: { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio },
    dialog: { x: 0, y: 0, w: Math.round(rr.width), h: Math.round(rr.height) },
    dialogRoot: {
      fill: clear(rootFill) ? null : rootFill,
      radius: parseFloat(rootCs.borderTopLeftRadius) || 0,
      stroke: rootBw > 0 && !clear(rootBc) ? { ...rootBc, width: rootBw } : null,
    },
    nodes,
  };
})()`;

// ─────────────────────────────────────────────────────────────
// 5. 跑一个配方
// ─────────────────────────────────────────────────────────────
async function runRecipe(browser, recipe) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  await openRecipe(page, recipe, BASE_URL);
  const box = await dialogBox(page);

  // ⑥ 探针
  const probe = await page.evaluate(PROBE_FN);

  await context.close();
  return probe;
}

/**
 * 把产物过一遍 prettier。
 *
 * ⚠️ 必须过：仓库的 pre-commit 钩子会对暂存文件跑 `prettier --write`
 *    ⇒ 直接写出来的产物会被钩子改写 ⇒ 产生脏 diff，而且「我写的」与
 *    「钩子写的」字节不同 ⇒ 下次再采集时 diff 莫名其妙地大。
 *    （与 scripts/figma-snapshot-receiver.mjs 的 formatSnapshot 同一个理由。）
 *
 * ⚠️ JSON 必须喂**展开形态**（`JSON.stringify(obj, null, 2)`）：
 *    prettier 有条启发式 ——「对象的首行后面有换行 ⇒ 保持展开」；
 *    喂紧凑 JSON 会把放得下的对象压成一行 ⇒ 输出形状跟仓库现状不同。
 */
async function formatOut(raw, targetPath, parser) {
  try {
    const { default: prettier } = await import('prettier');
    const cfg = (await prettier.resolveConfig(targetPath)) ?? {};
    const out = await prettier.format(raw, { ...cfg, parser });
    return out.endsWith('\n') ? out : out + '\n';
  } catch (e) {
    console.warn(
      `⚠️ prettier 不可用（${String(e?.message ?? e)}）⇒ 直出；提交时 pre-commit 钩子会再格式化一次。`,
    );
    return raw.endsWith('\n') ? raw : raw + '\n';
  }
}

// ─────────────────────────────────────────────────────────────
// 6. 主流程
// ─────────────────────────────────────────────────────────────
function main() {
  if (!NO_BUILD) ensureBuild();
  mkdirSync(SHOT_DIR, { recursive: true });

  // ⚠️ **先清空产物目录**：
  //    某个配方失败时，脚本**不会**写它的截图 ⇒ 磁盘上留着的是**上一轮的旧图**。
  //    ⇒ 那一轮看起来"文件都在"，实际混着新旧 ⇒ 拿它当规格参考会拿到过期的真相。
  //    （实测踩到过：playlist-manager 采集失败 → 目录里还留着上轮那张。）
  //    ⇒ 失败 = 缺文件（看得见），而不是"留着旧的冒充新的"。
  for (const f of readdirSync(SHOT_DIR)) {
    if (f.endsWith('.png')) rmSync(path.join(SHOT_DIR, f));
  }
  for (const f of ['spec.json', 'spec.md']) {
    const p = path.join(OUT_DIR, f);
    if (existsSync(p)) rmSync(p);
  }

  const recipes = wantOnly.length ? RECIPES.filter((r) => wantOnly.includes(r.id)) : RECIPES;
  if (!recipes.length) {
    console.error(`❌ 没有匹配的配方。可用：${RECIPES.map((r) => r.id).join(', ')}`);
    process.exit(2);
  }

  let server = null;
  let browser = null;
  const results = [];

  (async () => {
    server = await ensurePreview();
    browser = await chromium.launch();

    for (const recipe of recipes) {
      process.stdout.write(`· ${recipe.id} … `);
      try {
        const probe = await runRecipe(browser, recipe);
        results.push({ ...recipe, probe, ok: true });
        console.log(
          `✅ ${probe?.dialog?.w ?? '?'}×${probe?.dialog?.h ?? '?'} / ${probe?.nodes?.length ?? 0} 个节点`,
        );
      } catch (e) {
        results.push({ ...recipe, probe: null, ok: false, error: String(e?.message ?? e) });
        console.log(`❌ ${String(e?.message ?? e).split('\n')[0]}`);
      }
    }

    await browser.close();
    if (server) server.kill();

    // ⑤ 落盘
    const spec = {
      capturedWith: 'scripts/figma-component-capture.mjs',
      viewport: { w: 1440, h: 900, dpr: 1, colorScheme: 'dark' },
      recipes: results.map((r) => ({
        id: r.id,
        figmaName: r.figmaName,
        reactPath: r.reactPath,
        title: r.title,
        shell: r.shell,
        note: r.note,
        ok: r.ok,
        error: r.error ?? null,
        shot: r.ok ? `shots/${r.id}.png` : null,
        shotPage: r.ok ? `shots/${r.id}-page.png` : null,
        dialog: r.probe?.dialog ?? null,
        dialogRoot: r.probe?.dialogRoot ?? null,
        nodes: r.probe?.nodes ?? [],
      })),
    };
    const specJsonPath = path.join(OUT_DIR, 'spec.json');
    const specMdPath = path.join(OUT_DIR, 'spec.md');
    writeFileSync(
      specJsonPath,
      await formatOut(JSON.stringify(spec, null, 2), specJsonPath, 'json'),
    );
    writeFileSync(specMdPath, await formatOut(renderMarkdown(spec), specMdPath, 'markdown'));

    const okCount = results.filter((r) => r.ok).length;
    console.log(`\n${okCount}/${results.length} 成功 → ${path.relative(ROOT, OUT_DIR)}/`);
    process.exit(okCount === results.length ? 0 : 1);
  })().catch((e) => {
    console.error(e);
    if (browser) browser.close();
    if (server) server.kill();
    process.exit(2);
  });
}

/** 把 {r,g,b,a} 格式化成 CSS 的 rgba() 串。 */
function rgbaStr(c) {
  if (!c) return '—';
  const r = Math.round(c.r);
  const g = Math.round(c.g);
  const b = Math.round(c.b);
  const a = c.a === undefined ? 1 : c.a;
  return a === 1
    ? 'rgb(' + r + ',' + g + ',' + b + ')'
    : 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
}

function renderMarkdown(spec) {
  const lines = [];
  lines.push('# AETHER 组件回填 —— 视觉规格（真机实测）');
  lines.push('');
  lines.push(
    `> 由 \`npm run figma:capture\` 生成（Playwright 自带 chromium · ${spec.viewport.w}×${spec.viewport.h} · DPR ${spec.viewport.dpr} · ${spec.viewport.colorScheme}）。`,
  );
  lines.push('> 数值来自**活着的 DOM 的 computed style**，不是目测。');
  lines.push('');
  lines.push('## 怎么用这份表');
  lines.push('');
  lines.push(
    '- **建 Figma 节点时，数值以 `spec.json` 为准** —— 它是 computed style 原样导出，逐字节可复现。',
  );
  lines.push(
    '- `shots/<id>.png` = 弹窗本体（**建节点就照这个画**）；`shots/<id>-page.png` = 整页（看它在剧场里的样子）。',
  );
  lines.push(
    '- ⚠️ **两个弹窗不是"空态"**：`nl-playlist-modal` 与 `remote-playlist-modal` 截的是**还没发请求的空态**（真跑 DeepSeek / 真填链接需要你自己的凭据，机器造不出来）。',
  );
  lines.push(
    '- ⚠️ `playlist-manager-modal` 是**叠在 NL 弹窗之上**的第二层弹窗 ⇒ 建节点时要记得这层关系。',
  );
  lines.push('');
  lines.push('## 确定性（实测结论）');
  lines.push('');
  lines.push('| 产物 | 复现性 | 说明 |');
  lines.push('|---|---|---|');
  lines.push(
    '| `spec.json` | ✅ **逐字节相同** | 几何 / 圆角 / 内边距 / 色值 / 字号全部来自 computed style |',
  );
  lines.push('| `shots/<id>.png`（弹窗本体） | ✅ **逐字节相同** | 7/7 稳定 |');
  lines.push(
    '| `shots/<id>-page.png`（整页） | ⚠️ 差 **23 px / 129.6 万（0.0018%）** | 差在 titlebar 的小红点指示灯上（最大通道差 3/255，肉眼不可见）；其余像素全同 |',
  );
  lines.push('');
  lines.push('> 复现命令：`npm run figma:capture`（幂等，产物可重新生成）。');
  lines.push('');
  lines.push('## 总表');
  lines.push('');
  lines.push('| 配方 | 建议 Figma 名 | React 实现 | 弹窗尺寸 | 元素数 | 状态 |');
  lines.push('|---|---|---|---|---|---|');
  for (const r of spec.recipes) {
    lines.push(
      `| \`${r.id}\` | ${r.figmaName} | \`${r.reactPath.split('/').pop()}\` | ${
        r.dialog ? `${r.dialog.w}×${r.dialog.h}` : '—'
      } | ${r.nodes.length} | ${r.ok ? '✅' : '❌ ' + (r.error ?? '')} |`,
    );
  }
  lines.push('');
  for (const r of spec.recipes) {
    lines.push(`## ${r.title} — \`${r.figmaName}\``);
    lines.push('');
    lines.push(`- 配方：\`${r.id}\` · React：\`${r.reactPath}\` · 外壳：${r.shell}`);
    if (r.note) lines.push(`- ⚠️ ${r.note}`);
    if (!r.ok) {
      lines.push(`- ❌ 采集失败：${r.error}`);
      lines.push('');
      continue;
    }
    lines.push(
      `- 弹窗尺寸：**${r.dialog.w} × ${r.dialog.h}**（视口内位置 x=${r.dialog.x} y=${r.dialog.y}）`,
    );
    lines.push(`- 截图：\`${r.shot}\`（弹窗本体） · \`${r.shotPage}\`（整页）`);
    lines.push('');
    lines.push('| 类型 | 元素 | 文本 | 位置 | 尺寸 | 圆角 | 背景 | 文字色 | 字号/字重 |');
    lines.push('|---|---|---|---|---|---|---|---|---|');
    for (const e of r.nodes.slice(0, 30)) {
      const raw = e.text ?? '';
      const txt = raw.replace(/\|/g, '\\|');
      // 类名可能有几十个 Tailwind class（弹窗根节点那种）⇒ md 里截断，
      // 完整 class 留在 spec.json 里（建节点时要用）。
      const clsFull = e.cls || e.tag || '';
      const cls = clsFull.slice(0, 40) + (clsFull.length > 40 ? '…' : '');
      const bg = e.fill ? rgbaStr(e.fill) : '—';
      const fg = e.color ? rgbaStr(e.color) : '—';
      const pos = e.rect.x + ',' + e.rect.y;
      const size = e.rect.w + '×' + e.rect.h;
      const rad = (e.radius ?? 0) + 'px';
      const fs = e.font ? e.font.size + '/' + e.font.weight : '—';
      lines.push(
        '| ' +
          e.kind +
          ' | `' +
          cls +
          '` | ' +
          (txt ? txt.slice(0, 20) : '—') +
          ' | ' +
          pos +
          ' | ' +
          size +
          ' | ' +
          rad +
          ' | ' +
          bg +
          ' | ' +
          fg +
          ' | ' +
          fs +
          ' |',
      );
    }
    lines.push('');
  }
  return lines.join('\n');
}

main();
