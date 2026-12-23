import { countNoun, formatNumber, listNames } from './chronicleFormat.js';

// Tekst odredbi mira za vest (REQ-SW-921). Svi ulazi su opcioni: stari dogadjaji bez novih polja prolaze
// bez izmene, a prikazuje se samo ono sto stvarno postoji u sporazumu.
const TURN_MONTHS = 3;
const CITY_LIMIT = 5;

const PRINCIPLE_TEXT = {
  uti_possidetis: 'Teritorijalno načelo: svako zadržava ono što drži (okupirano ostaje kod okupatora)',
  status_quo_ante: 'Teritorijalno načelo: povratak na predratne granice (okupirano se vraća)',
  exchange: 'Teritorijalno načelo: razmjena okupiranog',
  manual: 'Teritorijalno načelo: teritorija je dogovorena ručno po zonama'
};

function monthsText(months) {
  const total = Math.round(Number(months) || 0);
  const years = Math.floor(total / 12);
  const rest = total % 12;
  const parts = [];
  if (years) parts.push(countNoun(years, 'godina', 'godine', 'godina'));
  if (rest) parts.push(countNoun(rest, 'mjesec', 'mjeseca', 'mjeseci'));
  return parts.join(' i ') || countNoun(0, 'mjesec', 'mjeseca', 'mjeseci');
}

function turnsText(turns) {
  return monthsText((Number(turns) || 0) * TURN_MONTHS);
}

function citiesText(cities) {
  const names = (cities ?? []).filter(Boolean);
  if (!names.length) return '';
  const shown = names.slice(0, CITY_LIMIT);
  const rest = names.length - shown.length;
  return `; gradovi: ${rest > 0 ? `${shown.join(', ')} i još ${rest}` : listNames(shown.map((name) => ({ name })))}`;
}

function areaText(km2) {
  return km2 > 0 ? `${formatNumber(km2)} km² teritorije` : 'teritoriju';
}

const TERRITORY_LINES = {
  annex: (t) => `${t.from} zadržava ${areaText(t.km2)} države ${t.to}${citiesText(t.cities)}`,
  return: (t) => `${t.from} vraća državi ${t.to} ${areaText(t.km2)}${citiesText(t.cities)}`,
  transfer: (t) => `${t.from} ustupa državi ${t.to} ${areaText(t.km2)}${citiesText(t.cities)}`,
  restore: (t) => `${t.from} vraća državi ${t.to} ${areaText(t.km2)}${citiesText(t.cities)}`
};

const OBLIGATION_LINES = {
  income_tribute: (o) => `Danak: ${o.first} plaća državi ${o.second} ${formatNumber(o.percent)}% prihoda ${o.months ? `u narednih ${monthsText(o.months)}` : 'u ugovorenom roku'}`,
  non_aggression: (o) => `Nenapadanje: ${o.first} i ${o.second} se ne napadaju${o.months ? ` narednih ${monthsText(o.months)}` : ''}`,
  arms_limitation: (o) => `Ograničenje naoružanja: ${o.first} smije imati najviše ${formatNumber(o.max)} (${o.categoryLabel ?? 'kategorija naoružanja'})${o.months ? ` narednih ${monthsText(o.months)}` : ''}`,
  demilitarized_zone: (o) => `Demilitarizovana zona${o.cells ? ` (${formatNumber(o.cells)} polja)` : ''}: ${o.first}${o.second ? ` i ${o.second}` : ''} ne drže vojsku u zoni${o.months ? ` narednih ${monthsText(o.months)}` : ''}`
};

function territoryLines(p) {
  return (p.territory ?? []).map((entry) => TERRITORY_LINES[entry.kind]?.(entry)).filter(Boolean);
}

function obligationLines(p) {
  return (p.obligations ?? []).map((entry) => OBLIGATION_LINES[entry.type]?.(entry)).filter(Boolean);
}

function lossLine(p) {
  const losses = p.losses;
  if (!losses || (!losses.A && !losses.B)) return null;
  return `Gubici u ratu: ${p.sideA} ${formatNumber(losses.A)}, ${p.sideB} ${formatNumber(losses.B)} jedinica`;
}

// Redosled: nacelo, teritorija, ostale odredbe (reparacije i dr.), obaveze, trajanje rata i gubici.
function peaceDetailLines(p) {
  const lines = [
    ...(p.principle && PRINCIPLE_TEXT[p.principle] ? [PRINCIPLE_TEXT[p.principle]] : []),
    ...territoryLines(p),
    ...(p.terms ?? []),
    ...obligationLines(p),
    ...(p.warTurns > 0 ? [`Rat je trajao ${turnsText(p.warTurns)}`] : []),
    ...(lossLine(p) ? [lossLine(p)] : [])
  ];
  return lines.filter((line, index) => line && lines.indexOf(line) === index);
}

// Kratak opis sadrzaja sporazuma za telo vesti.
function peaceSummary(p) {
  const parts = [];
  const areaOf = (returned) => (p.territory ?? [])
    .filter((entry) => ['return', 'restore'].includes(entry.kind) === returned)
    .reduce((sum, entry) => sum + (Number(entry.km2) || 0), 0);
  const moved = areaOf(false);
  const returned = areaOf(true);
  if (p.principle === 'uti_possidetis') parts.push('okupirano ostaje kod okupatora');
  else if (p.principle === 'status_quo_ante') parts.push('granice se vraćaju na predratne');
  if (moved > 0) parts.push(`${formatNumber(moved)} km² mijenja vlasnika`);
  if (returned > 0) parts.push(`${formatNumber(returned)} km² se vraća`);
  if ((p.obligations ?? []).length) parts.push(countNoun(p.obligations.length, 'obaveza', 'obaveze', 'obaveza'));
  return parts.length ? ` Glavno: ${parts.join('; ')}.` : '';
}

export { monthsText, peaceDetailLines, peaceSummary, turnsText };
