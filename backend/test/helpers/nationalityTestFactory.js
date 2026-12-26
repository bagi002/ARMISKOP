// Pomocnik testova (REQ-SW-641): partija iz golih drzava dobija po jednu nacionalnost, obrnutim redom,
// da se ID nacionalnosti ne poklopi slucajno sa ID-jem drzave.
import { all, run } from '../../src/config/database.js';
import * as service from '../../src/services/simulationService.js';

function buildNationalitySetup(states) {
  const names = states.flatMap((state) => [state.name, ...(state.memberStates ?? []).map((member) => member.name)]);
  const keyed = names.map((name, index) => ({ name, id: `n${index}` }));
  return {
    nationalities: [{ id: 'rezerva', name: 'Rezervna nacija' }, ...[...keyed].reverse().map(({ id, name }) => ({ id, name: `Narod ${name}` }))],
    stateNationalities: Object.fromEntries(keyed.map(({ id, name }) => [name, id]))
  };
}

function createSimulationRecord(payload) {
  if (!Array.isArray(payload?.states) || payload.nationalitySetup?.nationalities?.length) return service.createSimulationRecord(payload);
  let nationalitySetup;
  try {
    nationalitySetup = buildNationalitySetup(payload.states);
  } catch {
    nationalitySetup = undefined;
  }
  return service.createSimulationRecord({ ...payload, nationalitySetup });
}

// Drzava upisana direktno u bazu dobija svoju nacionalnost.
async function assignTestNationality(simulationId, stateId) {
  const result = await run(
    'INSERT INTO simulation_nationalities (simulation_id, catalog_key, name) VALUES (?, ?, ?);',
    [simulationId, `test-${stateId}`, `Narod ${stateId}`]
  );
  await run('UPDATE simulation_states SET nationality_id = ? WHERE id = ?;', [Number(result.lastID), stateId]);
  return Number(result.lastID);
}

async function nationalityOf(stateId) {
  const [row] = await all('SELECT nationality_id FROM simulation_states WHERE id = ?;', [stateId]);
  return Number(row.nationality_id);
}

const { deleteSimulationRecord, getSimulationRecordById, listSimulationRecords } = service;

export {
  assignTestNationality,
  buildNationalitySetup,
  createSimulationRecord,
  deleteSimulationRecord,
  getSimulationRecordById,
  listSimulationRecords,
  nationalityOf
};
