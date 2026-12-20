import { formatRoundedCurrency } from './displayNumber.js';

// Format izdvajanja za vojsku (REQ-SW-1104, REQ-SW-1294).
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

export { formatCompactMoney, formatGdpShare };
