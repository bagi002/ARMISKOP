// Limiti KF po tipu teskog naoruzanja clanice (REQ-SW-754, REQ-SW-755).
// weaponLimits: { kategorija: najvise komada | null } ; null = bez limita. Cijeli zapis null = KF nije zadala limite.
// Red je od onoga sto KF najlakse daje do onoga sto daje najteze. willingness je prag spremnosti KF u %
// (bargainingPolicy), capShare najveci udio istog naoruzanja KF, perThousand potreba clanice na 1.000 vojnika.
const WEAPON_LIMIT_CATEGORIES = Object.freeze([
  { category: 'armored_vehicles', label: 'Oklopna vozila', willingness: 25, capShare: 0.15, perThousand: 25 },
  { category: 'artillery', label: 'Artiljerija', willingness: 30, capShare: 0.12, perThousand: 8 },
  { category: 'pvo', label: 'PVO', willingness: 35, capShare: 0.08, perThousand: 6 },
  { category: 'tanks', label: 'Tenkovi', willingness: 42, capShare: 0.06, perThousand: 5 },
  { category: 'helicopters', label: 'Helikopteri', willingness: 50, capShare: 0.05, perThousand: 3 },
  { category: 'aircraft', label: 'Avioni', willingness: 65, capShare: 0.04, perThousand: 2 }
]);
const MAX_WEAPON_LIMIT = 10000;
const MIN_DEMAND_SOLDIERS = 500;
const STEP_SHARE_MIN = 0.2;
const STEP_SHARE_MAX = 0.5;
// Koliko tipova clanica trazi odjednom, od najlakseg.
const DEMAND_CATEGORIES = Object.freeze({ soft: 3, moderate: 4, hard: 6 });

function mapLimits(resolve) {
  return Object.fromEntries(WEAPON_LIMIT_CATEGORIES.map((entry) => [entry.category, resolve(entry)]));
}

function zeroWeaponLimits() {
  return mapLimits(() => 0);
}

// Vraca { limits } ili { error }; nepoznata ili izostavljena kategorija = bez limita.
function normalizeWeaponLimits(raw) {
  if (raw === null || raw === undefined) return { limits: null };
  if (typeof raw !== 'object' || Array.isArray(raw)) return { error: 'Limiti naoružanja su neispravni.' };
  for (const { category, label } of WEAPON_LIMIT_CATEGORIES) {
    const value = raw[category];
    if (value === null || value === undefined || value === '') continue;
    const limit = Number(value);
    if (!Number.isInteger(limit) || limit < 0 || limit > MAX_WEAPON_LIMIT) {
      return { error: `${label}: limit je cijeli broj od 0 do ${MAX_WEAPON_LIMIT.toLocaleString('sr-RS')} (prazno = bez limita).` };
    }
  }
  const limits = mapLimits(({ category }) => {
    const value = raw[category];
    return value === null || value === undefined || value === '' ? null : Number(value);
  });
  return { limits: Object.values(limits).every((value) => value === null) ? null : limits };
}

// Vazeci limiti: republika bez prava na vojsku krece od nule; null = sve bez limita.
function effectiveWeaponLimits(rules) {
  if (!rules) return null;
  if (rules.weaponLimits) return rules.weaponLimits;
  return rules.armyAllowed === false ? zeroWeaponLimits() : null;
}

// Koliko komada drzava jos smije da pribavi po kategoriji; null = bez limita (nema nijednog).
function resolveWeaponRoom(rules, held = {}) {
  const limits = effectiveWeaponLimits(rules);
  if (!limits) return null;
  return mapLimits(({ category }) => (limits[category] === null || limits[category] === undefined
    ? Infinity
    : Math.max(0, limits[category] - (Number(held[category]) || 0))));
}

