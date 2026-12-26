import test from 'node:test';
import assert from 'node:assert/strict';
import {
  all, createArmyWithUnit, createConfederation, createSimulation, createState, removeTemporaryDatabase, run, strongTank
} from '../helpers/warBattleTestHarness.js';

const { changeDissolutionRecord, getDissolutionRecord } = await import('../../src/services/confederation/dissolutionNegotiationService.js');
const { insertTreaty } = await import('../../src/repositories/diplomacy/treatyRepository.js');
const { syncStatePots } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');

test.after(removeTemporaryDatabase);

async function setup(count) {
  const simulationId = await createSimulation('Pregovori o raspuštanju');
  const members = [];
  for (const name of ['Alfa', 'Beta', 'Gama'].slice(0, count)) {
    members.push(await createState(simulationId, name, 42000));
  }
  const federationId = await createConfederation(simulationId, 'Savezna država', members);
  const change = (stateId, action, roundId = null, terms) => changeDissolutionRecord(simulationId, stateId, { action, roundId, terms });
  return { simulationId, members, federationId, change };
}

test('kontra-ponuda poništava glasove stare verzije, a veto sa tri članice zaustavlja raspodjelu', async () => {
  const { change, members: [a, b, c], federationId, simulationId } = await setup(3);
  const first = (await change(a, 'propose', null, { successorId: a, clauses: 'Prva ponuda' })).rounds[0];
  assert.equal(first.status, 'voting');
  const next = (await change(b, 'propose', first.id, { successorId: c, clauses: 'Druga ponuda' })).rounds;
  assert.equal(next[1].status, 'superseded');
  assert.deepEqual(next[0].votes, { [b]: 'yes' });
  await assert.rejects(change(a, 'yes', first.id), /Uslovi su promijenjeni/);
  const stopped = (await change(c, 'veto', next[0].id)).rounds[0];
  assert.equal(stopped.status, 'vetoed');
  assert.equal(stopped.outcome.vetoBy, c);
  const [federation] = await all('SELECT absorbed_into_state_id FROM simulation_states WHERE id = ?;', [federationId]);
  assert.equal(federation.absorbed_into_state_id, null);
  assert.equal((await all("SELECT id FROM simulation_confederation_vetoes WHERE simulation_id = ? AND subject_kind = 'dissolution';", [simulationId])).length, 1);
});

test('dvije članice nemaju veto, a tijesan ishod se prebrojava po poslanicima', async () => {
  const { change, members: [a, b] } = await setup(2);
  const first = (await change(a, 'propose', null, { successorId: a })).rounds[0];
  await assert.rejects(change(b, 'veto', first.id), /Veto nije dostupan/);
  const result = (await change(b, 'no', first.id)).rounds[0];
  assert.equal(result.status, result.tally.yes >= result.tally.needed ? 'applied' : 'rejected');
});

