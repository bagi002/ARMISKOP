import { neighborIndex } from '../map/hexGrid.js';
import { holderOf } from './generalGeometry.js';

// Pravljenje vojske i generali ministra odbrane (REQ-SW-406, REQ-SW-407, REQ-SW-559). world: stanje drzave iz backend-a
// ({ stateId, stateName, stateNames, grid, holderByCell, cities, enemies, aggressorAgainst, armies }).
// defend_state sam ne pokriva konkretan front. roster: broj vojski iz scenarija mape (REQ-SW-766); kad je popunjen,
// novi front dobija cilj postojece vojske.

function stateName(world, stateId) {
  return world.stateNames?.get(Number(stateId)) ?? `#${stateId}`;
}

// Neprijatelji sa kojima drzava ima zajednicku granicu; teritoriju konfederacije drze clanice (world.ownStates).
function resolveFrontEnemies(world) {
  const found = new Set();
  if (!world.enemies.size) return found;
  const own = world.ownStates ?? new Set([world.stateId]);
  for (const [cell, holder] of world.holderByCell) {
    if (!own.has(Number(holder))) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(world.grid, Number(cell), direction);
      const other = next >= 0 ? holderOf(world, next) : null;
      if (other !== null && world.enemies.has(other)) found.add(other);
    }
  }
  return found;
}

function goalCoversEnemy(world, goal, enemyId) {
  const params = goal.params ?? {};
  if ((goal.kind === 'defend_border' || goal.kind === 'attack_state' || goal.kind === 'prepare_attack')
    && Number(params.targetStateId) === enemyId) return true;
  if (goal.kind === 'capture_cities') {
    return (params.cityIds ?? []).some((cityId) => world.cities.find((city) => city.id === Number(cityId))?.holderStateId === enemyId);
  }
  return false;
}

function armyCoversEnemy(world, army, enemyId) {
  // Prazni ciljevi = jos nije rasporedjeno; ne racunaj kao pokriven front (REQ-SW-559).
  if (!army.goals.length) return false;
  return army.goals.some((goal) => goalCoversEnemy(world, goal, enemyId));
}

function resolveNewArmyName(stateLabel, takenNames, plannedNames = []) {
  const taken = new Set(takenNames.map((name) => String(name).trim().toLowerCase()));
  for (const planned of plannedNames) {
    const name = String(planned ?? '').trim();
    if (name && !taken.has(name.toLowerCase())) return name;
  }
  const base = `Vojska ${stateLabel}`;
  if (!taken.has(base.toLowerCase())) return base;
  for (let number = 2; ; number += 1) {
    const name = `${number}. vojska ${stateLabel}`;
    if (!taken.has(name.toLowerCase())) return name;
  }
}

function planCreateArmy(world, params, takenNames, plannedNames = [], roster = 1) {
  const empty = { actions: [], skipped: [], notes: [] };
  if (world.armies.length >= params.maxArmies) {
    return { ...empty, notes: [`Drzava vec ima ${world.armies.length} vojski (najvise ${params.maxArmies}).`] };
  }
  if (world.armies.length >= roster) {
    return { ...empty, notes: [`Drzava ima sve predvidjene vojske (${roster}); nove frontove dobijaju postojece vojske.`] };
  }
  let reason = null;
  if (world.armies.length === 0) reason = 'Drzava nema nijednu vojsku';
  else if (params.coverFronts) {
    const uncovered = [...resolveFrontEnemies(world)].filter((enemyId) => !world.armies.some((army) => armyCoversEnemy(world, army, enemyId)));
    if (uncovered.length) reason = `Front prema ${uncovered.map((id) => stateName(world, id)).join(', ')} ne pokriva nijedna vojska`;
  }
  if (!reason) return { ...empty, notes: ['Sve vojske i frontovi su pokriveni.'] };
  const name = resolveNewArmyName(world.stateName, takenNames, plannedNames);
  return { ...empty, actions: [{ name, reason: `${name}: ${reason}` }] };
}

function planEnableGenerals(world, params) {
  if (!params.enableGenerals) return [];
  return world.armies.filter((army) => !army.generalTouched)
    .map((army) => ({ armyId: army.armyId, name: army.name, reason: `${army.name}: ukljucen general (svih 8 opcija)` }));
}

export { armyCoversEnemy, planCreateArmy, planEnableGenerals, resolveFrontEnemies, resolveNewArmyName };
