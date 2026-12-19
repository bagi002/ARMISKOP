import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { summarizeMapTemplate, validateMapTemplate } from './mapTemplateFormat.js';

// Katalog ugradjenih mapa (REQ-SW-578): JSON fajlovi u presets/maps, ucitani i provjereni do izmjene fajla
// (regenerisana mapa se vidi bez restarta: node --watch ne prati JSON; REQ-SW-640).
// Neispravan fajl se preskace uz poruku, da jedna losa mapa ne obori katalog.
const PRESET_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../presets/maps');

function createTemplateLoader(directory) {
  let cache = null;
  let cachedSignature = '';
  return () => {
    const files = fs.readdirSync(directory).filter((name) => name.endsWith('.json')).sort();
    const signature = files.map((file) => {
      const stats = fs.statSync(path.join(directory, file), { throwIfNoEntry: false });
      return `${file}:${stats?.mtimeMs}:${stats?.size}`;
    }).join('|');
    if (cache && signature === cachedSignature) return cache;
    const templates = new Map();
    for (const file of files) {
      try {
        const template = validateMapTemplate(JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8')));
        templates.set(template.id, template);
      } catch (error) {
        console.error(`Mapa ${file} nije ucitana: ${error.message}`);
      }
    }
    cache = templates;
    cachedSignature = signature;
    return cache;
  };
}

const loadBuiltinTemplates = createTemplateLoader(PRESET_DIR);

const PLAYABLE_BUILTIN_SCENARIOS = new Set(['balkan-1950']);
// Stari id / prikazno ime preimenovanih mapa (Issue #327, #618): partije i skripte sa "Balkan 1960" ili
// "Balkan 1950" nalaze scenario Balkanika (id balkan-1950 ostaje zbog postojecih partija).
const LEGACY_TEMPLATE_IDS = new Map([
  ['balkan-1960', 'balkan-1950'], ['balkan 1960', 'balkan-1950'], ['balkan 1950', 'balkan-1950']
]);

function resolveTemplateId(mapId) {
  const id = String(mapId ?? '').trim();
  return LEGACY_TEMPLATE_IDS.get(id.toLowerCase()) ?? id;
}

function summarizeBuiltin(template) {
  return { ...summarizeMapTemplate(template, 'builtin'), comingSoon: !PLAYABLE_BUILTIN_SCENARIOS.has(template.id) };
}

function listMapCatalog() {
  return [...loadBuiltinTemplates().values()].map(summarizeBuiltin);
}

function getMapTemplate(mapId) {
  const template = loadBuiltinTemplates().get(resolveTemplateId(mapId));
  if (!template) throw Object.assign(new Error('Mapa nije pronadjena.'), { statusCode: 404 });
  return { ...summarizeBuiltin(template), template };
}

// Lookup po id ili prikaznom imenu (simulations.map_name cuva template.name); staro ime vodi na novu mapu.
function findMapTemplateByName(mapName) {
  const needle = String(mapName ?? '').trim().toLowerCase();
  if (!needle) return null;
  const legacy = LEGACY_TEMPLATE_IDS.get(needle);
  if (legacy) return loadBuiltinTemplates().get(legacy) ?? null;
  for (const template of loadBuiltinTemplates().values()) {
    if (template.id === needle || String(template.name).trim().toLowerCase() === needle) {
      return template;
    }
  }
  return null;
}

export { PRESET_DIR, createTemplateLoader, findMapTemplateByName, getMapTemplate, listMapCatalog, resolveTemplateId };
