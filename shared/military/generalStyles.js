import { GENERAL_OPTION_SPECS, defaultGeneralParams, normalizeGeneralParams } from './generalOptions.js';

// Gotovi stilovi generala (REQ-SW-1373): svaki zadaje svih osam opcija. Navode se samo izuzeci od podrazumijevanih
// vrijednosti; Uravnoteženo ih nema, pa uvijek prati opcije iz generalOptions.js. Granice čuva isto pravilo kao kod ručnog unosa.
const GENERAL_STYLES = Object.freeze([
  {
    key: 'thrifty',
    label: 'Štedljivo',
    summary: 'Čuva kasu: popunjava iz Rezerve, malo kupuje i napada samo uz veliku nadmoć.',
    off: ['general.modernize'],
    params: {
      'general.moveFight': { reserveSharePercent: 35, attackSuperiority: 2.5 },
      'general.refill': { fillThresholdPercent: 70 },
      'general.buy': { budgetSharePercent: 20, surplusGrowth: false },
      'general.recruit': { budgetSharePercent: 5 },
      'general.reserveMoves': { keepActivePercent: 30 },
      'general.retire': { minConditionPercent: 30 }
    }
  },
  {
    key: 'balanced',
    label: 'Uravnoteženo',
    summary: 'Preporučeno za početak: popuna, nabavka i raspored po mjeri, napad uz jasnu nadmoć.',
    off: [],
    params: {}
  },
  {
    key: 'combat',
    label: 'Borbeno',
    summary: 'Troši više: drži veći dio vojske spremnim, brže kupuje i napada uz manju nadmoć.',
    off: [],
    params: {
      'general.moveFight': { reserveSharePercent: 10, attackSuperiority: 1.2, reinforceKm: 200 },
      'general.refill': { fillThresholdPercent: 100 },
      'general.buy': { budgetSharePercent: 80, surplusReserveTurns: 5 },
      'general.recruit': { budgetSharePercent: 40 },
      'general.modernize': { budgetSharePercent: 50 },
      'general.reserveMoves': { keepActivePercent: 80, matchNeighborPercent: 100 }
    }
  }
]);

const findGeneralStyle = (styleKey) => GENERAL_STYLES.find((style) => style.key === styleKey) ?? null;

// Stanje svih opcija koje stil zadaje: [{ key, enabled, params }].
function resolveStyleOptions(styleKey) {
  const style = findGeneralStyle(styleKey);
  if (!style) return [];
  return GENERAL_OPTION_SPECS.map(({ key }) => ({
    key, enabled: !style.off.includes(key), params: normalizeGeneralParams(key, { ...defaultGeneralParams(key), ...style.params[key] })
  }));
}

// Parametri isključene opcije ne utiču na rad, pa ne kvare prepoznavanje stila.
function matchesOption(target, option) {
  if (Boolean(option?.enabled) !== target.enabled) return false;
  if (!target.enabled) return true;
  const current = normalizeGeneralParams(target.key, option.params);
  return Object.keys(target.params).every((name) => current[name] === target.params[name]);
}

// Ključ stila, 'off' kada ništa nije uključeno, ili 'custom' za ručno podešene opcije.
function resolveGeneralStyle(options = []) {
  if (!options.some((option) => option.enabled)) return 'off';
  const byKey = new Map(options.map((option) => [option.key, option]));
  return GENERAL_STYLES.find((style) => resolveStyleOptions(style.key).every((target) => matchesOption(target, byKey.get(target.key))))?.key ?? 'custom';
}

function formatParamValue(spec, value) {
  if (spec.type === 'boolean') return value ? 'da' : 'ne';
  return `${String(value).replace('.', ',')}${spec.unit ? ` ${spec.unit}` : ''}`;
}

// Ciljno stanje opcija za stil; 'off' samo isključuje sve opcije i čuva njihove parametre.
function resolveStyleTargets(options, styleKey) {
  if (styleKey === 'off') return options.map(({ key, params }) => ({ key, enabled: false, params }));
  return resolveStyleOptions(styleKey);
}

// Šta bi stil promijenio (REQ-SW-1373): po opciji uključenje i parametri koji se razlikuju; prazno kada nema razlike.
function describeStyleChange(options = [], styleKey) {
  const targets = new Map(resolveStyleTargets(options, styleKey).map((target) => [target.key, target]));
  return options.flatMap((option) => {
    const target = targets.get(option.key);
    if (!target || matchesOption(target, option)) return [];
    const current = normalizeGeneralParams(option.key, option.params);
    const specs = GENERAL_OPTION_SPECS.find((spec) => spec.key === option.key).paramSpecs;
    const params = target.enabled ? specs.filter((spec) => current[spec.key] !== target.params[spec.key])
      .map((spec) => ({ key: spec.key, label: spec.label, from: formatParamValue(spec, current[spec.key]), to: formatParamValue(spec, target.params[spec.key]) })) : [];
    return [{ key: option.key, label: option.label, wasEnabled: Boolean(option.enabled), enabled: target.enabled, params }];
  });
}

// Tijelo grupnog čuvanja: isključena opcija zadržava svoje parametre za kasnije.
function buildStylePayload(options = [], styleKey) {
  return resolveStyleTargets(options, styleKey).map(({ key, enabled, params }) => (enabled ? { key, enabled, params } : { key, enabled }));
}

export { GENERAL_STYLES, buildStylePayload, describeStyleChange, findGeneralStyle, resolveGeneralStyle, resolveStyleOptions };
