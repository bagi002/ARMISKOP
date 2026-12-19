import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCommandQueue, countOpenItems, describeQueue } from '../../frontend/src/utils/stateCommandUi.js';
import { buildSparkline, buildStateTrends } from '../../frontend/src/utils/stateTrendsUi.js';
import { buildSettlementBars } from '../../frontend/src/utils/stateSettlementUi.js';
import { buildStateStanding, relationPercent } from '../../frontend/src/utils/stateStandingUi.js';

// Pregled "Moje drzave" kao komandni pult (REQ-SW-622).
test('odluke i upozorenja: spaja otvorene stavke, manjak budzeta i upozorenja; hitno prvo', () => {
  const summary = { counts: { pendingDecisions: 2, proposalsAwaiting: 1, incomingOffers: 0, peaceOffers: 1 } };
  const alerts = [
    { key: 'no-university', tone: 'info', title: 'Nema univerzitet', detail: '', action: { label: 'Izgradi', cityId: 5 } },
    { key: 'brain-drain', tone: 'warn', title: 'Odliv', detail: '', action: { label: 'Obrazovanje', tab: 'education' } },
    { key: 'declining', tone: 'bad', title: 'Fabrike padaju', detail: '', action: { label: 'Fabrike', tab: 'factories' } }
  ];
  const queue = buildCommandQueue({ summary, alerts, settlement: { after: -500 }, simulationId: 3 });
  assert.deepEqual(queue.map((item) => item.key), ['peace', 'decisions', 'settlement', 'alert-declining', 'proposals', 'alert-brain-drain', 'alert-no-university']);
  const byKey = Object.fromEntries(queue.map((item) => [item.key, item]));
  assert.equal(byKey.peace.action.to, '/simulations/3/wars?tab=peace');
  assert.equal(byKey.decisions.action.command, 'dispatch');
  assert.equal(byKey.proposals.action.command, 'inbox');
  assert.deepEqual(byKey.settlement.action, { label: 'Raspodjela budžeta', section: 'economy', view: 'budgets' });
  assert.equal(byKey['alert-brain-drain'].action.section, 'people', 'stari tab education vodi na Narod');
  assert.equal(byKey['alert-no-university'].action.to, '/simulations/3/cities/5?tab=universities&university=new');
  assert.equal(byKey.decisions.toneLabel, 'Hitno');
  assert.match(describeQueue(queue), /7 stavki · 4 hitno/);
  assert.deepEqual(buildCommandQueue({ summary: null, alerts: [], settlement: { after: 10 }, simulationId: 3 }), []);
  assert.equal(describeQueue([]), 'sve je pod kontrolom');
  // Bedž Pregleda (REQ-SW-956): ranije iz headquartersUi, koji poslije #473 više ne izvozi tu funkciju.
  assert.equal(countOpenItems(summary), 4);
  assert.equal(countOpenItems(null), 0);
});

test('trendovi: trenutna vrijednost, razlika prema proslom potezu, konfederacija sabira clanice', () => {
  const record = {
    state: { id: 1, members: [{ id: 2 }, { id: 3 }], population: 300, employed: 80, unemployed: 20, gdpPerCapita: 50 },
    education: { knowledge: { index: 7, rank: 2, rankedCount: 9 } }, armyPoints: 40
  };
  const statistics = { states: [
    { id: 2, series: [{ turnNumber: 1, population: 100, armyPoints: 10, unemploymentPercent: 10 }, { turnNumber: 2, population: 120, armyPoints: 15, unemploymentPercent: 20 }] },
    { id: 3, series: [{ turnNumber: 1, population: 100, armyPoints: 5, unemploymentPercent: 30 }, { turnNumber: 2, population: 100, armyPoints: 5, unemploymentPercent: 20 }] },
    { id: 9, series: [{ turnNumber: 1, population: 999 }] }
  ] };
  const trends = Object.fromEntries(buildStateTrends({ statistics, record }).map((trend) => [trend.key, trend]));
  assert.deepEqual(trends.population.points, [200, 220]);
  assert.equal(trends.population.direction, 'up');
  assert.equal(trends.population.value, '300', 'trenutna vrijednost iz zapisa drzave');
  assert.deepEqual(trends.armyPoints.points, [15, 20]);
  assert.equal(trends.employment.value, '80 %');
  assert.equal(trends.employment.points[0], 80, 'prosjek ponderisan stanovnistvom');
  assert.match(trends.knowledgeIndex.hint, /#2 od 9/);
  assert.match(buildStateTrends({ statistics: null, record }).find((trend) => trend.key === 'population').hint, /poslije prvog poteza/);
  assert.equal(buildSparkline([1, 2, 3], 10, 10).points, '0,8 5,5 10,2');
  assert.equal(buildSparkline([], 10, 10), null);
});

test('trake novca: segmenti po velicini, sirina srazmerna vecem toku', () => {
  const bars = buildSettlementBars({
    incomeForecast: { total: 50, items: [{ key: 'tax', label: 'Porez', amount: 20 }, { key: 'factories', label: 'Fabrike', amount: 30 }] },
    obligations: { total: 100, items: [{ key: 'upkeep', label: 'Vojska', amount: 100 }, { key: 'un', label: 'UN', amount: 0 }] }
  });
  assert.equal(bars.inflow.width, 50);
  assert.equal(bars.outflow.width, 100);
  assert.deepEqual(bars.inflow.segments.map((segment) => segment.key), ['factories', 'tax']);
  assert.equal(bars.outflow.segments.length, 1, 'nula se ne crta');
  assert.equal(buildSettlementBars({ incomeForecast: { total: 0, items: [] }, obligations: { total: 0, items: [] } }).inflow.width, 0);
});

test('ratovi i odnosi: moja strana, ko vodi, front, najbolji i najgori odnos, savezi', () => {
  const state = { id: 1, members: [{ id: 2 }], confederation: null };
  const wars = [
    { id: 7, name: 'Rat', status: 'active', sideAName: 'Mi', sideBName: 'Oni', leadingSide: 'B', netTerritoryForSideA: -300, activeBattleCount: 2, openNegotiationCount: 1, participants: [{ stateId: 2, side: 'A' }, { stateId: 9, side: 'B' }] },
    { id: 8, name: 'Tudji', status: 'active', participants: [{ stateId: 5, side: 'A' }] },
    { id: 9, name: 'Stari', status: 'completed', participants: [{ stateId: 1, side: 'A' }] }
  ];
  const relations = [{ stateId: 2, name: 'Clanica', value: 100 }, { stateId: 4, name: 'Prijatelj', value: 60 }, { stateId: 5, name: 'Neprijatelj', value: -70 }, { stateId: 6, name: 'Neutralan', value: 0 }];
  const treaties = [{ kind: 'alliance', status: 'active' }, { kind: 'trade', status: 'active' }, { kind: 'alliance', status: 'cancelled' }];
  const standing = buildStateStanding({ wars, relations, treaties, state, simulationId: 3 });
  assert.equal(standing.wars.length, 1);
  assert.deepEqual([standing.wars[0].enemy, standing.wars[0].leader.label, standing.wars[0].front, standing.wars[0].isNegotiating], ['Oni', 'Gubis', '▼ 300 km²', true]);
  assert.equal(standing.wars[0].to, '/simulations/3/wars/7');
  assert.deepEqual([standing.best.name, standing.worst.name], ['Prijatelj', 'Neprijatelj'], 'clanica se ne racuna');
  assert.deepEqual([standing.alliances, standing.activeTreaties], [1, 2]);
  assert.deepEqual([relationPercent(-100), relationPercent(0), relationPercent(100)], [0, 50, 100]);
});
