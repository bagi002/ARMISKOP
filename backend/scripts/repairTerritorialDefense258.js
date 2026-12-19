import { all, run } from '../src/config/databaseConnection.js';
import { deleteSimulationArmyRecord } from '../src/services/simulationArmyService.js';
import { backupDatabase } from './liveCities/backupDatabase.js';

// Issue #669: AI KF je u Balkanici (partija 258) pod Centralizmom 1946. dala AI republikama TO.
// Republike opet nemaju pravo na vojsku, prazne milicije nastale zbog dodjele se gase, a dogadjaj
// dodjele se brise da bi KF mogla dati TO kad politika to dozvoli (1963).
const simulationId = 258;
const confederationId = 1231;

async function listGranted() {
  return all(
    `SELECT m.member_state_id AS memberId, s.name, s.player_id AS playerId, m.army_allowed AS armyAllowed
       FROM simulation_confederation_members m
       JOIN simulation_states s ON s.id = m.member_state_id
       JOIN simulation_relation_events e ON e.simulation_id = m.simulation_id
        AND e.ref_key = 'kf-to-grant:' || m.confederation_state_id || ':' || m.member_state_id
      WHERE m.simulation_id = ? AND m.confederation_state_id = ?;`,
    [simulationId, confederationId]
  );
}

async function listEmptyArmies(memberId) {
  return all(
    `SELECT a.id, a.name, COALESCE(SUM(g.personnel), 0) AS personnel,
            (SELECT COUNT(*) FROM simulation_army_weapon_stacks w WHERE w.army_id = a.id) AS stacks
       FROM simulation_armies a
       LEFT JOIN simulation_army_groups g ON g.army_id = a.id
      WHERE a.simulation_id = ? AND a.state_id = ?
      GROUP BY a.id;`,
    [simulationId, memberId]
  );
}

async function main() {
  await run('PRAGMA foreign_keys = ON;');
  await run('PRAGMA busy_timeout = 5000;');
  const [simulation] = await all('SELECT name FROM simulations WHERE id = ?;', [simulationId]);
  if (simulation?.name !== 'Balkanika') throw new Error('Partija 258 nije Balkanika.');
  const members = (await listGranted()).filter((member) => member.playerId === null);
  if (!members.length) return console.log('Nema republika sa dodijeljenom TO.');
  const plan = [];
  for (const member of members) {
    const armies = await listEmptyArmies(member.memberId);
    const busy = armies.filter((army) => Number(army.personnel) > 0 || Number(army.stacks) > 0);
    if (busy.length) throw new Error(`${member.name}: vojska ima ljude ili naoruzanje (${busy.map((army) => army.name).join(', ')}).`);
    plan.push({ member, armies });
    console.log(`${member.name}: vojska zabranjena; gasi se ${armies.map((army) => army.name).join(', ') || 'nista'}.`);
  }
  if (!process.argv.includes('--apply')) return console.log('Suvi prolaz; pokreni sa --apply.');
  console.log(`Kopija baze: ${await backupDatabase('to-centralizam-669-258')}`);
  for (const { member, armies } of plan) {
    for (const army of armies) await deleteSimulationArmyRecord(simulationId, army.id);
    await run(
      `UPDATE simulation_confederation_members SET army_allowed = 0, army_limit = NULL, weapon_limits = NULL
        WHERE simulation_id = ? AND member_state_id = ?;`,
      [simulationId, member.memberId]
    );
    await run(
      'DELETE FROM simulation_relation_events WHERE simulation_id = ? AND ref_key = ?;',
      [simulationId, `kf-to-grant:${confederationId}:${member.memberId}`]
    );
  }
  console.log(`Popravljeno republika: ${plan.length}.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
