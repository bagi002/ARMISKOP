#!/usr/bin/env node
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = new URL('../../frontend/src/', import.meta.url).pathname;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (extname(name) === '.jsx') out.push(path);
  }
  return out;
}

function repair(text) {
  let s = text;
  s = s.replace(/\baria checked=/g, 'aria-checked=');
  s = s.replace(/\baria haspopup=/g, 'aria-haspopup=');
  s = s.replace(/\baria expanded=/g, 'aria-expanded=');
  s = s.replace(/\baria label=/g, 'aria-label=');
  s = s.replace(/\baria pressed=/g, 'aria-pressed=');

  // onClick variant={...}> handler}  → onClick={() => handler} variant={...}
  s = s.replace(
    /\bonClick variant=\{([^}]+)\}>\s*([^<{]+?)\}/g,
    (_m, variantExpr, handler) => `onClick={() => ${handler.trim()}} variant={${variantExpr}}`
  );

  // Same with onClick first then other attrs already consumed — already handled.

  // Broken template to= paths where /segments became spaces after ${id}
  // to={`/simulations/${simulationId} universities`} style truncated to: to={`/simulations/${simulationId} universities>
  const toFixes = [
    [/to=\{`\/simulations\/\$\{([^}]+)\} universities>/g, 'to={`/simulations/${$1}/universities`}>'],
    [/to=\{`\/simulations\/\$\{([^}]+)\} engineers state \$\{([^}]+)\}>/g, 'to={`/simulations/${$1}/engineers?state=${$2}`}>'],
    [/to=\{`\/simulations\/\$\{([^}]+)\} universities state \$\{([^}]+)\}>/g, 'to={`/simulations/${$1}/universities?state=${$2}`}>'],
    [/to=\{`\/simulations\/\$\{([^}]+)\} armies \$\{([^}]+)\}>/g, 'to={`/simulations/${$1}/armies/${$2}`}>'],
    [/to=\{`\/simulations\/\$\{([^}]+)\} map unit \$\{([^}]+)\}>/g, 'to={`/simulations/${$1}/map?unit=${$2}`}>'],
    [/to=\{`\/simulations\/\$\{([^}]+)\} states \$\{([^}]+)\} tab armies>/g, 'to={`/simulations/${$1}/states/${$2}?tab=armies`}>'],
    [/to=\{`\/simulations\/\$\{([^}]+)\} wars \$\{([^}]+)\} battles \$\{([^}]+)\}>/g, 'to={`/simulations/${$1}/wars/${$2}/battles/${$3}`}>']
  ];
  // Also without closing `}>` variants seen in BattleCard
  const loose = [
    [
      /to=\{`\/simulations\/\$\{([^}]+)\} wars \$\{([^}]+)\} battles \$\{([^}]+)\}>/g,
      'to={`/simulations/${$1}/wars/${$2}/battles/${$3}`}>'
    ],
    [
      /to=\{`\/simulations\/\$\{simulationId\} wars warId battles battle\.id>/g,
      'to={`/simulations/${simulationId}/wars/${warId}/battles/${battle.id}`}>'
    ],
    [
      /to=\{`\/simulations\/\$\{simulationId\} armies army\.id>/g,
      'to={`/simulations/${simulationId}/armies/${army.id}`}>'
    ],
    [
      /to=\{`\/simulations\/\$\{simulationId\} map unit node\.id>/g,
      'to={`/simulations/${simulationId}/map?unit=${node.id}`}>'
    ],
    [
      /to=\{`\/simulations\/\$\{simulationId\} states buyerStateId tab armies>/g,
      'to={`/simulations/${simulationId}/states/${buyerStateId}?tab=armies`}>'
    ],
    [
      /to=\{`\/simulations\/\$\{simulationId\} universities state stateId>/g,
      'to={`/simulations/${simulationId}/universities?state=${stateId}`}>'
    ],
    [
      /to=\{`\/simulations\/\$\{simulationId\} engineers state stateId>/g,
      'to={`/simulations/${simulationId}/engineers?state=${stateId}`}>'
    ],
    [
      /to=\{`\/simulations\/\$\{simulationId\} universities>/g,
      'to={`/simulations/${simulationId}/universities`}>'
    ]
  ];
  for (const [re, rep] of [...toFixes, ...loose]) s = s.replace(re, rep);

  return s;
}

// For remaining broken to= lines, recover from git HEAD when possible via manual known originals.
function needsManualScan(text) {
  return /onClick variant=|aria [a-z]+=|to=\{`\/simulations\/\$\{[^}]+\} [a-z]/.test(text);
}

let n = 0;
const still = [];
for (const file of walk(ROOT)) {
  const original = readFileSync(file, 'utf8');
  if (!needsManualScan(original) && !/aria [a-z]+=/.test(original)) continue;
  const next = repair(original);
  if (next !== original) {
    writeFileSync(file, next);
    n += 1;
    console.log('fixed', file.replace(ROOT, ''));
  }
  const after = readFileSync(file, 'utf8');
  if (needsManualScan(after) || /aria [a-z]+=/.test(after) || /onClick variant=/.test(after)) {
    still.push(file.replace(ROOT, ''));
  }
}
console.log(`Fixed ${n}; still suspicious: ${still.length}`);
for (const f of still) console.log(' ', f);
