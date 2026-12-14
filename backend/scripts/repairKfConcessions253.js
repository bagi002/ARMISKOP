#!/usr/bin/env node
// Ispravlja ustupke SFRJ iz poteza 88/89 u partiji 253 po pravilima REQ-SW-744 (Issue #83).
// Hrvatska je zahtjevom #539 "radi opstanka KF" dobila doprinos 53% i vojsku do 5.000 vojnika (JNA ~10.500);
// po novom pravilu dobija postepen korak: doprinos 90% i vojsku do 400 vojnika.
// Srbija je zahtjevom #542 (88% -> 75%, 500 vojnika) odbijena bez ikakvog ustupka; kao jaka clanica
// po novom pravilu dobija budzetski ustupak: doprinos 85%, bez vojske.
// Mijenja samo doprinos i pravo na vojsku te dvije clanice i biljezi ispravku u napomeni zahtjeva;
// stav, odnosi, novac i jedinice ostaju. Ugasi igru prije upisa.
// Bez --apply samo ispisuje plan; --apply pravi kopiju baze i upisuje u jednoj transakciji. Ponovni poziv ne radi nista.
// Pokretanje: node backend/scripts/repairKfConcessions253.js [--apply]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { all, run } from '../src/config/databaseConnection.js';
import { withTransaction } from '../src/repositories/simulationWarWriteHelpers.js';
import { backupDatabase } from './liveCities/backupDatabase.js';

const SIMULATION_ID = 253;
const CONFEDERATION_ID = 1155;
const MARK = 'Ispravljeno po REQ-SW-744';
const TARGETS = Object.freeze([
  {
    memberId: 1157,
    demandId: 539,
    demandStatus: 'confirmed',
    expectedNow: { contribution_percent: 53, army_allowed: 1, army_limit: 5000 },
    next: { contribution_percent: 90, army_allowed: 1, army_limit: 400 }
  },
  {
    memberId: 1159,
    demandId: 542,
    demandStatus: 'rejected',
    expectedNow: { contribution_percent: 88, army_allowed: 0, army_limit: null },
    next: { contribution_percent: 85, army_allowed: 0, army_limit: null }
  }
]);

async function loadMember(memberId) {
  const [member] = await all(
    `SELECT m.contribution_percent, m.army_allowed, m.army_limit, s.name
       FROM simulation_confederation_members m INNER JOIN simulation_states s ON s.id = m.member_state_id
      WHERE m.simulation_id = ? AND m.confederation_state_id = ? AND m.member_state_id = ?;`,
    [SIMULATION_ID, CONFEDERATION_ID, memberId]
  );
  return member ?? null;
}

async function loadDemand(target) {
  const [row] = await all(
    `SELECT id, status, result_note FROM simulation_pending_decisions
      WHERE id = ? AND simulation_id = ? AND state_id = ? AND kind = 'confederation_rights_demand'
        AND json_extract(payload_json, '$.memberId') = ?;`,
    [target.demandId, SIMULATION_ID, CONFEDERATION_ID, target.memberId]
  );
  return row ?? null;
}

function sameValue(left, right) {
  if (left === null || right === null) return left === right;
  return Number(left) === Number(right);
}

// Vraca { skip } kada je sve vec ispravljeno, inace plan; baca gresku kada stanje nije tacno ocekivano.
async function planRepair() {
  const items = [];
  for (const target of TARGETS) {
    const [member, demand] = await Promise.all([loadMember(target.memberId), loadDemand(target)]);
    if (!member) throw new Error(`Clanica ${target.memberId} vise nije u SFRJ u partiji ${SIMULATION_ID}; nista nije mijenjano.`);
    if (!demand || demand.status !== target.demandStatus) {
      throw new Error(`Zahtjev #${target.demandId} nije u ocekivanom stanju (${target.demandStatus}); nista nije mijenjano.`);
    }
    if (String(demand.result_note ?? '').includes(MARK)) continue;
    const differs = Object.entries(target.expectedNow).filter(([key, value]) => !sameValue(member[key], value));
    if (differs.length) {
      const found = differs.map(([key]) => `${key}=${member[key]}`).join(', ');
      throw new Error(`${member.name}: stanje nije ono iz poteza 88/89 (${found}); nista nije mijenjano, provjeri rucno.`);
    }
    const changes = Object.entries(target.next)
      .filter(([key, value]) => !sameValue(member[key], value))
      .map(([key, value]) => ({ key, from: member[key], to: value }));
    items.push({ target, member, changes });
  }
  return items.length ? { items } : { skip: 'Ispravka je vec primijenjena.' };
}

// Stanje se provjerava ponovo unutar transakcije; ako se bilo sta razlikuje, nista se ne upisuje.
async function applyRepair() {
  await withTransaction(async () => {
    const plan = await planRepair();
    if (plan.skip) return;
    for (const { target } of plan.items) {
      const { contribution_percent: contribution, army_allowed: armyAllowed, army_limit: armyLimit } = target.next;
      await run(
        `UPDATE simulation_confederation_members SET contribution_percent = ?, army_allowed = ?, army_limit = ?
          WHERE simulation_id = ? AND confederation_state_id = ? AND member_state_id = ?;`,
        [contribution, armyAllowed, armyLimit, SIMULATION_ID, CONFEDERATION_ID, target.memberId]
      );
      const limit = armyAllowed ? `vojska do ${armyLimit}` : 'bez vojske';
      await run(
        'UPDATE simulation_pending_decisions SET result_note = result_note || ? WHERE id = ?;',
        [` | ${MARK}: doprinos ${contribution}%, ${limit}.`, target.demandId]
      );
    }
  });
}

async function main() {
  const plan = await planRepair();
  if (plan.skip) {
    console.log(plan.skip);
    return;
  }
  for (const { target, member, changes } of plan.items) {
    console.log(`Partija ${SIMULATION_ID}, ${member.name} (${target.memberId}), zahtjev #${target.demandId}:`);
    changes.forEach(({ key, from, to }) => console.log(`  ${key}: ${from} -> ${to}`));
  }
  if (process.argv.includes('--apply')) {
    console.log(`Kopija baze: ${await backupDatabase('kf-concessions-253')}`);
    await applyRepair();
    console.log('Upisano.');
  }
  else console.log('\nSamo plan; za upis ugasi igru i dodaj --apply.');
}

export { applyRepair, planRepair };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
