// Upozorenje premijera da ulaganje gubi smisao (REQ-SW-1667): kada se javlja, šta fali i kada se ne ponavlja.
const FALLING_YEARS = 3;
const GOOD_SHARE_MIN = 0.5;
// Vrijednost se prikazuje na dvije decimale, pa manji pomak nije pad.
const VALUE_STEP = 0.005;

// values: vrijednosti po godinama, od najstarije; pad tri godine zaredom traži četiri godišnja mjerenja.
function isFalling(values, years = FALLING_YEARS) {
  const last = values.slice(-(years + 1));
  return last.length === years + 1 && last.every((value, index) => index === 0 || last[index - 1] - value >= VALUE_STEP);
}

function resolveTriggers({ values, goodAmount, developmentMoney }) {
  const triggers = [];
  if (isFalling(values)) triggers.push('falling');
  if (developmentMoney > 0 && goodAmount < developmentMoney * GOOD_SHARE_MIN) triggers.push('few_offers');
  return triggers;
}

// Šta fali. Novi razlozi dodaju se kao nova stavka: { key, applies(context), text, target }. text može zavisiti od
// konteksta; target je vrsta ekrana na kojem se to rješava (schooling, science, industry).
// context: { schoolingPays, emptyPlaces (slobodna mjesta u centrima i kompanijama), waiting (inženjeri bez posla),
// missingBranches: [naziv], missingCompanyTypes: [naziv] }.
const REASON_SOURCES = Object.freeze([
  Object.freeze({
    key: 'empty_places',
    applies: ({ emptyPlaces = 0, waiting = 0 }) => emptyPlaces > waiting,
    text: ({ emptyPlaces }) => `Fale inženjeri: u centrima i razvojnim kompanijama ima praznih mjesta (${emptyPlaces}). Školuj više, a ne otvaraj nova mjesta.`,
    target: 'schooling'
  }),
  Object.freeze({
    key: 'branch',
    // Dok postojeća mjesta stoje prazna, ne savjetuje se otvaranje novih.
    applies: ({ missingBranches = [], emptyPlaces = 0, waiting = 0 }) => missingBranches.length > 0 && !(emptyPlaces > waiting),
    text: ({ missingBranches }) => `Fali nova grana: niko ne istražuje ${missingBranches.join(' ni ')}. Otvori još jedan naučni centar ili mu promijeni granu.`,
    target: 'science'
  }),
  Object.freeze({
    key: 'company_type',
    applies: ({ missingCompanyTypes = [], emptyPlaces = 0, waiting = 0 }) => missingCompanyTypes.length > 0 && !(emptyPlaces > waiting),
    text: ({ missingCompanyTypes }) => `Fali nova vrsta kompanije: nemaš ${missingCompanyTypes.join(' ni ')}.`,
    target: 'industry'
  }),
  Object.freeze({
    key: 'schooling',
    applies: ({ schoolingPays, emptyPlaces = 0, waiting = 0 }) => schoolingPays && !(emptyPlaces > waiting),
    text: 'Fali više inženjera: školovanje se još isplati. Digni nivo univerziteta ili otvori novi.',
    target: 'schooling'
  }),
  Object.freeze({
    key: 'engineers',
    applies: ({ schoolingPays, emptyPlaces = 0, waiting = 0, missingBranches = [], missingCompanyTypes = [] }) =>
      !schoolingPays && !(emptyPlaces > waiting) && !missingBranches.length && !missingCompanyTypes.length,
    text: 'Novi univerziteti i viši nivoi više ne vraćaju uloženo. Fale inženjeri prave struke: usmjeri studije na ono što fabrikama treba.',
    target: 'schooling'
  })
]);

function resolveReasons(context, sources = REASON_SOURCES) {
  return sources.filter((source) => source.applies(context))
    .map(({ key, text, target }) => ({ key, text: typeof text === 'function' ? text(context) : text, target }));
}

// null dok nema okidača; inače { triggers, reasons }.
function resolveWarning(context, sources) {
  const triggers = resolveTriggers(context);
  return triggers.length ? { triggers, reasons: resolveReasons(context, sources) } : null;
}

// Javlja se samo ono čega prošle godine nije bilo: novi okidač ili novi razlog.
function isNewWarning(current, previous) {
  if (!current) return false;
  const seen = new Set([...(previous?.triggers ?? []), ...(previous?.reasons ?? []).map((reason) => reason.key)]);
  return [...current.triggers, ...current.reasons.map((reason) => reason.key)].some((key) => !seen.has(key));
}

const number = (value) => value.toFixed(2).replace('.', ',');

function describeValue(value) {
  if (value < VALUE_STEP) return 'Cijeli godišnji prihod nema se u šta uložiti: posljednji EUR ne vraća ništa.';
  return `Od posljednjeg uloženog EUR vrati se ${number(value)} EUR.`;
}

// Kretanje običnim riječima: poređenje sa prošlom godinom i koliko godina zaredom ide u istom smjeru.
function describeTrend(values) {
  if (values.length < 2) return 'Ovo je prvo mjerenje, pa kretanje još nije poznato.';
  const moves = values.slice(1).map((value, index) => {
    const change = value - values[index];
    return Math.abs(change) < VALUE_STEP ? 0 : Math.sign(change);
  });
  const last = moves.at(-1);
  let years = 0;
  for (let index = moves.length - 1; index >= 0 && moves[index] === last; index -= 1) years += 1;
  const span = years === 1 ? 'prema prošloj godini' : `${years} godine zaredom`;
  if (last === 0) return years === 1 ? 'Isto kao prošle godine.' : `Ne mijenja se ${span.replace(' zaredom', '')}.`;
  return last > 0 ? `Raste ${span}.` : `Pada ${span}.`;
}

function describeTrigger(key, { goodAmount, developmentMoney }) {
  if (key === 'falling') return `Vrijednost ulaganja pada ${FALLING_YEARS} godine zaredom.`;
  const share = developmentMoney > 0 ? Math.round((goodAmount / developmentMoney) * 100) : 0;
  return `Dobrih ulaganja ima samo za ${share}% novca za razvoj; ostatak se nema u šta korisno uložiti.`;
}

export {
  FALLING_YEARS, GOOD_SHARE_MIN, REASON_SOURCES, describeTrend, describeTrigger, describeValue, isFalling, isNewWarning,
  resolveReasons, resolveTriggers, resolveWarning
};
