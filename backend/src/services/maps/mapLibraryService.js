import {
  deleteCustomTemplate,
  findCustomTemplate,
  insertCustomTemplate,
  listCustomTemplates,
  parseCatalogId,
  toCatalogId,
  updateCustomTemplate
} from '../../repositories/mapTemplateRepository.js';
import { getMapTemplate, listMapCatalog } from './mapCatalogService.js';
import { buildTemplateFromEditor } from './mapTemplateDraft.js';
import { summarizeMapTemplate, validateMapTemplate } from './mapTemplateFormat.js';

// Biblioteka mapa (REQ-SW-585): ugradjene mape (samo citanje) + moje mape iz editora.
// Ugradjena mapa se ne mijenja i ne brise; moze se samo duplirati kao moja.

function httpError(statusCode, message, code) {
  return Object.assign(new Error(message), { statusCode, code });
}

const READONLY = () => httpError(403, 'Ugradjena mapa se ne moze mijenjati ni brisati; dupliraj je kao svoju.', 'builtin_map_readonly');
const NOT_FOUND = () => httpError(404, 'Mapa nije pronadjena.', 'map_not_found');

function summarizeCustom(entry) {
  return { ...summarizeMapTemplate(entry.template, 'custom'), updatedAt: entry.updatedAt };
}

async function listAllMaps() {
  const custom = await listCustomTemplates();
  return [...listMapCatalog(), ...custom.map(summarizeCustom)];
}

function isBuiltinId(mapId) {
  return parseCatalogId(mapId) === null;
}

// Mapa po ID-ju iz kataloga (ugradjena ili moja) sa cijelim sablonom.
async function findMapTemplate(mapId) {
  if (isBuiltinId(mapId)) return getMapTemplate(mapId);
  const entry = await findCustomTemplate(parseCatalogId(mapId));
  if (!entry) throw NOT_FOUND();
  return { ...summarizeCustom(entry), template: entry.template };
}

// Sablon se provjerava istim pravilima kao ugradjene mape prije upisa.
function prepare(payload, catalogId) {
  return validateMapTemplate(buildTemplateFromEditor(payload, catalogId));
}

// ID u sacuvanom JSON-u se ne koristi: repozitorijum ga uvijek postavlja na "moja-<red>".
async function createCustomMap(payload) {
  const rowId = await insertCustomTemplate(prepare(payload, 'moja-novo'));
  return findMapTemplate(toCatalogId(rowId));
}

async function updateCustomMap(mapId, payload) {
  if (isBuiltinId(mapId)) throw READONLY();
  const rowId = parseCatalogId(mapId);
  if (!(await findCustomTemplate(rowId))) throw NOT_FOUND();
  await updateCustomTemplate(rowId, prepare(payload, mapId));
  return findMapTemplate(mapId);
}

async function deleteCustomMap(mapId) {
  if (isBuiltinId(mapId)) throw READONLY();
  if (!(await deleteCustomTemplate(parseCatalogId(mapId)))) throw NOT_FOUND();
  return { id: mapId, deleted: true };
}

// "Dupliraj kao moju": kopija sablona pod novim imenom, ugradjena ili moja.
async function duplicateMap(mapId) {
  const { template } = await findMapTemplate(mapId);
  const copy = { ...template, id: 'moja-novo', name: `${template.name} (kopija)`.slice(0, 80) };
  const rowId = await insertCustomTemplate(copy);
  return findMapTemplate(toCatalogId(rowId));
}

export { createCustomMap, deleteCustomMap, duplicateMap, findMapTemplate, listAllMaps, updateCustomMap };
