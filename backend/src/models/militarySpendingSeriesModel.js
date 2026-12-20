import { STATE_EXPENSE_CATEGORIES } from '../../../shared/economy/stateExpensePolicy.js';

// Rashodi grupe "Vojska" (REQ-SW-262): nabavka, kupovina, modernizacija, održavanje, plate i vazduhoplovne baze.
const MILITARY_EXPENSE_CATEGORIES = Object.freeze(
  STATE_EXPENSE_CATEGORIES.filter((category) => category.group === 'military').map((category) => category.key)
);

const EMPTY_POINT = Object.freeze({ militarySpendingYear: null, militaryGdpShare: null });

const turnKey = (stateId, turnNumber) => `${stateId}:${turnNumber}`;

function hasValue(value) {
  return value !== null && value !== undefined;
}

// Udio vojnih izdataka u BDP-u (bruto prihod istih poteza), u procentima; null bez prihoda.
function resolveMilitaryGdpPercent(amount, gdp) {
  if (!hasValue(amount) || !hasValue(gdp) || !(Number(gdp) > 0)) return null;
  return (Number(amount) / Number(gdp)) * 100;
}

// Vrijednost jednog poteza: zbir posljednjih turnsPerYear zatvorenih poteza zaključno sa njim (12 mjeseci).
// Prozor mora biti pun, u knjizi rashoda i sa prihodom u svakom potezu; inače potez nema vrijednost.
function resolveWindowPoint(byTurn, stateId, turn, militaryByTurn, { turnsPerYear, ledgerSince }) {
  const window = Array.from({ length: turnsPerYear }, (_value, index) => byTurn.get(turn - index));
  const isComplete = window.every((row) => row && Number(row.turn_number) >= ledgerSince && hasValue(row.income));
  if (!isComplete) return EMPTY_POINT;
  const amount = window.reduce((sum, row) => sum + (militaryByTurn.get(turnKey(stateId, Number(row.turn_number))) ?? 0), 0);
  const gdp = window.reduce((sum, row) => sum + Number(row.income), 0);
  return { militarySpendingYear: amount, militaryGdpShare: resolveMilitaryGdpPercent(amount, gdp) };
}

// Izdvajanja za vojsku po državi i potezu (REQ-SW-1294): Map("stateId:turn" -> { militarySpendingYear, militaryGdpShare }).
// stateRows su snimci zatvorenih poteza, pa potez u toku nikad ne ulazi u zbir.
function buildMilitarySpendingByTurn(stateRows, militaryByTurn, { turnsPerYear, ledgerSince = 0 }) {
  const rowsByState = new Map();
  stateRows.forEach((row) => {
    const stateId = Number(row.state_id);
    if (!rowsByState.has(stateId)) rowsByState.set(stateId, new Map());
    rowsByState.get(stateId).set(Number(row.turn_number), row);
  });
  const result = new Map();
  rowsByState.forEach((byTurn, stateId) => byTurn.forEach((_row, turn) => {
    result.set(turnKey(stateId, turn), resolveWindowPoint(byTurn, stateId, turn, militaryByTurn, { turnsPerYear, ledgerSince: ledgerSince ?? 0 }));
  }));
  return result;
}

export { EMPTY_POINT, MILITARY_EXPENSE_CATEGORIES, buildMilitarySpendingByTurn, resolveMilitaryGdpPercent };
