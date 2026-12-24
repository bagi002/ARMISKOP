import {
  STATE_SALE_FACTOR_MAX_PERCENT,
  STATE_SALE_FACTOR_MIN_PERCENT,
  THIRD_PARTY_SALE_FACTOR_PERCENT,
  isValidStateSaleFactor,
  resolveWeaponSaleQuote
} from '../../../shared/weapons/weaponSalePolicy.js';
import { isAggregatedStack, resolveStackSplitPlan } from './holdingAggregatedStackActions.js';

const disposalModeOptions = [
  { value: 'retire', label: 'Povuci iz upotrebe', hint: 'Naoružanje se uklanja bez naknade.' },
  {
    value: 'third_party',
    label: 'Prodaj trećoj strani',
    hint: `Naoružanje izlazi iz igre; država dobija fiksnih ${THIRD_PARTY_SALE_FACTOR_PERCENT}% tržišne cijene po komadu.`
  },
  {
    value: 'state',
    label: 'Prodaj drugoj državi',
    hint: `Naoružanje prelazi u vojsku kupca sa svim karakteristikama; cijena je ${STATE_SALE_FACTOR_MIN_PERCENT}-${STATE_SALE_FACTOR_MAX_PERCENT}% tržišne cijene.`
  }
];

// Trzisna vrednost izabranih komada; objedinjeni red se racuna po izvornim stekovima.
function resolveMarketValue(stack, quantity) {
  const normalizedQuantity = Number(quantity);
  if (!stack || !Number.isInteger(normalizedQuantity) || normalizedQuantity <= 0) return 0;
  if (!isAggregatedStack(stack)) return Number(stack.price ?? 0) * normalizedQuantity;
  try {
    return resolveStackSplitPlan(stack.sourceStacks, normalizedQuantity)
      .reduce((total, item) => total + Number(item.unitPrice) * item.quantity, 0);
  } catch {
    return 0;
  }
}

function resolveSaleQuote(stack, quantity, mode, factorPercent) {
  const factor = mode === 'third_party' ? THIRD_PARTY_SALE_FACTOR_PERCENT : Number(factorPercent);
  const marketValue = resolveMarketValue(stack, quantity);
  return { ...resolveWeaponSaleQuote(marketValue, 1, factor), marketValue };
}

function validateSaleDraft(draft, stack) {
  const quantity = Number(draft.quantity);
  if (!Number.isInteger(quantity) || quantity <= 0) return 'Količina mora biti pozitivan cio broj.';
  if (quantity > Number(stack?.quantity ?? 0)) return 'Količina je veća od dostupne količine u stack-u.';
  if (draft.mode !== 'state') return '';
  if (!draft.buyerArmyId) return 'Izaberi vojsku države kupca.';
  if (!isValidStateSaleFactor(draft.factorPercent)) {
    return `Cijena mora biti cio procenat od ${STATE_SALE_FACTOR_MIN_PERCENT} do ${STATE_SALE_FACTOR_MAX_PERCENT}%.`;
  }
  return '';
}

function formatSaleMoney(value) {
  return `${Number(value ?? 0).toLocaleString('sr-RS', { maximumFractionDigits: 2 })} EUR`;
}

export {
  STATE_SALE_FACTOR_MAX_PERCENT,
  STATE_SALE_FACTOR_MIN_PERCENT,
  disposalModeOptions,
  formatSaleMoney,
  resolveSaleQuote,
  validateSaleDraft
};
