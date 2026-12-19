import { isTerritorialDefensePulse, planTerritorialDefenseGrants } from '../../../../shared/confederation/territorialDefenseGrant.js';
import { all, run } from '../../config/database.js';
import { applyDiplomacyEvent } from '../../repositories/diplomacy/relationRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';

// AI KF dodjeljuje republici clanici bez prava na vojsku najmanju teritorijalnu odbranu (Issue #395, REQ-SW-915):
// januar svake godine, samo za AI republike u KF koju vodi AI. Najvise jednom po republici (ref_key dogadjaja odnosa).

async function listMembersWithoutArmy(simulationId) {
  return all(
    `SELECT m.confederation_state_id AS confederationId, m.member_state_id AS memberId, p.name AS memberName,
            m.contribution_percent AS contributionPercent
       FROM simulation_confederation_members m
       JOIN simulation_states p ON p.id = m.member_state_id AND p.absorbed_into_state_id IS NULL AND p.player_id IS NULL
       JOIN simulation_states k ON k.id = m.confederation_state_id AND k.absorbed_into_state_id IS NULL AND k.player_id IS NULL
      WHERE m.simulation_id = ? AND m.army_allowed = 0 AND m.contribution_percent < 100;`,
    [simulationId]
  );
}

async function applyGrant(simulationId, row, grant, turnNumber) {
  return withTransaction(async () => {
    const done = await applyDiplomacyEvent(simulationId, {
      kind: 'confederation_territorial_defense_grant',
      stateAId: row.confederationId,
      stateBId: row.memberId,
      relationDelta: 0,
      turn: turnNumber,
      note: `${row.memberName} dobija pravo na teritorijalnu odbranu (do ${grant.armyLimit} vojnika, lako naoruzanje).`,
      refKey: `kf-to-grant:${row.confederationId}:${row.memberId}`
    });
    if (!done) return false;
    await run(
      `UPDATE simulation_confederation_members
          SET army_allowed = 1, army_limit = ?, weapon_limits = ?
        WHERE simulation_id = ? AND member_state_id = ? AND army_allowed = 0;`,
      [grant.armyLimit, JSON.stringify(grant.weaponLimits), simulationId, row.memberId]
    );
    return true;
  });
}

async function applyTerritorialDefenseGrants(simulationId) {
  const [calendar] = await all(
    'SELECT start_year AS startYear, current_year AS currentYear, current_month AS currentMonth, turn_number AS turnNumber FROM simulations WHERE id = ?;',
    [simulationId]
  );
  if (!calendar || !isTerritorialDefensePulse(calendar)) return [];
  const rows = await listMembersWithoutArmy(simulationId);
  const grants = planTerritorialDefenseGrants(rows.map((row) => ({
    memberId: row.memberId, armyAllowed: false, contributionPercent: Number(row.contributionPercent)
  })));
  const applied = [];
  for (const grant of grants) {
    const row = rows.find((entry) => entry.memberId === grant.memberId);
    if (await applyGrant(simulationId, row, grant, calendar.turnNumber)) applied.push({ confederationId: row.confederationId, memberId: row.memberId });
  }
  return applied;
}

export { applyTerritorialDefenseGrants };
