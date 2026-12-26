import assert from 'node:assert/strict';
import test from 'node:test';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import {
  buildUnResolutionPayload, decideResolutionVote, planImfBundle, planMinistry, resolveForeignDesire, summarizeResolution,
  MINISTRY_DIRECTIVES
} from '../../../shared/government/index.js';
import { planPeaceDeployment } from '../../../shared/military/generalPeacePlanner.js';
import { buildResolutionDocument } from '../../src/chronicle/chronicleResolutionDocument.js';
import { normalizeResolutionPayload } from '../../src/services/simulationUnResolutionValidation.js';

// REQ-SW-718 / REQ-SW-719: unapredjenja AI generala, ministra spoljnih poslova i ministra industrije.
const world = { stateId: 1, stateName: 'Grcka', ownStates: new Set([1]), allies: new Set(), enemies: new Set([3]) };
const loan = (id, toStateId, extra = {}) => ({
  id, toStateId, toStateName: `Drzava ${toStateId}`, principalAmount: 10_000, status: 'proposed', resolutionId: null,
  proposedYear: 1967, proposedMonth: 1, ...extra
});

test('MMF: glasac vidi kredit u rezoluciji (ranije uzdrzan "nizak interes")', () => {
  const params = { resolutionVoteRelation: 20, resolutionAgainstRelation: -20, acceptUnTaxPercent: 1 };
  const vote = (loans, treasuryBudget = 100_000) => decideResolutionVote({
    ...summarizeResolution({ proposerStateId: 9, imfLoanIds: loans.map((entry) => entry.id), imfLoans: loans }, world, { treasuryBudget }),
    proposerRelation: 1
  }, params);
  assert.equal(vote([loan(1, 5)]).vote, 'yes');
  assert.equal(vote([loan(1, 1)]).vote, 'yes');
  assert.equal(vote([loan(1, 3)]).vote, 'no');
  assert.equal(vote([loan(1, 5)], 5_000).vote, 'no');
  const nonMember = decideResolutionVote({
    ...summarizeResolution({ proposerStateId: 9, imfLoanIds: [1], imfLoans: [loan(1, 77)] }, world, { budgets: new Map([[5, 1], [9, 1]]) }),
    proposerRelation: 50
  }, { resolutionVoteRelation: 20, resolutionAgainstRelation: -20, acceptUnTaxPercent: 1 });
  assert.equal(nonMember.vote, 'no', 'MMF kredit samo clanicama UN');
});

test('MMF paket: zahtjevi se skupljaju u jednu rezoluciju', () => {
  const now = 1967 * 12;
  const memberStates = [5, 6, 7, 8].map((stateId) => ({ stateId }));
  assert.equal(planImfBundle({ memberStates, imfLoans: [loan(1, 5)] }, now), null, 'jedan svjez zahtjev ceka');
  assert.equal(planImfBundle({ memberStates, imfLoans: [loan(1, 5, { proposedYear: 1966, proposedMonth: 6 })] }, now).loanIds.length, 1, 'dugo ceka: sam');
  const bundle = planImfBundle({
    memberStates, imfLoans: [loan(1, 5), loan(2, 6), loan(3, 7, { resolutionId: 40 }), loan(4, 8, { status: 'approved' }), loan(5, 77)]
  }, now);
  assert.deepEqual(bundle.loanIds, [1, 2], 'bez kredita vec u rezoluciji, odobrenih i za drzavu van UN');
  const payload = normalizeResolutionPayload(buildUnResolutionPayload(world, bundle));
  assert.deepEqual(payload.imfLoanIds, [1, 2]);
  assert.match(payload.title, /Paket MMF kredita \(2\)/);
});

test('tekst usvojene MMF rezolucije navodi kredite kao odredbe', () => {
  const document = buildResolutionDocument({ resolution_number: 1001, title: 'Paket', description: 'x' }, {
    imfLoans: [{ toStateName: 'NR Bugarska', principalAmount: 10_000, interestPercent: 5, installmentCount: 12 }]
  });
  assert.equal(document.sections.length, 1);
  assert.match(document.sections[0].articles[0], /NR Bugarska/);
});

test('kasa spoljnih poslova trazi novac za grantove kada ima susjeda sa slabim odnosom', () => {
  const grants = { enabled: true, params: { minRelation: -30, targetRelation: 50 } };
  const desire = resolveForeignDesire({ cap: 1_000_000, grants, neighbors: [{ name: 'A', relation: 10 }, { name: 'B', relation: 80 }] });
  assert.equal(desire.desired, 20_000);
  assert.equal(resolveForeignDesire({ cap: 1_000_000, grants, neighbors: [{ name: 'B', relation: 80 }] }).desired, 0);
});

test('ministar industrije: novac ne ide samo u najveci grad, gradovi bez fabrike dobijaju fabriku', () => {
  const directive = { ...MINISTRY_DIRECTIVES.industry.policy.defaultDirective(), enabled: true };
  const factory = { id: 7, name: 'Kombinat', xp: 30000, level: 15, engineerEffects: {}, xpPointCost: 300, decayReduction: 0 };
  const city = (id, population, factories, unemploymentPercent) => ({
    id, name: `Grad ${id}`, population, unemploymentPercent, isOccupied: false, ownSharePercent: 100, factories
  });
  const cities = [city(1, 900_000, [factory], 30), city(2, 30_000, [], 100), city(3, 25_000, [], 100)];
  const plan = planMinistry('industry', { pot: 400_000, cities }, directive);
  const built = plan.actions.filter((action) => action.type === 'build').map((action) => action.cityId);
  assert.ok(built.includes(2) && built.includes(3), `gradnja: ${built}`);
});

test('general u miru siri garnizone po teritoriji umjesto da ih gomila uz jednu granicu', () => {
  const COLS = 40;
  const cell = (col, row) => row * COLS + col;
  const holderByCell = new Map();
  for (let row = 0; row < 10; row += 1) for (let col = 0; col < COLS; col += 1) holderByCell.set(cell(col, row), col < 39 ? 1 : 2);
  const peaceWorld = {
    stateId: 1, grid: createHexGrid(COLS, 10), holderByCell, ownStates: new Set([1]),
    relations: { enemies: {}, allies: {}, ownStates: { 1: [1] }, passage: {} },
    cities: [
      { id: 1, name: 'Granica A', cell: cell(38, 4) }, { id: 2, name: 'Granica B', cell: cell(37, 5) },
      { id: 3, name: 'Sredina', cell: cell(20, 4) }, { id: 4, name: 'Zapad', cell: cell(2, 4) }
    ],
    units: [{ id: 99, armyId: 20, stateId: 2, cell: cell(39, 4), strength: 100, zone: 'active' }],
    armyUnits: []
  };
  const pool = [1, 2, 3].map((id) => ({ id, unitIds: [id], cell: cell(20, 5), strength: 20, kind: 'ground', zone: 'active' }));
  const { assignments } = planPeaceDeployment(peaceWorld, pool);
  const cities = assignments.map(({ sector }) => sector.cityId).sort();
  assert.ok(cities.includes(1) || cities.includes(2), 'granica je pokrivena');
  assert.ok(!(cities.includes(1) && cities.includes(2)), 'ne dva garnizona na istoj granici');
  assert.ok(cities.includes(4), 'udaljeni zapad dobija garnizon');
});
