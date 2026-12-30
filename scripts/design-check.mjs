#!/usr/bin/env node
// design:check —— 设计源一致性门禁（schema / 生成物新鲜度 / code 落点 / 白名单 / 参考稿 / DESIGN.md 引用 / 默认颜色对比度）
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAllChecks } from './lib/design-check.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { errors } = runAllChecks({ repoRoot: ROOT });

if (errors.length > 0) {
  console.error(`design:check — FAIL（${errors.length} 项）`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log('design:check — PASS');
