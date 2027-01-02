// Tekstovi pregleda izlaska iz konfederacije (REQ-SW-1687).
const NAMED_LIMIT = 4;

function listNames(entries) {
  const shown = entries.slice(0, NAMED_LIMIT).map((entry) => `${entry.name} (${entry.cityName}, nivo ${entry.level})`).join(', ');
  return entries.length > NAMED_LIMIT ? `${shown} i još ${entries.length - NAMED_LIMIT}` : shown;
}

const placeLine = (title, entries, empty) => (entries.length ? `${title}: ${entries.length} – ${listNames(entries)}.` : empty);

function describeExitCarries({ centers, companies, engineers }) {
  return [
    placeLine('Naučni centri u njenim gradovima', centers.keep, 'Nema naučnih centara u svojim gradovima.'),
    placeLine('Razvojne kompanije u njenim gradovima', companies.keep, 'Nema razvojnih kompanija u svojim gradovima.'),
    `Inženjeri koji se vraćaju u nju: ${engineers.returning}. Do sljedećeg poteza su bez posla.`
  ];
}

function describeExitLosses({ centers, companies, engineers, confederationName }) {
  return [
    placeLine(`Naučni centri koji ostaju u konfederaciji ${confederationName}`, centers.lose, 'Nijedan naučni centar.'),
    placeLine(`Razvojne kompanije koje ostaju u konfederaciji ${confederationName}`, companies.lose, 'Nijedna razvojna kompanija.'),
    `Inženjeri koji iz nje odlaze svojim kućama: ${engineers.leaving}.`,
    'Zajedničko tržište inženjera i zajedničko istraživanje.'
  ];
}

export { describeExitCarries, describeExitLosses };
