import assert from 'node:assert/strict';
import test from 'node:test';
import { planFormStateKinAction, planForeignOffer, resolveAid } from '../../../shared/government/index.js';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { getMapTemplate } = await import('../../src/services/maps/mapCatalogService.js');
const { insertKinMovement, loadSponsorFunding } = await import('../../src/repositories/nationality/kinMovementRepository.js');

const goals = [
  { kind: 'form_state', priority: 1, params: { formedStateName: 'Republika Kosovo', hostStateId: 10 } },
  { kind: 'protect_kin', priority: 2, params: {} },
  { kind: 'form_state', priority: 3, params: { formedStateName: 'Republika Ilirida', hostStateId: 20 } }
];
const hostCandidates = [{ stateId: 10, name: 'Srbija' }, { stateId: 20, name: 'Makedonija' }];
const kosovo = { id: 1, name: 'Republika Kosovo', hostStateId: 10 };
const ilirida = { id: 2, name: 'Republika Ilirida', hostStateId: 20 };
const cities = (population) => [{ population }];

test('prvo Kosovo, pa Ilirida; uplate idu 3:1 u korist Kosova', () => {
  const funded = new Map();
  const movements = [];
  const order = [];
  for (let turn = 0; turn < 40; turn += 1) {
    const action = planFormStateKinAction({
      goals, hostCandidates, foreignBalance: 12000, movements: movements.map((entry) => ({ ...entry, funded: funded.get(entry.id) }))
    });
    const movement = action.type === 'found' ? [kosovo, ilirida].find((entry) => entry.name === action.name) : movements.find((entry) => entry.id === action.movementStateId);
    if (action.type === 'found') movements.push(movement);
    funded.set(movement.id, (funded.get(movement.id) ?? 0) + action.amount);
    order.push(`${action.type}:${movement.id}`);
  }
  assert.equal(order[0], 'found:1');
  assert.ok(order.indexOf('found:2') > 1, 'Ilirida tek poslije dopune Kosova');
  assert.equal(funded.get(1) / funded.get(2), 3);
});

test('ustanak Iliride ne trosi novac potreban za ustanak Kosova', () => {
  const movements = [
    { ...ilirida, uprisingTargets: [{ stateId: 20, name: 'Makedonija', cities: cities(50000) }] },
    { ...kosovo, uprisingTargets: [{ stateId: 10, name: 'Srbija', cities: cities(80000) }] }
  ];
  assert.equal(planFormStateKinAction({ goals, movements, foreignBalance: 30000 }).type, 'fund');
  assert.equal(planFormStateKinAction({ goals, movements, foreignBalance: 45000 }).name, 'Republika Kosovo');
  const waiting = { goals, movements, readyHostIds: new Set([20]) };
  assert.equal(planFormStateKinAction({ ...waiting, foreignBalance: 45000 }).name, 'Republika Ilirida');
  // Poslije nezavisnosti Kosova ostaje samo Ilirida.
  const after = planFormStateKinAction({ goals: goals.slice(1), movements: [movements[0]], foreignBalance: 30000 });
  assert.equal(after.name, 'Republika Ilirida');
});

test('cilj ulazi u ponudu ministra spoljnih poslova i bez opasnih susjeda', () => {
  const offer = planForeignOffer({
    env: { neighbors: [], own: 100, allied: 0 }, income: 25_000, budget: 100_000, goals: [{ cost: 5000, value: 5000, what: 'podrška: Republika Kosovo' }]
  });
  assert.deepEqual(offer.steps.map((step) => [step.cost, step.what]), [[5000, 'podrška: Republika Kosovo']]);
  assert.deepEqual(resolveAid(offer, 5000), [], 'podrška egzilu nije pomoć susjedu');
});

test('uplate se sabiraju po vladi u egzilu', async () => {
  const simulationId = await createEconomySimulation();
  const sponsorId = await stateIdByName(simulationId, 'Sever');
  const hostId = await stateIdByName(simulationId, 'Jug');
  const [nationality] = await all('SELECT id FROM simulation_nationalities WHERE simulation_id = ? LIMIT 1;', [simulationId]);
  const movement = await insertKinMovement(simulationId, { name: 'Pokret', nationalityId: nationality.id, sponsor: { id: sponsorId }, turnNumber: 0, hostStateId: hostId });
  for (const [target, amount] of [[movement.id, 10000], [movement.id, 5000], [hostId, 700]]) {
    await run(
      `INSERT INTO simulation_state_budget_transfers (simulation_id, from_state_id, to_state_id, transfer_mode, principal_amount, status)
       VALUES (?, ?, ?, 'grant', ?, 'completed');`, [simulationId, sponsorId, target, amount]
    );
  }
  assert.deepEqual([...await loadSponsorFunding(simulationId, sponsorId)], [[movement.id, 15000]]);
});

test('scenariji: Kosovo prvi cilj, Ilirida nizi, i poslije 2008.', () => {
  const { scenario } = getMapTemplate('balkan-1950').template;
  const bands = scenario.stateGoals['NR Albanija'].goalSchedule.filter((band) => band.fromYear >= 1997);
  assert.equal(bands.length, 2);
  for (const band of bands) {
    const forms = band.goals.filter((goal) => goal.kind === 'form_state');
    assert.deepEqual(forms.map((goal) => [goal.params.formedStateName, goal.params.hostStateName, goal.priority]), [
      ['Republika Kosovo', 'NR Srbija', 1], ['Republika Ilirida', 'NR Makedonija', 3]
    ]);
  }
  const later = getMapTemplate('balkan-1997').template.scenario.stateGoals.Albanija;
  const list = Array.isArray(later) ? later : later.goals;
  assert.equal(list[0].params.formedStateName, 'Republika Kosovo');
});
