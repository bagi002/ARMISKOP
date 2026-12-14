import { all, run } from '../../config/database.js';

// Raspored promjene boje drzava (REQ-SW-743).

function parseSchedule(text) {
  try {
    const value = JSON.parse(text);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

async function saveStateColorSchedule(simulationId, { stateId, baseColor, appliedColor, startConfederationId, schedule }) {
  await run(
    `INSERT INTO simulation_state_color_schedules (state_id, simulation_id, base_color, applied_color, start_confederation_id, schedule_json)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(state_id) DO UPDATE SET base_color = excluded.base_color, applied_color = excluded.applied_color,
       start_confederation_id = excluded.start_confederation_id, schedule_json = excluded.schedule_json;`,
    [stateId, simulationId, baseColor ?? null, appliedColor ?? baseColor ?? null, startConfederationId ?? null, JSON.stringify(schedule)]
  );
}

// Redovi rasporeda sa trenutnom bojom, clanstvom u KF i brojem clanica (kada je drzava KF).
async function listStateColorScheduleRows(simulationId, stateId = null) {
  const rows = await all(
    `SELECT c.*, s.color AS current_color,
       (SELECT m.confederation_state_id FROM simulation_confederation_members m
         WHERE m.simulation_id = c.simulation_id AND m.member_state_id = c.state_id) AS confederation_id,
       CASE WHEN s.is_confederation = 1 THEN (SELECT COUNT(*) FROM simulation_confederation_members m
         WHERE m.simulation_id = c.simulation_id AND m.confederation_state_id = c.state_id) ELSE NULL END AS member_count
     FROM simulation_state_color_schedules c INNER JOIN simulation_states s ON s.id = c.state_id
     WHERE c.simulation_id = ? AND s.absorbed_into_state_id IS NULL
       AND (? IS NULL OR c.state_id = ?) ORDER BY c.state_id;`,
    [simulationId, stateId, stateId]
  );
  return rows.map((row) => ({
    stateId: Number(row.state_id),
    currentColor: row.current_color,
    baseColor: row.base_color,
    appliedColor: row.applied_color,
    colorManual: Number(row.color_manual) === 1,
    startConfederationId: row.start_confederation_id === null ? null : Number(row.start_confederation_id),
    confederationId: row.confederation_id === null ? null : Number(row.confederation_id),
    memberCount: row.member_count === null ? null : Number(row.member_count),
    schedule: parseSchedule(row.schedule_json)
  }));
}

// Upisuje boju drzave i pamti da ju je upisao raspored (a ne igrac).
async function setStateColor(simulationId, stateId, color) {
  await run('UPDATE simulation_states SET color = ? WHERE simulation_id = ? AND id = ?;', [color, simulationId, stateId]);
  await run('UPDATE simulation_state_color_schedules SET applied_color = ? WHERE state_id = ?;', [color, stateId]);
}

// Igrac je izmijenio boju kroz izmjenu drzave: raspored je vise ne dira (bez reda u rasporedu nema posla).
async function markStateColorManual(stateId) {
  await run('UPDATE simulation_state_color_schedules SET color_manual = 1 WHERE state_id = ?;', [stateId]);
}

export { listStateColorScheduleRows, markStateColorManual, saveStateColorSchedule, setStateColor };
