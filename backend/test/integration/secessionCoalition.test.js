import test from 'node:test';
import assert from 'node:assert/strict';
import {
  all, createArmyWithUnit, createConfederation, createSimulation, createState, removeTemporaryDatabase, strongTank
} from '../helpers/warBattleTestHarness.js';
import {
  assessSecessionChance, findBlocWave, planSecessionCoordination, wantsOpportuneSecession
} from '../../../shared/confederation/index.js';

const { run } = await import('../../src/config/database.js');
const { declareIndependence } = await import('../../src/services/confederation/independenceService.js');
const { renderChronicleStory } = await import('../../src/chronicle/chronicleTemplates.js');
const { listSecessionTalksChronicleEvents } = await import('../../src/repositories/simulationChronicleSecessionTalksRepository.js');
const { listTreatyChronicleEvents } = await import('../../src/repositories/simulationChronicleTreatyRepository.js');
const { loadDiplomacyOverview, loadStateRelations } = await import('../../src/repositories/diplomacy/diplomacyReadRepository.js');
const { FOREIGN_SUPPORT_HANDLERS } = await import('../../src/services/foreign/foreignSupportHandlers.js');

test.after(removeTemporaryDatabase);

// REQ-SW-860: sansa raste sa saveznicima (puna snaga od 70% zelje ili uz dogovor) i stranom podrskom.
test('sansa otcjepljenja: sama slaba republika ceka, sa saveznicima ima sansu', () => {
  const alone = assessSecessionChance({ republicPoints: 100, federalPoints: 400 });
  assert.equal(alone.chance, 20);
  assert.equal(alone.ready, false);
  const partners = [
    { name: 'Slovenija', points: 60, independenceDesire: 80 },
    { name: 'BiH', points: 80, independenceDesire: 60 }
  ];
  const bloc = assessSecessionChance({ republicPoints: 100, federalPoints: 400, partners });
  assert.equal(bloc.chance, 43);
  assert.equal(bloc.ready, true);
  assert.match(bloc.reason, /saveznici: Slovenija, BiH/);
  const pact = assessSecessionChance({ republicPoints: 100, federalPoints: 400, partners: [{ ...partners[1], pact: true }] });
  assert.equal(pact.chance, 36);
  assert.equal(assessSecessionChance({ republicPoints: 100, federalPoints: 400, foreignSupport: 5 }).chance, 35);
  assert.equal(assessSecessionChance({ republicPoints: 100, federalPoints: 120 }).ready, true);
  assert.equal(assessSecessionChance({ republicPoints: 0, federalPoints: 50 }).chance, 0);
});

// REQ-SW-861 / REQ-SW-863: lobiranje i talas bloka.
test('plan lobiranja i talas saveznika iz dogovora', () => {
  const plan = planSecessionCoordination({
    partners: [{ stateId: 2, name: 'Slovenija', independenceDesire: 60 }, { stateId: 3, name: 'BiH', independenceDesire: 75, pact: true }],
    foreign: [
      { stateId: 7, name: 'Austrija', relation: 10 }, { stateId: 8, name: 'Italija', relation: -5 },
      { stateId: 9, name: 'Njemačka', relation: 30 }, { stateId: 10, name: 'Mađarska', relation: 0 }, { stateId: 11, name: 'Grčka', relation: 1 }
    ]
  });
  assert.deepEqual(plan.allies.map(({ stateId, newPact, desireDelta }) => [stateId, newPact, desireDelta]), [[2, true, 1], [3, false, 0]]);
  assert.deepEqual(plan.supporters.map((entry) => entry.stateId), [9, 7, 11]);
  assert.equal(planSecessionCoordination({}), null);

  const secessions = [{ name: 'Hrvatska', stateId: 4, declaredTurn: 10, atWar: false, bloc: true }];
  assert.equal(findBlocWave({ secessions, turnNumber: 16 })?.name, 'Hrvatska');
  assert.equal(findBlocWave({ secessions, turnNumber: 17 }), null);
  assert.equal(findBlocWave({ secessions: [{ ...secessions[0], atWar: true }], turnNumber: 40 })?.name, 'Hrvatska');
  assert.equal(findBlocWave({ secessions: [{ ...secessions[0], bloc: false }], turnNumber: 11 }), null);
  assert.equal(wantsOpportuneSecession({ independenceDesire: 50, relation: 20, bloc: true }), true);
  assert.equal(wantsOpportuneSecession({ independenceDesire: 49, relation: 20, bloc: true }), false);
});

