import { STATE_EXPENSE_CATEGORIES } from '../../../shared/economy/stateExpensePolicy.js';

// Rashodi grupe "Vojska" (REQ-SW-262): nabavka, kupovina, modernizacija, održavanje, plate i vazduhoplovne baze.
const MILITARY_EXPENSE_CATEGORIES = Object.freeze(
  STATE_EXPENSE_CATEGORIES.filter((category) => category.group === 'military').map((category) => category.key)
);

const turnKey = (stateId, turnNumber) => `${stateId}:${turnNumber}`;

function hasValue(value) {
  return value !== null && value !== undefined;
}

// Udio vojnih izdataka u BDP-u godine (bruto prihod svih poteza godine), u procentima; null bez prihoda.
function resolveMilitaryGdpPercent(amount, gdp) {
  if (!hasValue(amount) || !hasValue(gdp) || !(Number(gdp) > 0)) return null;
  return (Number(amount) / Number(gdp)) * 100;
}

function summarizeState(rows, militaryByTurn, ledgerSince) {
  const [first] = rows;
  const stateId = Number(first.state_id);
  const incomeRows = rows.filter((row) => hasValue(row.income));
  const ledgerRows = rows.filter((row) => Number(row.turn_number) >= ledgerSince);
  const gdp = incomeRows.length > 0 ? incomeRows.reduce((sum, row) => sum + Number(row.income), 0) : null;
  const amount = ledgerRows.length > 0
    ? ledgerRows.reduce((sum, row) => sum + (militaryByTurn.get(turnKey(stateId, Number(row.turn_number))) ?? 0), 0)
    : null;
  return {
    id: stateId,
    name: first.state_name,
    color: first.state_color,
    isConfederation: Number(first.is_confederation) === 1,
    amount,
    gdp,
    gdpPercent: resolveMilitaryGdpPercent(amount, gdp),
    isPartial: ledgerRows.length < rows.length || incomeRows.length < rows.length
  };
}

// Izdvajanja za vojsku u posljednjoj završenoj godini (REQ-SW-1100, REQ-SW-1101): godina prije tekuće, samo
// zatvoreni potezi (stateRows dolaze iz snimaka prije poteza u toku). Tekuća godina se nikad ne prikazuje.
function buildMilitarySpendingYear({ currentYear, turnsInYear, stateRows, militaryByTurn, ledgerSince = 0 }) {
  const year = Number(currentYear) - 1;
  const yearRows = stateRows.filter((row) => Number(row.year) === year);
  const turnNumbers = [...new Set(yearRows.map((row) => Number(row.turn_number)))].sort((left, right) => left - right);
  const byState = new Map();
  yearRows.forEach((row) => {
    const stateId = Number(row.state_id);
    if (!byState.has(stateId)) byState.set(stateId, []);
    byState.get(stateId).push(row);
  });
  const states = [...byState.values()].map((rows) => summarizeState(rows, militaryByTurn, ledgerSince));
  return {
    year,
    hasData: turnNumbers.length > 0,
    turnCount: turnNumbers.length,
    turnsInYear,
    firstTurn: turnNumbers[0] ?? null,
    lastTurn: turnNumbers.at(-1) ?? null,
    states
  };
}

export { MILITARY_EXPENSE_CATEGORIES, buildMilitarySpendingYear, resolveMilitaryGdpPercent };
