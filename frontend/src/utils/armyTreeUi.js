import { FAR_FROM_FORMATION_KM } from './armyFormationBoardUi.js';
import { formatKm } from './armyFormationPositionsUi.js';
import { LOW_CONDITION, LOW_FILL } from './armyReviewUi.js';
import { isOnTheWay } from './mapUnitOrdersUi.js';
import { formatRoundedNumber } from './displayNumber.js';

// Stablo organizacije vojske (REQ-SW-1370): vidovi i formacije se granaju vodoravno, a jedinice stoje složene ispod svoje formacije.
const BRANCH_VIEWS = Object.freeze([
  { key: 'all', label: 'Cijela vojska', short: 'Sve' },
  { key: 'ground', label: 'Kopnena vojska', short: 'KoV' },
  { key: 'air', label: 'RV i PVO', short: 'RV i PVO' }
]);

const EDGE_PX = 56;
const EDGE_STEP_PX = 22;

// Izbor vida ima smisla tek kada vojska ima oba.
function listBranchViews(rows) {
  const kinds = new Set(rows.map((row) => row.group.branchKind).filter(Boolean));
  return kinds.size > 1 ? BRANCH_VIEWS.filter(({ key }) => key === 'all' || kinds.has(key)) : [];
}

// Redovi su u redoslijedu stabla, pa vid traje do sljedećeg reda na vrhu vojske.
function filterRowsByBranch(rows, branch) {
  if (branch === 'all') return rows;
  let isInside = false;
  return rows.filter((row) => {
    if (row.depth === 0) isInside = row.group.branchKind === branch;
    return isInside;
  });
}

// Vid koji Karta pokazuje kada je u ostalim prikazima izabrana cijela vojska: vid izabrane grupe, inače kopnena vojska.
function resolveMapBranch(rows, selectedIds) {
  let branch = null;
  const kinds = new Set();
  rows.forEach((row) => {
    if (row.depth === 0) branch = row.group.branchKind;
    if (selectedIds.has(row.id)) kinds.add(branch);
  });
  return kinds.size === 1 ? [...kinds][0] ?? 'ground' : 'ground';
}

// Čvorovi stabla od redova spiska: { row, formations, units }.
function buildArmyTree(rows) {
  const byId = new Map(rows.map((row) => [row.id, { row, formations: [], units: [] }]));
  const root = { row: null, formations: [], units: [] };
  byId.forEach((node) => {
    const parent = byId.get(node.row.parentId) ?? root;
    (node.row.kind === 'unit' ? parent.units : parent.formations).push(node);
  });
  return root;
}

// Formacija bez podformacija je jedan stupac; ostale se granaju, a direktne jedinice dobijaju svoj stupac.
const isBranching = (node) => node.formations.length > 0 || node.row === null || node.row.kind === 'branch';

function measureTree(node, collapsed = new Set()) {
  if (!isBranching(node) || (node.row && collapsed.has(node.row.id))) return { columns: 1, slots: 0 };
  return node.formations.reduce((total, child) => {
    const size = measureTree(child, collapsed);
    return { columns: total.columns + size.columns, slots: total.slots + size.slots };
  }, { columns: node.units.length ? 1 : 0, slots: node.row ? 1 : 0 });
}

function countWornStacks(stacks = []) {
  const worn = new Map();
  stacks.forEach((stack) => {
    if (!(Number(stack.quantity) > 0) || stack.conditionPercent == null || Number(stack.conditionPercent) >= LOW_CONDITION) return;
    worn.set(Number(stack.groupId), (worn.get(Number(stack.groupId)) ?? 0) + Number(stack.quantity));
  });
  return worn;
}

// Korak pomjeranja kada je prevučena kartica uz ivicu vidnog polja (REQ-SW-1370); van te trake stablo miruje.
function resolveEdgeStep(at, start, end) {
  if (at - start < EDGE_PX) return -EDGE_STEP_PX;
  return end - at < EDGE_PX ? EDGE_STEP_PX : 0;
}

// Jedna, najvažnija oznaka na kartici (REQ-SW-1370); rezervni sastav već nosi katanac na simbolu, a ostalo piše u okviru uz karticu.
function resolveCardFlag(row, { wornByGroup = new Map(), order = null } = {}) {
  const { group, kind } = row;
  if (group.engagedBattleId != null || group.hasEngagedDescendant) return { tone: 'flag-battle', label: 'u bici', title: 'U bici' };
  if (row.fill !== null && row.fill < LOW_FILL) return { tone: 'flag-low', label: 'slaba popuna', title: `Popuna ispod ${LOW_FILL * 100}% · fali ${formatRoundedNumber(row.missing)} kom` };
  if (kind === 'formation' && row.unitCount === 0) return { tone: 'flag-low', label: 'prazna', title: 'Formacija nema nijednu jedinicu' };
  const worn = wornByGroup.get(row.id) ?? 0;
  if (worn > 0) return { tone: 'flag-low', label: 'istrošeno', title: `Istrošena oprema: ${formatRoundedNumber(worn)} kom ispod ${LOW_CONDITION}% stanja` };
  if (isOnTheWay(order)) return { tone: '', label: 'na putu', title: 'Jedinica je u pokretu' };
  if (kind === 'unit' && row.distance !== null && row.distance >= FAR_FROM_FORMATION_KM) return { tone: 'flag-far', label: formatKm(row.distance), title: `Daleko od svoje formacije: ${formatKm(row.distance)}` };
  return null;
}

export { BRANCH_VIEWS, buildArmyTree, countWornStacks, filterRowsByBranch, resolveMapBranch, isBranching, listBranchViews, measureTree, resolveCardFlag, resolveEdgeStep };
