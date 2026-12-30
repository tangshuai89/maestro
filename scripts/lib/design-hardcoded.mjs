// ─────────────────────────────────────────────────────────────
// 硬编码颜色扫描（纯函数部分）
// 规则：颜色只能来自生成令牌（var(--x) / tailwind token 类）；
//       #hex / rgb() / rgba() / hsl() / hsla() 都算硬编码；
//       注释里的色值不算（文档用途）。
// ─────────────────────────────────────────────────────────────
const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/g;

export function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|\s)\/\/[^\n]*/gm, (m, lead) => lead + ' '.repeat(m.length - lead.length));
}

export function scanText(text) {
  const clean = stripComments(text);
  const hits = [];
  for (const m of clean.matchAll(COLOR_RE)) {
    const index = m.index ?? 0;
    const before = clean.slice(0, index);
    const line = before.split('\n').length;
    const col = index - before.lastIndexOf('\n');
    hits.push({ match: m[0], line, col });
  }
  return hits;
}

export function isAllowlisted(relToRenderer, allowlist) {
  for (const entry of allowlist.legacy ?? []) {
    if (entry.endsWith('/') ? relToRenderer.startsWith(entry) : relToRenderer === entry)
      return true;
  }
  return false;
}
