#!/usr/bin/env node
// Vraca preuranjene ustupke SFRJ Hrvatskoj u partiji 253 (REQ-SW-741, Issue #61).
// KF je 1970. i 1972. prihvatila zahtjeve "radi opstanka KF" iako je Hrvatska trazila samo autonomiju.
// Mijenja samo doprinos i pravo na vojsku te clanice i biljezi ponistenje u ta dva zahtjeva;
// stav, odnosi, novac i vojska (jedinice, oruzje) ostaju. Ugasi igru prije upisa.
// Bez --apply samo ispisuje plan; --apply pravi kopiju baze i upisuje u jednoj transakciji. Ponovni poziv ne radi nista.
// Pokretanje: node backend/scripts/repairCroatiaConcessions253.js [--apply]
import { all, run } from '../src/config/databaseConnection.js';
import { withTransaction } from '../src/repositories/simulationWarWriteHelpers.js';
import { backupDatabase } from './liveCities/backupDatabase.js';

const TARGET = Object.freeze({ simulationId: 253, confederationId: 1155, memberId: 1157, lastTurn: 51 });
const BEFORE_CONCESSIONS = Object.freeze({ contribution_percent: 95, army_allowed: 0, army_limit: null });
const MARK = 'Ponisteno (REQ-SW-741)';

async function loadMember() {
  const [member] = await all(
    `SELECT m.contribution_percent, m.army_allowed, m.army_limit, s.name
       FROM simulation_confederation_members m INNER JOIN simulation_states s ON s.id = m.member_state_id
      WHERE m.simulation_id = ? AND m.confederation_state_id = ? AND m.member_state_id = ?;`,
    [TARGET.simulationId, TARGET.confederationId, TARGET.memberId]
  );
  return member ?? null;
}

async function loadConcessions() {
  return all(
    `SELECT id, resolved_turn, result_note FROM simulation_pending_decisions
      WHERE simulation_id = ? AND state_id = ? AND kind = 'confederation_rights_demand' AND status = 'confirmed'
        AND json_extract(payload_json, '$.memberId') = ? AND resolved_turn <= ? AND result_note LIKE '%opstanak KF%'
      ORDER BY id;`,
    [TARGET.simulationId, TARGET.confederationId, TARGET.memberId, TARGET.lastTurn]
  );
}

// Vraca { skip } kada nema posla, { changes, concessions } za upis; baca gresku kada stanje nije ocekivano.
async function planRepair() {
  const member = await loadMember();
  if (!member) throw new Error('Hrvatska vise nije clanica SFRJ u partiji 253; nista nije mijenjano.');
  const concessions = await loadConcessions();
  if (concessions.some((row) => row.result_note.includes(MARK))) return { skip: 'Popravka je vec primijenjena.' };
  if (!concessions.length) throw new Error('Nema prihvacenih zahtjeva Hrvatske "radi opstanka KF"; nista nije mijenjano.');
  const granted = Number(/doprinos (\d+)%/.exec(concessions.at(-1).result_note)?.[1]);
  if (Number(member.contribution_percent) !== granted || Number(member.army_allowed) !== 1) {
    throw new Error(`Stanje clanice (doprinos ${member.contribution_percent}%) nije ono koje je ostavio zadnji ustupak (${granted}%): provjeri rucno.`);
  }
  const changes = Object.entries(BEFORE_CONCESSIONS)
    .filter(([key, value]) => member[key] !== value)
    .map(([key, value]) => ({ key, from: member[key], to: value }));
  return { member, changes, concessions };
}

async function applyRepair(plan) {
  console.log(`Kopija baze: ${await backupDatabase('croatia-concessions-253')}`);
  await withTransaction(async () => {
    await run(
      `UPDATE simulation_confederation_members SET contribution_percent = ?, army_allowed = ?, army_limit = ?
        WHERE simulation_id = ? AND confederation_state_id = ? AND member_state_id = ?;`,
      [...Object.values(BEFORE_CONCESSIONS), TARGET.simulationId, TARGET.confederationId, TARGET.memberId]
    );
    for (const row of plan.concessions) {
      await run("UPDATE simulation_pending_decisions SET result_note = result_note || ? WHERE id = ?;", [` | ${MARK}.`, row.id]);
    }
  });
  console.log('Upisano.');
}

async function main() {
  const plan = await planRepair();
  if (plan.skip) {
    console.log(plan.skip);
    return;
  }
  console.log(`Partija ${TARGET.simulationId}, ${plan.member.name} (${TARGET.memberId}):`);
  plan.changes.forEach(({ key, from, to }) => console.log(`  ${key}: ${from} -> ${to}`));
  plan.concessions.forEach((row) => console.log(`  zahtjev #${row.id} (potez ${row.resolved_turn}): dodaje napomenu "${MARK}"`));
  if (process.argv.includes('--apply')) await applyRepair(plan);
  else console.log('\nSamo plan; za upis ugasi igru i dodaj --apply.');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
