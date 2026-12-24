import { findUnUprising } from './un/unUprisingRepository.js';
import { all, run } from '../config/database.js';
import { isUnWarMeasureType } from '../../../shared/un/unMeasureCatalog.js';
import { parseJson } from '../models/simulationMapModel.js';
import { ensureActiveUnMember } from './simulationUnSharedRepository.js';

function isMeasureRowInForce(row) {
  if (row.measure_type === 'economic_aid') {
    return Number(row.paid_installments) < Number(row.installment_count);
  }
  if (isUnWarMeasureType(row.measure_type)) {
    return row.war_status === 'active';
  }
  return true;
}

function mapMeasureRow(row) {
  const stateIds = parseJson(row.state_ids, []).map(Number);
  const stateNames = parseJson(row.state_names, []);
  return {
    measureType: row.measure_type,
    warId: row.war_id === null ? null : Number(row.war_id),
    warName: row.war_name ?? null,
    warStatus: row.war_status ?? null,
    warSide: row.war_side ?? null,
    warSideName: row.war_side === 'A' ? row.war_side_a_name : row.war_side === 'B' ? row.war_side_b_name : null,
    states: stateIds.map((stateId, index) => ({ stateId, stateName: stateNames[index] ?? `Država #${stateId}` })),
    amountPerState: row.amount_per_state === null ? null : Number(row.amount_per_state),
    installmentCount: row.installment_count === null ? null : Number(row.installment_count),
    paidInstallments: Number(row.paid_installments ?? 0),
    paidAmount: Number(row.paid_amount ?? 0),
    deferredTurns: Number(row.deferred_turns ?? 0),
    result: parseJson(row.result, null),
    isInForce: isMeasureRowInForce(row)
  };
}

const MEASURE_SELECT = `
  SELECT m.*, r.resolution_number, r.title AS resolution_title, r.status AS resolution_status, r.is_revoked,
    w.name AS war_name, w.status AS war_status, w.side_a_name AS war_side_a_name, w.side_b_name AS war_side_b_name
  FROM simulation_un_resolution_measures m
  INNER JOIN simulation_un_resolutions r ON r.id = m.resolution_id
  LEFT JOIN simulation_wars w ON w.id = m.war_id
`;

async function mapUnMeasuresByResolutionId(simulationId) {
  const rows = await all(`${MEASURE_SELECT} WHERE m.simulation_id = ? ORDER BY m.id ASC;`, [simulationId]);
  const byResolutionId = new Map();
  for (const row of rows) {
    const key = Number(row.resolution_id);
    if (!byResolutionId.has(key)) byResolutionId.set(key, []);
    byResolutionId.get(key).push({ ...mapMeasureRow(row), id: Number(row.id) });
  }
  return byResolutionId;
}

// Mere koje vaze: rezolucija usvojena i neukinuta, a mera jos traje.
async function listActiveUnMeasures(simulationId, measureType) {
  const rows = await all(
    `${MEASURE_SELECT}
     WHERE m.simulation_id = ? AND m.measure_type = ? AND r.status = 'adopted' AND r.is_revoked = 0
     ORDER BY m.id ASC;`,
    [simulationId, measureType]
  );
  return rows
    .filter(isMeasureRowInForce)
    .map((row) => ({ ...mapMeasureRow(row), id: Number(row.id), resolutionNumber: Number(row.resolution_number) }));
}

async function listMeasuresByResolutionId(simulationId, resolutionId) {
  const rows = await all(`${MEASURE_SELECT} WHERE m.simulation_id = ? AND m.resolution_id = ? ORDER BY m.id ASC;`, [
    simulationId,
    resolutionId
  ]);
  return rows.map((row) => ({ ...mapMeasureRow(row), id: Number(row.id) }));
}

async function loadMeasureStateNames(simulationId, stateIds) {
  const names = [];
  for (const stateId of stateIds) {
    await ensureActiveUnMember(simulationId, stateId, 'Sve države obuhvaćene mjerom moraju biti aktivne članice UN.');
    const [row] = await all('SELECT name FROM simulation_states WHERE simulation_id = ? AND id = ?;', [
      simulationId,
      stateId
    ]);
    names.push(row.name);
  }
  return names;
}

async function ensureWarMeasureAllowed(simulationId, measure, stateNames) {
  const [warRow] = await all('SELECT id, status FROM simulation_wars WHERE simulation_id = ? AND id = ?;', [
    simulationId,
    measure.warId
  ]);
  if (!warRow) throw new Error('Rat za mjeru UN nije pronađen u ovoj simulaciji.');
  if (warRow.status !== 'active') throw new Error('Mjera UN o ratu može se donijeti samo za aktivan rat.');
  if (measure.measureType === 'war_entry' && await findUnUprising(simulationId, measure.warId)) {
    throw new Error('UN ne može obavezati članice da uđu u rat nastao ustankom.');
  }

  const participants = await all(
    "SELECT state_id, side FROM simulation_war_participants WHERE war_id = ? AND status = 'active';",
    [measure.warId]
  );
  measure.stateIds.forEach((stateId, index) => {
    const participant = participants.find((row) => Number(row.state_id) === stateId);
    if (participant) {
      throw new Error(`${stateNames[index]} već aktivno učestvuje u ovom ratu (strana ${participant.side}).`);
    }
  });
}

async function ensureUnMeasureCanBeProposed(simulationId, measure) {
  const stateNames = await loadMeasureStateNames(simulationId, measure.stateIds);
  if (isUnWarMeasureType(measure.measureType)) {
    await ensureWarMeasureAllowed(simulationId, measure, stateNames);
  }
  return stateNames;
}

async function insertUnResolutionMeasure(simulationId, resolutionId, measure, stateNames) {
  await run(
    `
      INSERT INTO simulation_un_resolution_measures (
        simulation_id, resolution_id, measure_type, war_id, war_side, state_ids, state_names,
        amount_per_state, installment_count
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
    `,
    [
      simulationId,
      resolutionId,
      measure.measureType,
      measure.warId,
      measure.warSide,
      JSON.stringify(measure.stateIds),
      JSON.stringify(stateNames),
      measure.amountPerState,
      measure.installmentCount
    ]
  );
}

async function updateUnMeasureResult(measureId, result) {
  await run('UPDATE simulation_un_resolution_measures SET result = ? WHERE id = ?;', [JSON.stringify(result), measureId]);
}

export {
  ensureUnMeasureCanBeProposed,
  listMeasuresByResolutionId,
  insertUnResolutionMeasure,
  listActiveUnMeasures,
  mapUnMeasuresByResolutionId,
  updateUnMeasureResult
};
