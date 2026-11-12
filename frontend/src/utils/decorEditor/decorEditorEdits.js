import { roadKey } from '../mapEngine.js';
import { resamplePolyline } from './decorEditorGeometry.js';

// Izmjene podesavanja detalja (REQ-SW-344). Svaka funkcija vraca nova podesavanja (bez mutacije), pa
// istorija ponisti/ponovi radi nad cijelim objektom.
const EDIT_SPACING = 1.1;
let manualCounter = 0;

function nextId(prefix) {
  manualCounter += 1;
  return `${prefix}${Date.now().toString(36)}${manualCounter}`;
}

function withEdits(settings, section, patch) {
  return { ...settings, edits: { ...settings.edits, [section]: { ...settings.edits[section], ...patch } } };
}

function setParam(settings, key, value) {
  return { ...settings, params: { ...settings.params, [key]: value } };
}

// id se pravi prije upisa u istoriju (StrictMode poziva updater dvaput).
function addManualRiver(settings, points, name = '', id = nextId('m')) {
  const river = { id, name, points };
  return { settings: withEdits(settings, 'rivers', { added: [...settings.edits.rivers.added, river] }), key: `m:${river.id}` };
}

// Generisana rijeka postaje rucna (uklanja se generisana, dodaje kopija sa tackama za pomjeranje).
function convertRiverToManual(settings, river, id = nextId('m')) {
  if (river.isManual) return { settings, key: river.key };
  const removed = withEdits(settings, 'rivers', { removed: [...settings.edits.rivers.removed, river.key] });
  return addManualRiver(removed, resamplePolyline(river.points, EDIT_SPACING), river.name, id);
}

function updateManualRiver(settings, key, patch) {
  const id = key.slice(2);
  return withEdits(settings, 'rivers', {
    added: settings.edits.rivers.added.map((river) => (river.id === id ? { ...river, ...patch } : river))
  });
}

function addManualLake(settings, point, size, id = nextId('j')) {
  const lake = { id, x: Math.round(point[0] * 100) / 100, y: Math.round(point[1] * 100) / 100, size };
  return withEdits(settings, 'lakes', { added: [...settings.edits.lakes.added, lake] });
}

// Cetka sume: dodavanje skida celiju iz liste obrisanih i obrnuto.
function paintForest(settings, cells, mode) {
  const { added, removed } = settings.edits.forests;
  const stroke = new Set(cells);
  const keep = (list) => list.filter((cell) => !stroke.has(cell));
  return mode === 'add'
    ? withEdits(settings, 'forests', { added: [...new Set([...added, ...cells])], removed: keep(removed) })
    : withEdits(settings, 'forests', { added: keep(added), removed: [...new Set([...removed, ...cells])] });
}

function addRoad(settings, leftCell, rightCell) {
  const key = roadKey(leftCell, rightCell);
  if (settings.edits.roads.removed.includes(key)) {
    return withEdits(settings, 'roads', { removed: settings.edits.roads.removed.filter((entry) => entry !== key) });
  }
  const pair = leftCell < rightCell ? [leftCell, rightCell] : [rightCell, leftCell];
  return withEdits(settings, 'roads', { added: [...settings.edits.roads.added, pair] });
}

// Brisanje objekta pogodjenog gumicom: rucni se izbacuju iz liste, generisani se pamte kao uklonjeni.
function removeFeature(settings, feature) {
  const { kind, item } = feature;
  if (kind === 'river') {
    return item.isManual
      ? withEdits(settings, 'rivers', { added: settings.edits.rivers.added.filter((river) => `m:${river.id}` !== item.key) })
      : withEdits(settings, 'rivers', { removed: [...settings.edits.rivers.removed, item.key] });
  }
  if (kind === 'lake') {
    return item.isManual
      ? withEdits(settings, 'lakes', { added: settings.edits.lakes.added.filter((lake) => `j:${lake.id}` !== item.key) })
      : withEdits(settings, 'lakes', { removed: [...settings.edits.lakes.removed, item.key] });
  }
  if (item.isManual) {
    return withEdits(settings, 'roads', { added: settings.edits.roads.added.filter((pair) => roadKey(pair[0], pair[1]) !== item.key) });
  }
  return withEdits(settings, 'roads', { removed: [...settings.edits.roads.removed, item.key] });
}

function countEdits(settings) {
  const { rivers, lakes, forests, roads } = settings.edits;
  return rivers.removed.length + rivers.added.length + lakes.removed.length + lakes.added.length
    + forests.added.length + forests.removed.length + roads.removed.length + roads.added.length;
}

export {
  nextId as createManualId,
  addManualLake, addManualRiver, addRoad, convertRiverToManual, countEdits, paintForest, removeFeature, setParam, updateManualRiver
};
