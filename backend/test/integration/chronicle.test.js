import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';

const { detectChronicleChanges } = await import('../../src/chronicle/chronicleDetectors.js');
const { detectPoliticsChanges } = await import('../../src/chronicle/chroniclePoliticsDetectors.js');
const { buildChronicleEdition, mergeEvents } = await import('../../src/chronicle/chronicleEditionPolicy.js');
const { renderChronicleStory } = await import('../../src/chronicle/chronicleTemplates.js');
const { buildFrontEvents } = await import('../../src/chronicle/chronicleFrontReports.js');
const frontRepository = await import('../../src/repositories/simulationChronicleFrontRepository.js');
const { filterChronicleEditions, presentChronicleEdition } = await import('../../src/services/chronicle/chronicleEditionFilters.js');
const { executeSimulationNextTurnRecord } = await import('../../src/services/simulationNextTurnService.js');
const {
  getChronicleEdition,
  getLatestChronicleEdition,
  listChronicleEditionRecords
} = await import('../../src/services/chronicle/simulationChronicleService.js');

function state(name, values = {}) {
  return { name, budget: 100, territory: 100, population: 90000, armyPoints: 100, income: 100, unemployment: 10, capitalCityId: null, ...values };
}

function snapshot(states, cities = {}, world = {}) {
  return {
    states,
    stateNames: Object.fromEntries(Object.entries(states).map(([id, value]) => [id, value.name])),
    cities,
    world: { population: 0, unemploymentPercent: 0, activeWars: 0, armyPoints: 0, unTreasury: null, maxFactory: null, largestCityId: null, ...world }
  };
}

test('hronika: detektori promena izmedju dva snimka', () => {
  const prev = snapshot(
    { 1: state('A', { budget: 500 }), 2: state('B'), 3: state('C'), 4: state('D', { budget: 50 }), 5: state('E', { budget: 80 }) },
    { 10: { name: 'Grad', stateId: 2, occupiedFromStateId: null, isCapital: true, population: 1000 } },
    { unemploymentPercent: 10 }
  );
  // Nezaposlenost se poredi sa svetskim prosekom (REQ-SW-279): C 4% < 5%, B 31% > 20%.
  const next = snapshot(
    {
      1: state('A', { budget: 500, income: 130, population: 110000 }),
      2: state('B', { budget: -5, armyPoints: 200, unemployment: 31 }),
      3: state('C', { budget: 900, unemployment: 4 }),
      4: state('D', { budget: 200 }),
      5: state('E', { budget: 80 })
    },
    { 10: { name: 'Grad', stateId: 1, occupiedFromStateId: 2, isCapital: true, population: 1000 } },
    { unemploymentPercent: 10 }
  );
  const events = detectChronicleChanges(prev, next, 5);
  const types = events.map((event) => event.type);
  assert.ok(types.includes('leader_change'));
  // Ulazak u top 3 i promena prihoda za 20% nisu vesti (REQ-SW-239, REQ-SW-279).
  assert.ok(!types.includes('top_entry'));
  assert.ok(!types.includes('income_change'));
  assert.ok(types.includes('population_milestone'));
  assert.ok(types.includes('unemployment_low'));
  assert.ok(types.includes('unemployment_high'));
  assert.ok(types.includes('army_growth'));
  assert.ok(types.includes('budget_negative'));
  const occupied = events.find((event) => event.type === 'city_occupied');
  assert.equal(occupied.importance, 80);
  assert.equal(occupied.payload.state.id, 1);
  assert.equal(occupied.payload.other.id, 2);
  assert.deepEqual(detectChronicleChanges(null, next, 5), []);
});

test('hronika: egzil samo za obicnu drzavu bez ijedne celije (Issue #126)', () => {
  const states = { 1: state('Drzava'), 2: state('Konfederacija', { isConfederation: true }), 3: state('Sa celijom'), 4: state('Ujedinjena') };
  const cities = { 10: { name: 'Grad', stateId: 3, occupiedFromStateId: null, isCapital: true, population: 1000 } };
  const taken = { 10: { ...cities[10], stateId: 5, occupiedFromStateId: 1 } };
  const exiles = (prev, next) => detectPoliticsChanges(prev, next, 5)
    .filter((event) => event.type === 'government_exile').map((event) => event.payload.state.id);
  const next = { ...snapshot(states, taken), controlledStateIds: [3], unifiedStateIds: [4] };

  assert.deepEqual(exiles({ ...snapshot(states, cities), controlledStateIds: [1, 2, 3, 4] }, next), [1]);
  // Stari snimak nema spisak drzalaca, pa vazi povrsina; bez mape nema vijesti.
  assert.deepEqual(exiles(snapshot(states, cities), next), [1]);
  assert.deepEqual(exiles(snapshot(states, cities), { ...next, controlledStateIds: null }), []);
  assert.deepEqual(exiles({ ...snapshot(states, cities), controlledStateIds: [3] }, next), []);
});

