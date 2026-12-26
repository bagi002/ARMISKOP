import assert from 'node:assert/strict';
import test from 'node:test';
import { buildStrategicOptions } from '../../src/companies/agent/agentStrategicOptions.js';
import { isUnderservedCategory, isVacantCategory } from '../../src/companies/portfolioPolicy.js';

// REQ-SW-237: ulazak u kategoriju bez proizvodjaca uz ozbiljnu nestasicu dobija blag dodatak korisnosti.
const WEIGHTS = { profit: 0.3, growth: 0.25, safety: 0.15, reliability: 0.1, innovation: 0.2 };
const PARAMS = {
  successorThreshold: 0.55, riskAversion: 1, researchShare: 0.25, categoryEntryThreshold: 0, maxCategories: 3, portfolioWidth: 6,
  targetUtilization: 0.85, investmentShare: 0.3, paybackTarget: 12, optimismCorrection: 1
};
const AIRCRAFT = { sizeShare: 0.059, growth: 0.5, averageAdjustment: -0.13, hhi: 1, signal: 0, closedShare: 0 };

function snapshot(aircraft) {
  return {
    turn: 20, company: { id: 1, cash: 500000, status: 'healthy' },
    finance: { developmentFund: 300000, freeCash: 400000, operatingProfit4: 10000 },
    products: [], projects: [], harvestedCategories: [], lastCategoryEntryTurn: -99,
    lines: [{ id: 1, category: 'helicopters', state: 'active', capacityPoints: 100, createdTurn: -20, investmentValue: 50000 }],
    competencies: [{ category: 'helicopters', techLevel: 0.4, hasLines: true }, { category: 'aircraft', techLevel: 0.4, hasLines: false }],
    market: { categories: { aircraft }, buyersPreferPrice: {} }
  };
}

const aircraftEntry = (stats) => buildStrategicOptions(snapshot(stats), PARAMS, WEIGHTS)
  .find((option) => option.type === 'ENTER_CATEGORY' && option.category === 'aircraft');

test('ispraznjena kategorija trazi da niko ne proizvodi i ozbiljnu nestasicu', () => {
  assert.equal(isVacantCategory({ producers: 0, supply: { shortage: true, severe: true } }), true);
  assert.equal(isVacantCategory({ producers: 0, supply: { shortage: true, severe: false } }), false);
  assert.equal(isVacantCategory({ producers: 1, supply: { shortage: true, severe: true } }), false);
  assert.equal(isVacantCategory({ supply: { shortage: true, severe: true } }), false);
});

test('ulazak u ispraznjenu kategoriju dobija dodatak koristi rasta i profita', () => {
  const severeWithProducer = aircraftEntry({ ...AIRCRAFT, producers: 3, supply: { shortage: true, severe: true } });
  const severeVacant = aircraftEntry({ ...AIRCRAFT, producers: 0, supply: { shortage: true, severe: true } });
  assert.equal(severeWithProducer.vacant, false);
  assert.equal(severeVacant.vacant, true);
  assert.match(severeVacant.reason, /bez proizvođača/);
  const attractivenessShift = 0.25 * (severeVacant.score - severeWithProducer.score) + 0.3 * 0.2 * (severeVacant.attractiveness - severeWithProducer.attractiveness);
  const bonus = severeVacant.utility - severeWithProducer.utility - attractivenessShift;
  // Dodatak koristi i polovina rizika ulaska (REQ-SW-774).
  assert.ok(bonus > 0.25 * 0.1 + 0.3 * 0.1);
});

test('bez ozbiljne nestasice nema dodatka iako niko ne proizvodi', () => {
  const option = aircraftEntry({ ...AIRCRAFT, producers: 0, supply: { shortage: true, severe: false } });
  assert.equal(option.vacant, false);
});

test('premalo proizvodjaca uz ozbiljnu nestasicu: najavljeni ulasci zatvaraju povlasticu (REQ-SW-774)', () => {
  const severe = { shortage: true, severe: true };
  assert.equal(isUnderservedCategory({ producers: 1, supply: severe }), true);
  assert.equal(isUnderservedCategory({ producers: 1, entrants: 1, supply: severe }), true);
  assert.equal(isUnderservedCategory({ producers: 1, entrants: 2, supply: severe }), false);
  assert.equal(isUnderservedCategory({ producers: 3, supply: severe }), false);
  assert.equal(isUnderservedCategory({ producers: 1, supply: { shortage: true, severe: false } }), false);
  const few = aircraftEntry({ ...AIRCRAFT, producers: 1, supply: severe });
  const crowded = aircraftEntry({ ...AIRCRAFT, producers: 1, entrants: 2, supply: severe });
  assert.match(few.reason, /premalo proizvođača/);
  assert.ok(few.utility > crowded.utility);
});
