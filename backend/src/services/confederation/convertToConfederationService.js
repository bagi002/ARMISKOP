import { all, run } from '../../config/database.js';
import { pickPaletteColor, shadeColor } from '../../../../shared/map/index.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { syncSimulationCities } from '../../repositories/simulationCitySeedRepository.js';
import {
  ensureStateCanBecomeConfederation,
  insertGeneratedConfederationMemberStates
} from '../../repositories/simulationConfederationMemberRepository.js';
import { splitStateOnMapByCells } from '../../repositories/simulationMapConfederationRepository.js';
import { requireNationalityId, setTitularNationality } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { normalizeContributionPercent, normalizeStateName, parsePositiveInteger } from '../simulationStatePayload.js';
import { normalizeOptionalColor } from '../simulationMapPayload.js';

function uniquePositiveInts(values, label) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error(`${label}: obavezan je izbor bar jedne celije.`);
  }
  const ids = [...new Set(values.map(Number).filter((id) => Number.isInteger(id) && id >= 0))];
  if (ids.length !== values.length) {
    throw new Error(`${label}: celije moraju biti jedinstveni brojevi.`);
  }
  return ids;
}

function normalizeConvertMembers(rawMembers) {
  if (!Array.isArray(rawMembers) || rawMembers.length === 0) {
    throw new Error('Za pretvaranje u konfederaciju treba bar jedna republika.');
  }
  const seenNames = new Set();
  return rawMembers.map((draft, index) => {
    const label = `Republika #${index + 1}`;
    const name = normalizeStateName(draft?.name, `Naziv za ${label}`);
    const key = name.toLocaleLowerCase('sr');
    if (seenNames.has(key)) throw new Error('Nazivi republika moraju biti jedinstveni.');
    seenNames.add(key);
    return {
      name,
      nationalityId: draft?.nationalityId,
      contributionPercent: normalizeContributionPercent(draft?.contributionPercent, `Doprinos za ${label}`),
      cellIds: uniquePositiveInts(draft?.cellIds, label),
      color: normalizeOptionalColor(draft?.color, `Boja za ${label}`),
      startingBudgetEur: 0
    };
  });
}

async function loadConvertibleState(simulationId, stateId) {
  const [row] = await all(
    `SELECT id, name, color, territories, is_confederation, is_un_entity, absorbed_into_state_id
     FROM simulation_states WHERE simulation_id = ? AND id = ?;`,
    [simulationId, stateId]
  );
  if (!row) throw new Error('Drzava nije pronadjena u ovoj simulaciji.');
  if (row.absorbed_into_state_id != null) throw new Error('Pripojena drzava se ne moze pretvoriti u konfederaciju.');
  if (Number(row.is_un_entity) === 1) throw new Error('UN entitet se ne moze pretvoriti u konfederaciju.');
  if (Number(row.is_confederation) === 1) throw new Error('Drzava je vec konfederacija.');
  return row;
}

function resolveCellLocals(map, stateId, members) {
  const localByCell = new Map();
  map.landCells.forEach((cell, local) => {
    if (Number(map.holders[local]) === Number(stateId)) localByCell.set(Number(cell), local);
  });
  if (localByCell.size === 0) throw new Error('Drzava nema teritoriju na mapi za podjelu.');

  const assigned = new Set();
  const membersWithLocals = members.map((member) => {
    const locals = [];
    for (const cellId of member.cellIds) {
      if (!localByCell.has(cellId)) {
        throw new Error(`Celija ${cellId} ne pripada drzavi koja se pretvara.`);
      }
      if (assigned.has(cellId)) throw new Error(`Celija ${cellId} je dodijeljena vise puta.`);
      assigned.add(cellId);
      locals.push(localByCell.get(cellId));
    }
    return { ...member, locals, territoryKm2: locals.length * map.cellKm2 };
  });

  if (assigned.size !== localByCell.size) {
    throw new Error(
      `Podjela mora pokriti sve celije drzave (${localByCell.size}); dodijeljeno je ${assigned.size}.`
    );
  }
  return membersWithLocals;
}

// Pretvaranje obicne drzave u KF sa rucnom podjelom celija (REQ-SW-690).
async function convertStateToConfederationRecord(simulationIdValue, stateIdValue, payload = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID drzave');
  const membersInput = normalizeConvertMembers(payload.members ?? payload.conversionMembers);
  const confederationName = payload.name != null && String(payload.name).trim()
    ? normalizeStateName(payload.name, 'Naziv konfederacije')
    : null;

  await withTransaction(async () => {
    const stateRow = await loadConvertibleState(simulationId, stateId);
    await ensureStateCanBecomeConfederation(simulationId, stateId);
    const map = await findSimulationMap(simulationId);
    if (!map) throw new Error('Simulacija nema mapu.');

    for (const member of membersInput) {
      member.nationalityId = await requireNationalityId(simulationId, member.nationalityId, `Clanica "${member.name}"`);
    }
    const members = resolveCellLocals(map, stateId, membersInput);
    const usedColors = (await all(
      'SELECT color FROM simulation_states WHERE simulation_id = ? AND color IS NOT NULL;',
      [simulationId]
    )).map((row) => row.color);
    const colored = members.map((member, index, list) => ({
      ...member,
      color: member.color
        ?? (stateRow.color ? shadeColor(stateRow.color, index, list.length) : pickPaletteColor(usedColors, usedColors.length + index))
    }));

    await run(
      `UPDATE simulation_states
       SET name = ?, is_confederation = 1, territories = 0
       WHERE simulation_id = ? AND id = ?;`,
      [confederationName ?? stateRow.name, simulationId, stateId]
    );

    const memberIds = await insertGeneratedConfederationMemberStates(simulationId, stateId, colored);
    for (const [index, memberId] of memberIds.entries()) {
      await setTitularNationality(memberId, colored[index].nationalityId);
    }
    await splitStateOnMapByCells({
      simulationId,
      stateId,
      assignments: memberIds.map((memberId, index) => ({ stateId: memberId, locals: colored[index].locals }))
    });
    await syncSimulationCities(simulationId);
  });

  // Puni snapshot partije (sa UN) cita kontroler; ovdje vracamo ID-eve radi testova.
  return { simulationId, confederationStateId: stateId };
}

export { convertStateToConfederationRecord };