const FRONT_DATA = {
  rounds: [{
    battle_id: 3, round_number: 2, front_position_before: 100, front_position_after: 400,
    attacker_air_points: 900, attacker_ground_points: 2000, defender_air_points: 300, defender_ground_points: 1500,
    battle_name: 'Bitka za most', war_id: 7, status: 'active', attacker_side: 'A', attacker_state_id: 1, defender_state_id: 2,
    attacker_state_name: 'Sever', defender_state_name: 'Jug', target_territory: 1000, backline_territory: 800, war_name: 'Rat'
  }],
  casualties: [
    { battle_id: 3, side: 'attacker', war_side: 'A', weapon_name: 'Tenk', units: 4, points: 40 },
    { battle_id: 3, side: 'defender', war_side: 'B', weapon_name: 'Top', units: 10, points: 50 },
    { battle_id: 3, side: 'defender', war_side: 'B', weapon_name: 'Tenk', units: 2, points: 20 }
  ],
  wars: [{ id: 7, name: 'Rat', side_a_name: 'Sever', side_b_name: 'Jug', status: 'active', start_turn_number: 1 }],
  battles: [
    { id: 3, war_id: 7, status: 'active', attacker_side: 'A', front_position: 400, outcome: null, territory_transfer: 0 },
    { id: 2, war_id: 7, status: 'completed', attacker_side: 'B', front_position: 0, outcome: 'attacker_gain', territory_transfer: 150 }
  ],
  warCasualties: [{ war_id: 7, war_side: 'A', units: 9, points: 90 }, { war_id: 7, war_side: 'B', units: 20, points: 120 }]
};

test('hronika: izvestaj sa bojista i stanje u ratu', () => {
  const [battle, war] = buildFrontEvents(FRONT_DATA, 4);
  assert.equal(battle.payload.shift, undefined, 'bitka ne pomera front');
  assert.equal(battle.payload.position, undefined);
  assert.deepEqual(battle.payload.losses.defender.top[0], { name: 'Top', units: 10 });
  assert.equal(war.payload.duration, 3);
  assert.deepEqual(war.payload.territory, { A: 400, B: 150 });
  assert.equal(war.payload.momentum, undefined);
  assert.equal(war.payload.lossesTurn.B.units, 12);
  assert.equal(war.payload.leader, 'A');

  const story = renderChronicleStory(battle, 1, 4);
  assert.doesNotMatch(`${story.title} ${story.body}`, /pomer|front|km2 u zaledje|napredovao/i);
  assert.match(story.title, /gubitke/);
  assert.match(story.body, /prevlast u vazduhu/);
  assert.ok(story.details.some((detail) => detail.includes('Top x10')));
  assert.equal(story.links[0].kind, 'battle');
  assert.ok(renderChronicleStory(war, 1, 4).details.some((detail) => detail.includes('Teritorijalni bilans')));
});

test('hronika: teritorijalni bilans se izostavlja kad su obe vrijednosti 0', () => {
  const [, war] = buildFrontEvents(FRONT_DATA, 4);
  const zero = { ...war, payload: { ...war.payload, territory: { A: 0, B: 0 } } };
  assert.ok(!renderChronicleStory(zero, 1, 4).details.some((detail) => detail.includes('Teritorijalni bilans')));
});

test('hronika: izvestaj se pripaja vesti o zavrsetku, tekst je deterministicki', () => {
  const [battleReport, warReport] = buildFrontEvents(FRONT_DATA, 4);
  const events = [
    battleReport,
    warReport,
    { key: 'war_end:7', type: 'war_end', category: 'war', importance: 85, payload: { warId: 7, warName: 'Rat', sideA: 'A', sideB: 'B', reason: 'side_destroyed' } }
  ];
  const merged = mergeEvents(events);
  assert.deepEqual(merged.map((event) => event.key), ['battle_report:3:4', 'war_end:7']);
  const first = renderChronicleStory(merged[1], 1, 3);
  assert.deepEqual(renderChronicleStory(merged[1], 1, 3), first);
  assert.match(first.body, /Rat traje/);
  assert.deepEqual(first.links, [{ kind: 'war', id: 7, label: 'Rat' }]);

  const edition = buildChronicleEdition({
    simulationId: 1,
    turn: { turnNumber: 3, year: 2030, month: 4 },
    events,
    previousSnapshot: snapshot({}, {}, { population: 100 }),
    snapshot: snapshot({}, {}, { population: 150 })
  });
  assert.equal(edition.lead.key, 'war_end:7');
  assert.equal(edition.headline, edition.lead.title);
  assert.equal(edition.headline, first.title);
  assert.equal(edition.stories.length, 1);
  assert.deepEqual(edition.frontline.map((story) => story.key), ['war_end:7', 'battle_report:3:4']);
  assert.equal(edition.stats.find((stat) => stat.key === 'population').delta, 50);
});

