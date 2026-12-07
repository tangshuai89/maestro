// ─────────────────────────────────────────────────────────────
// 样式扫描共享实现（**只有一份**）
//
// 为什么要有这个文件：
//   硬编码颜色扫描（scripts/scan-hardcoded-colors.mjs）与布局棘轮
//   （scripts/layout-ratchet.mjs）都要做同一件事：
//   「找源文件 → 剥注释 → 算相对仓库根的路径」。
//
//   两处各写一份 ⇒ **口径漂移**（一个剥注释一个不剥、一个按扩展名过滤
//   一个不过滤）⇒ 两边的数字**不可比**，而漂移是**静默**的
//   （两边各自都"绿"，没人会发现基数不一样）。
//   ⇒ 提取到这里，两边共用同一份实现。
//
//   ⚠️ 改这个文件会同时影响两个门禁 ⇒ 改完必须：
//     ① 跑 `node scripts/scan-hardcoded-colors.mjs --json` 比对输出是否变化
//        （现有预算 `scripts/token-adoption-budget.json` 是绿的，
//          行为变了 ⇒ 门禁会红 ⇒ 那是**故意的**，不是误报）；
//     ② 跑 `node scripts/layout-ratchet.test.mjs`。
//
// 用法：
//   import { walkFiles, stripComments, scanSources } from './lib/scss-scan.mjs';
// ─────────────────────────────────────────────────────────────
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** 出厂代码的扩展名（测试文件另算，见 TEST_FILE）。 */
export const EXT = /\.(scss|tsx|ts)$/;

/**
 * 测试文件**不参与**这类门禁。
 *
 * 理由与 `scan-hardcoded-colors.mjs` 相同：门禁管的是「**出厂代码**」，
 * 而测试文件必须断言字面量（断言 `var(--token)` 等于没断言）⇒
 * 测试里的字面量是**夹具**，不是「设计稿 / 布局约定的复制品」。
 *
 * ⚠️ 不排除的话后果很难受：棘轮预算**只许降不许升**，而新测试文件不在预算里
 * → 每加一个带 `position: absolute` 的测试文件，门禁就红一次
 * → 大家会开始去调预算而不是改代码。
 */
export const TEST_FILE = /\.(test|spec)\.(tsx|ts|jsx|js|mjs)$/;

/**
 * 递归找源文件。
 *
 * @param {string} dir 起始目录
 * @param {RegExp} ext 扩展名过滤（对**文件名**判定）
 * @param {string[]} out 累加器
 */
export function walkFiles(dir, ext = EXT, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== 'node_modules' && name !== 'dist') walkFiles(p, ext, out);
    } else if (ext.test(name)) {
      out.push(p);
    }
  }
  return out;
}

/**
 * 把注释剥掉再匹配：先处理跨行块注释状态，再剥行尾 // 注释（不误伤 https://）。
 *
 * ⚠️ **不要手改这段逻辑** —— 两个门禁共用它，改一处就会让两边的数字漂移。
 *    （抽出这个共享实现之前，硬编码颜色门禁与布局棘轮各写了一份，
 *      已经开始漂移：颜色门禁剥注释、布局棘轮没剥。）
 */
export function stripComments(lines) {
  let inBlock = false;
  return lines.map((line) => {
    let s = line;
    // 块注释
    let out = '';
    let i = 0;
    while (i < s.length) {
      if (inBlock) {
        const end = s.indexOf('*/', i);
        if (end === -1) {
          i = s.length;
          break;
        }
        inBlock = false;
        i = end + 2;
      } else {
        const start = s.indexOf('/*', i);
        if (start === -1) {
          out += s.slice(i);
          break;
        }
        out += s.slice(i, start);
        inBlock = true;
        i = start + 2;
      }
    }
    s = out;
    // 行尾 // 注释（避开 https:// 这类）
    const idx = s.search(/(^|[^:])\/\//);
    if (idx !== -1) s = s.slice(0, idx + (s[idx] === '/' ? 0 : 1));
    return s;
  });
}

/**
 * 扫一遍源目录，产出每个文件的「原文行」与「剥注释后的行」。
 *
 * @param {string} srcDir 源目录（绝对路径）
 * @param {string} repo   仓库根（绝对路径）—— 用来算相对路径
 * @returns {{abs:string, rel:string, raw:string[], stripped:string[]}[]}
 */
export function scanSources(srcDir, repo) {
  const files = walkFiles(srcDir).sort();
  const out = [];
  for (const abs of files) {
    const rel = relative(repo, abs);
    if (TEST_FILE.test(rel)) continue;
    const raw = readFileSync(abs, 'utf8').split('\n');
    out.push({ abs, rel, raw, stripped: stripComments(raw) });
  }
  return out;
}
