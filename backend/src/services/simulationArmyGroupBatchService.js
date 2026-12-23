import { moveSimulationArmyBorders } from '../repositories/simulationArmyBorderRepository.js';
import { moveSimulationArmyGroups, runSimulationArmyGroupsAction } from '../repositories/simulationArmyGroupBatchRepository.js';
import { normalizeAreaCells, normalizeAreaPoints } from '../../../shared/military/formationArea.js';
import { isEliteLevel } from '../../../shared/weapons/unitElitePolicy.js';
import { parseOptionalPositiveInteger, parsePositiveInteger } from './simulationArmyStructureValidation.js';

// Provjera grupnog zahtjeva nad jedinicama i formacijama vojske (REQ-SW-1360).
const MAX_BATCH_GROUPS = 200;
const FORMATION_ACTIONS = new Set(['reserve', 'activate']);
const BORDER_ORDERS = new Set(['garrison', 'move', 'rebase']);

function parseIdList(value, label) {
  if (!Array.isArray(value) || value.length === 0) throw new Error('Izaberi bar jednu jedinicu ili formaciju.');
  if (value.length > MAX_BATCH_GROUPS) throw new Error(`Odjednom se mijenja najvise ${MAX_BATCH_GROUPS} grupa.`);
  const ids = value.map((id) => parsePositiveInteger(id, label));
  if (new Set(ids).size !== ids.length) throw new Error('Ista grupa je navedena vise puta.');
  return ids;
}

function parseMoves(payload) {
  if (!Array.isArray(payload.moves)) throw new Error('Premjestanje trazi listu grupa.');
  const ids = parseIdList(payload.moves.map((move) => move?.groupId), 'ID grupe');
  return ids.map((groupId, index) => ({ groupId, parentGroupId: parseOptionalPositiveInteger(payload.moves[index].parentGroupId, 'ID nadredjene grupe') }));
}

// Pomjerene granice (REQ-SW-1434): novi prostori formacija i naredjenja jedinicama koje zbog njih mijenjaju mjesto.
function parseBorders(payload) {
  if (!Array.isArray(payload.areas) || payload.areas.length < 2) throw new Error('Granica se pomjera izmedju bar dvije formacije.');
  const areaIds = parseIdList(payload.areas.map((entry) => entry?.groupId), 'ID grupe');
  const areas = areaIds.map((groupId, index) => {
    const area = normalizeAreaCells(payload.areas[index].area);
    if (!area) throw new Error('Formacija ne moze ostati bez prostora.');
    return { groupId, area };
  });
  const sent = Array.isArray(payload.orders) ? payload.orders : [];
  const orderIds = sent.length ? parseIdList(sent.map((order) => order?.groupId), 'ID grupe') : [];
  const orders = orderIds.map((groupId, index) => {
    const { type, targetCityId, targetCell } = sent[index];
    if (!BORDER_ORDERS.has(type)) throw new Error('Nepoznato naredjenje uz pomjeranje granice.');
    return type === 'move' ? { groupId, type, targetCell } : { groupId, type, targetCityId };
  });
  return { areas, orders };
}

const PARSERS = Object.freeze({
  borders: parseBorders,
  move: (payload) => ({ moves: parseMoves(payload), removeEmptied: payload.removeEmptied === true }),
  createFormation: (payload) => ({
    moves: parseIdList(payload.groupIds, 'ID grupe').map((groupId) => ({ groupId, parentGroupId: null })),
    // Bez parentGroupId server bira mjesto uz dosadasnju nadredjenu; null je vrh vojske.
    formation: {
      name: String(payload.name ?? '').trim(),
      parentGroupId: payload.parentGroupId === undefined ? undefined : parseOptionalPositiveInteger(payload.parentGroupId, 'ID nadredjene grupe')
    },
    removeEmptied: payload.removeEmptied === true
  }),
  refill: () => ({}),
  upgrade: () => ({}),
  elite: (payload) => {
    if (!isEliteLevel(payload.eliteLevel)) throw new Error('Elitnost mora biti nivo od 1 do 4.');
    return { eliteLevel: Number(payload.eliteLevel) };
  },
  autoRefill: (payload) => {
    if (typeof payload.enabled !== 'boolean') throw new Error('Automatska popuna mora biti ukljucena ili iskljucena.');
    return { enabled: payload.enabled };
  },
  formation: (payload) => {
    if (!FORMATION_ACTIONS.has(payload.formationAction)) throw new Error('Akcija mora biti "reserve" ili "activate".');
    return { formationAction: payload.formationAction };
  },
  // Prostor formacije (REQ-SW-1377); null ga uklanja.
  area: (payload) => {
    const area = payload.area === null ? null : normalizeAreaPoints(payload.area);
    if (payload.area !== null && !area) throw new Error('Prostor mora biti zatvorena linija od 3 do 60 tacaka.');
    return { area };
  }
});

async function runArmyGroupBatchRecord(simulationIdValue, armyIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const action = String(payload?.action ?? '');
  if (!Object.hasOwn(PARSERS, action)) throw new Error('Nepoznata grupna radnja.');
  const params = PARSERS[action](payload);
  if (params.moves) return moveSimulationArmyGroups(simulationId, armyId, params);
  if (params.areas) return moveSimulationArmyBorders(simulationId, armyId, params);
  return runSimulationArmyGroupsAction(simulationId, armyId, { action, groupIds: parseIdList(payload.groupIds, 'ID grupe'), ...params });
}

export { MAX_BATCH_GROUPS, runArmyGroupBatchRecord };
