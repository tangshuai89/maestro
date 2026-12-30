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
  renderPaletteParams,
} from './design-tokens.mjs';

const COMPONENT_ID_RE = /^[a-z][a-z0-9-]*$/;
const HEX_RE = /^#[0-9a-f]{6}$/;
const TYPE_BY_CATEGORY = {
  color: 'color',
  font: 'fontFamily',
  type: 'textStyle',
  space: 'dimension',
  radius: 'dimension',
};

export function readDesign(designDir) {
  const read = (name) => JSON.parse(readFileSync(join(designDir, name), 'utf8'));
  const { tokens, palette } = read('tokens.json');
  return {
    dir: designDir,
    tokens,
    palette,
    components: read('components.json').components,
    screens: read('screens.json').screens,
    rewriteAllowlist: read('rewrite-allowlist.json'),
  };
}

export function codePathOf(component) {
  return `packages/renderer/${component.code}`;
}

export function figmaFrameName({ id, theme, size }) {
  return `${id} · ${theme === 'dark' ? 'Dark' : 'Light'} · ${size.join('×')}`;
}

/** 参考稿里这张画面的地址，相对 design/ */
export function mockUrlOf({ page, view = '', sub = '', song, theme }) {
  return `mock/${page}#view=${view}&sub=${sub}&song=${song}&theme=${theme}`;
}

/** 长度写得不对时返回说明，写对了返回 null */
function lengthProblem(value) {
  const positive = (n) => typeof n === 'number' && n > 0;
  if (typeof value === 'number') return null;
  if (!value || typeof value !== 'object') return '必须是数字或 { min, max, vw }';
  if (!positive(value.min) || !positive(value.max) || value.min >= value.max)
    return 'min 必须小于 max，都是正数';
  if (!positive(value.vw)) return '缺 vw（随窗口宽度的比例）';
  if (value.vh != null && !positive(value.vh)) return 'vh 必须是正数';
  return null;
}

function paletteErrors(palette, tokens) {
  if (!palette?.contrast || !palette?.page) return ['tokens.json 缺 palette（contrast 和 page）'];
  const errors = [];
  for (const [name, rule] of Object.entries(palette.contrast)) {
    for (const color of [name, rule.on])
      if (!(`color.${color}` in tokens))
        errors.push(`palette.contrast.${name}: color.${color} 不在 tokens.json`);
    if (typeof rule.min !== 'number') errors.push(`palette.contrast.${name}: min 必须是数字`);
  }
  for (const [mode, range] of Object.entries(palette.page)) {
    const [low, high] = range.L ?? [];
    if (!(low <= high) || typeof range.C !== 'number')
      errors.push(`palette.page.${mode}: 需要 L: [最小, 最大] 和 C`);
  }
  return errors;
}

export function validateDesign(design) {
  const errors = [];
  const { tokens, palette, components, screens, rewriteAllowlist } = design;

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
      else if (!HEX_RE.test(def.value.light) || !HEX_RE.test(def.value.dark))
        errors.push(`${id}: 颜色要写成 #rrggbb（小写）`);
    } else if (category === 'font') {
      if (typeof def.value !== 'string' || !def.value.trim())
        errors.push(`${id}: fontFamily 需要非空字符串 value`);
    } else if (category === 'type') {
      if (!(`font.${def.font}` in tokens))
        errors.push(`${id}: font "${def.font}" 不在 tokens.json`);
      for (const k of ['weight', 'lineHeight']) {
        if (typeof def[k] !== 'number') errors.push(`${id}: ${k} 必须是数字`);
      }
      const problem = lengthProblem(def.size);
      if (problem) errors.push(`${id}: size ${problem}`);
    } else {
      const problem = lengthProblem(def.value);
      if (problem) errors.push(`${id}: value ${problem}`);
    }
    for (const old of ['compactSize', 'compactValue'])
      if (old in def) errors.push(`${id}: ${old} 不再使用，改写成 { min, max, vw }`);
  }
  errors.push(...paletteErrors(palette, tokens));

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
    for (const k of ['group', 'title', 'page'])
      if (typeof s[k] !== 'string' || !s[k]) errors.push(`屏幕 ${s.id}: 缺 ${k}`);
    if (!Array.isArray(s.size) || s.size.length !== 2 || !s.size.every((n) => n > 0))
      errors.push(`屏幕 ${s.id}: size 需要 [宽, 高]`);
    if (!Number.isInteger(s.song)) errors.push(`屏幕 ${s.id}: song 必须是整数`);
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
      group: s.group,
      title: s.title,
      theme: s.theme,
      size: s.size,
      mock: mockUrlOf(s),
      figmaFrame: figmaFrameName(s),
    })),
  };
}

/** 参考稿、出图和自查用的画面清单。写成普通脚本，双击打开 html 也能读 */
export function renderScreensJs(screens) {
  const groups = new Map();
  for (const s of screens) {
    if (!groups.has(s.group)) groups.set(s.group, []);
    groups.get(s.group).push({
      id: s.id,
      title: s.title,
      state: { view: s.view ?? '', sub: s.sub ?? '', i: s.song, theme: s.theme },
      w: s.size[0],
      h: s.size[1],
      file: s.page,
    });
  }
  const frames = [...groups].map(([group, items]) => ({ group, items }));
  return [
    '// AUTO-GENERATED by scripts/design-build-css.mjs from design/screens.json — 不要手改',
    `globalThis.FRAMES = ${JSON.stringify(frames, null, 2)};`,
    '',
  ].join('\n');
}

export function generateAll(design) {
  return {
    'tokens.css': renderTokensCss({ tokens: design.tokens }),
    'tailwind.tokens.cjs': renderTailwind({ tokens: design.tokens }),
    'component-props.ts': renderComponentProps(design.components),
    'palette-params.ts': renderPaletteParams(design.palette),
    'screens.js': renderScreensJs(design.screens),
    'trace.json': `${JSON.stringify(buildTrace(design), null, 2)}\n`,
  };
}
