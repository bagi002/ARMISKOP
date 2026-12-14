import { all, run } from '../src/config/databaseConnection.js';
import { ensureIndependenceSchema } from '../src/config/schemas/independenceSchema.js';
import { createMapDomain } from '../src/models/simulationMapModel.js';
import { adjustRelation } from '../src/repositories/diplomacy/relationRepository.js';
import { findSimulationMap, saveMapOwnership } from '../src/repositories/simulationMapRepository.js';
import { syncSimulationCities } from '../src/repositories/simulationCitySeedRepository.js';
import { generateChronicleEdition } from '../src/services/chronicle/simulationChronicleService.js';
import { backupDatabase } from './liveCities/backupDatabase.js';

const SIMULATION = 253;
const WAR = 28;
const AGREEMENT = 16;
const OFFER = 574;
const TURN = 110;

async function planRepair() {
  const [war] = await all('SELECT status, end_turn_number, completion_reason FROM simulation_wars WHERE simulation_id = ? AND id = ?;', [SIMULATION, WAR]);
  const [agreement] = await all(
    'SELECT ended_war, territorial_principle FROM simulation_war_peace_agreements WHERE simulation_id = ? AND war_id = ? AND id = ?;',
    [SIMULATION, WAR, AGREEMENT]
  );
  const [offer] = await all(
    "SELECT status, result_note FROM simulation_pending_decisions WHERE simulation_id = ? AND id = ? AND json_extract(payload_json, '$.warId') = ?;",
    [SIMULATION, OFFER, WAR]
  );
  if (!agreement && offer?.result_note?.includes('Ispravka #121')) return null;
  const [simulation] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [SIMULATION]);
  const [clause] = await all('SELECT id FROM simulation_war_peace_clauses WHERE agreement_id = ? LIMIT 1;', [AGREEMENT]);
  if (simulation?.turn_number !== TURN || war?.end_turn_number !== TURN || war?.completion_reason !== 'peace'
    || !agreement?.ended_war || agreement.territorial_principle !== 'uti_possidetis' || clause || offer?.status !== 'confirmed') {
    throw new Error('Stanje partije ne odgovara sporazumu #16 na potezu 110.');
  }
  const zones = await all(
    'SELECT * FROM simulation_war_peace_zone_settlements WHERE simulation_id = ? AND war_id = ? AND agreement_id = ?;',
    [SIMULATION, WAR, AGREEMENT]
  );
  const map = await findSimulationMap(SIMULATION);
  if (!map) throw new Error('Mapa partije nije pronadjena.');
  const { localByCell } = createMapDomain(map);
  const annexations = zones.filter((zone) => zone.decision === 'annex');
  if (annexations.reduce((sum, zone) => sum + zone.cell_count, 0) !== 161) {
    throw new Error('Ocekivana je 161 anektirana celija iz sporazuma #16.');
  }
  for (const zone of annexations) {
    const cells = JSON.parse(zone.map_cells);
    if (cells.length !== zone.cell_count) throw new Error('Spisak celija iz sporazuma nije potpun.');
    for (const cell of cells) {
      const local = localByCell.get(cell);
      if (map.holders[local] !== zone.holder_state_id || map.officials[local] !== zone.holder_state_id) {
        throw new Error(`Celija ${cell} je promijenjena nakon sporazuma #16.`);
      }
      map.officials[local] = zone.official_state_id;
    }
  }
  return { map, annexations };
}

async function hasStaleChronicle() {
  const [event] = await all(
    "SELECT id FROM simulation_chronicle_events WHERE simulation_id = ? AND turn_number = ? AND event_key = 'peace:16';",
    [SIMULATION, TURN]
  );
  return Boolean(event);
}

async function refreshChronicle() {
  if (!await hasStaleChronicle()) return false;
  const [simulation] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [SIMULATION]);
  if (simulation?.turn_number !== TURN) throw new Error('Za obnovu izdanja partija mora biti na potezu 110.');
  await run(
    `DELETE FROM simulation_chronicle_events WHERE simulation_id = ? AND turn_number = ?
      AND event_key IN ('peace:16', 'war_report:28:110', 'city_liberated:1155:1155:110');`,
    [SIMULATION, TURN]
  );
  await run('DELETE FROM simulation_chronicle_editions WHERE simulation_id = ? AND turn_number = ?;', [SIMULATION, TURN]);
  await ensureIndependenceSchema(run, all);
  await generateChronicleEdition(SIMULATION);
  return true;
}

async function repair() {
  await run('BEGIN IMMEDIATE;');
  try {
    const plan = await planRepair();
    if (plan) {
      const participants = await run(
        `UPDATE simulation_war_participants SET status = 'active', exited_turn_number = NULL,
          exited_year = NULL, exited_month = NULL, exit_reason = NULL, peace_agreement_id = NULL
          WHERE simulation_id = ? AND war_id = ? AND status = 'exited' AND exited_turn_number = ?
          AND (peace_agreement_id = ? OR (state_id = 1157 AND exit_reason = 'war_completed'));`,
        [SIMULATION, WAR, TURN, AGREEMENT]
      );
      if (participants.changes !== 4) throw new Error('Ocekivana su cetiri ucesnika iz zavrsnog sporazuma.');
      await run(
        `UPDATE simulation_wars SET status = 'active', completion_reason = NULL,
          end_turn_number = NULL, end_year = NULL, end_month = NULL, version = version + 1
          WHERE id = ? AND simulation_id = ?;`, [WAR, SIMULATION]
      );
      const events = await all(
        "SELECT id, state_a_id, state_b_id, relation_delta FROM simulation_relation_events WHERE simulation_id = ? AND ref_key LIKE 'peace:16:%';",
        [SIMULATION]
      );
      for (const event of events) {
        await adjustRelation(SIMULATION, event.state_a_id, event.state_b_id, -event.relation_delta, TURN);
        await run('DELETE FROM simulation_relation_events WHERE id = ?;', [event.id]);
      }
      await run('DELETE FROM simulation_war_peace_agreements WHERE id = ? AND simulation_id = ?;', [AGREEMENT, SIMULATION]);
      await run("UPDATE simulation_pending_decisions SET result_note = result_note || ' Ispravka #121: sporazum je ponisten.' WHERE id = ?;", [OFFER]);
      await saveMapOwnership(plan.map);
      await syncSimulationCities(SIMULATION);
    }
    const chronicle = await refreshChronicle();
    await run('COMMIT;');
    return { war: Boolean(plan), chronicle };
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

async function main() {
  await run('PRAGMA foreign_keys = ON;');
  await run('PRAGMA busy_timeout = 5000;');
  const plan = await planRepair();
  const chronicle = await hasStaleChronicle();
  if (!plan && !chronicle) {
    console.log('Ispravka #121 je vec primijenjena.');
    return;
  }
  if (plan) console.log('Simulacija 253, rat 28. Ponistava se sporazum 16 i 161 celija ponovo dobija status okupacije.');
  if (chronicle) console.log('Obnavlja se izdanje Hronike za potez 110.');
  if (!process.argv.includes('--apply')) return;
  console.log(`Kopija baze: ${await backupDatabase('secession-peace-253')}`);
  const result = await repair();
  if (result.chronicle) console.log('Izdanje Hronike je osvjezeno.');
  if (result.war) console.log('Rat je ponovo aktivan. Raniji sporazum 15 i zavrsene bitke ostaju u istoriji.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
