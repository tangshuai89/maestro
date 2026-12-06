#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
// AETHER — 采集插件的**类型检查**（@figma/plugin-typings）
//
// 干什么：把生成的采集插件（scripts/figma-collect-plugin/code.js）
//        当成 @ts-check 的 JS 桩，用官方插件类型定义校验一遍。
//
// 为什么必须做（**mock 兜不住 API 拼写**）：
//   采集插件跑在 Figma 沙箱里，本地没有 Figma ⇒ 单测只能用 mock Figma API。
//   而 mock 是**我们自己写的** ⇒ API 名字拼错、参数顺序错、属性不存在，
//   mock 一样会绿 ⇒ 只有到 Figma 里才炸（现场看不出任何异常）。
//   ⇒ 用官方 typings 在本地兜住 API 层。
//
//   ⚠️ 实测已经抓到过一次真问题：`cornerRadius` 可能是 `figma.mixed`（Symbol），
//      而 `symbol > 0` 在 JS 里**直接抛 TypeError** —— 采集插件会静默失败
//      （只看到"插件没产出快照"）。类型检查把这类问题提前到本地。
//
// 用法：node scripts/figma-collector-typecheck.mjs [--file <path>]
// 退出码：0 = 通过；1 = 有类型错误；2 = 环境问题（typings / tsc 缺失）
//
// ⚠️ `--file` 存在的理由：**这个门禁自己也要能被证伪**。
//    没有它就没法拿一份"故意写坏"的副本跑一遍 ⇒ 无法证明它真的会红
//    ⇒ 一个永远绿的类型检查等于没有类型检查。
//
// 关联：scripts/figma-collect-plugin.mjs（生成器）· scripts/figma-snapshot-seg.js（SEG1）
//       · scripts/figma-retrofit-typecheck.mjs（同一思路，检查生成的改造段）
// ─────────────────────────────────────────────────────────────
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, '..');

// ⚠️ 引用的是 **index.d.ts**（不是 plugin-api.d.ts）：
//    `const figma: PluginAPI` 的全局声明在 index.d.ts 的 `declare global` 里；
//    index.d.ts 自己再 `/// <reference path="./plugin-api.d.ts" />` 引到真正的 API 定义。
//    引错文件 ⇒ tsc 报 "Cannot find name 'figma'"（一屏红，看不出真正问题）。
const TYPINGS = resolve(REPO, 'node_modules/@figma/plugin-typings/index.d.ts');
const CODE = resolve(__dirname, 'figma-collect-plugin/code.js');
const TSC = resolve(REPO, 'node_modules/.bin/tsc');

// `--file` ⇒ 检查别的文件（测试用：拿一份"故意写坏"的副本证明门禁会红）
const fileAt = process.argv.indexOf('--file');
const CODE_PATH = fileAt !== -1 ? resolve(process.argv[fileAt + 1]) : CODE;

function fail(msg, code = 2) {
  console.error(`❌ ${msg}`);
  process.exit(code);
}

if (!existsSync(TYPINGS)) {
  fail(
    `找不到 Figma 插件类型定义：${TYPINGS}\n` +
      `   它是 root devDependency ⇒ 跑一次 \`npm install\` 即可。`,
  );
}
if (!existsSync(TSC)) {
  fail(`找不到 tsc：${TSC}\n   它是 root devDependency ⇒ 跑一次 \`npm install\` 即可。`);
}
if (!existsSync(CODE_PATH)) {
  fail(
    `找不到采集插件产物：${CODE_PATH}\n   先跑 \`node scripts/figma-collect-plugin.mjs\` 生成。`,
  );
}

const tmp = mkdtempSync(join(tmpdir(), 'maestro-figma-tsc-'));
const stub = join(tmp, 'collector.js');

// ⚠️ 用 `/// <reference path="..." />` 把官方类型定义挂进来 ——
//    它在 `declare global` 里声明了 `const figma: PluginAPI`，
//    所以采集插件里的 `figma.xxx` 才有类型。
writeFileSync(
  stub,
  `/// <reference path="${TYPINGS}" />\n// @ts-check\n${readFileSync(CODE_PATH, 'utf8')}\n`,
  'utf8',
);

try {
  execFileSync(
    TSC,
    [
      '--noEmit',
      '--skipLibCheck',
      '--strict',
      'false',
      '--allowJs',
      '--checkJs',
      '--target',
      'es2020',
      '--module',
      'esnext',
      '--moduleResolution',
      'bundler',
      stub,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  console.log(
    `✅ 采集插件类型检查通过（@figma/plugin-typings，${CODE_PATH.replace(REPO + '/', '')}）`,
  );
  process.exit(0);
} catch (e) {
  console.log('❌ 采集插件类型检查发现错误:\n');
  console.log(e.stdout || e.message);
  console.log(
    '\n   ⇒ 这些多半是 **API 用法错了**（属性名写错 / 类型不兼容 / 少了 await）。\n' +
      '     mock 兜不住这类问题 —— 改 SEG1（scripts/figma-snapshot-seg.js）后重跑：\n' +
      '     node scripts/figma-collect-plugin.mjs && node scripts/figma-collector-typecheck.mjs',
  );
  process.exit(1);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
