import assert from 'node:assert/strict';
import test from 'node:test';
import { createEconomySimulation, stateIdByName, all } from '../helpers/economyTestHarness.js';
import {
  GENERAL_OPTION_SPECS, GENERAL_STYLES, buildStylePayload, defaultGeneralParams, describeStyleChange, normalizeGeneralParams, resolveGeneralStyle, resolveStyleOptions
} from '../../../shared/military/index.js';

const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { saveMandateOptionsRecord } = await import('../../src/services/government/mandateService.js');

// Stilovi generala i njihovo čuvanje jednim upisom (REQ-SW-1373, Issue #916).
const record = (enabled, change = {}) => GENERAL_OPTION_SPECS.map(({ key, label }) => ({ key, label, enabled, params: { ...defaultGeneralParams(key), ...change[key] } }));
const applied = (options, styleKey) => {
  const payload = new Map(buildStylePayload(options, styleKey).map((entry) => [entry.key, entry]));
  return options.map((option) => ({ ...option, ...payload.get(option.key) }));
};

test('Uravnoteženo su današnje podrazumijevane vrijednosti, a svi stilovi poštuju granice opcija', () => {
  resolveStyleOptions('balanced').forEach(({ key, enabled, params }) => {
    assert.equal(enabled, true, key);
    assert.deepEqual(params, defaultGeneralParams(key), key);
  });
  GENERAL_STYLES.forEach((style) => {
    assert.ok(style.summary.split('.').filter(Boolean).length === 1, 'jedna rečenica');
    Object.entries(style.params).forEach(([key, params]) => {
      const normalized = normalizeGeneralParams(key, { ...defaultGeneralParams(key), ...params });
      Object.entries(params).forEach(([name, value]) => assert.equal(normalized[name], value, `${style.key} ${key}.${name}`));
    });
  });
});

test('stil se prepoznaje poslije primjene, a ručna izmjena postaje Prilagođeno', () => {
  const off = record(false);
  assert.equal(resolveGeneralStyle(off), 'off');
  GENERAL_STYLES.forEach(({ key }) => assert.equal(resolveGeneralStyle(applied(off, key)), key));
  const manual = applied(off, 'combat').map((option) => (option.key === 'general.buy' ? { ...option, params: { ...option.params, budgetSharePercent: 60 } } : option));
  assert.equal(resolveGeneralStyle(manual), 'custom');
  assert.equal(resolveGeneralStyle(record(false).map((option, index) => ({ ...option, enabled: index === 0 }))), 'custom');
  assert.equal(resolveGeneralStyle(applied(manual, 'off')), 'off');
});

test('pregled navodi samo ono što se mijenja, a isključena opcija zadržava svoje parametre', () => {
  const custom = record(true, { 'general.modernize': { priceFactor: 0.5 } });
  const changes = describeStyleChange(custom, 'thrifty');
  const modernize = changes.find(({ key }) => key === 'general.modernize');
  assert.deepEqual([modernize.wasEnabled, modernize.enabled, modernize.params], [true, false, []]);
  assert.deepEqual(changes.find(({ key }) => key === 'general.moveFight').params, [
    { key: 'reserveSharePercent', label: 'Udio snage u rezervi', from: '20 %', to: '35 %' },
    { key: 'attackSuperiority', label: 'Nadmoć za napad', from: '1,5', to: '2,5' }
  ]);
  assert.equal(changes.some(({ key }) => key === 'general.reorganize'), false);
  assert.deepEqual(buildStylePayload(custom, 'thrifty').find(({ key }) => key === 'general.modernize'), { key: 'general.modernize', enabled: false });
  assert.deepEqual(describeStyleChange(record(true), 'balanced'), []);
});

test('server čuva stil jednim upisom; greška u jednoj opciji ne ostavlja pola stila', async () => {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await createSimulationArmyRecord(simulationId, { name: 'Vojska', stateId });
  const [army] = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ?;', [simulationId, stateId]);
  const post = `general:${army.id}`;
  const stored = async () => (await all('SELECT option_key AS key, enabled, params_json AS params FROM simulation_mandates WHERE state_id = ? AND post = ?;', [stateId, post]))
    .map((row) => ({ key: row.key, enabled: Boolean(row.enabled), params: JSON.parse(row.params) }));
  const actor = { actor: 'gm', playerId: null };
  const save = (options) => saveMandateOptionsRecord(simulationId, stateId, post, { options }, actor);
  const options = buildStylePayload(record(false), 'combat');

  await assert.rejects(save([...options.slice(0, 3), { key: 'premier.budget', enabled: true }]), /nema tu opciju/);
  assert.deepEqual((await stored()).filter(({ enabled }) => enabled), []);
  await assert.rejects(save([]), /Nema opcija/);
  await assert.rejects(save([options[0], options[0]]), /više puta/);

  await save(options);
  assert.equal(resolveGeneralStyle(await stored()), 'combat');
  await save(buildStylePayload(record(true), 'off'));
  const off = await stored();
  assert.equal(resolveGeneralStyle(off), 'off');
  assert.equal(off.find(({ key }) => key === 'general.buy').params.budgetSharePercent, 80, 'parametri ostaju za kasnije');
});