async function seedBloc() {
  const simulationId = await createSimulation('Uskladjeno otcjepljenje');
  const [serbia, croatia, slovenia, macedonia] = [
    await createState(simulationId, 'Srbija', 50000), await createState(simulationId, 'Hrvatska', 40000),
    await createState(simulationId, 'Slovenija', 20000), await createState(simulationId, 'Makedonija', 20000)
  ];
  const austria = await createState(simulationId, 'Austrija', 30000);
  const federation = await createConfederation(simulationId, 'SFRJ', [serbia, croatia, slovenia, macedonia]);
  const setStance = (stateId, bias, desire) => run(
    'UPDATE simulation_confederation_members SET power_bias = ?, independence_desire = ? WHERE member_state_id = ?;', [bias, desire, stateId]
  );
  await setStance(serbia, 70, 0);
  await setStance(croatia, -30, 80);
  await setStance(slovenia, -20, 60);
  await createArmyWithUnit(simulationId, federation, 'JNA', 'Federalna jedinica', [{ ...strongTank, quantity: 30 }]);
  await createArmyWithUnit(simulationId, serbia, 'Vojska Srbije', 'Lojalna jedinica', [strongTank]);
  await createArmyWithUnit(simulationId, croatia, 'Vojska Hrvatske', 'Republicka jedinica', [{ ...strongTank, quantity: 5 }]);
  const relationOf = (left, right) => ([left, right].includes(federation) ? -50 : 10);
  const worldOf = (stateId, stateName) => ({ simulationId, stateId, stateName, enemies: new Map(), holderByCell: new Map(), relationOf });
  const params = { leaveRelation: -20, leaveForKinState: false, contributionPercent: 10 };
  const handler = FOREIGN_SUPPORT_HANDLERS['foreign.confederation'];
  const plan = (world) => handler.plan(world, params);
  const execute = async (world, turnNumber) => {
    const report = { done: [], failed: [], skipped: [], notes: [] };
    await handler.execute({ simulationId, world, plan: await plan(world), params, report, turnNumber });
  };
  return { simulationId, croatia, slovenia, austria, federation, worldOf, plan, execute };
}

const desireOf = async (simulationId, stateId) => Number((await all(
  'SELECT independence_desire FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;', [simulationId, stateId]
))[0].independence_desire);

// REQ-SW-860..863: Hrvatska ne ide sama; lobira, sklapa dogovor, proglasava sa saveznikom, a Slovenija slijedi u talasu.
test('slaba republika ceka saveznike, lobira i pokrece talas', async () => {
  const { simulationId, croatia, slovenia, austria, worldOf, plan, execute } = await seedBloc();
  const croatiaWorld = worldOf(croatia, 'Hrvatska');
  const waiting = await plan(croatiaWorld);
  assert.equal(waiting.actions.some(({ action }) => action === 'declare_independence'), false);
  assert.match(waiting.notes.join(' '), /Otcjepljenje odloženo: šansa \d+% \(sama \d+%, saveznici: Slovenija/);
  const coordination = waiting.actions.find(({ action }) => action === 'secession_coordination');
  assert.deepEqual(coordination.allies.map((ally) => ally.stateId), [slovenia]);
  assert.ok(coordination.supporters.some((entry) => entry.stateId === austria));

  await execute(croatiaWorld, 3);
  await execute(croatiaWorld, 3);
  const events = await all('SELECT kind, state_b_id FROM simulation_relation_events WHERE simulation_id = ? ORDER BY id;', [simulationId]);
  assert.deepEqual(events.map((row) => row.kind).sort(), ['secession_coordination', 'secession_foreign_lobby', 'secession_pact', 'secession_preparation']);
  assert.equal(await desireOf(simulationId, slovenia), 61);

  // REQ-SW-892: javna vijest je neutralna razgovorna vijest (bez saveza, bez ishoda), samo pri prvom kontaktu para.
  const talks = await listSecessionTalksChronicleEvents(simulationId, 3);
  assert.equal(talks.length, 2);
  assert.ok(talks.every((event) => event.type === 'diplo_secession_talks'));
  const treaty = await listTreatyChronicleEvents(simulationId, 3);
  assert.equal(treaty.some((event) => /secession/.test(event.type)), false);
  talks.forEach((event, index) => {
    for (let variant = 0; variant < 5; variant += 1) {
      const story = renderChronicleStory({ ...event, key: `${event.key}:${variant}${index}` }, simulationId, 3 + variant);
      assert.match(story.title, /Hrvatska|Slovenija|Austrija/);
      assert.doesNotMatch(`${story.title} ${story.body}`, /savez|dogovor(?!a)|nezavisnost|izlas|izlaz|konfederacij/i);
    }
  });
  // Tajni dogadjaji ne ulaze u opsti pregled diplomatije, a ucesnik ih vidi na svojoj stranici.
  assert.equal((await loadDiplomacyOverview(simulationId)).events.some((event) => /secession/.test(event.kind)), false);
  assert.equal((await loadStateRelations(simulationId, croatia, { hidePrivate: true })).events.some((event) => /secession/.test(event.kind)), false);
  assert.equal((await loadStateRelations(simulationId, croatia)).events.some((event) => event.kind === 'secession_pact'), true);

  // Slovenija ima vojsku i dogovor: sansa prelazi 40%, ali je Hrvatska jos nespremna (REQ-SW-896) pa se priprema do roka.
  await createArmyWithUnit(simulationId, slovenia, 'Teritorijalna odbrana', 'Republicka jedinica', [{ ...strongTank, quantity: 20 }]);
  assert.equal((await plan(croatiaWorld)).actions.some(({ action }) => action === 'declare_independence'), false);
  for (let turn = 4; turn <= 8; turn += 1) await execute(croatiaWorld, turn);
  const [declare] = (await plan(croatiaWorld)).actions;
  assert.equal(declare.action, 'declare_independence');
  assert.match(declare.reason, /šansa \d+%.*saveznici: Slovenija/);

  await declareIndependence(simulationId, croatia);
  const [wave] = (await plan(worldOf(slovenia, 'Slovenija'))).actions;
  assert.equal(wave.action, 'declare_independence');
  assert.match(wave.reason, /Hrvatska iz dogovora republika je proglasila nezavisnost, talas/);
});