test('usvojena ponuda razdvaja pravno nasljeđe, vojsku, jedinicu, oružje, kredit i trezor', async () => {
  const { change, members: [a, b], federationId, simulationId } = await setup(2);
  const outside = await createState(simulationId, 'Treća država', 42000);
  await createArmyWithUnit(simulationId, federationId, 'Savezna vojska', '1. brigada', [{ ...strongTank, quantity: 12 }]);
  await run('UPDATE simulation_states SET starting_budget = 100000 WHERE id = ?;', [federationId]);
  await syncStatePots(federationId);
  const [army] = await all('SELECT id FROM simulation_armies WHERE state_id = ?;', [federationId]);
  await run('UPDATE simulation_army_budget_pots SET balance = 0 WHERE army_id = ?;', [army.id]);
  const [unit] = await all('SELECT id, personnel FROM simulation_army_groups WHERE army_id = ? AND is_default = 0;', [army.id]);
  const [weapon] = await all('SELECT id, quantity FROM simulation_army_weapon_stacks WHERE army_id = ?;', [army.id]);
  const credit = await run(
    `INSERT INTO simulation_state_budget_transfers
       (simulation_id, from_state_id, to_state_id, transfer_mode, principal_amount, remaining_amount, status)
     VALUES (?, ?, ?, 'credit', 500, 500, 'active');`, [simulationId, outside, federationId]
  );
  const treaty = await insertTreaty(simulationId, { kind: 'alliance', stateAId: federationId, stateBId: outside, startTurn: 0 });
  const balances = async () => (await all('SELECT starting_budget FROM simulation_states WHERE id IN (?, ?) ORDER BY id;', [a, b])).map((row) => row.starting_budget);
  const before = await balances();
  const terms = {
    successorId: a, treasury: [{ memberId: b, percent: 40 }],
    armies: [{ id: army.id, memberId: b, name: 'Vojska dogovorene nasljednice' }],
    units: [{ id: unit.id, memberId: a }],
    weapons: [{ id: weapon.id, memberId: b, quantity: 3 }],
    obligations: [{ kind: 'credit', id: credit.lastID, memberId: b }, { kind: 'treaty', id: treaty, memberId: b }],
    clauses: 'Arhivska građa biće dostupna svim članicama.'
  };
  const first = (await change(a, 'propose', null, terms)).rounds[0];
  const appliedTurn = first.turn + 1;
  await run('UPDATE simulations SET turn_number = ? WHERE id = ?;', [appliedTurn, simulationId]);
  const result = await change(b, 'yes', first.id);
  assert.equal(result.rounds[0].status, 'applied');
  assert.equal(result.rounds[0].outcome.appliedTurn, appliedTurn);
  assert.equal(result.rounds[0].terms.clauses, terms.clauses);
  assert.equal((await getDissolutionRecord(simulationId, a)).rounds[0].outcome.successorId, a);
  assert.equal((await all('SELECT COUNT(*) AS n FROM simulation_confederation_members WHERE confederation_state_id = ?;', [federationId]))[0].n, 0);
  assert.deepEqual(await balances(), [before[0] + 60000, before[1] + 40000]);
  assert.deepEqual((await all('SELECT state_id, name FROM simulation_armies WHERE id = ?;', [army.id]))[0],
    { state_id: b, name: 'Vojska dogovorene nasljednice' });
  assert.deepEqual((await all('SELECT a.state_id, g.personnel FROM simulation_army_groups g JOIN simulation_armies a ON g.army_id = a.id WHERE g.id = ?;', [unit.id]))[0],
    { state_id: a, personnel: unit.personnel });
  assert.deepEqual(await all(`SELECT a.state_id, SUM(w.quantity) AS quantity FROM simulation_army_weapon_stacks w
    JOIN simulation_armies a ON a.id = w.army_id WHERE a.state_id IN (?, ?) GROUP BY a.state_id ORDER BY a.state_id;`, [a, b]),
  [{ state_id: a, quantity: weapon.quantity - 3 }, { state_id: b, quantity: 3 }]);
  assert.equal((await all('SELECT to_state_id FROM simulation_state_budget_transfers WHERE id = ?;', [credit.lastID]))[0].to_state_id, b);
  assert.equal((await all('SELECT state_a_id FROM simulation_treaties WHERE id = ?;', [treaty]))[0].state_a_id, b);
});

test('promijenjena količina oružja sprečava izvršenje prije upisa zadnjeg glasa', async () => {
  const { change, members: [a, b], federationId, simulationId } = await setup(2);
  await createArmyWithUnit(simulationId, federationId, 'Savezna vojska', '1. brigada', [{ ...strongTank, quantity: 10 }]);
  const [weapon] = await all('SELECT id, quantity FROM simulation_army_weapon_stacks WHERE simulation_id = ?;', [simulationId]);
  const first = (await change(a, 'propose', null, {
    successorId: a, weapons: [{ id: weapon.id, memberId: b, quantity: weapon.quantity }]
  })).rounds[0];
  await run('UPDATE simulation_army_weapon_stacks SET quantity = 1 WHERE id = ?;', [weapon.id]);
  await assert.rejects(change(b, 'yes', first.id), /premašuje količinu/);
  assert.deepEqual((await getDissolutionRecord(simulationId, b)).rounds[0].votes, { [a]: 'yes' });
});

test('odred pod komandom saveznika nije imovina dostupna za raspodjelu', async () => {
  const { members: [a], federationId, simulationId } = await setup(2);
  const { armyId, groupId } = await createArmyWithUnit(simulationId, federationId, 'Posuđeni odred', 'Jedinica saveznika', [strongTank]);
  const columns = await all('PRAGMA table_info(simulation_armies);');
  if (!columns.some(({ name }) => name === 'is_allied_deployment')) {
    await run('ALTER TABLE simulation_armies ADD COLUMN is_allied_deployment INTEGER NOT NULL DEFAULT 0;');
  }
  await run('UPDATE simulation_armies SET is_allied_deployment = 1 WHERE id = ?;', [armyId]);
  const { inventory } = await getDissolutionRecord(simulationId, a);
  assert.deepEqual([inventory.armies, inventory.units, inventory.weapons], [[], [], []]);
  assert.equal((await all('SELECT id FROM simulation_army_groups WHERE id = ?;', [groupId]))[0].id, groupId);
});
