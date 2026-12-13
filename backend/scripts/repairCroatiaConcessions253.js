#!/usr/bin/env node
// Vraca preuranjene ustupke SFRJ Hrvatskoj u partiji 253 (REQ-SW-741, Issue #61).
// KF je 1970. i 1972. prihvatila zahtjeve "radi opstanka KF" iako je Hrvatska trazila samo autonomiju.
// Radi samo ako su zahtjevi #479 i #487 i stanje clanice (32%, vojska dozvoljena, limit 5000) tacno kao nakon ustupaka.
// Mijenja samo doprinos i pravo na vojsku te clanice i biljezi ponistenje u ta dva zahtjeva;
// stav, odnosi, novac i vojska (jedinice, oruzje) ostaju. Ugasi igru prije upisa.
// Bez --apply samo ispisuje plan; --apply pravi kopiju baze i upisuje u jednoj transakciji. Ponovni poziv ne radi nista.
// Pokretanje: node backend/scripts/repairCroatiaConcessions253.js [--apply]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { all, run } from '../src/config/databaseConnection.js';
import { withTransaction } from '../src/repositories/simulationWarWriteHelpers.js';
import { backupDatabase } from './liveCities/backupDatabase.js';

const TARGET = Object.freeze({ simulationId: 253, confederationId: 1155, memberId: 1157, demandIds: [479, 487] });
const EXPECTED_NOW = Object.freeze({ contribution_percent: 32, army_allowed: 1, army_limit: 5000 });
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

async function loadDemands() {
  return all(
    `SELECT id, resolved_turn, result_note FROM simulation_pending_decisions
      WHERE simulation_id = ? AND state_id = ? AND kind = 'confederation_rights_demand' AND status = 'confirmed'
        AND json_extract(payload_json, '$.memberId') = ? AND id IN (${TARGET.demandIds.map(() => '?').join(',')})
      ORDER BY id;`,
    [TARGET.simulationId, TARGET.confederationId, TARGET.memberId, ...TARGET.demandIds]
  );
}

// Vraca { skip } kada nema posla, { member, changes, concessions } za upis; baca gresku kada stanje nije tacno ocekivano.
async function planRepair() {
  const member = await loadMember();
  if (!member) throw new Error('Hrvatska vise nije clanica SFRJ u partiji 253; nista nije mijenjano.');
  const concessions = await loadDemands();
  if (concessions.length === TARGET.demandIds.length && concessions.every((row) => String(row.result_note ?? '').includes(MARK))) {
    return { skip: 'Popravka je vec primijenjena.' };
  }
  if (concessions.length !== TARGET.demandIds.length || concessions.some((row) => !/opstanak KF/.test(row.result_note ?? ''))) {
    throw new Error(`Zahtjevi #${TARGET.demandIds.join(' i #')} nisu prihvaceni "radi opstanka KF" kako se ocekuje; nista nije mijenjano.`);
  }
  const differs = Object.entries(EXPECTED_NOW).filter(([key, value]) => Number(member[key]) !== value);
  if (differs.length) {
    const found = differs.map(([key]) => `${key}=${member[key]}`).join(', ');
    throw new Error(`Stanje clanice nije ono koje su ostavili ustupci (${found}); nista nije mijenjano, provjeri rucno.`);
  }
  const changes = Object.entries(BEFORE_CONCESSIONS)
    .filter(([key, value]) => member[key] !== value)
    .map(([key, value]) => ({ key, from: member[key], to: value }));
  return { member, changes, concessions };
}

// Stanje se provjerava ponovo unutar transakcije; ako se bilo sta razlikuje, nista se ne upisuje.
async function applyRepair() {
  await withTransaction(async () => {
    const plan = await planRepair();
    if (plan.skip) return;
    await run(
      `UPDATE simulation_confederation_members SET contribution_percent = ?, army_allowed = ?, army_limit = ?
        WHERE simulation_id = ? AND confederation_state_id = ? AND member_state_id = ?;`,
      [...Object.values(BEFORE_CONCESSIONS), TARGET.simulationId, TARGET.confederationId, TARGET.memberId]
    );
    for (const row of plan.concessions) {
      await run("UPDATE simulation_pending_decisions SET result_note = result_note || ? WHERE id = ?;", [` | ${MARK}.`, row.id]);
    }
  });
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
  if (process.argv.includes('--apply')) {
    console.log(`Kopija baze: ${await backupDatabase('croatia-concessions-253')}`);
    await applyRepair();
    console.log('Upisano.');
  }
  else console.log('\nSamo plan; za upis ugasi igru i dodaj --apply.');
}

export { planRepair, applyRepair };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