test('hronika: arhivsko izdanje prikazuje ostale teme bez ponavljanja glavnog naslova', () => {
  const lead = { title: 'Staro izdanje', category: 'war' };
  const content = {
    lead,
    editorial: 'Stari uvodnik: "Staro izdanje".',
    stories: [{ category: 'war' }, { category: 'economy' }, { category: 'economy' }, { category: 'un' }]
  };
  const edition = presentChronicleEdition({ content });
  assert.equal(edition.lead, lead);
  assert.equal(edition.editorial, 'U ovom broju pratimo i promjene u privredi i odluke u Ujedinjenim nacijama.');
  assert.equal(presentChronicleEdition({ content: { lead, stories: [{ category: 'war' }] } }).editorial, null);
});

test('hronika: vijest o sporazumu zadržava podatke iz događaja bez dvostruke interpunkcije', () => {
  const note = 'Sporazum o trgovini važi do kraja godine.';
  const payload = { first: { id: 1, name: 'Alfa' }, second: { id: 2, name: 'Beta' }, note };
  const event = { key: 'sporazum:1', type: 'diplo_treaty_signed', category: 'politics', importance: 50, payload };
  const story = renderChronicleStory(event, 1, 3);
  assert.equal(story.body, note);
  assert.deepEqual(story.links.map(({ id }) => id), [1, 2]);
});

test('hronika: filteri arhive po tekstu, kategoriji, drzavi i godini', () => {
  const story = (title, category, stateId) => ({ title, body: '', category, links: [{ kind: 'state', id: stateId, label: 'X' }] });
  const editions = [
    { turnNumber: 2, year: 2031, month: 1, headline: 'H2', content: { lead: story('Rat izbio', 'war', 1), stories: [], briefs: [] } },
    { turnNumber: 1, year: 2030, month: 10, headline: 'H1', content: { lead: story('Prihod raste', 'economy', 2), stories: [], briefs: [] } }
  ];
  assert.deepEqual(filterChronicleEditions(editions, { q: 'rat' }).map((e) => e.turnNumber), [2]);
  assert.deepEqual(filterChronicleEditions(editions, { category: 'economy' }).map((e) => e.turnNumber), [1]);
  assert.deepEqual(filterChronicleEditions(editions, { stateId: '1' }).map((e) => e.turnNumber), [2]);
  assert.deepEqual(filterChronicleEditions(editions, { year: '2030' }).map((e) => e.turnNumber), [1]);
  assert.equal(filterChronicleEditions(editions, {}).length, 2);
});

test('hronika: izdanje posle poteza, bez ponavljanja dogadjaja', async () => {
  const simulationId = await createEconomySimulation();
  const jugId = await stateIdByName(simulationId, 'Jug');

  await executeSimulationNextTurnRecord(simulationId);
  const first = await getLatestChronicleEdition(simulationId);
  assert.equal(first.turnNumber, 1);
  assert.equal(first.stats.length, 5);

  await setStateBudget(jugId, -1000000000);
  await executeSimulationNextTurnRecord(simulationId);
  const second = await getLatestChronicleEdition(simulationId);
  assert.equal(second.turnNumber, 2);
  const stories = [second.lead, ...second.stories, ...second.briefs].filter(Boolean);
  assert.ok(stories.some((story) => story.type === 'budget_negative' && story.links[0].id === jugId));

  // `subjects` je stanje u trenutku čitanja (REQ-SW-1455), a samo izdanje se ne mijenja.
  const withoutSubjects = ({ subjects, ...edition }) => edition;
  assert.deepEqual(withoutSubjects(await getChronicleEdition(simulationId, 1)), withoutSubjects(first));
  const [eventCount] = await all('SELECT COUNT(*) AS count FROM simulation_chronicle_events WHERE simulation_id = ?;', [simulationId]);
  await getLatestChronicleEdition(simulationId);
  const [eventCountAgain] = await all('SELECT COUNT(*) AS count FROM simulation_chronicle_events WHERE simulation_id = ?;', [simulationId]);
  assert.equal(eventCountAgain.count, eventCount.count);
  const { editions } = await listChronicleEditionRecords(simulationId, {});
  assert.deepEqual(editions.map((edition) => edition.turnNumber), [2, 1]);
  await assert.rejects(() => getChronicleEdition(simulationId, 9), { code: 'chronicle_edition_not_found' });

  assert.deepEqual(await frontRepository.listTurnRounds(simulationId, 2), []);
  assert.deepEqual(await frontRepository.listTurnCasualties(simulationId, 2), []);
  assert.deepEqual(await frontRepository.listWarRows([999999]), []);
  assert.deepEqual(await frontRepository.listWarBattles([999999]), []);
  assert.deepEqual(await frontRepository.listWarCasualtyTotals([999999]), []);
});
