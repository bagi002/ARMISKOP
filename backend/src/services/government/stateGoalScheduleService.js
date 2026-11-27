import { resolveGoalsAtSchedule } from '../../../../shared/government/stateGoalSchedulePolicy.js';
import { all } from '../../config/database.js';
import {
  listStateGoalScheduleRows,
  listStateGoals,
  replaceStateGoals
} from '../../repositories/government/nationalGoalRepository.js';
import { listAiControlledStateIds, usesAiStates } from '../multiplayer/aiStateControl.js';

// Godisnja zamjena nacionalnih ciljeva po rasporedu (REQ-SW-704).
// AI drzave: zamjena kad se promijeni aktivni raspon. Igrac zadrzava svoje ciljeve.

async function loadCalendar(simulationId) {
  const [row] = await all('SELECT current_year, turn_number FROM simulations WHERE id = ?;', [simulationId]);
  return row ? { year: Number(row.current_year), turnNumber: Number(row.turn_number ?? 0) } : null;
}

async function resolveDrivenStateIds(simulationId, rows) {
  if (await usesAiStates(simulationId)) return listAiControlledStateIds(simulationId);
  // GM: svi bez igraca koji imaju raspored.
  return new Set(rows.filter((row) => !row.hasPlayer).map((row) => row.stateId));
}

async function applyStateGoalScheduleTurn(simulationId) {
  const calendar = await loadCalendar(simulationId);
  if (!calendar || !Number.isFinite(calendar.year)) return { updated: [] };
  const rows = await listStateGoalScheduleRows(simulationId);
  if (!rows.length) return { updated: [] };
  const driven = await resolveDrivenStateIds(simulationId, rows);
  const updated = [];
  for (const row of rows) {
    if (!row.schedule.length || row.hasPlayer || !driven.has(row.stateId)) continue;
    // Porede se svi ciljevi (i ispunjeni): isti raspon ne smije vratiti ispunjen cilj u aktivne.
    const current = await listStateGoals(row.stateId);
    const resolved = resolveGoalsAtSchedule(row.schedule, calendar.year, current.map((goal) => ({
      kind: goal.kind,
      priority: goal.priority,
      params: goal.params
    })));
    if (!resolved.goals || !resolved.changed) continue;
    await replaceStateGoals(simulationId, row.stateId, resolved.goals);
    updated.push({
      stateId: row.stateId,
      name: row.name,
      fromYear: resolved.entry?.fromYear ?? null,
      kinds: resolved.goals.map((goal) => goal.kind)
    });
  }
  return { updated };
}

export { applyStateGoalScheduleTurn };
