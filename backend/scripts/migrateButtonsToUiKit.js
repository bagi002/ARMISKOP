#!/usr/bin/env node
/**
 * Task 23 / REQ-SW-618: zamjena starih <button className="button ..."> i Link-ova
 * sa GameButton. Pokretanje: node backend/scripts/migrateButtonsToUiKit.js
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative, dirname, extname } from 'node:path';

const ROOT = new URL('../../frontend/src/', import.meta.url).pathname;
const VARIANTS = new Set(['primary', 'secondary', 'ghost', 'danger']);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) {
      if (name === 'node_modules' || name === 'ui') walk(path, out);
      else walk(path, out);
    } else if (extname(name) === '.jsx') out.push(path);
  }
  return out;
}

function resolveUiImport(filePath) {
  const from = dirname(filePath);
  const uiDir = join(ROOT, 'components/ui');
  let rel = relative(from, uiDir).replaceAll('\\', '/');
  if (!rel.startsWith('.')) rel = `./${rel}`;
  return `${rel}/index.js`.replace(/\/index\.js$/, '');
}

function parseButtonClass(classText) {
  const tokens = classText.trim().split(/\s+/).filter(Boolean);
  const variants = tokens.filter((t) => VARIANTS.has(t));
  const hasSmall = tokens.includes('small');
  const rest = tokens.filter((t) => t !== 'button' && !VARIANTS.has(t) && t !== 'small');
  const variant = variants.includes('danger')
    ? 'danger'
    : variants.includes('primary')
      ? 'primary'
      : variants.includes('ghost')
        ? 'ghost'
        : variants.includes('secondary')
          ? 'secondary'
          : 'secondary';
  return { variant, size: hasSmall ? 'small' : null, extraClass: rest.join(' ') };
}

function ensureGameButtonImport(source, importPath) {
  if (/\bGameButton\b/.test(source) && /from ['"].*ui/.test(source)) {
    // Dodaj u postojeci named import iz ui ako nedostaje.
    const named = source.match(/import\s*\{([^}]+)\}\s*from\s*['"]([^'"]*ui[^'"]*)['"]/);
    if (named && !/\bGameButton\b/.test(named[1])) {
      const names = named[1].split(',').map((s) => s.trim()).filter(Boolean);
      names.push('GameButton');
      names.sort((a, b) => a.localeCompare(b));
      return source.replace(named[0], `import { ${names.join(', ')} } from '${named[2]}'`);
    }
    if (/\bGameButton\b/.test(source)) return source;
  }
  const importLine = `import { GameButton } from '${importPath}';\n`;
  const lastImport = [...source.matchAll(/^import .+;$/gm)].at(-1);
  if (!lastImport) return importLine + source;
  const idx = lastImport.index + lastImport[0].length;
  return `${source.slice(0, idx)}\n${importLine}${source.slice(idx)}`;
}

function buildGameButtonOpen(attrs, parsed) {
  const parts = ['GameButton'];
  if (parsed.variant && parsed.variant !== 'secondary') parts.push(`variant="${parsed.variant}"`);
  else if (parsed.variant === 'secondary') {
    // secondary je default; ostavi eksplicitno samo ako je jedina varijanta u starom kodu i zelimo jasnocu — default je OK
  }
  if (parsed.size) parts.push('size="small"');
  if (parsed.extraClass) parts.push(`className="${parsed.extraClass}"`);
  // Preslikaj ostale atribute (bez className/type=button).
  for (const [key, value] of attrs) {
    if (key === 'className' || key === 'class') continue;
    if (key === 'type' && (value === '"button"' || value === "'button'")) continue;
    parts.push(value === true ? key : `${key}=${value}`);
  }
  return `<${parts.join(' ')}>`;
}

function extractAttrs(attrText) {
  const attrs = [];
  const re = /([A-Za-z_:][A-Za-z0-9_:.]*)(?:=(\{[^}]*\}|"[^"]*"|'[^']*'))?/g;
  let match;
  while ((match = re.exec(attrText))) {
    attrs.push([match[1], match[2] === undefined ? true : match[2]]);
  }
  return attrs;
}

function migrateStaticButtons(source) {
  let changed = false;
  // <button ... className="button ...">...</button>
  const buttonRe = /<button\b([^>]*?)\bclassName="([^"]*\bbutton\b[^"]*)"([^>]*)>([\s\S]*?)<\/button>/g;
  source = source.replace(buttonRe, (full, before, className, after, children) => {
    // Preskoci ako className nije stari .button kit (npr. gs-dispatch-button).
    if (!/(^|\s)button(\s|$)/.test(className)) return full;
    const attrs = extractAttrs(`${before} ${after}`);
    const parsed = parseButtonClass(className);
    changed = true;
    return `${buildGameButtonOpen(attrs, parsed)}${children}</GameButton>`;
  });

  // self-closing rare — skip
  // <Link ... className="button ...">
  const linkRe = /<Link\b([^>]*?)\bclassName="([^"]*\bbutton\b[^"]*)"([^>]*)>([\s\S]*?)<\/Link>/g;
  source = source.replace(linkRe, (full, before, className, after, children) => {
    if (!/(^|\s)button(\s|$)/.test(className)) return full;
    const attrs = extractAttrs(`${before} ${after}`);
    const parsed = parseButtonClass(className);
    // Link `to` ostaje; GameButton koristi `to`.
    changed = true;
    return `${buildGameButtonOpen(attrs, parsed)}${children}</GameButton>`;
  });

  return { source, changed };
}

function migrateDynamicVariantButtons(source) {
  let changed = false;
  // className={`button ${cond ? 'primary' : 'ghost'}`}
  const dyn = /<button\b([^>]*?)\bclassName=\{`button \$\{([^}]+)\}`\}([^>]*)>([\s\S]*?)<\/button>/g;
  source = source.replace(dyn, (full, before, expr, after, children) => {
    const attrs = extractAttrs(`${before} ${after}`);
    // tone / ternary → variant={...}
    const hasVariantAttr = attrs.some(([k]) => k === 'variant');
    if (!hasVariantAttr) attrs.push(['variant', `{${expr}}`]);
    changed = true;
    const parts = ['GameButton'];
    for (const [key, value] of attrs) {
      if (key === 'className' || key === 'class') continue;
      if (key === 'type' && (value === '"button"' || value === "'button'")) continue;
      parts.push(value === true ? key : `${key}=${value}`);
    }
    return `<${parts.join(' ')}>${children}</GameButton>`;
  });

  // className={`button ghost extra ${className}`}
  const mixed = /<button\b([^>]*?)\bclassName=\{`button (ghost|primary|secondary|danger)([^`]*)`\}([^>]*)>([\s\S]*?)<\/button>/g;
  source = source.replace(mixed, (full, before, variant, restTpl, after, children) => {
    const attrs = extractAttrs(`${before} ${after}`);
    const extraExpr = restTpl.trim();
    // restTpl like ` army-action-menu-toggle ${className}`
    const classNameProp = extraExpr
      ? `className={\`${extraExpr.replace(/^\s+/, '')}\`.trim()}`
      : null;
    changed = true;
    const parts = ['GameButton', `variant="${variant}"`];
    if (classNameProp) parts.push(classNameProp);
    for (const [key, value] of attrs) {
      if (key === 'className' || key === 'class') continue;
      if (key === 'type' && (value === '"button"' || value === "'button'")) continue;
      parts.push(value === true ? key : `${key}=${value}`);
    }
    return `<${parts.join(' ')}>${children}</GameButton>`;
  });

  return { source, changed };
}

function migrateFile(filePath) {
  const original = readFileSync(filePath, 'utf8');
  if (!/\bbutton\b/.test(original) || !/className=/.test(original)) {
    return { filePath, changed: false };
  }
  // Preskoci same UI komponente.
  if (filePath.includes(`${join('components', 'ui')}`)) {
    return { filePath, changed: false };
  }

  let source = original;
  let changed = false;
  ({ source, changed } = (() => {
    const a = migrateStaticButtons(source);
    const b = migrateDynamicVariantButtons(a.source);
    return { source: b.source, changed: a.changed || b.changed };
  })());

  if (!changed) return { filePath, changed: false, leftover: true };

  if (source.includes('<GameButton') && !original.includes('GameButton')) {
    source = ensureGameButtonImport(source, resolveUiImport(filePath));
  } else if (source.includes('<GameButton') && !/\bGameButton\b/.test(original.match(/import[\s\S]+?from/g)?.join('') ?? '')) {
    source = ensureGameButtonImport(source, resolveUiImport(filePath));
  }

  writeFileSync(filePath, source);
  return { filePath, changed: true };
}

const files = walk(ROOT);
const results = files.map(migrateFile);
const changed = results.filter((r) => r.changed);
const leftover = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  if (/className=\{?["'`][^"'`]*\bbutton\b/.test(text) || /className="[^"]*\bbutton\b/.test(text)) {
    leftover.push(relative(ROOT, file));
  }
}

console.log(`Migrated ${changed.length} files`);
console.log(`Leftover button className files: ${leftover.length}`);
for (const f of leftover.slice(0, 80)) console.log(`  ${f}`);
