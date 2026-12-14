// Visak vojski (REQ-SW-766, Issue #119): drzava ima onoliko vojski koliko ih scenario mape predvidja (bez scenarija jednu),
// a novi front dobija cilj postojece vojske. Visak sa automatskim imenom vraca se u glavnu vojsku.

function resolveArmyRoster(plannedCount) {
  return Math.max(1, Number(plannedCount) || 0);
}

// Samo ime koje daje resolveNewArmyName ("Vojska X", "2. vojska X"); ime igraca ili scenarija nikad nije visak.
function isAutoArmyName(name, stateName) {
  const value = String(name ?? '').trim().toLowerCase();
  const state = String(stateName ?? '').trim().toLowerCase();
  if (!state) return false;
  if (value === `vojska ${state}`) return true;
  return value.endsWith(`. vojska ${state}`) && /^\d+$/.test(value.slice(0, -`. vojska ${state}`.length));
}

// armies su poredjane od najstarije. Vraca { main, surplus }; najnovije vojske preko broja prve odlaze.
function resolveSurplusArmies(armies, stateName, roster) {
  const main = armies.find((army) => !isAutoArmyName(army.name, stateName)) ?? armies[0] ?? null;
  const excess = armies.length - roster;
  if (!main || excess <= 0) return { main, surplus: [] };
  const candidates = armies.filter((army) => army !== main && isAutoArmyName(army.name, stateName));
  return { main, surplus: candidates.slice(-excess) };
}

export { isAutoArmyName, resolveArmyRoster, resolveSurplusArmies };
