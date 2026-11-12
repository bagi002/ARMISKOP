// Pomocne funkcije za tekst hronike (REQ-SW-241).
function formatNumber(value) {
  const rounded = Math.round(Number(value) || 0);
  const sign = rounded < 0 ? '-' : '';
  return sign + String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

// Novcani iznos sa oznakom valute igre (ista oznaka kao u korisnickom interfejsu).
function formatMoney(value) {
  return `${formatNumber(value)} EUR`;
}

// Broj sa imenicom u pravom obliku: 1 potez, 2 poteza, 5 poteza; 11-14 uvek u obliku "many".
function countNoun(value, one, few, many) {
  const count = Math.abs(Math.round(Number(value) || 0));
  const lastTwo = count % 100;
  const last = count % 10;
  const noun = lastTwo >= 11 && lastTwo <= 14 ? many : last === 1 ? one : last >= 2 && last <= 4 ? few : many;
  return `${formatNumber(value)} ${noun}`;
}

// Procenat zaokruzen na jednu decimalu: 43.14040587 -> "43.1%".
function formatPercent(value) {
  return `${Math.round((Number(value) || 0) * 10) / 10}%`;
}

function stateLink(state) {
  return state?.id ? [{ kind: 'state', id: Number(state.id), label: state.name }] : [];
}

function cityLink(city) {
  return city?.id ? [{ kind: 'city', id: Number(city.id), label: city.name }] : [];
}

function companyLink(company) {
  return company?.id ? [{ kind: 'company', id: Number(company.id), label: company.name }] : [];
}

function signed(value, suffix = '') {
  const number = Number(value) || 0;
  return `${number > 0 ? '+' : ''}${Number.isInteger(number) ? formatNumber(number) : number}${suffix}`;
}

function warLink(warId, label) {
  return warId ? [{ kind: 'war', id: Number(warId), label }] : [];
}

function battleLink(battleId, warId, label) {
  return battleId ? [{ kind: 'battle', id: Number(battleId), warId: Number(warId), label }] : [];
}

function listNames(items) {
  const names = items.map((item) => item.name).filter(Boolean);
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} i ${names[names.length - 1]}`;
}

// Deterministicki izbor varijante: isti potez i dogadjaj uvek daju isti tekst.
function pickVariant(seed, count) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % count;
}

export { battleLink, cityLink, companyLink, countNoun, formatMoney, formatNumber, formatPercent, listNames, pickVariant, signed, stateLink, warLink };
