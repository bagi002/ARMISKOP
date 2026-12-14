import { all, run } from '../src/config/databaseConnection.js';
import { findIndependenceCrisis } from '../src/repositories/confederation/independenceCrisisRepository.js';
import { hasReintegratedThisTurn, restoreMembership } from '../src/repositories/confederation/secessionSettlementRepository.js';
import { findConfederationMembership } from '../src/repositories/cabinet/cabinetLookupRepository.js';
import { adjustRelation, setRelationValue } from '../src/repositories/diplomacy/relationRepository.js';
import { backupDatabase } from './liveCities/backupDatabase.js';
import { rebuildStoredEdition } from './liveCities/rebuildStoredEdition.js';

const SIM = 253;
const TURN = 111;
const WAR = 31;
const CRISIS = 11;
const CROATIA = 1157;
const FEDERATION = 1155;

async function loadRepair() {
  const [simulation] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [SIM]);
  const [war] = await all('SELECT status, start_turn_number FROM simulation_wars WHERE simulation_id = ? AND id = ?;', [SIM, WAR]);
  const crisis = await findIndependenceCrisis(SIM, CRISIS);
  const membership = await findConfederationMembership(SIM, CROATIA);
  if (!war && !crisis && membership?.confederationId === FEDERATION) return null;
  const [battle] = await all('SELECT id FROM simulation_battles WHERE war_id = ? LIMIT 1;', [WAR]);
  if (simulation?.turn_number !== TURN || war?.status !== 'active' || war.start_turn_number !== TURN || battle
    || crisis?.warId !== WAR || crisis.declaredTurn !== TURN || crisis.republicStateId !== CROATIA
    || crisis.confederationStateId !== FEDERATION || membership || !await hasReintegratedThisTurn(SIM, FEDERATION, CROATIA, TURN)) {
    throw new Error('Stanje partije ne odgovara ponovnom otcjepljenju na potezu 111.');
  }
  return crisis;
}

async function repair(crisis) {
  await restoreMembership(crisis);
  const events = await all(
    "SELECT * FROM simulation_relation_events WHERE simulation_id = ? AND turn_number = ? AND ref_key LIKE 'war:31:%';",
    [SIM, TURN]
  );
  if (events.length !== 3) throw new Error('Očekivana su tri diplomatska događaja rata 31.');
  for (const event of events) {
    if ([event.state_a_id, event.state_b_id].includes(FEDERATION)) {
      // Zapis odluke 580 bilježi -72 prije nego što je objava rata spustila odnos na donju granicu.
      await setRelationValue(SIM, FEDERATION, CROATIA, -72, TURN);
    } else {
      await adjustRelation(SIM, event.state_a_id, event.state_b_id, -event.relation_delta, TURN);
    }
    await run('DELETE FROM simulation_relation_events WHERE id = ?;', [event.id]);
  }
  await run('DELETE FROM simulation_independence_crises WHERE id = ? AND simulation_id = ?;', [CRISIS, SIM]);
  await run('DELETE FROM simulation_wars WHERE id = ? AND simulation_id = ?;', [WAR, SIM]);
  await run(
    `UPDATE simulation_pending_decisions
      SET status = 'rejected', result_note = COALESCE(result_note || ' ', '') || 'Ispravka #129: poništeno ponovno otcjepljenje.'
      WHERE simulation_id = ? AND id IN (580, 581);`, [SIM]
  );
  if (!await rebuildStoredEdition(SIM, TURN, 'war_start:31', (snapshot) => {
    const members = snapshot.politics.confederations[FEDERATION];
    snapshot.politics.confederations[FEDERATION] = [...new Set([...members, CROATIA])].sort((a, b) => a - b);
    snapshot.world.activeWars -= 1;
  })) throw new Error('Nedostaje vijest o početku rata 31.');
}

async function main() {
  await run('PRAGMA foreign_keys = ON;');
  await run('PRAGMA busy_timeout = 5000;');
  if (!await loadRepair()) return console.log('Članstvo je već obnovljeno.');
  console.log('Vraća se članstvo Hrvatske i poništava ponovno otcjepljenje iz rata 31.');
  if (!process.argv.includes('--apply')) return;
  console.log(`Kopija baze: ${await backupDatabase('reintegracija-129-253')}`);
  await run('BEGIN IMMEDIATE;');
  try {
    const crisis = await loadRepair();
    if (crisis) await repair(crisis);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
