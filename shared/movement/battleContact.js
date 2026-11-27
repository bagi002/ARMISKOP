import { cellAtPoint, cellCenterX, cellCenterY } from '../map/hexGrid.js';
import { cellDistanceKm, isWithinKm } from './battleRules.js';

// Kontakt jedinica posle koraka kretanja (REQ-SW-353, REQ-SW-538). Pristupa samo podacima, bez baze.
// units: [{ id, stateId, cell, engaged, canFight, canJoinBattle, isAir, retreating, guerrilla? }]
// - guerrilla: gerila ulazi u susret i bitku samo na istoj celiji (REQ-SW-699)
// - canFight: pokrece susret i brani grad (kopnene naoruzane)
// - canJoinBattle: ulazi u bitku u radijusu (kopnene + avijacija/helikopteri)
// battles: [{ key, warId, centerCell, attackerStates: Set, defenderStates: Set }] - nove se dodaju.
// wars: [{ warId, A: Set, B: Set }] - samo ratovi u kojima su bitke dozvoljene (bez primirja).
function isContactCandidate(unit) {
  return unit.canFight && !unit.engaged && !unit.retreating;
}

function isJoinCandidate(unit) {
  const canJoin = unit.canJoinBattle !== undefined ? unit.canJoinBattle : unit.canFight;
  return canJoin && !unit.engaged && !unit.retreating;
}

function isInBattleRange(grid, unit, centerCell, rules) {
  if (unit.guerrilla) return unit.cell === centerCell;
  const radius = unit.isAir ? rules.airBaseRadiusKm : rules.battleRadiusKm;
  return isWithinKm(grid, unit.cell, centerCell, radius);
}

function sideOf(war, stateId) {
  if (war.A.has(Number(stateId))) return 'A';
  if (war.B.has(Number(stateId))) return 'B';
  return null;
}

function findWar(wars, leftState, rightState) {
  for (const war of wars) {
    const left = sideOf(war, leftState);
    const right = sideOf(war, rightState);
    if (left && right && left !== right) return { war, leftSide: left };
  }
  return null;
}

function roleIn(battle, stateId) {
  if (battle.attackerStates.has(Number(stateId))) return 'attacker';
  if (battle.defenderStates.has(Number(stateId))) return 'defender';
  return null;
}

// Jedinica koja udje u radijus aktivne bitke (avijacija: domet baze), a pripada strani, pridruzuje se.
function resolveJoins({ grid, units, battles, rules }) {
  const joins = [];
  for (const unit of units.filter(isJoinCandidate)) {
    let best = null;
    for (const battle of battles) {
      if (!isInBattleRange(grid, unit, battle.centerCell, rules)) continue;
      const role = roleIn(battle, unit.stateId);
      if (!role) continue;
      const distance = cellDistanceKm(grid, unit.cell, battle.centerCell);
      if (!best || distance < best.distance) best = { battle, role, distance };
    }
    if (!best) continue;
    unit.engaged = true;
    joins.push({ unitId: unit.id, battleKey: best.battle.key, role: best.role });
  }
  return joins;
}

function resolveCenterCell(grid, holderByCell, left, right) {
  const x = (cellCenterX(grid, left.cell) + cellCenterX(grid, right.cell)) / 2;
  const y = (cellCenterY(grid, left.cell) + cellCenterY(grid, right.cell)) / 2;
  const cell = cellAtPoint(grid, x, y);
  return cell >= 0 && holderByCell.has(cell) ? cell : right.cell;
}

// Branilac je strana koja drzi celiju centra; inace strana cija jedinica stoji na svojoj celiji.
function resolveDefenderSide(war, holderByCell, centerCell, left, right, leftSide) {
  const rightSide = leftSide === 'A' ? 'B' : 'A';
  const holderSide = sideOf(war, holderByCell.get(centerCell));
  if (holderSide) return holderSide;
  if (sideOf(war, holderByCell.get(left.cell)) === leftSide) return leftSide;
  if (sideOf(war, holderByCell.get(right.cell)) === rightSide) return rightSide;
  return rightSide;
}

function listContactPairs(grid, candidates, wars, rules) {
  const pairs = [];
  for (let i = 0; i < candidates.length; i += 1) {
    for (let j = i + 1; j < candidates.length; j += 1) {
      const left = candidates[i];
      const right = candidates[j];
      if (left.stateId === right.stateId) continue;
      const reach = left.guerrilla || right.guerrilla ? left.cell === right.cell : isWithinKm(grid, left.cell, right.cell, rules.contactKm);
      if (!reach) continue;
      const distance = cellDistanceKm(grid, left.cell, right.cell);
      const found = findWar(wars, left.stateId, right.stateId);
      if (found) pairs.push({ left, right, distance, ...found });
    }
  }
  return pairs.sort((a, b) => a.distance - b.distance || a.left.id - b.left.id || a.right.id - b.right.id);
}

// Nova bitka: centar izmedju najblizeg para, ucesnici su sve jedinice strana tog rata u radijusu
// (avijacija ulazi ako je centar u dometu baze, REQ-SW-538).
function resolveNewBattles({ grid, holderByCell, units, battles, wars, rules, nextKey }) {
  const created = [];
  const pairs = listContactPairs(grid, units.filter(isContactCandidate), wars, rules);
  for (const { left, right, war, leftSide } of pairs) {
    if (left.engaged || right.engaged) continue;
    const centerCell = resolveCenterCell(grid, holderByCell, left, right);
    const defenderSide = resolveDefenderSide(war, holderByCell, centerCell, left, right, leftSide);
    const attackerSide = defenderSide === 'A' ? 'B' : 'A';
    const battle = {
      key: nextKey(),
      warId: war.warId,
      centerCell,
      attackerSide,
      attackerStates: war[attackerSide],
      defenderStates: war[defenderSide],
      units: []
    };
    const members = units.filter((unit) => isJoinCandidate(unit) && (unit === left || unit === right
      || isInBattleRange(grid, unit, centerCell, rules)));
    for (const unit of members) {
      const role = roleIn(battle, unit.stateId);
      if (!role) continue;
      unit.engaged = true;
      battle.units.push({ unitId: unit.id, role });
    }
    battles.push(battle);
    created.push(battle);
  }
  return created;
}

function resolveBattleContacts(context) {
  const joins = resolveJoins(context);
  const created = resolveNewBattles(context);
  return { joins, created };
}

export { findWar, resolveBattleContacts, sideOf };
