import { parsePositiveInteger } from './simulationArmyStructureValidation.js';
import { normalizeUnitStaffingPayload } from './simulationArmyStaffingValidation.js';

const supportedConversionTargetTypes = new Set(['holding', 'unit']);

function normalizeUnitStackAllocations(stacks, unitLabel) {
  if (!Array.isArray(stacks)) {
    throw new Error(`Raspodjela naoružanja za ${unitLabel} mora biti lista stavki.`);
  }

  const seenStackIds = new Set();

  return stacks
    .map((item, index) => {
      if (!item || typeof item !== 'object') {
        throw new Error(`Stavka raspodjele #${index + 1} za ${unitLabel} nije ispravna.`);
      }

      const stackId = parsePositiveInteger(item.stackId, `ID naoružanja u raspodjeli za ${unitLabel}`);

      if (seenStackIds.has(stackId)) {
        throw new Error(`Raspodjela za ${unitLabel} ne smije imati duplikate istog naoružanja.`);
      }

      seenStackIds.add(stackId);

      return {
        stackId,
        quantity: Number(item.quantity ?? 0)
      };
    })
    .filter((allocation) => {
      if (!Number.isInteger(allocation.quantity) || allocation.quantity < 0) {
        throw new Error(`Količina u raspodjeli za ${unitLabel} mora biti cijeli broj veći ili jednak nuli.`);
      }

      return allocation.quantity > 0;
    });
}

function normalizeConversionUnits(units) {
  if (units === undefined || units === null) {
    return [];
  }

  if (!Array.isArray(units)) {
    throw new Error('Lista novih jedinica mora biti lista stavki.');
  }

  const seenNames = new Set();

  return units.map((unit, index) => {
    if (!unit || typeof unit !== 'object') {
      throw new Error(`Podaci nove jedinice #${index + 1} nisu ispravni.`);
    }

    const name = unit.name?.trim() ?? '';
    const nameIsAuto = unit.nameIsAuto === true || !name;

    // Prazan naziv znaci naziv po sablonu (REQ-SW-329).
    if (name && seenNames.has(name.toLocaleLowerCase('sr-Latn'))) {
      throw new Error(`Naziv nove jedinice "${name}" se ponavlja.`);
    }

    if (name) seenNames.add(name.toLocaleLowerCase('sr-Latn'));

    return {
      name,
      nameIsAuto,
      ...normalizeUnitStaffingPayload(unit),
      stacks: normalizeUnitStackAllocations(unit.stacks ?? [], name ? `jedinicu "${name}"` : `novu jedinicu #${index + 1}`)
    };
  });
}

function normalizeConvertArmyGroupPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci za promjenu tipa čvora su neispravni.');
  }

  const targetType = payload.targetType;

  if (!supportedConversionTargetTypes.has(targetType)) {
    throw new Error('Ciljni tip čvora mora biti "holding" ili "unit".');
  }

  if (targetType === 'unit') {
    return { targetType, ...normalizeUnitStaffingPayload(payload) };
  }

  return {
    targetType,
    units: normalizeConversionUnits(payload.units)
  };
}

export { normalizeConvertArmyGroupPayload };
