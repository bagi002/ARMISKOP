import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveSpecialModelBid } from '../../src/companies/developmentBidPolicy.js';
import { resolveLineStateTransition } from '../../src/companies/capacityPolicy.js';
import { resolveBaseValue, resolveDesignStats, resolveLevelFromStats, resolveWorkPoints } from '../../src/companies/productDesignPolicy.js';
import { describeUnmetCriteria, designSpecialModel, listReachDesigns, listUnmetCriteria, resolveReachStats } from '../../src/companies/specialModelPolicy.js';
import { resolveWeaponPrice } from '../../src/models/weaponPricingPolicy.js';
import {
  ABSOLUTE_SHARE, WEAPON_CATEGORY_LIMITS, resolveAbsoluteMaximum, resolveOverLimitShare, resolveProductionStats, resolveStandardMaximum, resolveStatShare
} from '../../../shared/weapons/weaponLimits.js';

// #1100 (REQ-SW-1483..1486): granica, apsolutni maksimum, penali i poseban model za tender.
const CATEGORIES = Object.keys(WEAPON_CATEGORY_LIMITS);
const rifle = (stats) => ({ category: 'small_arms', ...stats });
const tender = (criteria) => ({ category: 'small_arms', quantity: 500, deadlineTurn: null, minAttack: null, minDefense: null, minHealth: null, minPoints: null, ...criteria });

test('puška od 1 poena je u granici, a apsolutni maksimum je 20 % iznad granice u svakoj kategoriji', () => {
  assert.ok(resolveStandardMaximum('small_arms').points > 1.1);
  assert.deepEqual(resolveAbsoluteMaximum('small_arms').attack, 2.16);
  for (const category of CATEGORIES) {
    const standard = resolveStandardMaximum(category); const absolute = resolveAbsoluteMaximum(category);
    for (const key of ['attack', 'defense', 'health', 'points']) {
      assert.ok(Math.abs(absolute[key] / standard[key] - ABSOLUTE_SHARE) < 0.02, `${category} ${key}`);
    }
  }
});

test('u granici cijena i rad ostaju isti, a dio preko granice je tri do šest puta skuplji', () => {
  const top = rifle({ attack: 1.8, defense: 1.2, health: 2.4 });
  assert.equal(resolveBaseValue(top), resolveWeaponPrice(top));
  assert.deepEqual(resolveProductionStats('small_arms', top), { attack: 1.8, defense: 1.2, health: 2.4 });
  assert.ok(Math.abs(resolveProductionStats('small_arms', { attack: 2.16, defense: 1, health: 1 }).attack - (1.8 + 0.36 * 6)) < 1e-9);

  for (const category of CATEGORIES) {
    const at = (level) => ({ category, ...resolveDesignStats(category, level, 'balanced', { ceiling: ABSOLUTE_SHARE }) });
    const cost = [1, 1.1, 1.2].map((level) => resolveBaseValue(at(level)));
    const work = [1, 1.1, 1.2].map((level) => resolveWorkPoints(at(level)));
    assert.ok(cost[1] / cost[0] > 1.3 && cost[2] / cost[0] > 1.9, `${category} cijena ${cost}`);
    assert.ok(work[1] > work[0] * 1.3 && work[2] > work[1] * 1.3, `${category} rad ${work}`);
    assert.ok((cost[2] - cost[1]) > (cost[1] - cost[0]), `${category}: svaki sljedeći dio je skuplji`);
  }
});

test('obični modeli ne prelaze granicu, a nivo i udio se čitaju i preko nje', () => {
  const plain = resolveDesignStats('tanks', 1.2, 'attack');
  assert.ok(plain.attack <= WEAPON_CATEGORY_LIMITS.tanks.attack.max);
  assert.equal(resolveOverLimitShare('tanks', plain), 0);
  assert.equal(resolveStatShare('tanks', 'attack', 110), 1);
  assert.ok(Math.abs(resolveStatShare('tanks', 'attack', 121) - 1.1) < 1e-9);
  assert.ok(resolveLevelFromStats('small_arms', resolveAbsoluteMaximum('small_arms')) > 1.15);
});

