import { FOREIGN_AUTONOMY_ORDER, resolveForeignAutonomy } from './foreignAutonomyPolicy.js';
import { expandsRights } from './rightsExpansionPolicy.js';
import { UNIVERSITY_CONTROL_ORDER, resolveUniversityControl } from './universityControlPolicy.js';
import { WEAPON_LIMIT_CATEGORIES, effectiveWeaponLimits } from './weaponLimitPolicy.js';

// Koliko vrijedi ustupak KF clanici (REQ-SW-1517, #1155). Uslovi clanice imaju vrijednost u poenima, a ustupak vrijedi
// razliku poslije i prije, pa isto donosi odjednom ili u vise koraka. Jedan poen je jedan poen odnosa.
const CONCESSION_POINTS = Object.freeze({
  contributionPercent: 1, un: 10, army: 4, armyLimit: 6, armyLimitHalf: 10000,
  weaponCategory: 1, weaponHalf: 100, universityStep: 3, foreignStep: 3
});
// Prihvacen zahtjev i ustupak po politici KF popravljaju odnos bar ovoliko (REQ-SW-745).
const MIN_DEMANDED_GAIN = 3;
// Prava mijenjaju i stav clanice, po poenu prava; doprinos ima svoj pomak stava (REQ-SW-669).
const RIGHTS_STANCE_PER_POINT = Object.freeze({ powerBias: 0.3, independenceDesire: -0.2 });

const round = (value) => Math.round(value * 100) / 100 || 0;
// Limit bez granice vrijedi punu vrijednost, a svaki sljedeci komad sve manje.
const limitShare = (limit, half) => (limit === null || limit === undefined ? 1 : Number(limit) / (Number(limit) + half));

function armyScore(rules) {
  if (!rules.armyAllowed) return 0;
  const limits = effectiveWeaponLimits(rules);
  const weapons = WEAPON_LIMIT_CATEGORIES.reduce((sum, { category }) => sum
    + CONCESSION_POINTS.weaponCategory * limitShare(limits?.[category], CONCESSION_POINTS.weaponHalf), 0);
  return CONCESSION_POINTS.army + CONCESSION_POINTS.armyLimit * limitShare(rules.armyLimit, CONCESSION_POINTS.armyLimitHalf) + weapons;
}

function rightsScore(rules) {
  return (rules.unAllowed ? CONCESSION_POINTS.un : 0) + armyScore(rules)
    + CONCESSION_POINTS.universityStep * UNIVERSITY_CONTROL_ORDER.indexOf(resolveUniversityControl(rules))
    + CONCESSION_POINTS.foreignStep * FOREIGN_AUTONOMY_ORDER.indexOf(resolveForeignAutonomy(rules));
}

// before / after: { contributionPercent, unAllowed, armyAllowed, armyLimit, weaponLimits, universityControl, foreignAutonomy }.
// balance je zbir ranijih ustupaka (minus = oduzeto): odnos mijenja samo dio iznad nule. Zato vracanje ranije
// oduzetog ne donosi dobitak, a povlacenje datog uzima koliko je dato. isDemanded: odgovor na zahtjev ili politika AI KF.
function resolveConcession(before, after, { balance = 0, isDemanded = false } = {}) {
  const contribution = (Number(before.contributionPercent ?? 0) - Number(after.contributionPercent ?? 0)) * CONCESSION_POINTS.contributionPercent;
  const gain = round(contribution + rightsScore(after) - rightsScore(before));
  const previous = Number(balance) || 0;
  const next = round(previous + gain);
  const change = round(Math.max(0, next) - Math.max(0, previous));
  const isConcession = contribution > 0 || gain > 0 || expandsRights(before, after);
  return { gain, balance: next, relationDelta: isDemanded && isConcession ? Math.max(MIN_DEMANDED_GAIN, change) : change, isConcession };
}

// Isti put uvijek daje isti zbir, pa ukljucivanje i iskljucivanje prava ne moze da skuplja pomak stava.
function rightsStanceDelta(before, after) {
  const from = rightsScore(before);
  const to = rightsScore(after);
  const delta = (perPoint) => Math.round(to * perPoint) - Math.round(from * perPoint) || 0;
  const result = { powerBias: delta(RIGHTS_STANCE_PER_POINT.powerBias), independenceDesire: delta(RIGHTS_STANCE_PER_POINT.independenceDesire) };
  return result.powerBias || result.independenceDesire ? result : null;
}

export { CONCESSION_POINTS, MIN_DEMANDED_GAIN, resolveConcession, rightsScore, rightsStanceDelta };
