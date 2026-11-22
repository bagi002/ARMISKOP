#!/usr/bin/env node
// Upisuje nationalities/<id>.json u scenario ugradjenih mapa (REQ-SW-644); mijenja samo blok "scenario".
// Pokretanje: node backend/scripts/maps/applyPresetNationalities.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATA_DIR, withPresetNationalities } from './presetNationalities.js';

const PRESET_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/presets/maps');
const SHARE_LINE = /\{\n(?:\s+"[\w-]+": [\d.]+,?\n)+\s+\}/g;

function findObjectEnd(text, start) {
  let depth = 0;
  let inString = false;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (inString && char === '\\') index += 1;
    else if (char === '"') inString = !inString;
    else if (!inString && char === '{') depth += 1;
    else if (!inString && char === '}') {
      depth -= 1;
      if (depth === 0) return index + 1;
    }
  }
  throw new Error('Blok scenarija nije zatvoren.');
}

// Katalog i procenti po jedan red, da fajl mape ostane citljiv.
function formatScenario(scenario) {
  const body = JSON.stringify(scenario, null, 2).replace(/\n/g, '\n  ')
    .replace(SHARE_LINE, (match) => match.replace(/\n\s*/g, ' '))
    .replace(/\{\n\s+"id": [^\n]+\n\s+"name": [^\n]+\n\s+"color": [^\n]+\n\s+\}/g, (match) => match.replace(/\n\s*/g, ' '));
  return body;
}

for (const entry of fs.readdirSync(DATA_DIR).filter((name) => name.endsWith('.json')).sort()) {
  const id = path.basename(entry, '.json');
  const file = path.join(PRESET_DIR, entry);
  const text = fs.readFileSync(file, 'utf8');
  const template = JSON.parse(text);
  const block = `"scenario": ${formatScenario(withPresetNationalities(template.scenario, id))}`;
  const at = text.indexOf('"scenario":');
  const next = at >= 0
    ? `${text.slice(0, at)}${block}${text.slice(findObjectEnd(text, text.indexOf('{', at)))}`
    : `${text.trimEnd().slice(0, -1).trimEnd()},\n  ${block}\n}\n`;
  JSON.parse(next);
  fs.writeFileSync(file, next);
  console.log(`${id}: upisane nacionalnosti`);
}
