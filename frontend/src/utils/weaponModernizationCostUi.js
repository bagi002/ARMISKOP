import { WEAPON_CATEGORY_LIMITS, WEAPON_STAT_KEYS, resolveModernizedStats } from '../../../shared/weapons/weaponLimits.js';
import { resolveStackSplitPlan } from './holdingAggregatedStackActions.js';
import { formatRoundedNumber } from './displayNumber.js';

function resolveModernizationCost(stack, quantity) {
  const plan = stack.isHoldingAggregated
    ? resolveStackSplitPlan(stack.sourceStacks, quantity)
    : [{ modernizationUnitCost: stack.modernizationUnitCost, quantity }];
  return plan.reduce((total, item) => {
    const unitCost = item.modernizationUnitCost;
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      throw new Error('Cijena modernizacije nije dostupna. Osvježite prikaz vojske.');
    }
    return total + unitCost * Number(item.quantity);
  }, 0);
}

const STAT_LABELS = Object.freeze({ attack: 'Napad', defense: 'Odbrana', health: 'Zdravlje' });

// Stvarni dobitak po osobini (REQ-SW-1495); objedinjeni red nema jedinstvene osnovne osobine, pa vraca null.
function resolveModernizationGain(stack) {
  if (stack.isHoldingAggregated || !WEAPON_CATEGORY_LIMITS[stack.category]) return null;
  const before = { attack: Number(stack.baseAttack), defense: Number(stack.baseDefense), health: Number(stack.baseHealth) };
  if (WEAPON_STAT_KEYS.some((key) => !(before[key] > 0))) return null;
  const after = resolveModernizedStats(stack.category, before);
  const limits = WEAPON_CATEGORY_LIMITS[stack.category];
  return {
    hasGain: WEAPON_STAT_KEYS.some((key) => after[key] > before[key] * 1.001),
    isOverLimit: WEAPON_STAT_KEYS.some((key) => after[key] > limits[key].max),
    label: WEAPON_STAT_KEYS.map((key) => `${STAT_LABELS[key]} ${formatRoundedNumber(before[key])} → ${formatRoundedNumber(after[key])}`).join(' · ')
  };
}

// Najviši nivo ili maksimum kategorije: modernizacija više ne pomaže, ostaje zamjena (REQ-SW-1500).
const isAtModernizationEnd = (stack) => Number(stack.modernizationLevel ?? 0) >= 3 || resolveModernizationGain(stack)?.hasGain === false;

export { isAtModernizationEnd, resolveModernizationCost, resolveModernizationGain };
