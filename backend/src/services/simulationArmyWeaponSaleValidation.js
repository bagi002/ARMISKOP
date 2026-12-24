import {
  STATE_SALE_FACTOR_MAX_PERCENT,
  STATE_SALE_FACTOR_MIN_PERCENT,
  isValidStateSaleFactor
} from '../../../shared/weapons/weaponSalePolicy.js';
import { parseOptionalPositiveInteger, parsePositiveInteger } from './simulationArmyStructureValidation.js';

function normalizeWeaponSalePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci za prodaju naoružanja su neispravni.');
  }

  const quantity = parsePositiveInteger(payload.quantity, 'Količina za prodaju');

  if (payload.buyerType === 'third_party') {
    return { buyerType: 'third_party', quantity };
  }

  if (payload.buyerType !== 'state') {
    throw new Error('Kupac mora biti "third_party" (treća strana) ili "state" (druga država).');
  }

  if (!isValidStateSaleFactor(payload.factorPercent)) {
    throw new Error(
      `Cijena prodaje drugoj državi mora biti cijeli procenat od ${STATE_SALE_FACTOR_MIN_PERCENT} do ${STATE_SALE_FACTOR_MAX_PERCENT}% tržišne cijene.`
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
