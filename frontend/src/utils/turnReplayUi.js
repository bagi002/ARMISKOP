import { applyBattleProgress, cellCenterX, cellCenterY, createHexGrid } from './mapEngine.js';
import { pickPlural } from './pluralUi.js';

// Prikaz poteza na mapi (REQ-SW-1378): sta se promijenilo izmedju zapisa mape prije i poslije poteza. Oba zapisa stizu sa
// servera vec sa maglom rata, pa se poredi samo ono sto igrac smije da vidi.
const MAX_TERRITORY_LINES = 3;
const MAX_BATTLE_LINES = 2;
const FOCUS_MARGIN = 6;
const MAX_FOCUS_RATIO = 3.5;
const MIN_FOCUS_RATIO = 1.15;
const NO_STATE = 'bez države';

function isSameGeography(previous, next) {
  if (!previous || !next) return false;
  return previous.cols === next.cols && previous.rows === next.rows && previous.landCells.length === next.landCells.length
    && previous.landCells.every((cell, local) => cell === next.landCells[local]);
}

// Novi vlasnik za svaku promijenjenu celiju, ostale su null. Napredovanje u bici racuna se kao i na mapi.
function diffHolders(previous, next) {
  const before = applyBattleProgress(previous.map, previous.battles);
  const after = applyBattleProgress(next.map, next.battles);
  return after.map((holder, local) => (holder === before[local] ? null : { from: before[local], to: holder }));
}

function nameResolver(previous, next) {
  const names = new Map([...previous.states, ...next.states].map((state) => [Number(state.id), state.name]));
  return (id) => names.get(Number(id)) ?? NO_STATE;
}

function groupTerritory(changes, cellKm2, nameOf) {
  const byGainer = new Map();
  for (const change of changes) {
    if (!change) continue;
    if (!byGainer.has(change.to)) byGainer.set(change.to, { stateId: change.to, name: nameOf(change.to), cellCount: 0, losers: new Map() });
    const group = byGainer.get(change.to);
    group.cellCount += 1;
    group.losers.set(change.from, nameOf(change.from));
  }
  return [...byGainer.values()].map(({ losers, ...group }) => ({
    ...group, km2: group.cellCount * cellKm2, loserIds: [...losers.keys()], loserNames: [...losers.values()]
  }));
}

function listMovedUnits(previous, next) {
  const cellBefore = new Map((previous.units ?? []).map((unit) => [unit.id, unit.cell]));
  return (next.units ?? []).filter(({ id, cell }) => {
    const before = cellBefore.get(id);
    return cell !== null && before !== null && before !== undefined && before !== cell;
  }).map((unit) => ({ id: unit.id, from: cellBefore.get(unit.id), to: unit.cell }));
}

function battleCells(battle) {
  return ((battle.targetCells?.length ? battle.targetCells : battle.backlineCells) ?? []).slice(0, 1).map(Number);
}

function resolveBox(map, cells) {
  if (!cells.length) return null;
  const grid = createHexGrid(map.cols, map.rows);
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const cell of cells) {
    const x = cellCenterX(grid, cell);
    const y = cellCenterY(grid, cell);
    box.minX = Math.min(box.minX, x);
    box.maxX = Math.max(box.maxX, x);
    box.minY = Math.min(box.minY, y);
    box.maxY = Math.max(box.maxY, y);
  }
  return box;
}

function describeTerritory(territory) {
  const lines = territory.slice(0, MAX_TERRITORY_LINES).map((group) => ({
    key: `territory-${group.stateId}`,
    text: `${group.name}: +${Math.round(group.km2).toLocaleString('sr-RS')} km²`,
    detail: `od: ${group.loserNames.join(', ')}`
  }));
  const rest = territory.length - lines.length;
  if (rest > 0) lines.push({ key: 'territory-rest', text: `i još ${rest} ${pickPlural(rest, ['država', 'države', 'država'])} sa novom teritorijom` });
  return lines;
}

