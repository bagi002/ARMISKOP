// Pragovi formi vojnog marketa (REQ-SW-1051): isti kao na serveru (procurementValidation.js, tenderValidation.js),
// pa igrač grešku vidi uz polje prije slanja. Validatori vraćaju { polje: poruka }; prazan objekat je ispravna forma.
const MARKET_FORM_LIMITS = Object.freeze({ maxQuantity: 5000, maxAdvancePercent: 100, maxDiscountPercent: 20 });

const isBlank = (value) => value === '' || value === null || value === undefined;

function quantityError(value) {
  if (isBlank(value)) return 'Upiši količinu.';
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) return 'Količina mora biti cijeli broj veći od nule.';
  if (number > MARKET_FORM_LIMITS.maxQuantity) return `Količina može biti najviše ${MARKET_FORM_LIMITS.maxQuantity} kom.`;
  return '';
}

function percentError(value, label, max) {
  if (isBlank(value)) return '';
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= max ? '' : `${label} mora biti između 0 i ${max} %.`;
}

function turnsError(value) {
  if (isBlank(value)) return '';
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 ? '' : 'Rok mora biti cijeli broj poteza, najmanje 1.';
}

function minimumError(value, label) {
  if (isBlank(value)) return '';
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? '' : `${label} mora biti 0 ili veći broj.`;
}

function armyError(armyId, hasArmies) {
  if (armyId) return '';
  return hasArmies ? 'Izaberi vojsku koja prima naoružanje.' : 'Država nema vojsku. Prvo napravi vojsku na stranici vojski.';
}

function compact(errors) {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}

function validateTenderForm(form, target, { hasArmies = true } = {}) {
  return compact({
    armyId: armyError(target?.armyId, hasArmies),
    quantity: quantityError(form.quantity),
    deadlineInTurns: turnsError(form.deadlineInTurns),
    minAttack: minimumError(form.minAttack, 'Minimalni napad'),
    minDefense: minimumError(form.minDefense, 'Minimalna odbrana'),
    minHealth: minimumError(form.minHealth, 'Minimalno zdravlje'),
    minPoints: minimumError(form.minPoints, 'Minimum poena po jedinici')
  });
}

function validateContractRequest(terms, target, { hasArmies = true } = {}) {
  return compact({
    armyId: armyError(target?.armyId, hasArmies),
    quantity: quantityError(terms.quantity),
    advancePercent: percentError(terms.advancePercent, 'Avans', MARKET_FORM_LIMITS.maxAdvancePercent),
    discountPercent: percentError(terms.discountPercent, 'Traženi popust', MARKET_FORM_LIMITS.maxDiscountPercent)
  });
}

// Kontraponuda mijenja tačno jedan uslov; avans i popust se unose u procentima.
function validateCounterValue(parameter, value) {
  if (isBlank(value)) return 'Upiši novu vrijednost.';
  if (parameter === 'quantity') return quantityError(value);
  if (parameter === 'advanceShare') return percentError(value, 'Avans', MARKET_FORM_LIMITS.maxAdvancePercent);
  if (parameter === 'requestedDiscount') return percentError(value, 'Traženi popust', MARKET_FORM_LIMITS.maxDiscountPercent);
  return '';
}

function withoutError(errors, key) {
  if (!errors[key]) return errors;
  const { [key]: _removed, ...rest } = errors;
  return rest;
}

export { MARKET_FORM_LIMITS, validateContractRequest, validateCounterValue, validateTenderForm, withoutError };
