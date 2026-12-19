import { resolveDeadlineOptions } from './contractTermsUi';
import { formatInteger, formatPercent, formatTurn } from './procurementUi';

// „Šta se mijenja“ u zahtjevu za ugovor i kontraponudi (US-UX-5, REQ-SW-161, REQ-SW-178).
const COUNTER_PARAMETERS = Object.freeze([
  { value: 'quantity', label: 'Količina' },
  { value: 'advanceShare', label: 'Avans' },
  { value: 'deliveryByTurn', label: 'Rok isporuke' },
  { value: 'requestedDiscount', label: 'Popust' },
  { value: 'scheduleKind', label: 'Dinamika isporuke' }
]);

const SCHEDULE_LABELS = Object.freeze({ standard: 'Serije kako se proizvedu', all_at_once: 'Sve odjednom' });

// Trenutna vrijednost parametra u ponudi (zelja kupca ili prva varijanta kompanije) kao pocetna vrijednost polja.
function currentCounterValue(negotiation, parameter) {
  const first = negotiation.variants?.[0];
  const desired = negotiation.desired ?? {};
  switch (parameter) {
    case 'quantity': return negotiation.quantity;
    case 'advanceShare': return Math.round((desired.advanceShare ?? first?.advanceShare ?? 0) * 100);
    case 'deliveryByTurn': return desired.deliveryByTurn ?? first?.lastDeliveryTurn ?? '';
    case 'requestedDiscount': return Math.round((negotiation.discount ?? 0) * 1000) / 10;
    default: return desired.scheduleKind ?? 'standard';
  }
}

// Vrijednost parametra kao tekst (kolicina u komadima, procenti, datum roka, dinamika).
function formatCounterValue(parameter, value, timeline) {
  if (value === '' || value === null || value === undefined) return parameter === 'deliveryByTurn' ? 'bez roka' : '-';
  if (parameter === 'quantity') return `${formatInteger(value)} kom`;
  if (parameter === 'deliveryByTurn') return formatTurn(Number(value), timeline);
  if (parameter === 'scheduleKind') return SCHEDULE_LABELS[value] ?? value;
  return formatPercent(Number(value) / 100, parameter === 'requestedDiscount' ? 1 : 0);
}

function toCounterPayload(parameter, value) {
  if (parameter === 'scheduleKind') return { parameter, value };
  if (parameter === 'advanceShare' || parameter === 'requestedDiscount') return { parameter, value: Number(value) / 100 };
  return { parameter, value: Number(value) };
}

// Red „Uslov: staro -> novo“; `changed` je tacno kada se nova vrijednost razlikuje od trenutne.
function describeCounterChange(negotiation, parameter, value, timeline) {
  const label = COUNTER_PARAMETERS.find((entry) => entry.value === parameter)?.label ?? parameter;
  const before = currentCounterValue(negotiation, parameter);
  const changed = value !== '' && value !== null && value !== undefined && String(value) !== String(before);
  return {
    label,
    from: formatCounterValue(parameter, before, timeline),
    to: formatCounterValue(parameter, value, timeline),
    changed
  };
}

function deadlineLabel(terms, timeline) {
  if (terms.deliveryByTurn === '' || terms.deliveryByTurn === undefined || terms.deliveryByTurn === null) return null;
  return resolveDeadlineOptions(timeline, terms.deliveryByTurn).find((option) => Number(option.value) === Number(terms.deliveryByTurn))?.label ?? null;
}

// Pregled zahtjeva za ugovor: samo ono sto je kupac zadao; sve ostalo odredjuje kompanija.
function summarizeRequestTerms(terms, armyName, timeline) {
  const rows = [
    { key: 'quantity', label: 'Količina', value: `${formatInteger(Number(terms.quantity) || 0)} kom` },
    { key: 'army', label: 'Prima vojska', value: armyName || 'nije izabrana' }
  ];
  if (terms.advancePercent !== '' && terms.advancePercent !== undefined) rows.push({ key: 'advance', label: 'Avans', value: `${terms.advancePercent}%` });
  if (terms.scheduleKind) rows.push({ key: 'schedule', label: 'Dinamika isporuke', value: SCHEDULE_LABELS[terms.scheduleKind] ?? terms.scheduleKind });
  const deadline = deadlineLabel(terms, timeline);
  if (deadline) rows.push({ key: 'deadline', label: 'Isporuka najkasnije do', value: deadline });
  if (terms.discountPercent !== '' && terms.discountPercent !== undefined && Number(terms.discountPercent) > 0) rows.push({ key: 'discount', label: 'Traženi popust', value: `${terms.discountPercent}%` });
  return rows;
}

export { COUNTER_PARAMETERS, SCHEDULE_LABELS, currentCounterValue, describeCounterChange, formatCounterValue, summarizeRequestTerms, toCounterPayload };
