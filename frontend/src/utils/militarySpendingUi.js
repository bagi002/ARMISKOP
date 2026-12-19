import { formatRoundedCurrency } from './displayNumber.js';

// Izdvajanja za vojsku u prethodnoj završenoj godini (REQ-SW-1103, REQ-SW-1104).
const BILLION = 1e9;
const MILLION = 1e6;

function hasValue(value) {
  return value !== null && value !== undefined && Number.isFinite(Number(value));
}

function formatScaled(value, divisor, unit) {
  const scaled = Number(value) / divisor;
  const digits = Math.abs(scaled) >= 100 ? 0 : Math.abs(scaled) >= 10 ? 1 : 2;
  return `${scaled.toLocaleString('sr-RS', { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${unit} EUR`;
}

// Iznos u milijardama ili milionima ("1,25 mlrd. EUR", "12,4 mil. EUR"); manji iznosi ostaju puni.
function formatCompactMoney(value) {
  if (!hasValue(value)) return '—';
  const absolute = Math.abs(Number(value));
  if (absolute >= BILLION) return formatScaled(value, BILLION, 'mlrd.');
  if (absolute >= MILLION) return formatScaled(value, MILLION, 'mil.');
  return formatRoundedCurrency(value);
}

function formatGdpShare(percent) {
  if (!hasValue(percent)) return '—';
  return `${Number(percent).toLocaleString('sr-RS', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
}

function buildMilitarySpendingRows(spending) {
  return (spending?.states ?? []).map((state) => ({
    ...state,
    label: state.name,
    amount: hasValue(state.amount) ? Number(state.amount) : null,
    gdp: hasValue(state.gdp) ? Number(state.gdp) : null,
    gdpPercent: hasValue(state.gdpPercent) ? Number(state.gdpPercent) : null
  }));
}

// Najveći procenat je puna širina trake; traka samo prati tekstualnu vrijednost.
function resolveShareScale(rows) {
  return Math.max(0, ...rows.map((row) => row.gdpPercent ?? 0));
}

function describeMilitarySpendingYear(spending) {
  if (!spending?.hasData) {
    return 'Podaci se prikazuju kada se završi prva kalendarska godina partije. Godina u toku se ne prikazuje.';
  }
  const coverage = spending.turnCount < spending.turnsInYear
    ? ` Partija pokriva ${spending.turnCount} od ${spending.turnsInYear} poteza te godine.`
    : '';
  return `Ukupno za ${spending.year}. godinu, iz obračunatih poteza te godine. Godina u toku ulazi u pregled tek kada se završi.${coverage}`;
}

export { buildMilitarySpendingRows, describeMilitarySpendingYear, formatCompactMoney, formatGdpShare, resolveShareScale };
