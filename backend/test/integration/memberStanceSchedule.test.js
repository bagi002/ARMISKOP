import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  advanceStanceBySchedule,
  findActiveScheduleEntry,
  normalizeStanceSchedule,
  scheduleStanceAt
} from '../../../shared/confederation/memberStanceSchedulePolicy.js';
import { normalizeMapScenario } from '../../../shared/game/mapScenario.js';

// Scenario timeline stava clanice (REQ-SW-670) i Balkan preseti (REQ-SW-672).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-stance-schedule-')), 'ss.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { getMapTemplate } = await import('../../src/services/maps/mapCatalogService.js');
const { listTemplateStateNames } = await import('../../src/services/maps/mapTemplateFormat.js');
const { applyMemberStanceTurn } = await import('../../src/services/confederation/memberStanceScheduleService.js');

await initializeDatabase();

const SCHEDULE = [
  { fromYear: 1980, toYear: 1991, powerBias: -30, independenceDesire: 70 },
  { fromYear: 1945, toYear: 1979, powerBias: 20, independenceDesire: 10 }
];

test('raspored: sortira, odbija preklapanje i prazan cilj', () => {
  const { schedule } = normalizeStanceSchedule(SCHEDULE);
  assert.equal(schedule[0].fromYear, 1945);
  assert.match(normalizeStanceSchedule([
    { fromYear: 1950, toYear: 1960, powerBias: 0 },
    { fromYear: 1960, powerBias: 5 }
  ]).error, /preklapaju/);
  assert.match(normalizeStanceSchedule([{ fromYear: 1950 }]).error, /powerBias/);
  assert.match(normalizeStanceSchedule([{ fromYear: 1950, powerBias: 90 }]).error, /-50 do 50/);
});

test('raspored: aktivni raspon i postepen prelaz ka cilju', () => {
  const { schedule } = normalizeStanceSchedule(SCHEDULE);
  assert.equal(findActiveScheduleEntry(schedule, 1985).powerBias, -30);
  assert.equal(findActiveScheduleEntry(schedule, 1995), null);
  const step = advanceStanceBySchedule({ powerBias: 20, independenceDesire: 10 }, schedule, 1985);
  assert.equal(step.changed, true);
  assert.equal(step.after.powerBias, 17);
  assert.equal(step.after.independenceDesire, 13);
  const outside = advanceStanceBySchedule({ powerBias: 20, independenceDesire: 10 }, schedule, 1995);
  assert.equal(outside.changed, false);
  assert.deepEqual(scheduleStanceAt({}, schedule, 1960), scheduleStanceAt({ powerBias: 20, independenceDesire: 10 }, [], 1960));
});

test('Balkan 1997: FBiH trajno +50 / 0%, RS trajno -40 / 75% (preset prolazi validaciju)', () => {
  const { template } = getMapTemplate('balkan-1997');
  const memberNames = template.states.flatMap((state) => (state.memberStates ?? []).map((member) => member.name));
  const { scenario, error } = normalizeMapScenario(template.scenario, listTemplateStateNames(template), { memberNames });
  assert.equal(error, undefined);
  const fbih = scenario.confederationRules['Federacija BiH'];
  const rs = scenario.confederationRules['Republika Srpska'];
  assert.equal(fbih.powerBias, 50);
  assert.equal(fbih.independenceDesire, 0);
  assert.equal(rs.powerBias, -40);
  assert.equal(rs.independence, 'separatist');
  for (const rules of [fbih, rs]) {
    assert.equal(rules.stanceLocked, true);
    assert.equal(rules.stanceSchedule, undefined);
  }
});

test('Balkan 1950: SFRJ republike imaju raspored; Slovenija i Hrvatska separatisticke 1991', () => {
  const { template } = getMapTemplate('balkan-1950');
  const memberNames = template.states.flatMap((state) => (state.memberStates ?? []).map((member) => member.name));
  const { scenario, error } = normalizeMapScenario(template.scenario, listTemplateStateNames(template), { memberNames });
  assert.equal(error, undefined);
  for (const name of memberNames) assert.ok(scenario.confederationRules[name]?.stanceSchedule?.length, name);
  for (const name of ['NR Slovenija', 'NR Hrvatska']) {
    const late = scheduleStanceAt({}, scenario.confederationRules[name].stanceSchedule, 1991);
    assert.equal(late.independence, 'separatist', name);
  }
  const serbia = scheduleStanceAt({}, scenario.confederationRules['NR Srbija'].stanceSchedule, 1960);
  assert.ok(serbia.powerBias >= 30);
});

