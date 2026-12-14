import { isScheduleOwnedColor, resolveScheduledStateColor } from '../../../../shared/game/mapScenarioColorSchedule.js';
import { all } from '../../config/database.js';
import {
  listStateColorScheduleRows,
  saveStateColorSchedule,
  setStateColor
} from '../../repositories/stateNames/stateColorScheduleRepository.js';

// Promjena boje drzave na mapi po godini ili dogadjaju (REQ-SW-743), uslovi kao kod imena (REQ-SW-709).

// Pri startu partije: raspored iz scenarija sa bojom i clanstvom u KF sa starta.
async function applyScenarioColorSchedules(simulation, scenario) {
  const schedules = scenario?.colorSchedule ?? {};
  if (!Object.keys(schedules).length) return;
  const states = new Map(simulation.states.map((state) => [state.name, state]));
  for (const [name, schedule] of Object.entries(schedules)) {
    const state = states.get(name);
    if (!state) continue;
    const [membership] = await all(
      'SELECT confederation_state_id FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;',
      [simulation.id, Number(state.id)]
    );
    const [row] = await all('SELECT color FROM simulation_states WHERE id = ?;', [Number(state.id)]);
    await saveStateColorSchedule(simulation.id, {
      stateId: Number(state.id),
      baseColor: row?.color ?? null,
      appliedColor: row?.color ?? null,
      startConfederationId: membership ? Number(membership.confederation_state_id) : null,
      schedule
    });
  }
  // Partija koja pocinje posle neke promjene odmah nosi istorijsku boju.
  await applyStateColorScheduleTurn(simulation.id);
}

// Boja se mijenja samo ako je igrac nije rucno mijenjao (color_manual) i ako je jednaka zadnjoj koju je upisao raspored
// (ili scenario na startu); to drugo hvata stare partije koje nemaju oznaku.
async function applyStateColorScheduleTurn(simulationId, stateId = null) {
  const [calendar] = await all('SELECT current_year, turn_number FROM simulations WHERE id = ?;', [simulationId]);
  if (!calendar) return { changes: [] };
  const year = Number(calendar.current_year);
  const changes = [];
  for (const row of await listStateColorScheduleRows(simulationId, stateId)) {
    const facts = {
      year,
      leftConfederation: row.startConfederationId !== null && row.confederationId === null,
      isConfederationMember: row.confederationId !== null,
      federationMembers: row.memberCount
    };
    const { color } = resolveScheduledStateColor({ baseColor: row.baseColor, schedule: row.schedule, facts });
    const current = row.currentColor ? row.currentColor.toLowerCase() : null;
    if (row.colorManual || !color || color === current || !isScheduleOwnedColor(row.currentColor, row.appliedColor)) continue;
    await setStateColor(simulationId, row.stateId, color);
    changes.push({ stateId: row.stateId, turnNumber: Number(calendar.turn_number), year, oldColor: row.currentColor, newColor: color });
  }
  return { changes };
}

export { applyScenarioColorSchedules, applyStateColorScheduleTurn };