function describeBattles(newBattles, ongoingCount) {
  const lines = newBattles.slice(0, MAX_BATTLE_LINES).map((battle) => ({ key: `battle-${battle.id}`, text: `Nova bitka: ${battle.name}` }));
  const rest = newBattles.length - lines.length;
  if (rest > 0) lines.push({ key: 'battle-rest', text: `i još ${rest} ${pickPlural(rest, ['nova bitka', 'nove bitke', 'novih bitaka'])}` });
  if (ongoingCount > 0) lines.push({ key: 'battle-ongoing', text: `Od ranije ${pickPlural(ongoingCount, ['traje', 'traju', 'traje'])} ${ongoingCount} ${pickPlural(ongoingCount, ['bitka', 'bitke', 'bitaka'])}` });
  return lines;
}

function describeMoves(count) {
  if (!count) return [];
  return [{ key: 'moves', text: `${pickPlural(count, ['Pomjerena je', 'Pomjerene su', 'Pomjereno je'])} ${count} ${pickPlural(count, ['jedinica', 'jedinice', 'jedinica'])}` }];
}

// null kada nema sta da se uporedi (nema mape ili je mapa zamijenjena).
function buildReplayChanges(previous, next, { ownsState = () => false } = {}) {
  if (!previous?.map || !next?.map || !isSameGeography(previous.map, next.map)) return null;
  const holders = diffHolders(previous, next);
  const isMine = (group) => [group.stateId, ...group.loserIds].some((id) => ownsState(id));
  const territory = groupTerritory(holders, next.map.cellKm2, nameResolver(previous, next))
    .sort((left, right) => Number(isMine(right)) - Number(isMine(left)) || right.km2 - left.km2);
  const moved = listMovedUnits(previous, next);
  const knownBattles = new Set((previous.battles ?? []).map((battle) => battle.id));
  const newBattles = (next.battles ?? []).filter((battle) => !knownBattles.has(battle.id));
  const cells = [
    ...moved.flatMap(({ from, to }) => [from, to]),
    ...next.map.landCells.filter((cell, local) => holders[local]),
    ...newBattles.flatMap(battleCells)
  ];
  return {
    holders, moved, territory, newBattles,
    hasChanges: moved.length > 0 || territory.length > 0 || newBattles.length > 0,
    box: resolveBox(next.map, cells),
    lines: [...describeTerritory(territory), ...describeBattles(newBattles, (next.battles ?? []).length - newBattles.length), ...describeMoves(moved.length)]
  };
}

// Kamera na dio mape na kojem se nesto desilo; null znaci cijela mapa.
function resolveReplayCamera(box, worldBox) {
  if (!box) return null;
  const ratio = Math.min(
    worldBox.width / (box.maxX - box.minX + FOCUS_MARGIN * 2),
    worldBox.height / (box.maxY - box.minY + FOCUS_MARGIN * 2),
    MAX_FOCUS_RATIO
  );
  if (ratio < MIN_FOCUS_RATIO) return null;
  return { cx: (box.minX + box.maxX) / 2, cy: (box.minY + box.maxY) / 2, zoomRatio: ratio };
}

// 'close' nastavlja, 'press' prepusta taster dugmetu na kojem je fokus, 'ignore' je zadrzan taster, 'hold' zadrzava prikaz.
// Precice pregledaca (F5, Ctrl+R) vracaju null i rade kao inace.
function resolveReplayKey({ key, repeat = false, ctrlKey = false, metaKey = false }, isOnButton = false) {
  if (key === 'Escape') return repeat ? 'ignore' : 'close';
  if (key === 'Enter' || key === ' ') {
    if (repeat) return 'ignore';
    return isOnButton ? 'press' : 'close';
  }
  if (key !== 'Tab' && (ctrlKey || metaKey || /^F\d+$/.test(key))) return null;
  return 'hold';
}

export { buildReplayChanges, resolveReplayCamera, resolveReplayKey };