test('poseban model cilja uslove i ne ide dalje od znanja firme', () => {
  assert.equal(designSpecialModel(tender({ minPoints: 1 }), 0.4), null);
  const design = designSpecialModel(tender({ minPoints: 1 }), 0.6);
  assert.deepEqual(listUnmetCriteria(design.stats, tender({ minPoints: 1 })), []);
  assert.equal(design.overLimitShare, 0);
  assert.ok(design.costMultiplier > 1, 'napor iznad znanja poskupljuje razvoj');
  const attack = designSpecialModel(tender({ minAttack: 1.5 }), 0.6);
  assert.equal(attack.mix, 'attack', 'najjeftiniji profil prati traženu osobinu');
  const over = designSpecialModel(tender({ minPoints: 1.38 }), 0.9);
  assert.ok(over.overLimitShare > 0.15 && over.overLimitSurcharge > 0.5);
  assert.ok(over.costMultiplier > 4 && over.extraTurns === 2);
  assert.deepEqual(designSpecialModel(tender({ minPoints: 1.39 }), 5).stats.attack, 2.16, 'ni najveće znanje ne prelazi apsolutni maksimum');
});

test('doseg firme raste sa znanjem i pokriva svaki profil koji može napraviti', () => {
  const reach = [0.25, 0.55, 0.9].map((level) => resolveReachStats('small_arms', level).points);
  assert.ok(reach[0] < 0.8 && reach[1] > 1 && reach[2] > 1.38);
  const designs = listReachDesigns('small_arms', 0.45);
  assert.equal(designs.length, 4);
  assert.ok(Math.max(...designs.map((entry) => entry.attack)) > resolveReachStats('small_arms', 0.45).attack);
});

test('razlog odbijanja kaže koja osobina ne prolazi i za koliko', () => {
  assert.equal(describeUnmetCriteria(rifle({ attack: 1.39, defense: 1, health: 2 }), tender({ minAttack: 1.8, minHealth: 1.5 })), 'napad 1,39 od traženih 1,8');
});

test('ponuda posebnog modela: preko granice je skuplja, a zauzete linije i kratak rok je odbijaju', () => {
  const freeTimeline = Array.from({ length: 30 }, () => 900);
  const bid = (criteria, changes = {}) => resolveSpecialModelBid({ tender: tender(criteria), techLevel: 0.9, cash: 9000000, turn: 4, freeTimeline, ...changes });
  const plain = bid({ minPoints: 1.15 }).bid; const over = bid({ minPoints: 1.38 }).bid;
  assert.equal(plain.details.mode, 'special');
  assert.ok(over.unitPrice > plain.unitPrice * 1.8);
  assert.ok(over.details.entryCost > plain.details.entryCost && over.details.projectTurns > plain.details.projectTurns);
  assert.equal(plain.details.batches.reduce((sum, batch) => sum + batch.quantity, 0), 500);
  assert.ok(plain.details.batches[0].offset >= 1 && plain.firstDeliveryTurn === 4 + plain.details.projectTurns + plain.details.batches[0].offset);
  assert.match(bid({ minPoints: 1.15 }, { freeTimeline: Array.from({ length: 30 }, () => 0) }).reason, /linije stižu/);
  assert.match(bid({ minPoints: 1.15, deadlineTurn: 6 }).reason, /traju \d+ poteza/);
  assert.match(bid({ minPoints: 1.15 }, { cash: -9000000 }).reason, /nema dovoljno novca/);
});

test('linija koja čeka poseban model ne ide u konzervaciju', () => {
  const next = (changes) => resolveLineStateTransition({ state: 'idle' }, { hasWork: false, idleTurns: 5, harvesting: false, inCrisis: false, ...changes });
  assert.equal(next({ isAwaited: true }), 'idle');
  assert.equal(next({}), 'mothballed');
  assert.equal(next({ isAwaited: true, hasWork: true }), 'active');
});
