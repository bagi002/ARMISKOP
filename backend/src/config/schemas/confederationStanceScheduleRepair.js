import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeMemberStance } from '../../../../shared/confederation/memberStancePolicy.js';
import { normalizeStanceSchedule, scheduleStanceAt } from '../../../../shared/confederation/memberStanceSchedulePolicy.js';

// Popravka aktivnih partija (REQ-SW-672): clanice KF iz Balkan mapa (SFRJ 1950/1960, BiH 1997) dobijaju
// raspored stava i istorijski pocetni stav za tekucu godinu partije. Jednokratno (marker u armiskop_data_migrations).
// Partija se prepoznaje po imenu KF entiteta + imenu clanice iz preseta; ostale partije se ne diraju.
const REPAIR_ID = 'confederation-stance-schedule-balkan-v1';
// REQ-SW-675: trajan stav (FBiH / RS) — samo clanice ciji preset ima stanceLocked.
const LOCK_REPAIR_ID = 'confederation-stance-locked-balkan-v1';
const PRESET_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../presets/maps');
// Issue #327: Balkan 1960 je preimenovan u balkan-1950.json; partija se i dalje prepoznaje po imenima KF i clanice.
const PRESET_FILES = ['balkan-1950.json', 'balkan-1997.json'];

function readPresetStances(file) {
  try {
    const template = JSON.parse(fs.readFileSync(path.join(PRESET_DIR, file), 'utf8'));
    const rules = template.scenario?.confederationRules ?? {};
    const entries = [];
    for (const state of template.states ?? []) {
      for (const member of state.memberStates ?? []) {
        const entry = rules[member.name];
        if (!entry) continue;
        const schedule = normalizeStanceSchedule(entry.stanceSchedule).schedule ?? [];
        entries.push({
          confederationName: state.name,
          memberName: member.name,
          stance: normalizeMemberStance(entry).stance,
          schedule: entry.stanceLocked === true ? [] : schedule,
          locked: entry.stanceLocked === true
        });
      }
    }
    return entries;
  } catch {
    return [];
  }
}

async function runPresetRepair(run, all, repairId, onlyLocked) {
  await run(`CREATE TABLE IF NOT EXISTS armiskop_data_migrations (
    id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, details TEXT NOT NULL
  );`);
  const [marker] = await all('SELECT id FROM armiskop_data_migrations WHERE id = ?;', [repairId]);
  if (marker) return;

  const presets = new Map(PRESET_FILES.flatMap(readPresetStances)
    .filter((entry) => !onlyLocked || entry.locked)
    .map((entry) => [`${entry.confederationName}\u0000${entry.memberName}`, entry]));
  const rows = await all(
    `SELECT m.simulation_id, m.member_state_id, mem.name AS member_name, kf.name AS confederation_name,
            COALESCE(s.current_year, s.start_year) AS year
       FROM simulation_confederation_members m
       INNER JOIN simulation_states mem ON mem.id = m.member_state_id
       INNER JOIN simulation_states kf ON kf.id = m.confederation_state_id
       INNER JOIN simulations s ON s.id = m.simulation_id;`
  );
  const repaired = [];
  for (const row of rows) {
    const preset = presets.get(`${row.confederation_name}\u0000${row.member_name}`);
    if (!preset) continue;
    const stance = scheduleStanceAt(preset.stance, preset.schedule, Number(row.year));
    await run(
      `UPDATE simulation_confederation_members
          SET stance_schedule = ?, power_bias = ?, independence_desire = ?, power_focus = ?, independence_stance = ?,
              stance_locked = ?
        WHERE simulation_id = ? AND member_state_id = ?;`,
      [
        preset.schedule.length ? JSON.stringify(preset.schedule) : null,
        stance.powerBias,
        stance.independenceDesire,
        stance.powerFocus,
        stance.independence,
        preset.locked ? 1 : 0,
        row.simulation_id,
        row.member_state_id
      ]
    );
    repaired.push({ simulationId: Number(row.simulation_id), member: row.member_name, ...stance });
  }
  await run('INSERT INTO armiskop_data_migrations (id, details) VALUES (?, ?);', [
    repairId,
    JSON.stringify({ repaired: repaired.length, members: repaired.slice(0, 40) })
  ]);
}

async function repairBalkanStanceSchedules(run, all) {
  return runPresetRepair(run, all, REPAIR_ID, false);
}

async function repairLockedBalkanStances(run, all) {
  return runPresetRepair(run, all, LOCK_REPAIR_ID, true);
}

export { repairBalkanStanceSchedules, repairLockedBalkanStances };
