import path from 'path';
import { fileURLToPath } from 'url';
import { all, run } from '../src/config/database.js';
import { backupDatabase } from './liveCities/backupDatabase.js';
import { withTransaction } from '../src/repositories/simulationWarWriteHelpers.js';
import { endTreaty } from '../src/repositories/diplomacy/treatyRepository.js';
import { saveBudgetShares } from '../src/repositories/simulationStateBudgetPotRepository.js';
import { respondIndependenceWithWar } from '../src/services/confederation/independenceRespondService.js';
import { applyExileBudgetTurn } from '../src/services/exile/exileBudgetService.js';

// Popravka partije BALKANIKA (253), Issue #112 i #113: SFRJ je na otcjepljenje Hrvatske greskom odgovorila mirom,
// a Republika Srpska Krajina je novac dijelila skolama i fabrikama koje nema.
// Mirni odgovor se zamjenjuje ratom (pravo prolaza prestaje), a novac Krajine ide Vojsci i Infrastrukturi.
// Jedinice koje su vec presle Hrvatskoj ostaju njene (zaplijenjene kasarne).
// Bez --apply samo ispisuje plan; --apply pravi kopiju baze. Ponovni poziv ne radi nista.
// Pokretanje (igra mora biti ugasena): node backend/scripts/repairCroatiaWar253.js [--apply]
const SIMULATION_ID = 253;
const CONFEDERATION_ID = 1155;
const REPUBLIC_ID = 1157;
const EXILE_ID = 1182;
const EXILE_SHARES = Object.freeze({ military: 75, education: 0, industry: 0, infrastructure: 25, foreign: 0 });
const MARK = 'Ispravka #112';

async function planRepair() {
  const [crisis] = await all(
    `SELECT * FROM simulation_independence_crises
      WHERE simulation_id = ? AND confederation_state_id = ? AND republic_state_id = ? ORDER BY id DESC LIMIT 1;`,
    [SIMULATION_ID, CONFEDERATION_ID, REPUBLIC_ID]
  );
  if (!crisis) throw new Error('Kriza nezavisnosti Hrvatske nije pronadjena; nista nije mijenjano.');
  if (crisis.status === 'war') return { skip: 'Ispravka je vec primijenjena.' };
  if (crisis.status !== 'peaceful') throw new Error(`Kriza je u stanju ${crisis.status}; nista nije mijenjano.`);
  const treaties = (await all(
    `SELECT id, terms_json FROM simulation_treaties
      WHERE simulation_id = ? AND kind = 'passage' AND status = 'active' AND state_a_id = ? AND state_b_id = ?;`,
    [SIMULATION_ID, CONFEDERATION_ID, REPUBLIC_ID]
  )).filter((row) => Number(JSON.parse(row.terms_json || '{}').crisisId) === Number(crisis.id));
  const [exile] = await all('SELECT id FROM simulation_states WHERE id = ? AND simulation_id = ?;', [EXILE_ID, SIMULATION_ID]);
  if (!exile) throw new Error('Republika Srpska Krajina nije pronadjena; nista nije mijenjano.');
  return { crisis, treaties };
}

async function applyRepair() {
  const result = await withTransaction(async () => {
    const plan = await planRepair();
    if (plan.skip) return null;
    const [{ turn_number: turn }] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [SIMULATION_ID]);
    for (const treaty of plan.treaties) await endTreaty(treaty.id, 'cancelled', turn, 'war');
    await run(
      `UPDATE simulation_independence_crises
          SET status = 'awaiting_response', passage_turns = NULL, split_percent = NULL, response_turn = NULL WHERE id = ?;`,
      [plan.crisis.id]
    );
    const war = await respondIndependenceWithWar(SIMULATION_ID, plan.crisis.id);
    if (plan.crisis.pending_decision_id) {
      await run("UPDATE simulation_pending_decisions SET result_note = COALESCE(result_note, '') || ? WHERE id = ?;", [
        ` | ${MARK}: SFRJ je objavila rat.`, plan.crisis.pending_decision_id
      ]);
    }
    await saveBudgetShares(EXILE_ID, EXILE_SHARES);
    return war;
  });
  return result ? { ...result, exile: await applyExileBudgetTurn(SIMULATION_ID) } : null;
}

async function main() {
  const plan = await planRepair();
  if (plan.skip) {
    console.log(plan.skip);
    return;
  }
  console.log(`Partija ${SIMULATION_ID}: kriza #${plan.crisis.id} mir -> rat; prestaje prolaz: ${plan.treaties.map((row) => `#${row.id}`).join(', ') || 'nema'}.`);
  console.log(`Krajina: udjeli kasa ${JSON.stringify(EXILE_SHARES)}, novac iz skola i industrije ide Vojsci i Infrastrukturi.`);
  if (!process.argv.includes('--apply')) {
    console.log('\nSamo plan; za upis ugasi igru i dodaj --apply.');
    return;
  }
  console.log(`Kopija baze: ${await backupDatabase('croatia-war-253')}`);
  console.log(`Upisano: ${JSON.stringify(await applyRepair())}`);
}

export { applyRepair, planRepair };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
