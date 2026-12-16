#!/usr/bin/env node
// Dodaje pravila promjene boje (REQ-SW-743) partiji u toku koja je nastala iz Balkan 1960 prije te izmjene
// (npr. simulacija 253) i odmah primjenjuje boju na republike koje su vec izasle iz federacije.
// Pravila se citaju iz scenarija mape (scenario.colorSchedule u presets/maps/balkan-1950.json, ranije balkan-1960); drzave se
// prepoznaju po imenu sa starta (simulation_state_name_schedules.base_name) ili po trenutnom imenu.
// Pocetna boja je boja scenarija iz presets (ne trenutna boja u partiji): drzava ciju je boju igrac rucno promijenio
// ima drugu boju od scenarija pa se preskace. Pravila i neposredne promjene boja upisuju se u JEDNOJ transakciji.
// Bez --apply samo ispisuje plan; --apply pravi kopiju baze i upisuje.
// Zaustavi igru prije --apply. Pokretanje: node backend/scripts/addSimulationColorSchedule.js 253 [--apply]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeScenarioColorSchedules, resolveScheduledStateColor } from '../../shared/game/mapScenarioColorSchedule.js';
import { all, run } from '../src/config/databaseConnection.js';
import { ensureStateColorScheduleSchema } from '../src/config/schemas/stateColorScheduleSchema.js';
import { withTransaction } from '../src/repositories/simulationWarWriteHelpers.js';
import { saveStateColorSchedule } from '../src/repositories/stateNames/stateColorScheduleRepository.js';
import { applyStateColorScheduleTurn } from '../src/services/stateNames/stateColorScheduleService.js';
import { backupDatabase } from './liveCities/backupDatabase.js';

const PRESET = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/presets/maps/balkan-1950.json');

// Boja scenarija po imenu drzave/clanice (iz mape, ne iz partije).
function scenarioColors(preset) {
  const colors = new Map();
  for (const state of preset.states) {
    colors.set(state.name, state.color);
    for (const member of state.memberStates ?? []) colors.set(member.name, member.color);
  }
  return colors;
}

async function loadStates(simulationId) {
  const rows = await all(
    `SELECT s.id, s.name, s.color, n.base_name, n.start_confederation_id,
       (SELECT m.confederation_state_id FROM simulation_confederation_members m
         WHERE m.simulation_id = s.simulation_id AND m.member_state_id = s.id) AS confederation_id
     FROM simulation_states s LEFT JOIN simulation_state_name_schedules n ON n.state_id = s.id
     WHERE s.simulation_id = ? AND s.absorbed_into_state_id IS NULL;`,
    [simulationId]
  );
  return rows.map((row) => ({
    id: Number(row.id), name: row.name, color: row.color, baseName: row.base_name ?? row.name,
    // Bez zapisa o clanstvu sa starta: ko je sada u KF, bio je i na startu; ko nije, ne znamo pa se preskace.
    startConfederationId: row.start_confederation_id ?? row.confederation_id ?? null,
    confederationId: row.confederation_id ?? null
  }));
}

async function existingRules(simulationId) {
  const rows = await all('SELECT state_id, base_color, applied_color, color_manual FROM simulation_state_color_schedules WHERE simulation_id = ?;', [simulationId])
    .catch(() => []);
  return new Map(rows.map((row) => [Number(row.state_id), row]));
}

async function main() {
  const [simulationArg, flag] = process.argv.slice(2);
  const simulationId = Number(simulationArg);
  if (!Number.isInteger(simulationId)) throw new Error('Upotreba: addSimulationColorSchedule.js <simulationId> [--apply]');
  const [calendar] = await all('SELECT current_year FROM simulations WHERE id = ?;', [simulationId]);
  if (!calendar) throw new Error(`Simulacija ${simulationId} ne postoji.`);
  const preset = JSON.parse(fs.readFileSync(PRESET, 'utf8'));
  const raw = preset.scenario.colorSchedule;
  const presetColors = scenarioColors(preset);
  const states = await loadStates(simulationId);
  const normalized = normalizeScenarioColorSchedules(raw, new Set(Object.keys(raw)));
  if (normalized.error) throw new Error(normalized.error);
  const rules = await existingRules(simulationId);
  const plan = [];
  for (const [baseName, schedule] of Object.entries(normalized.colorSchedule)) {
    const state = states.find((entry) => entry.baseName === baseName) ?? states.find((entry) => entry.name === baseName);
    if (!state) { console.log(`${baseName}: nema u partiji, preskoceno`); continue; }
    const saved = rules.get(state.id);
    const baseColor = saved ? saved.base_color : presetColors.get(baseName) ?? null;
    if (!baseColor) { console.log(`${state.name}: nema boje scenarija, preskoceno`); continue; }
    const appliedColor = saved ? saved.applied_color : baseColor;
    const manual = saved?.color_manual === 1 || (state.color ?? '').toLowerCase() !== (appliedColor ?? '').toLowerCase();
    const left = state.startConfederationId !== null && state.confederationId === null;
    const { color } = resolveScheduledStateColor({
      baseColor, schedule, facts: { year: Number(calendar.current_year), leftConfederation: left, federationMembers: null }
    });
    plan.push({ state, schedule, baseColor, appliedColor, startConfederationId: state.startConfederationId });
    const note = manual ? ' (rucno obojena, ne dira se)' : (left ? ' (vec je izasla iz federacije)' : '');
    console.log(`${state.name} (#${state.id}): ${state.color} -> ${manual ? state.color : color}${note}`);
  }
  if (flag !== '--apply') {
    console.log('\nSamo plan; za upis dodaj --apply (igra mora biti zaustavljena).');
    return;
  }
  console.log(`Kopija baze: ${await backupDatabase(`colors-${simulationId}`)}`);
  await ensureStateColorScheduleSchema(run);
  const { changes } = await withTransaction(async () => {
    for (const entry of plan) {
      await saveStateColorSchedule(simulationId, {
        stateId: entry.state.id, baseColor: entry.baseColor, appliedColor: entry.appliedColor,
        startConfederationId: entry.startConfederationId, schedule: entry.schedule
      });
    }
    return applyStateColorScheduleTurn(simulationId);
  });
  console.log(`Pravila upisana za ${plan.length} drzava; boja promijenjena kod ${changes.length}.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
