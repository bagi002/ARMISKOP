import { all, run } from '../config/database.js';
import { evaluateWarMandate } from '../../../shared/un/warMandateRules.js';
import { loadUnWarContexts } from './un/unWarContextRepository.js';

function mapMandateRow(row) {
  return {
    resolutionId: Number(row.id),
    resolutionNumber: Number(row.resolution_number),
    title: row.title,
    warId: Number(row.war_mandate_war_id),
    side: row.war_mandate_side,
    missionMode: row.is_uprising ? 'defend_only' : row.war_mandate_mission_mode ?? 'full_support'
  };
}

// Vazeci mandat: usvojena, neukinuta rezolucija o mandatu za dati rat.
async function findActiveUnWarMandate(simulationId, warId) {
  const [row] = await all(
    `
      SELECT id, resolution_number, title, war_mandate_war_id, war_mandate_side, war_mandate_mission_mode,
        EXISTS (SELECT 1 FROM simulation_uprisings u WHERE u.simulation_id = r.simulation_id AND u.war_id = r.war_mandate_war_id) AS is_uprising
      FROM simulation_un_resolutions r
      WHERE simulation_id = ?
        AND war_mandate_war_id = ?
        AND war_mandate_side IS NOT NULL
        AND status = 'adopted'
        AND is_revoked = 0
      ORDER BY decided_year DESC, decided_month DESC, id DESC
      LIMIT 1;
    `,
    [Number(simulationId), Number(warId)]
  );

  return row ? mapMandateRow(row) : null;
}

// Svi vazeci mandati UN vojske u simulaciji (REQ-SW-552).
async function listActiveUnWarMandates(simulationId) {
  const rows = await all(
    `
      SELECT id, resolution_number, title, war_mandate_war_id, war_mandate_side, war_mandate_mission_mode,
        EXISTS (SELECT 1 FROM simulation_uprisings u WHERE u.simulation_id = r.simulation_id AND u.war_id = r.war_mandate_war_id) AS is_uprising
      FROM simulation_un_resolutions r
      WHERE simulation_id = ?
        AND war_mandate_war_id IS NOT NULL
        AND war_mandate_side IS NOT NULL
        AND status = 'adopted'
        AND is_revoked = 0
      ORDER BY decided_year DESC, decided_month DESC, id DESC;
    `,
    [Number(simulationId)]
  );
  const seenWars = new Set();
  const mandates = [];
  rows.forEach((row) => {
    const warId = Number(row.war_mandate_war_id);
    if (seenWars.has(warId)) return;
    seenWars.add(warId);
    mandates.push(mapMandateRow(row));
  });
  return mandates;
}

async function ensureWarMandateCanBeProposed(simulationId, warId, { side, missionMode }) {
  const [warRow] = await all(
    'SELECT id, status FROM simulation_wars WHERE simulation_id = ? AND id = ?;',
    [simulationId, warId]
  );

  if (!warRow) {
    throw new Error('Rat za mandat UN vojske nije pronadjen u ovoj simulaciji.');
  }

  if (warRow.status !== 'active') {
    throw new Error('Mandat UN vojske moze se dati samo za aktivan rat.');
  }

  const [pendingRow] = await all(
    `
      SELECT id
      FROM simulation_un_resolutions r
      WHERE simulation_id = ? AND war_mandate_war_id = ? AND war_mandate_side IS NOT NULL AND status = 'pending'
      LIMIT 1;
    `,
    [simulationId, warId]
  );

  if (pendingRow) {
    throw new Error('Za ovaj rat vec postoji otvoreno glasanje o mandatu UN vojske.');
  }

  const activeMandate = await findActiveUnWarMandate(simulationId, warId);

  if (activeMandate?.side === side) {
    throw new Error(
      `UN vojske vec imaju mandat za ovu stranu rata (rezolucija #${activeMandate.resolutionNumber}).`
    );
  }

  // Pravila UN-a vaze i za igraca: tampon je uvijek moguc, napad samo uz tesku povredu (REQ-SW-782).
  const contexts = await loadUnWarContexts(simulationId);
  const verdict = evaluateWarMandate(contexts.get(Number(warId)), { side, missionMode });
  if (!verdict.allowed) throw new Error(`${verdict.reason}.`);
}

// Usvojen mandat zamenjuje raniji vazeci mandat istog rata (promena strane).
async function revokeSupersededWarMandates(simulationId, resolutionId, timelineRow) {
  const [mandateRow] = await all(
    `
      SELECT war_mandate_war_id, war_mandate_side
      FROM simulation_un_resolutions r
      WHERE simulation_id = ? AND id = ? AND status = 'adopted';
    `,
    [simulationId, resolutionId]
  );

  if (!mandateRow?.war_mandate_side || mandateRow.war_mandate_war_id === null) {
    return;
  }

  await run(
    `
      UPDATE simulation_un_resolutions
      SET is_revoked = 1, revoked_year = ?, revoked_month = ?, revoked_by_resolution_id = ?
      WHERE simulation_id = ?
        AND war_mandate_war_id = ?
        AND war_mandate_side IS NOT NULL
        AND status = 'adopted'
        AND is_revoked = 0
        AND id <> ?;
    `,
    [
      timelineRow?.current_year === undefined ? null : Number(timelineRow.current_year),
      timelineRow?.current_month === undefined ? null : Number(timelineRow.current_month),
      resolutionId,
      simulationId,
      Number(mandateRow.war_mandate_war_id),
      resolutionId
    ]
  );
}

async function listUnMandateWarOptions(simulationId, complianceBoard = null) {
  const warRows = await all(
    `
      SELECT id, name, side_a_name, side_b_name
      FROM simulation_wars
      WHERE simulation_id = ? AND status = 'active'
      ORDER BY id DESC;
    `,
    [simulationId]
  );

  const contexts = await loadUnWarContexts(simulationId, complianceBoard);

  return Promise.all(
    warRows.map(async (warRow) => {
      const mandate = await findActiveUnWarMandate(simulationId, Number(warRow.id));

      return {
        warId: Number(warRow.id),
        warName: warRow.name,
        sideAName: warRow.side_a_name,
        sideBName: warRow.side_b_name,
        activeMandate: mandate,
        isUprising: contexts.get(Number(warRow.id))?.isUprising ?? false,
        parentSide: contexts.get(Number(warRow.id))?.parentSide ?? null,
        violations: contexts.get(Number(warRow.id))?.violations ?? { A: [], B: [] }
      };
    })
  );
}

export {
  ensureWarMandateCanBeProposed,
  findActiveUnWarMandate,
  listActiveUnWarMandates,
  listUnMandateWarOptions,
  revokeSupersededWarMandates
};
