import assert from 'node:assert/strict';
import test from 'node:test';
import { buildStrengthComparison } from '../src/combat/battleStrengthComparisonPolicy.js';
import { resolveRoundCombatPoints } from '../src/combat/combatPointsPolicy.js';
import {
  buildStrengthMetricRows,
  formatShareRatio,
  resolveAirVerdict,
  resolveDomainVerdict,
  resolveFrontEstimate,
  resolveSharePercents
} from '../../frontend/src/utils/battleStrengthUi.js';

function stack(stackId, category, attack, defense, health, quantity) {
  return { stackId, engagementId: stackId, groupId: stackId, name: category, category, attack, defense, health, quantity };
}

const attackerStacks = [stack(1, 'tanks', 100, 50, 100, 6), stack(2, 'aircraft', 200, 60, 200, 2)];
const defenderStacks = [stack(3, 'tanks', 30, 20, 100, 4), stack(4, 'pvo', 50, 40, 70, 1)];

test('poredjenje koristi iste fondove kao borbeni obracun i sirove ATK/DEF po domenu', () => {
  const points = resolveRoundCombatPoints(attackerStacks, defenderStacks);
  const comparison = buildStrengthComparison({
    source: 'live',
    points,
    carriedDamage: { attacker: { ground: 12 } },
    battle: { targetTerritory: 100 },
    stacks: { attacker: attackerStacks, defender: defenderStacks }
  });

  assert.equal(comparison.ground.attacker.fund, points.attacker.groundPoints);
  assert.equal(comparison.ground.attacker.attack, 1000);
  assert.equal(comparison.ground.defender.defense, 120);
  assert.equal(comparison.ground.attacker.health, 600);
  assert.equal(comparison.air.attacker.health, 400);
  assert.equal(comparison.air.defender.health, 70, 'HELTH vazduha su avioni i PVO');
  assert.equal(comparison.ground.attacker.carried, 12);
  assert.equal(comparison.ground.leader, 'attacker');
  assert.equal(comparison.air.defender.attack, 50, 'ATK PVO se racuna jer napad ima avione');
  assert.equal(comparison.air.attacker.defense, 120);
  assert.equal(comparison.air.leader, 'defender');
  assert.ok(comparison.push.attacker <= comparison.ground.attacker.fund, 'prodor ogranicava manevarska snaga');
  assert.equal(comparison.push.estimatedFrontShift, 25, 'cetvrtina dubine operacije ogranicava jak prodor');
});

test('bez vazdusnih snaga i sa jednakim fondovima presuda je jasna', () => {
  const points = {
    attacker: { categoryTotals: {}, airPoints: 0, groundPoints: 100 },
    defender: { categoryTotals: {}, airPoints: 0, groundPoints: 98 }
  };
  const comparison = buildStrengthComparison({ source: 'last_round', points });

  assert.equal(comparison.air.leader, 'none');
  assert.equal(comparison.air.attackerShare, 0.5);
  assert.equal(comparison.ground.leader, 'even');
  assert.equal(comparison.push.estimatedFrontShift, null);
});

test('UI presuda i procena fronta su citljive', () => {
  assert.equal(resolveDomainVerdict(300, 100, 'attacker', 'na kopnu'), 'Napad nadjacava na kopnu 3,0x.');
  assert.equal(resolveDomainVerdict(0, 50, 'defender', 'u vazduhu'), 'Samo odbrana ima snage u vazduhu.');
  assert.equal(resolveDomainVerdict(0, 0, 'none', 'u vazduhu'), 'Nijedna strana nema snage u vazduhu.');
  assert.equal(resolveDomainVerdict(100, 98, 'even', 'na kopnu'), 'Snage su priblizno izjednacene na kopnu.');
  assert.match(resolveFrontEstimate(-7250), /odbrana potiskuje napad za oko 7.250 km2/);
  assert.equal(resolveFrontEstimate(null), null);
});

test('odnos snaga u procentima uvek daje zbir 100 i redove ATK/DEF/HELTH/fond', () => {
  assert.deepEqual(resolveSharePercents(620, 380), { attacker: 62, defender: 38 });
  assert.deepEqual(resolveSharePercents(1, 2), { attacker: 33, defender: 67 });
  assert.equal(resolveSharePercents(0, 0), null);
  assert.equal(formatShareRatio(resolveSharePercents(0, 50)), '0% : 100%');
  assert.equal(formatShareRatio(null), '-');

  const rows = buildStrengthMetricRows({
    attacker: { attack: 300, defense: 100, health: 500, fund: 150 },
    defender: { attack: 100, defense: 100, health: 500, fund: 50 }
  });

  assert.deepEqual(rows.map((row) => row.label), ['ATK', 'DEF', 'HELTH', 'Efektivni fond']);
  assert.deepEqual(rows.map((row) => row.shares.attacker), [75, 50, 50, 75]);
});

test('vazduh: strana bez aviona i helikoptera ne znaci da samo druga strana ima snage u vazduhu', () => {
  const points = resolveRoundCombatPoints(attackerStacks, defenderStacks);
  const comparison = buildStrengthComparison({ source: 'live', points });

  assert.equal(comparison.air.attacker.hasAirAssets, true);
  assert.equal(comparison.air.defender.hasAirAssets, false);
  assert.equal(comparison.air.attacker.fund, 0, 'napad nema vazdusne ciljeve');
  assert.equal(comparison.air.attacker.aircraftGroundAttack, 400, 'avioni ceo ATK usmeravaju na kopno');
  assert.equal(
    resolveAirVerdict(comparison.air),
    'Odbrana nema avione ni helikoptere, pa napad nema vazdušne ciljeve: avioni napada ceo ATK usmeravaju '
      + 'na kopno, a PVO odbrane gađa avione napada.'
  );

  const noAir = buildStrengthComparison({ source: 'live', points: resolveRoundCombatPoints([stack(1, 'tanks', 10, 5, 10, 1)], [stack(2, 'tanks', 10, 5, 10, 1)]) });
  assert.equal(resolveAirVerdict(noAir.air), 'Nijedna strana nema avione ni helikoptere: nema vazdušne borbe.');
  assert.equal(resolveAirVerdict({ attacker: { fund: 0 }, defender: { fund: 50 }, leader: 'defender' }), 'Samo odbrana ima snage u vazduhu.');
});
