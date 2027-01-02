import { all, run } from '../../config/database.js';
import { withdrawConfederationOffers } from '../diplomacy/confederationOfferWithdrawal.js';
import { withTechnologyTransfer } from '../science/technologyOwnershipRepository.js';

// Upiti ministara finansija i spoljnih poslova (REQ-SW-427, REQ-SW-437, REQ-SW-441).
async function listUnMemberIds(simulationId) {
  const rows = await all('SELECT state_id FROM simulation_un_memberships WHERE simulation_id = ?;', [simulationId]);
  return new Set(rows.map((row) => Number(row.state_id)));
}

async function findProposedImfLoanId(simulationId, stateId) {
  const [row] = await all(
    "SELECT id FROM simulation_un_imf_loans WHERE simulation_id = ? AND to_state_id = ? AND status = 'proposed' ORDER BY id DESC LIMIT 1;",
    [simulationId, stateId]
  );
  return row ? Number(row.id) : null;
}

async function listConfederations(simulationId) {
  const rows = await all(
    'SELECT id, name FROM simulation_states WHERE simulation_id = ? AND is_confederation = 1 AND COALESCE(is_un_entity, 0) = 0 AND absorbed_into_state_id IS NULL ORDER BY id;',
    [simulationId]
  );
  return rows.map((row) => ({ id: Number(row.id), name: row.name }));
}

async function findConfederationMembership(simulationId, stateId) {
  const [row] = await all(
    `SELECT m.confederation_state_id, m.contribution_percent,
            m.power_focus, m.independence_stance, m.power_bias, m.independence_desire, s.name
       FROM simulation_confederation_members m
     INNER JOIN simulation_states s ON s.id = m.confederation_state_id
     WHERE m.simulation_id = ? AND m.member_state_id = ?;`,
    [simulationId, stateId]
  );
  if (!row) return null;
  const powerBias = Number(row.power_bias ?? 0);
  const independenceDesire = Number(row.independence_desire ?? 40);
  return {
    confederationId: Number(row.confederation_state_id),
    name: row.name,
    contributionPercent: Number(row.contribution_percent),
    powerBias,
    independenceDesire,
    powerFocus: row.power_focus || 'republic',
    independence: row.independence_stance || 'open',
    stance: {
      powerBias,
      independenceDesire,
      powerFocus: row.power_focus || 'republic',
      independence: row.independence_stance || 'open'
    }
  };
}

async function insertConfederationMember(simulationId, confederationId, memberId, contributionPercent) {
  // Ulazak: tehnologija člana ulazi u zajedničku (REQ-SW-1682).
  await withTechnologyTransfer(simulationId, () => run(
    `INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent)
     VALUES (?, ?, ?, ?);`,
    [simulationId, confederationId, memberId, contributionPercent]
  ));
  // Ponuda poslata prije prijema vise nema smisla (REQ-SW-1541).
  await withdrawConfederationOffers(run, { simulationId });
}

async function deleteConfederationMember(simulationId, memberId) {
  await run('DELETE FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;', [simulationId, memberId]);
}

async function updateConfederationContribution(simulationId, memberId, contributionPercent) {
  await run(
    'UPDATE simulation_confederation_members SET contribution_percent = ? WHERE simulation_id = ? AND member_state_id = ?;',
    [contributionPercent, simulationId, memberId]
  );
}

// Bitka clanice u ratu u kojem ucestvuje i njena KF. Rat koji clanica vodi bez KF (npr. protiv ustanika)
// ne sprecava proglasenje nezavisnosti (REQ-SW-786).
async function hasActiveBattle(simulationId, stateId) {
  const [row] = await all(
    `SELECT b.id FROM simulation_battles b
       JOIN simulation_confederation_members m ON m.simulation_id = b.simulation_id AND m.member_state_id = ?
       JOIN simulation_war_participants p ON p.war_id = b.war_id AND p.state_id = m.confederation_state_id AND p.status = 'active'
      WHERE b.simulation_id = ? AND b.status = 'active' AND ? IN (b.attacker_state_id, b.defender_state_id) LIMIT 1;`,
    [stateId, simulationId, stateId]
  );
  return Boolean(row);
}

async function findStateFlags(simulationId, stateId) {
  const [row] = await all('SELECT id, name, is_confederation FROM simulation_states WHERE simulation_id = ? AND id = ?;', [simulationId, stateId]);
  return row ? { id: Number(row.id), name: row.name, isConfederation: Number(row.is_confederation) === 1 } : null;
}

export {
  deleteConfederationMember,
  findConfederationMembership,
  findProposedImfLoanId,
  findStateFlags,
  hasActiveBattle,
  insertConfederationMember,
  listConfederations,
  listUnMemberIds,
  updateConfederationContribution
};
