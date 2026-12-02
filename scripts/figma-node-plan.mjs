#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
// AETHER 组件 → Figma 节点：**计划生成器**
//
// 做什么：读「真机规格」+「配方表」→ 生成
//        ① scripts/figma-node-plan.json   （机器可读的节点计划）
//        ② scripts/figma-node-plugin/code.js （内联计划的插件产物）
//        ③ 一份人可读的报告（stdout）
//
// 为什么要有这一步：插件跑在 Figma 沙箱里，不能 import ⇒ 计划只能**内联**。
//   内联之前，这段逻辑必须在仓库里被单测覆盖（scripts/figma-node-plan.test.mjs），
//   否则「计划算错了」要到 Figma 里才暴露 —— 而 Figma 里没法跑单测。
//
// 用法：
//   node scripts/figma-node-plan.mjs            # 生成 + 打印报告
//   node scripts/figma-node-plan.mjs --check    # 只校验：产物与规格是否同步
//
// 退出码：0 = 一致 / 生成成功；1 = --check 发现产物过期；2 = 输入有问题
//
// 关联：scripts/lib/figma-node-plan.mjs · scripts/figma-component-capture.mjs
//       · scripts/figma-node-plugin/plugin.src.js · specs/figma-diff/tasks.md I8
// ─────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildNodePlan } from './lib/figma-node-plan.mjs';
import { RECIPES } from './figma-component-recipes.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const argv = process.argv.slice(2);
const CHECK = argv.includes('--check');

const PATHS = {
  spec: resolve(__dirname, '../docs/figma-component-refs/spec.json'),
  plan: resolve(__dirname, 'figma-node-plan.json'),
  pluginSrc: resolve(__dirname, 'figma-node-plugin/plugin.src.js'),
  pluginCode: resolve(__dirname, 'figma-node-plugin/code.js'),
};

function fail(msg) {
  console.error(`❌ ${msg}`);
  process.exit(2);
}

for (const [label, p] of [
  ['真机规格', PATHS.spec],
  ['插件源码', PATHS.pluginSrc],
]) {
  if (!existsSync(p)) fail(`找不到${label}：${p}\n   （先跑 \`npm run figma:capture\` 采规格）`);
}

let spec;
try {
  spec = JSON.parse(readFileSync(PATHS.spec, 'utf8'));
} catch (e) {
  fail(`真机规格不是合法 JSON：${e.message}`);
}

const plan = buildNodePlan(spec, RECIPES);

// ── 插件产物：把计划内联进 plugin.src.js ─────────────────────
//
// ⚠️ 内联（不是读文件、不是起本地服务器）—— 插件运行时的 API 表面越小，
//    踩坑面越小。内联 ⇒ 零 IO、零 UI、零网络。
//
// ⚠️ **构建号 = 计划内容的哈希前 8 位** —— 用来一眼看出 Figma 跑的是
//    磁盘上这份还是缓存里的旧版（Figma 会缓存已导入的开发插件！）。
const planText = JSON.stringify(plan, null, 2);
const BUILD = createHash('sha256').update(planText).digest('hex').slice(0, 8);

const src = readFileSync(PATHS.pluginSrc, 'utf8');
for (const placeholder of ['__PLAN__', '__BUILD__']) {
  if (!src.includes(placeholder)) {
    fail(
      `插件源码里找不到 ${placeholder} 占位符：${PATHS.pluginSrc}\n   （生成器靠它把产物内联进去）`,
    );
  }
}
const code = src.replace('__PLAN__', planText).replace('__BUILD__', BUILD);

const planOut = planText + '\n';

// ── --check：产物是否与当前规格同步 ─────────────────────────────
//
// 为什么要有：计划是**生成物**。规格一更新（代码改了 / 重新采集了），
// 计划就过期 ⇒ 不重生成的话，插件建出来的是**旧规格**，
// 而现场看不出任何异常（插件照样跑成功）⇒ 典型的假绿。
if (CHECK) {
  const stale = [];
  if (!existsSync(PATHS.plan)) stale.push(`缺 ${PATHS.plan}`);
  else if (readFileSync(PATHS.plan, 'utf8') !== planOut) stale.push('节点计划与规格不同步');
  if (!existsSync(PATHS.pluginCode)) stale.push(`缺 ${PATHS.pluginCode}`);
  else if (readFileSync(PATHS.pluginCode, 'utf8') !== code) stale.push('插件产物与规格不同步');

  if (stale.length) {
    console.error('❌ 节点计划产物过期：');
    for (const s of stale) console.error(`   · ${s}`);
    console.error('\n   ⇒ 跑 `node scripts/figma-node-plan.mjs` 重新生成。');
    console.error('   （代码变了但计划没跟上 ⇒ 会在 Figma 里建出旧规格，且现场看不出异常。）');
    process.exit(1);
  }
  console.log('✅ 节点计划产物与规格同步');
  process.exit(0);
}

// ── 生成 ──────────────────────────────────────────────────────
writeFileSync(PATHS.plan, planOut);
writeFileSync(PATHS.pluginCode, code);

// ── 报告 ──────────────────────────────────────────────────────
console.log(`# AETHER Figma 节点计划（构建号 ${BUILD}）`);
console.log('');
console.log(`目标页：${plan.targetPage}`);
console.log(
  `组件 ${plan.stats.components} · 节点 ${plan.stats.nodes} · 跳过 ${plan.stats.skipped}`,
);
console.log('');
for (const c of plan.components) {
  const kinds = c.children.reduce((a, n) => {
    a[n.kind] = (a[n.kind] ?? 0) + 1;
    return a;
  }, {});
  console.log(
    `  ${c.name.padEnd(26)} ${String(c.frame.w).padStart(4)}×${String(c.frame.h).padEnd(4)}` +
      `  ${Object.entries(kinds)
        .map(([k, v]) => `${k}×${v}`)
        .join(' ')}`,
  );
}
if (plan.skipped.length) {
  console.log('');
  console.log('跳过：');
  for (const s of plan.skipped) console.log(`  ${s.id}（${s.reason}）`);
}
console.log('');
console.log(`产物：`);
console.log(`  ${PATHS.plan}`);
console.log(`  ${PATHS.pluginCode}`);
console.log('');
console.log('⇒ 去 Figma 桌面 App：Design 模式 → Plugins → Development →');
console.log('   AETHER Node Builder（manifest 在 scripts/figma-node-plugin/）');
