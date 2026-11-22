#!/usr/bin/env node
/**
 * Popravlja ostecenja migrateButtonsToUiKit: onClick> expr} → onClick={expr},
 * onClick> { → onClick={() => {, aria expanded → aria-expanded, title template pukotine.
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = new URL('../../frontend/src/', import.meta.url).pathname;
const HANDLERS = 'onClick|onSubmit|onChange|onKeyDown|onBlur|onFocus|onMouseDown|onMouseUp';

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (extname(name) === '.jsx') out.push(path);
  }
  return out;
}

function findMatchingBrace(text, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function repairSource(source) {
  let text = source;
  text = text.replace(/\baria expanded=/g, 'aria-expanded=');

  // title={`... onClick> handler}`  (template nije zatvoren)
  text = text.replace(
    /title=\{`([^`]*?) onClick> ([^}]+)\}>/g,
    (_m, titleBody, handler) => `title={\`${titleBody}\`} onClick={() => ${handler}}>`
  );

  // Generic: ATTR> REST until we can rebuild { ... }
  const re = new RegExp(`\\b(${HANDLERS})> `, 'g');
  let match;
  const replacements = [];
  while ((match = re.exec(text))) {
    const attr = match[1];
    const start = match.index;
    const bodyStart = match.index + match[0].length;
    const after = text.slice(bodyStart);

    let replacement;
    if (after.startsWith('{')) {
      // Lost () => before block: onClick> { ... }}
      const close = findMatchingBrace(text, bodyStart);
      if (close < 0) continue;
      // After block there may be extra `}` from original `() => { ... }`
      let end = close;
      if (text[close + 1] === '}') end = close + 1;
      const block = text.slice(bodyStart, close + 1);
      replacement = `${attr}={() => ${block}}`;
      replacements.push({ start, end: end + 1, replacement });
      re.lastIndex = end + 1;
    } else {
      // onClick> expr}  where expr may contain (), nested {}
      // Find the closing } that belonged to original {expr}
      let i = bodyStart;
      let depthParen = 0;
      let depthBrace = 0;
      let depthBracket = 0;
      let inStr = null;
      for (; i < text.length; i += 1) {
        const ch = text[i];
        if (inStr) {
          if (ch === '\\') {
            i += 1;
            continue;
          }
          if (ch === inStr) inStr = null;
          continue;
        }
        if (ch === '"' || ch === "'" || ch === '`') {
          inStr = ch;
          continue;
        }
        if (ch === '(') depthParen += 1;
        else if (ch === ')') depthParen -= 1;
        else if (ch === '[') depthBracket += 1;
        else if (ch === ']') depthBracket -= 1;
        else if (ch === '{') depthBrace += 1;
        else if (ch === '}') {
          if (depthBrace > 0) depthBrace -= 1;
          else if (depthParen === 0 && depthBracket === 0) {
            // This closes the expression.
            const expr = text.slice(bodyStart, i).trim();
            // If expr looks like a call/identifier, wrap with () => when it had side effects without arrow?
            // Original was onClick={expr} OR onClick={() => expr} — if expr is `foo()` it was likely () => foo() or just {foo()}.
            // Looking at breaks: `onClick> onAnswer('war')}` → original `onClick={() => onAnswer('war')}` OR `onClick={onAnswer}` 
            // Most broken ones were `onClick={() => ...}` where `() =>` was eaten because extractAttrs stopped at first `}`.
            // So: if expr contains `(` as call, prefer () => expr
            const needsArrow = /^[A-Za-z_$][\w$]*\s*\(/.test(expr) || /^set[A-Z]/.test(expr) || expr.includes('(');
            replacement = needsArrow ? `${attr}={() => ${expr}}` : `${attr}={${expr}}`;
            replacements.push({ start, end: i + 1, replacement });
            re.lastIndex = i + 1;
            break;
          }
        }
      }
    }
  }

  // Apply from end to start.
  replacements.sort((a, b) => b.start - a.start);
  for (const { start, end, replacement } of replacements) {
    text = `${text.slice(0, start)}${replacement}${text.slice(end)}`;
  }

  // Fix disabled> that may have been broken similarly (rare)
  text = text.replace(/\bdisabled> ([^<]*?)\}/g, 'disabled={$1}');

  // member-delete style: onClick fixed but disabled left outside wrongly
  // <GameButton ... onClick={...}\n            disabled={isBusy}\n          >
  // already OK if onClick repaired.

  return text;
}

let fixed = 0;
for (const file of walk(ROOT)) {
  const original = readFileSync(file, 'utf8');
  if (!/> /.test(original) && !/aria expanded=/.test(original)) continue;
  if (!new RegExp(`\\b(${HANDLERS})> `).test(original) && !/aria expanded=/.test(original) && !/title=\{`[^`]* onClick>/.test(original)) {
    continue;
  }
  const next = repairSource(original);
  if (next !== original) {
    writeFileSync(file, next);
    fixed += 1;
    console.log('fixed', file.replace(ROOT, ''));
  }
}
console.log(`Fixed ${fixed} files`);

const leftover = [];
for (const file of walk(ROOT)) {
  const text = readFileSync(file, 'utf8');
  if (new RegExp(`\\b(${HANDLERS})> `).test(text) || /aria expanded=/.test(text)) {
    leftover.push(file.replace(ROOT, ''));
  }
}
console.log(`Still broken: ${leftover.length}`);
for (const f of leftover) console.log(' ', f);
