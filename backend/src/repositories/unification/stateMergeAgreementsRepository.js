import { all, run } from '../../config/database.js';
import { areStatesAtWar } from '../diplomacy/diplomacyAccessRepository.js';
import { endTreaty, findActiveTreaty, listActiveTreaties } from '../diplomacy/treatyRepository.js';

// Dugovi, ugovori i sporazumi prelaze na domacina; medjusobni se gase (REQ-SW-643).
async function mergeDebts(simulationId, hostId, absorbedId) {
  await run(
    `UPDATE simulation_state_budget_transfers SET status = 'completed', remaining_amount = 0
     WHERE simulation_id = ? AND status = 'active'
       AND ((from_state_id = ? AND to_state_id = ?) OR (from_state_id = ? AND to_state_id = ?));`,
    [simulationId, hostId, absorbedId, absorbedId, hostId]
  );
  await run(
    `UPDATE simulation_war_peace_reparations SET status = 'completed', remaining_amount = 0
     WHERE simulation_id = ? AND status = 'active'
       AND ((debtor_state_id = ? AND creditor_state_id = ?) OR (debtor_state_id = ? AND creditor_state_id = ?));`,
    [simulationId, hostId, absorbedId, absorbedId, hostId]
  );
  for (const [table, column] of [
    ['simulation_state_budget_transfers', 'from_state_id'], ['simulation_state_budget_transfers', 'to_state_id'],
    ['simulation_war_peace_reparations', 'debtor_state_id'], ['simulation_war_peace_reparations', 'creditor_state_id']
  ]) {
    await run(`UPDATE ${table} SET ${column} = ? WHERE simulation_id = ? AND status = 'active' AND ${column} = ?;`, [hostId, simulationId, absorbedId]);
  }
  await run(
    "UPDATE simulation_un_imf_loans SET to_state_id = ? WHERE simulation_id = ? AND to_state_id = ? AND status IN ('proposed', 'active');",
    [hostId, simulationId, absorbedId]
  );
  await run(
    "UPDATE simulation_un_imf_loans SET proposer_state_id = ? WHERE simulation_id = ? AND proposer_state_id = ? AND status = 'proposed';",
    [hostId, simulationId, absorbedId]
  );
}

async function mergeObligations(simulationId, hostId, absorbedId, turn, obligationId = null) {
  const rows = await all(
    `SELECT id, first_state_id, second_state_id FROM simulation_peace_obligations
     WHERE simulation_id = ? AND until_turn_number >= ? AND (first_state_id = ? OR second_state_id = ?)
       AND (? IS NULL OR id = ?);`,
    [simulationId, turn, absorbedId, absorbedId, obligationId, obligationId]
  );
  for (const row of rows) {
    const move = (id) => (Number(id) === absorbedId ? hostId : id);
    const first = move(row.first_state_id);
    const second = move(row.second_state_id);
    if (first !== null && second !== null && Number(first) === Number(second)) {
      await run('UPDATE simulation_peace_obligations SET until_turn_number = ? WHERE id = ?;', [turn - 1, row.id]);
    } else {
      await run('UPDATE simulation_peace_obligations SET first_state_id = ?, second_state_id = ? WHERE id = ?;', [first, second, row.id]);
    }
  }
}

// Nabavka: otvoreni pregovori, tenderi i neispunjeni ugovori; zavrseni ostaju istorija.
async function mergeProcurement(simulationId, hostId, absorbedId) {
  for (const [table, open] of [
    ['simulation_procurement_contracts', "status NOT IN ('completed', 'cancelled')"],
    ['simulation_procurement_negotiations', "status NOT IN ('signed', 'rejected', 'expired', 'withdrawn', 'cancelled')"],
    ['simulation_procurement_tenders', "status NOT IN ('awarded', 'cancelled', 'expired')"]
  ]) {
    await run(`UPDATE ${table} SET state_id = ? WHERE simulation_id = ? AND state_id = ? AND ${open};`, [hostId, simulationId, absorbedId]);
  }
}

// Sporazum prelazi osim ako je medjusobni, duplikat ili je sa protivnikom domacina u ratu.
async function mergeTreaties(simulationId, hostId, absorbedId, turn, treatyId = null) {
  for (const treaty of await listActiveTreaties(simulationId)) {
    if (treatyId !== null && treaty.id !== treatyId) continue;
    if (treaty.stateAId !== absorbedId && treaty.stateBId !== absorbedId) continue;
    const otherId = treaty.stateAId === absorbedId ? treaty.stateBId : treaty.stateAId;
    if (otherId === hostId || (await findActiveTreaty(simulationId, treaty.kind, hostId, otherId))
      || (await areStatesAtWar(simulationId, hostId, otherId))) {
      await endTreaty(treaty.id, 'cancelled', turn, 'unification');
      continue;
    }
    const move = (id) => (id === absorbedId ? hostId : id);
    const [row] = await all('SELECT parties_json FROM simulation_treaties WHERE id = ?;', [treaty.id]);
    await run(
      'UPDATE simulation_treaties SET state_a_id = ?, state_b_id = ?, grantee_state_id = ?, parties_json = ? WHERE id = ?;',
      [move(treaty.stateAId), move(treaty.stateBId), move(treaty.granteeStateId ?? null),
        JSON.stringify([...new Set(JSON.parse(row.parties_json).map(Number).map(move))]), treaty.id]
    );
  }
}

async function mergeStateAgreements(simulationId, { host, absorbed, turn }) {
  await mergeDebts(simulationId, host.id, absorbed.id);
  await mergeObligations(simulationId, host.id, absorbed.id, turn);
  await mergeProcurement(simulationId, host.id, absorbed.id);
  await mergeTreaties(simulationId, host.id, absorbed.id, turn);
  await run(
    `UPDATE simulation_treaty_offers SET status = 'withdrawn', resolved_turn = ?, result_note = 'Država se ujedinila'
     WHERE simulation_id = ? AND status = 'pending' AND (from_state_id = ? OR to_state_id = ?);`,
    [turn, simulationId, absorbed.id, absorbed.id]
  );
  await run(
    'DELETE FROM simulation_relations WHERE simulation_id = ? AND (state_a_id = ? OR state_b_id = ?);',
    [simulationId, absorbed.id, absorbed.id]
  );
}

export { mergeObligations, mergeStateAgreements, mergeTreaties };
