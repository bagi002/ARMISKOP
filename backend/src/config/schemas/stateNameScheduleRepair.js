import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Popravka aktivnih partija (REQ-SW-750): drzave iz Balkan 1960 sa sacuvanim rasporedom imena dobijaju novi raspored
// (istorijski nazivi snaga republika SFRJ po periodu) i imena vojske iz scenarija. Ranija imena vojske ostaju u
// base_army_names da bi se vojska sa starim imenom iz scenarija i dalje automatski preimenovala.
// Jednokratno (marker u armiskop_data_migrations). Partija se prepoznaje po mapi i imenu drzave sa starta.
// Issue #327: preset je preimenovan u Balkan 1950; prepoznaju se partije sa starim i novim imenom mape.
const REPAIR_ID = 'state-name-schedule-army-eras-balkan-1960-v1';
const PRESET = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../presets/maps/balkan-1950.json');
const LEGACY_MAP_NAMES = ['Balkan 1960', 'Balkan 1950']; // Issue #618: preset se sada zove Balkanika

function readPreset() {
  try {
    const template = JSON.parse(fs.readFileSync(PRESET, 'utf8'));
    return { mapNames: [...new Set([...LEGACY_MAP_NAMES, template.name])], scenario: template.scenario ?? {} };
  } catch {
    return null;
  }
}

// Partije nastale prije kvačica u nazivima mape (REQ-SW-1437) imaju npr. „Kraljevina Grcka“.
const plainName = (name) => String(name ?? '').replace(/đ/g, 'dj').replace(/Đ/g, 'Dj').normalize('NFD').replace(/\p{M}/gu, '');

function parseList(text) {
  try {
    const value = JSON.parse(text);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

async function repairBalkanArmyNameEras(run, all) {
  await run(`CREATE TABLE IF NOT EXISTS armiskop_data_migrations (
    id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, details TEXT NOT NULL
  );`);
  const [marker] = await all('SELECT id FROM armiskop_data_migrations WHERE id = ?;', [REPAIR_ID]);
  if (marker) return;
  const preset = readPreset();
  if (!preset) return;
  const rows = await all(
    `SELECT n.state_id, n.simulation_id, n.base_name, n.base_army_names
       FROM simulation_state_name_schedules n INNER JOIN simulations s ON s.id = n.simulation_id
      WHERE s.map_name IN (${preset.mapNames.map(() => '?').join(', ')});`,
    preset.mapNames
  );
  const repaired = [];
  for (const row of rows) {
    const presetName = Object.keys(preset.scenario.nameSchedule ?? {}).find((name) => plainName(name) === plainName(row.base_name));
    const schedule = preset.scenario.nameSchedule?.[presetName];
    if (!Array.isArray(schedule)) continue;
    const armyNames = [...new Set([
      ...(preset.scenario.armyNames?.[presetName] ?? []),
      ...parseList(row.base_army_names)
    ])];
    await run('UPDATE simulation_state_name_schedules SET schedule_json = ?, base_army_names = ? WHERE state_id = ?;',
      [JSON.stringify(schedule), JSON.stringify(armyNames), row.state_id]);
    repaired.push({ simulationId: Number(row.simulation_id), state: row.base_name });
  }
  await run('INSERT INTO armiskop_data_migrations (id, details) VALUES (?, ?);', [
    REPAIR_ID,
    JSON.stringify({ repaired: repaired.length, states: repaired.slice(0, 60) })
  ]);
}

export { repairBalkanArmyNameEras };