function resolveWeaponDenial(rules, category, held, quantity, confederationName = 'Konfederacija') {
  const limit = effectiveWeaponLimits(rules)?.[category];
  if (limit === null || limit === undefined) return null;
  const total = (Number(held) || 0) + (Number(quantity) || 0);
  if (total <= limit) return null;
  const label = WEAPON_LIMIT_CATEGORIES.find((entry) => entry.category === category)?.label ?? category;
  return limit === 0
    ? `${confederationName} ne dozvoljava ovoj republici: ${label}.`
    : `${confederationName} dozvoljava ovoj republici najviše ${limit} (${label}); ima i čeka isporuku ${Number(held) || 0}.`;
}

function demandTarget(entry, armyLimit) {
  return Math.ceil((Math.max(MIN_DEMAND_SOLDIERS, Number(armyLimit) || 0) * entry.perThousand) / 1000);
}

// Zahtjev clanice: najlaksi tipovi kojima limit ne pokriva potrebu. null = nema sta da trazi.
function buildWeaponLimitRequest(rules, aggressiveness) {
  const current = effectiveWeaponLimits(rules);
  if (!current) return null;
  const wanted = WEAPON_LIMIT_CATEGORIES
    .filter((entry) => current[entry.category] !== null && current[entry.category] < demandTarget(entry, rules.armyLimit))
    .slice(0, DEMAND_CATEGORIES[aggressiveness] ?? DEMAND_CATEGORIES.moderate);
  if (!wanted.length) return null;
  return { ...current, ...Object.fromEntries(wanted.map((entry) => [entry.category, demandTarget(entry, rules.armyLimit)])) };
}

function grantOne(entry, { asked, current, willingness, held }) {
  if (current === null || (asked !== null && asked <= current) || willingness < entry.willingness) return current;
  const cap = Math.floor(held * entry.capShare);
  const scale = Math.max(0, Math.min(1, (willingness - entry.willingness) / (100 - entry.willingness)));
  const step = Math.max(1, Math.floor(cap * (STEP_SHARE_MIN + (STEP_SHARE_MAX - STEP_SHARE_MIN) * scale)));
  return Math.max(current, Math.min(asked ?? Infinity, current + step, cap));
}

/**
 * Ustupak KF po tipu: svaki tip ima svoj prag spremnosti, raste u koraku i do malog udjela naoruzanja KF.
 * Tip koji KF nema, ili za koji spremnost nije dovoljna, ostaje na trenutnom limitu.
 */
function grantWeaponLimits(requested, currentRules, { willingness = 0, confederationWeapons = {} } = {}) {
  const current = effectiveWeaponLimits(currentRules);
  if (!current || !requested) return current;
  return mapLimits((entry) => grantOne(entry, {
    asked: requested[entry.category] === undefined ? current[entry.category] : requested[entry.category],
    current: current[entry.category] ?? null,
    willingness: Number(willingness) || 0,
    held: Number(confederationWeapons?.[entry.category]) || 0
  }));
}

function sameWeaponLimits(left, right) {
  return WEAPON_LIMIT_CATEGORIES.every(({ category }) => (left?.[category] ?? null) === (right?.[category] ?? null));
}

function describeWeaponLimits(limits) {
  if (!limits) return 'bez limita po tipu';
  const allowed = WEAPON_LIMIT_CATEGORIES.filter(({ category }) => limits[category] !== 0)
    .map(({ category, label }) => `${label.toLocaleLowerCase('sr')} ${limits[category] ?? 'bez limita'}`);
  return allowed.length ? allowed.join(', ') : 'bez teškog naoružanja';
}

export {
  MAX_WEAPON_LIMIT,
  WEAPON_LIMIT_CATEGORIES,
  buildWeaponLimitRequest,
  describeWeaponLimits,
  effectiveWeaponLimits,
  grantWeaponLimits,
  normalizeWeaponLimits,
  resolveWeaponDenial,
  resolveWeaponRoom,
  sameWeaponLimits,
  zeroWeaponLimits
};