test('potez: AI clanica prati raspored, igraceva clanica ne', async () => {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950',
    mode: 'single_player',
    players: [{ name: 'Ana' }],
    stateControl: { s0: 0 }
  });
  const simulationId = Number(simulation.id);
  const byName = Object.fromEntries(simulation.states.map((state) => [state.name, state]));
  const sloveniaId = Number(byName['NR Slovenija'].id);
  const croatiaId = Number(byName['NR Hrvatska'].id);
  const playerId = simulation.players[0].id;

  const stance = async (id) => (await all(
    'SELECT power_bias, independence_desire, stance_schedule FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;',
    [simulationId, id]
  ))[0];
  const start = await stance(sloveniaId);
  assert.equal(Number(start.power_bias), 10);
  assert.ok(start.stance_schedule);

  // Hrvatska prelazi pod igraca; obje clanice sjede na 1960 stavu, a godina skace u 1968.
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [playerId, croatiaId]);
  await run('UPDATE simulations SET current_year = 1968 WHERE id = ?;', [simulationId]);
  const croatiaBefore = await stance(croatiaId);
  await applyMemberStanceTurn(simulationId);

  const slovenia = await stance(sloveniaId);
  assert.equal(Number(slovenia.power_bias), 7);
  assert.equal(Number(slovenia.independence_desire), 18);
  const croatia = await stance(croatiaId);
  assert.equal(Number(croatia.power_bias), Number(croatiaBefore.power_bias));
  assert.equal(Number(croatia.independence_desire), Number(croatiaBefore.independence_desire));

  const events = await all(
    "SELECT COUNT(*) AS total FROM simulation_relation_events WHERE simulation_id = ? AND kind = 'confederation_member_attitude';",
    [simulationId]
  );
  await applyMemberStanceTurn(simulationId);
  const again = await all(
    "SELECT COUNT(*) AS total FROM simulation_relation_events WHERE simulation_id = ? AND kind = 'confederation_member_attitude';",
    [simulationId]
  );
  assert.equal(Number(again[0].total), Number(events[0].total), 'stav KF se primjenjuje jednom godisnje');
});

test('repair aktivne partije: BiH clanice dobijaju trajan stav koji drift ne mijenja', async () => {
  const { repairLockedBalkanStances } = await import('../../src/config/schemas/confederationStanceScheduleRepair.js');
  const { applyRightsStanceDrift } = await import('../../src/services/confederation/memberStanceService.js');
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1997',
    mode: 'single_player',
    players: [{ name: 'Ana' }],
    stateControl: { s0: 0 }
  });
  const simulationId = Number(simulation.id);
  const rsId = Number(simulation.states.find((state) => state.name === 'Republika Srpska').id);
  // Stara partija: legacy stav i bez rasporeda.
  await run('UPDATE simulation_confederation_members SET power_bias = -25, independence_desire = 40, stance_schedule = NULL WHERE simulation_id = ?;', [simulationId]);
  await run('UPDATE simulations SET current_year = 2008 WHERE id = ?;', [simulationId]);
  await run('UPDATE simulation_confederation_members SET stance_locked = 0 WHERE simulation_id = ?;', [simulationId]);
  await run("DELETE FROM armiskop_data_migrations WHERE id = 'confederation-stance-locked-balkan-v1';");
  await repairLockedBalkanStances(run, all);
  const read = async () => (await all('SELECT power_bias, independence_desire, independence_stance, stance_schedule, stance_locked FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;', [simulationId, rsId]))[0];
  const row = await read();
  assert.equal(Number(row.power_bias), -40);
  assert.equal(Number(row.independence_desire), 75);
  assert.equal(row.independence_stance, 'separatist');
  assert.equal(Number(row.stance_locked), 1);
  assert.equal(row.stance_schedule, null);
  // Trajan stav: odbijen zahtjev ga ne pomjera.
  await applyRightsStanceDrift(simulationId, rsId, { accepted: false });
  assert.equal(Number((await read()).independence_desire), 75);
});
