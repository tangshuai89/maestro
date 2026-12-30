// ─────────────────────────────────────────────────────────────
// design:check 的组合校验（纯函数 + fs 读取；CLI 在 scripts/design-check.mjs）
// 对应 specs/design-pipeline/spec.md §5 design:check
// ─────────────────────────────────────────────────────────────
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readDesign, validateDesign, generateAll, codePathOf } from './design-registry.mjs';
import { cssVarsOf } from './design-tokens.mjs';

export function checkGeneratedFresh(design, outDir) {
  const errors = [];
  let expected;
  try {
    expected = generateAll(design);
  } catch (e) {
    return [`生成物计算失败: ${e.message}`];
  }
  for (const [name, content] of Object.entries(expected)) {
    const file = join(outDir, name);
    if (!existsSync(file)) {
      errors.push(`缺少生成物 design/generated/${name} —— 跑 npm run design:build:css`);
    } else if (readFileSync(file, 'utf8') !== content) {
      errors.push(`design/generated/${name} 与源不一致 —— 跑 npm run design:build:css`);
    }
  }
  return errors;
}

export function checkCodePaths(design, repoRoot) {
  const errors = [];
  const allow = design.rewriteAllowlist;
  if (!allow || typeof allow.max !== 'number' || !Array.isArray(allow.ids)) {
    return ['rewrite-allowlist.json 需要 { max: number, ids: string[] }'];
  }
  const allowIds = new Set(allow.ids);
  if (allowIds.size > allow.max) {
    errors.push(`rewrite-allowlist: ids ${allowIds.size} 条超过 max ${allow.max}`);
  }
  for (const id of allowIds) {
    if (!(id in design.components)) errors.push(`rewrite-allowlist 含未知组件: ${id}`);
  }
  for (const [id, c] of Object.entries(design.components)) {
    const rel = codePathOf(c);
    const exists = existsSync(join(repoRoot, rel));
    if (!exists && !allowIds.has(id)) {
      errors.push(
        `组件 ${id} 的代码文件不存在: ${rel}（登记进 rewrite-allowlist，或把 code 改对）`,
      );
    }
    if (exists && allowIds.has(id)) {
      errors.push(`rewrite-allowlist 的 ${id} 已有代码文件（${rel}），删掉这条白名单`);
    }
  }
  return errors;
}

export function checkScreensAssets(design, designDir) {
  return design.screens
    .filter((s) => typeof s.page === 'string' && !existsSync(join(designDir, 'mock', s.page)))
    .map((s) => `屏幕 ${s.id} 的参考稿缺失: design/mock/${s.page}`);
}

/** WCAG 对比度，两个颜色都是 #rrggbb */
export function contrastRatio(a, b) {
  const luminance = (hex) => {
    const [r, g, b2] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b2;
  };
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** 默认颜色也要过取色用的那份对比度下限 */
export function checkContrast({ tokens, palette }) {
  const errors = [];
  for (const [name, { on, min }] of Object.entries(palette.contrast))
    for (const theme of ['light', 'dark']) {
      const got = contrastRatio(
        tokens[`color.${name}`].value[theme],
        tokens[`color.${on}`].value[theme],
      );
      if (got < min)
        errors.push(
          `color.${name}（${theme}）在 color.${on} 上的对比度是 ${got.toFixed(2)}，要 ${min}`,
        );
    }
  return errors;
}

export function checkDesignDocRefs(design, designDocPath) {
  const errors = [];
  if (!existsSync(designDocPath)) return ['缺少 design/DESIGN.md —— 设计源必须包含人读规范'];
  const text = readFileSync(designDocPath, 'utf8');
  const tokenIds = new Set(Object.keys(design.tokens));
  const cssVars = new Set();
  for (const id of tokenIds) {
    try {
      for (const v of cssVarsOf(id)) cssVars.add(v);
    } catch {
      // 非法 token id 由 validateDesign 报告，这里跳过避免二次抛错
    }
  }

  for (const m of text.matchAll(/`([^`\n]+)`/g)) {
    const span = m[1].trim();
    if (/^--[a-z0-9-]+$/.test(span)) {
      if (!cssVars.has(span)) errors.push(`DESIGN.md 引用了不存在的 CSS 变量 ${span}`);
    } else if (/^(color|font|type|space|radius)\.[a-z0-9-]+$/.test(span)) {
      if (!tokenIds.has(span)) errors.push(`DESIGN.md 引用了不存在的 token ${span}`);
    } else {
      const comp = span.match(/^comp:([a-z0-9-]+)$/);
      if (comp && !(comp[1] in design.components)) {
        errors.push(`DESIGN.md 引用了不存在的组件 comp:${comp[1]}`);
      }
    }
  }
  return errors;
}

export function runAllChecks({ repoRoot }) {
  const designDir = join(repoRoot, 'design');
  const design = readDesign(designDir);
  const schemaErrors = validateDesign(design);
  const errors = [
    ...schemaErrors,
    // schema 有错时后面两项可能抛错，跳过，先返回结构化错误
    ...(schemaErrors.length === 0
      ? [...checkGeneratedFresh(design, join(designDir, 'generated')), ...checkContrast(design)]
      : []),
    ...checkCodePaths(design, repoRoot),
    ...checkScreensAssets(design, designDir),
    ...checkDesignDocRefs(design, join(designDir, 'DESIGN.md')),
  ];
  return { errors, design };
}
