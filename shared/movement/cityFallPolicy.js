import { cellDistanceKm, isWithinKm } from './battleRules.js';
import { resolveEnemyStates } from './territoryAccess.js';

// Pad grada (REQ-SW-355): grad prelazi neprijatelju kada je njegova jedinica u radijusu grada, a u
// istom radijusu nema jedinica branioca (jedinica koje su u ratu sa osvajacem). Jedinice u povlacenju
// ne zauzimaju i ne brane; brane samo naoruzane kopnene jedinice (canFight), jer avijacija i
// nenaoruzane jedinice ne mogu zapoceti kontaktnu bitku (REQ-SW-454).
// units: [{ id, stateId, cell, canCapture, canFight, retreating }].
function resolveCityFalls({ grid, holderByCell, units, cityCells, relations, captureStateOf, rules }) {
  const active = units.filter((unit) => !unit.retreating);
  const changes = [];
  for (const cell of cityCells) {
    const holder = holderByCell.get(cell);
    if (holder === undefined || holder === null) continue;
    const near = active
      .filter((unit) => isWithinKm(grid, unit.cell, cell, rules.cityRadiusKm))
      .map((unit) => ({ unit, distance: cellDistanceKm(grid, unit.cell, cell) }))
      .sort((left, right) => left.distance - right.distance || left.unit.id - right.unit.id);
    const attacker = near.find(({ unit }) => unit.canCapture && resolveEnemyStates(relations, unit.stateId).has(Number(holder)));
    if (!attacker) continue;
    const enemies = resolveEnemyStates(relations, attacker.unit.stateId);
    if (near.some(({ unit }) => unit.canFight && enemies.has(Number(unit.stateId)))) continue;
    const captor = captureStateOf(attacker.unit.stateId);
    if (captor === null || captor === undefined || Number(captor) === Number(holder)) continue;
    changes.push({ cell, from: Number(holder), to: Number(captor), city: true });
  }
  return changes;
}

export { resolveCityFalls };
