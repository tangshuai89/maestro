#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
// design:build:css —— 从 design/*.json 生成：
//   design/generated/tokens.css
//   design/generated/tailwind.tokens.cjs
//   design/generated/component-props.ts
//   design/generated/palette-params.ts
//   design/generated/screens.js
//   design/generated/trace.json
// 用法: npm run design:build:css
// ─────────────────────────────────────────────────────────────
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readDesign, validateDesign, generateAll } from './lib/design-registry.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const designDir = join(ROOT, 'design');
const outDir = join(designDir, 'generated');

const design = readDesign(designDir);
const errors = validateDesign(design);
if (errors.length > 0) {
  console.error(`design:build:css — FAIL（${errors.length} 项）`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
const files = generateAll(design);
mkdirSync(outDir, { recursive: true });
for (const [name, content] of Object.entries(files)) {
  writeFileSync(join(outDir, name), content);
}
console.log(`design:build:css → ${Object.keys(files).join(', ')}`);
