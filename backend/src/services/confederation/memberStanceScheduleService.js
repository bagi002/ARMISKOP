import {
  advanceStanceUnderPressure,
  assessMemberLeverage,
  normalizeMemberStance
} from '../../../../shared/confederation/index.js';
import { all } from '../../config/database.js';
import { saveMemberStance } from '../../repositories/confederation/confederationRulesRepository.js';
import {
  listMemberStanceRows,
  listMembersWithConfederationMandate,
  loadMemberStrengths
} from '../../repositories/confederation/memberStanceScheduleRepository.js';
import { applyDiplomacyEvent } from '../../repositories/diplomacy/relationRepository.js';
import { listAiControlledStateIds, usesAiStates } from '../multiplayer/aiStateControl.js';

// Potez stava clanica (REQ-SW-670 / REQ-SW-671):
// 1) AI clanica se pomjera ka cilju aktivnog raspona godina, a mali ustupci KF ubrzavaju teznju ka
//    nezavisnosti i bez rasporeda (REQ-SW-788); igraceva clanica ne.
// 2) Jednom godisnje KF (bez igraca) mijenja odnos prema clanici po separatizmu i snazi clanice.

async function loadCalendar(simulationId) {
  const [row] = await all('SELECT current_year, turn_number FROM simulations WHERE id = ?;', [simulationId]);
  return row ? { year: Number(row.current_year), turnNumber: Number(row.turn_number ?? 0) } : null;
}

// AI vodi clanicu: u modovima sa AI drzavama — drzava bez igraca; u GM modu — bez igraca i sa
// ukljucenim AI ministrom za konfederaciju (foreign.confederation).
async function resolveScheduleDrivenIds(simulationId, rows) {
  if (await usesAiStates(simulationId)) return listAiControlledStateIds(simulationId);
  const mandated = await listMembersWithConfederationMandate(simulationId);
  return new Set(rows.filter((row) => !row.memberHasPlayer && mandated.has(row.memberId)).map((row) => row.memberId));
}

async function advanceSchedules(simulationId, rows, year) {
  const driven = await resolveScheduleDrivenIds(simulationId, rows);
  const changes = [];
  for (const row of rows) {
    if (row.stanceLocked || row.memberHasPlayer || !driven.has(row.memberId)) continue;
    const result = advanceStanceUnderPressure(row, row.schedule, year, row.rights);
    if (!result.changed) continue;
    await saveMemberStance(simulationId, row.memberId, result.after);
    row.powerBias = result.after.powerBias;
    row.independenceDesire = result.after.independenceDesire;
    changes.push({ memberId: row.memberId, before: result.before, after: result.after });
  }
  return changes;
}

async function applyYearlyAttitude(simulationId, rows, calendar) {
  const strengthCache = new Map();
  let applied = 0;
  for (const row of rows) {
    if (row.confederationHasPlayer) continue;
    if (!strengthCache.has(row.confederationId)) {
      strengthCache.set(row.confederationId, await loadMemberStrengths(simulationId, row.confederationId));
    }
    const strength = strengthCache.get(row.confederationId).get(row.memberId);
    const leverage = assessMemberLeverage({ stance: normalizeMemberStance(row).stance, strength });
    if (!leverage.yearlyRelationDrift) continue;
    const done = await applyDiplomacyEvent(simulationId, {
      kind: 'confederation_member_attitude',
      stateAId: row.confederationId,
      stateBId: row.memberId,
      relationDelta: leverage.yearlyRelationDrift,
      turn: calendar.turnNumber,
      note: `Stav KF prema ${row.memberName}: ${leverage.mode} (separatizam ${leverage.separatism}%, snaga ${leverage.strength})`,
      refKey: `kf-attitude:${row.confederationId}:${row.memberId}:${calendar.year}`
    });
    if (done) applied += 1;
  }
  return applied;
}

async function applyMemberStanceTurn(simulationId) {
  const calendar = await loadCalendar(simulationId);
  if (!calendar || !Number.isFinite(calendar.year)) return { scheduled: [], attitude: 0 };
  const rows = await listMemberStanceRows(simulationId);
  if (!rows.length) return { scheduled: [], attitude: 0 };
  const scheduled = await advanceSchedules(simulationId, rows, calendar.year);
  const attitude = await applyYearlyAttitude(simulationId, rows, calendar);
  return { scheduled, attitude };
}

export { applyMemberStanceTurn, resolveScheduleDrivenIds };
