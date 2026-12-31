import { isWeaponOutdated, resolveOutdatedLimit } from '../../../shared/weapons/weaponObsolescence.js';
import { isWorn } from './armyReviewUi.js';
import { formatRoundedNumber } from './displayNumber.js';
import { formatWeaponStat } from './procurementUi.js';
import { armyCategoryLabels } from './simulationArmyDetailsUi.js';
import { isAtModernizationEnd } from './weaponModernizationCostUi.js';

// Zastarjelo i pohabano naoružanje po kategorijama (REQ-SW-1500). Zastarjelo i pohabano se mogu preklopiti, pa je
// „za obnovu“ broj komada sa bar jednim od ta dva; dio kojem modernizacija više ne pomaže traži zamjenu.
const KEYS = ['quantity', 'outdated', 'worn', 'renewal', 'deadEnd'];

function withShares(row) {
  const share = (value) => (row.quantity > 0 ? (value / row.quantity) * 100 : 0);
  const good = row.quantity - row.renewal;
  const upgradable = row.renewal - row.deadEnd;
  return {
    ...row, good, upgradable, goodShare: share(good), wornShare: share(row.worn), outdatedShare: share(row.outdated),
    upgradableShare: share(upgradable), renewalShare: share(row.renewal), deadEndShare: share(row.deadEnd)
  };
}

// Stanje naoružanja je stanje jedinica: osnovna grupa Rezerva ne ulazi, osim kad je baš ona izabrana (REQ-SW-1514).
// Jedinice u rezervnom sastavu ostaju, jer je njihova oprema raspoređena.
function listFieldStacks(stacks, defaultGroupId, selectedNodeId = null) {
  if (defaultGroupId === null || defaultGroupId === undefined || Number(selectedNodeId) === Number(defaultGroupId)) return stacks ?? [];
  return (stacks ?? []).filter(({ groupId }) => Number(groupId) !== Number(defaultGroupId));
}

// marketPoints je prosjek poena ponude po kategoriji (army.marketPoints, REQ-SW-1511).
function buildWeaponWear(stacks = [], marketPoints) {
  const rows = new Map(armyCategoryLabels.map(({ value, label }) => [value, { value, label, outdatedLimit: resolveOutdatedLimit(value, marketPoints), ...Object.fromEntries(KEYS.map((key) => [key, 0])) }]));
  const deadEnds = [];
  for (const stack of stacks ?? []) {
    const row = rows.get(stack.category);
    const quantity = Number(stack.quantity) || 0;
    if (!row || quantity <= 0) continue;
    const old = isWeaponOutdated(stack, marketPoints);
    const worn = isWorn(stack);
    row.quantity += quantity;
    if (old) row.outdated += quantity;
    if (worn) row.worn += quantity;
    if (!old && !worn) continue;
    row.renewal += quantity;
    if (isAtModernizationEnd(stack)) {
      row.deadEnd += quantity;
      deadEnds.push(stack);
    }
  }
  const list = [...rows.values()].filter(({ quantity }) => quantity > 0);
  const total = Object.fromEntries(KEYS.map((key) => [key, list.reduce((sum, row) => sum + row[key], 0)]));
  return { rows: list.map(withShares), total: withShares(total), deadEndIds: new Set(deadEnds.map(({ id }) => Number(id))) };
}

// Udio veći od nule nikad ne piše kao 0%, a nepotpun nikad kao 100%.
function formatWearShare(share) {
  if (share > 0 && share < 1) return '<1%';
  if (share > 99 && share < 100) return '>99%';
  return `${Math.round(share)}%`;
}

// „Tenkovi: pohabano 40, zastarjelo 60 od 220 kom, samo za zamjenu 40“
function describeWear({ label, quantity, worn, outdated, deadEnd, outdatedLimit }) {
  const limit = outdatedLimit ? `. Zastarjelo je ispod ${formatWeaponStat(outdatedLimit)} poena po komadu` : '';
  return `${label}: pohabano ${formatRoundedNumber(worn)}, zastarjelo ${formatRoundedNumber(outdated)} od ${formatRoundedNumber(quantity)} kom${deadEnd > 0 ? `, samo za zamjenu ${formatRoundedNumber(deadEnd)}` : ''}${limit}`;
}

export { buildWeaponWear, describeWear, formatWearShare, listFieldStacks };
