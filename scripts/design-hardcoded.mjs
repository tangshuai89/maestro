#!/usr/bin/env node
// design:hardcoded —— 渲染层源码禁止硬编码颜色（旧文件由 design/hardcoded-allowlist.json 豁免）
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanText, isAllowlisted } from './lib/design-hardcoded.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RENDERER = join(ROOT, 'packages/renderer');
const SCAN_ROOT = join(RENDERER, 'src');
const ALLOW = JSON.parse(readFileSync(join(ROOT, 'design/hardcoded-allowlist.json'), 'utf8'));
const EXT = /\.(scss|css|ts|tsx)$/;
const SKIP = /(\.test\.|\.spec\.|\.d\.ts$)/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name !== 'node_modules' && name !== '__tests__') walk(full, out);
    } else if (EXT.test(name) && !SKIP.test(name)) {
      out.push(full);
    }
  }
  return out;
}

const violations = [];
for (const file of walk(SCAN_ROOT)) {
  const rel = relative(RENDERER, file).split('\\').join('/');
  if (isAllowlisted(rel, ALLOW)) continue;
  for (const hit of scanText(readFileSync(file, 'utf8'))) {
    violations.push(`packages/renderer/${rel}:${hit.line}:${hit.col}  ${hit.match}`);
  }
}

if (violations.length > 0) {
  console.error(
    `design:hardcoded — FAIL（${violations.length} 处，改用 var(--token) 或 tailwind token 类）：`,
  );
  for (const v of violations) console.error(`  ${v}`);
  process.exit(1);
}
console.log('design:hardcoded — PASS（0 处硬编码颜色）');
