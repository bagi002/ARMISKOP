import {
  STATE_SALE_FACTOR_MAX_PERCENT,
  STATE_SALE_FACTOR_MIN_PERCENT,
  isValidStateSaleFactor
} from '../../../shared/weapons/weaponSalePolicy.js';
import { parseOptionalPositiveInteger, parsePositiveInteger } from './simulationArmyStructureValidation.js';

function normalizeWeaponSalePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci za prodaju naoruzanja su neispravni.');
  }

  const quantity = parsePositiveInteger(payload.quantity, 'Kolicina za prodaju');

  if (payload.buyerType === 'third_party') {
    return { buyerType: 'third_party', quantity };
  }

  if (payload.buyerType !== 'state') {
    throw new Error('Kupac mora biti "third_party" (treca strana) ili "state" (druga drzava).');
  }

  if (!isValidStateSaleFactor(payload.factorPercent)) {
    throw new Error(
      `Cena prodaje drugoj drzavi mora biti ceo procenat od ${STATE_SALE_FACTOR_MIN_PERCENT} do ${STATE_SALE_FACTOR_MAX_PERCENT}% trzisne cene.`
    );
  }

  return {
    buyerType: 'state',
    quantity,
    factorPercent: Number(payload.factorPercent),
    buyerArmyId: parsePositiveInteger(payload.buyerArmyId, 'Vojska kupca'),
    buyerGroupId: parseOptionalPositiveInteger(payload.buyerGroupId, 'Grupa u vojsci kupca')
  };
}

export { normalizeWeaponSalePayload };
