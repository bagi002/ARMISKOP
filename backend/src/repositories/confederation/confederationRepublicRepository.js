import { all, run } from '../../config/database.js';
import { applyHolderTransferKeepingOccupation } from '../../../../shared/confederation/index.js';
import { pickPaletteColor, shadeColor } from '../../../../shared/map/index.js';
import { insertConfederationMember } from '../cabinet/cabinetLookupRepository.js';
import { requireNationalityId, setTitularNationality } from '../nationality/nationalityCatalogRepository.js';
import { findSimulationMap, saveMapOwnership } from '../simulationMapRepository.js';
import { syncSimulationCities } from '../simulationCitySeedRepository.js';
import { moveTerritoryKm2 } from '../simulationAlliedTerritoryRepository.js';

async function listMemberStateIds(simulationId, confederationStateId) {
  const rows = await all(
    `SELECT member_state_id FROM simulation_confederation_members
     WHERE simulation_id = ? AND confederation_state_id = ?;`,
    [simulationId, confederationStateId]
  );
  return rows.map((row) => Number(row.member_state_id));
}

// Celije koje smiju u novu republiku: federalni holder ili bilo koja clanica (REQ-SW-528).
async function listAllowedSourceStateIds(simulationId, confederationStateId) {
  const members = await listMemberStateIds(simulationId, confederationStateId);
  return new Set([Number(confederationStateId), ...members]);
}

async function listConfederationHeldLocals(map, confederationStateId) {
  const locals = [];
  map.holders.forEach((holder, local) => {
    if (Number(holder) === Number(confederationStateId)) locals.push(local);
  });
  return locals;
}

async function createConfederationRepublic(simulationId, confederationStateId, {
  name, contributionPercent = 10, cellIds = [], recognize = true, color = null, nationalityId: nationalityValue
}) {
  const [confederation] = await all(
    'SELECT id, name, color, is_confederation FROM simulation_states WHERE simulation_id = ? AND id = ?;',
    [simulationId, confederationStateId]
  );
  if (!confederation || Number(confederation.is_confederation) !== 1) {
    throw new Error('Samo konfederacija može formirati novu republiku.');
  }
  const trimmed = String(name ?? '').trim();
  if (!trimmed) throw new Error('Naziv nove republike je obavezan.');

  const nationalityId = await requireNationalityId(simulationId, nationalityValue, 'Nova republika');
  const wantedCells = [...new Set((cellIds ?? []).map(Number).filter((cell) => Number.isFinite(cell)))];
  if (!wantedCells.length) {
    throw new Error('Obavezan je izbor bar jedne ćelije na mapi za novu republiku.');
  }

  const map = await findSimulationMap(simulationId);
  if (!map) throw new Error('Simulacija nema mapu.');

  const allowedHolders = await listAllowedSourceStateIds(simulationId, confederationStateId);
  const wanted = new Set(wantedCells);
  const selectedByHolder = new Map();
  map.landCells.forEach((cell, local) => {
    if (!wanted.has(Number(cell))) return;
    const holder = Number(map.holders[local]);
    if (!allowedHolders.has(holder)) {
      throw new Error('Izabrane ćelije moraju pripadati konfederaciji ili njenoj članici.');
    }
    if (!selectedByHolder.has(holder)) selectedByHolder.set(holder, []);
    selectedByHolder.get(holder).push(local);
  });

  const selectedLocals = [...selectedByHolder.values()].flat();
  if (selectedLocals.length !== wantedCells.length) {
    throw new Error('Neke izabrane ćelije nisu na mapi ili nisu dostupne konfederaciji.');
  }

  const usedColors = (await all(
    'SELECT color FROM simulation_states WHERE simulation_id = ? AND color IS NOT NULL;',
    [simulationId]
  )).map((row) => row.color);
  const memberCount = (await all(
    'SELECT COUNT(*) AS n FROM simulation_confederation_members WHERE simulation_id = ? AND confederation_state_id = ?;',
    [simulationId, confederationStateId]
  ))[0]?.n ?? 0;
  const republicColor = color
    ?? (confederation.color ? shadeColor(confederation.color, Number(memberCount), Number(memberCount) + 1) : pickPaletteColor(usedColors, usedColors.length));

  const insert = await run(
    `INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation, color)
     VALUES (?, ?, 0, 0, 0, ?);`,
    [simulationId, trimmed, republicColor]
  );
  const republicId = Number(insert.lastID);
  await setTitularNationality(republicId, nationalityId);
  await insertConfederationMember(simulationId, confederationStateId, republicId, Number(contributionPercent));

  // Administrativno formiranje: zvanicna granica prati samo tamo gdje je izvor bio
  // zvanicni vlasnik. Federalni plijen (okupacija) ostaje okupacija pod novom republikom.
  const doRecognize = recognize !== false;
  let totalKm2 = 0;
  for (const [fromStateId, locals] of selectedByHolder) {
    const km2 = locals.length * map.cellKm2;
    totalKm2 += km2;
    applyHolderTransferKeepingOccupation(map, locals, fromStateId, republicId, { recognize: doRecognize });
    await moveTerritoryKm2(fromStateId, republicId, km2);
  }
  await saveMapOwnership(map);
  await syncSimulationCities(simulationId);

  return {
    republicId,
    name: trimmed,
    cellCount: selectedLocals.length,
    km2: totalKm2,
    recognized: Boolean(recognize),
    contributionPercent: Number(contributionPercent)
  };
}

async function assignConfederationTerritory(simulationId, {
  confederationStateId, toStateId, cellIds = [], recognize = true
}) {
  const map = await findSimulationMap(simulationId);
  if (!map) throw new Error('Simulacija nema mapu.');
  const federalLocals = new Set(await listConfederationHeldLocals(map, confederationStateId));
  if (!federalLocals.size) return { cellCount: 0, km2: 0 };

  const wanted = new Set((cellIds ?? []).map(Number));
  if (!wanted.size) return { cellCount: 0, km2: 0 };
  const selectedLocals = [];
  map.landCells.forEach((cell, local) => {
    if (!federalLocals.has(local)) return;
    if (wanted.has(Number(cell))) selectedLocals.push(local);
  });
  if (!selectedLocals.length) return { cellCount: 0, km2: 0 };

  const km2 = selectedLocals.length * map.cellKm2;
  selectedLocals.forEach((local) => {
    map.holders[local] = Number(toStateId);
    if (recognize) map.officials[local] = Number(toStateId);
  });
  await saveMapOwnership(map);
  await moveTerritoryKm2(confederationStateId, toStateId, km2);
  await syncSimulationCities(simulationId);
  return { cellCount: selectedLocals.length, km2, recognized: Boolean(recognize) };
}

export {
  assignConfederationTerritory,
  createConfederationRepublic,
  listAllowedSourceStateIds,
  listConfederationHeldLocals,
  listMemberStateIds
};
