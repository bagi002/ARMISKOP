import { kinWarSituation } from './kinWarRequestPolicy.js';

// Zahtjevi maticne drzave drzavi koju je stvorila (REQ-SW-912, REQ-SW-913, Issue #397).
// Stvorena drzava (AI) nije marioneta: zahtjev ocjenjuje po zavisnosti, odnosu, cijeni i izgledima.
const KIN_REQUEST_KINDS = Object.freeze({
  uprising: { label: 'Digni ustanak', cost: 20, area: 'internal' },
  join_war: { label: 'Udji u nas rat', cost: 30, area: 'foreign' },
  declare_war: { label: 'Objavi rat drzavi', cost: 30, area: 'foreign' },
  alliance: { label: 'Ponudi nam savez', cost: 0, area: 'foreign' },
  stance_hostile: { label: 'Zahladi odnose sa drzavom', cost: 10, area: 'foreign' },
  stance_friendly: { label: 'Popravi odnose sa drzavom', cost: 5, area: 'foreign' },
  military: { label: 'Ulozi u vojsku', cost: 10, area: 'internal' }
});

const KIN_REQUEST_LOYALTY = 20;
const KIN_REQUEST_EXILE_DEPENDENCE = 15;
const KIN_REQUEST_FATIGUE = 8;
const KIN_REQUEST_FATIGUE_TURNS = 3;
const KIN_REQUEST_STANCE_DELTA = 15;
const KIN_REQUEST_MILITARY_SHARE = 0.5;
// Posljedica po odnos maticne i stvorene drzave: odbijanje zahladi, prihvatanje jeftinog zahtjeva zblizava.
const KIN_REQUEST_REFUSED_DELTA = -4;
const KIN_REQUEST_ACCEPTED_DELTA = 1;

function isKinRequestKind(kind) {
  return Object.prototype.hasOwnProperty.call(KIN_REQUEST_KINDS, kind);
}

// Izgledi ustanka ili rata: odnos vojnih poena stvorene drzave i protivnika.
function strengthModifier(ours, theirs) {
  const own = Math.max(0, Number(ours) || 0);
  const enemy = Math.max(0, Number(theirs) || 0);
  if (own <= 0) return { value: -40, note: 'nema vojsku' };
  const ratio = enemy > 0 ? own / enemy : Infinity;
  if (ratio >= 0.5) return { value: 10, note: 'ima izglede' };
  if (ratio >= 0.2) return { value: 0, note: 'slabija je, ali moze' };
  if (ratio >= 0.1) return { value: -20, note: 'znatno je slabija' };
  return { value: -40, note: 'preslaba je' };
}

// Sopstveni interes prema trecoj drzavi: dobar odnos se ne kvari lako, rat se ne zavrsava prijateljstvom.
function situationModifier(kind, context) {
  if (kind === 'uprising' || kind === 'join_war') return strengthModifier(context.ownPoints, context.enemyPoints);
  if (kind === 'declare_war') return kinWarSituation(context.war ?? {});
  if (kind === 'stance_hostile') {
    const relation = Number(context.thirdRelation) || 0;
    return relation > 30 ? { value: -Math.round((relation - 30) / 2), note: 'cijeni odnos sa tom drzavom' } : { value: 0, note: null };
  }
  if (kind === 'stance_friendly') {
    if (context.atWarWithThird) return { value: -60, note: 'u ratu je sa tom drzavom' };
    if (context.thirdIsHost) return { value: -25, note: 'od te drzave trazi slobodu' };
    return { value: 0, note: null };
  }
  if (kind === 'military') {
    if (context.civilBalance <= 0) return { value: -100, note: 'nema civilnog novca za prenos' };
    return context.isExile || context.atWar ? { value: 10, note: 'sprema se za borbu' } : { value: 0, note: null };
  }
  return { value: 0, note: null };
}

// Ocjena zahtjeva: prihvata kada je ocjena >= 0. Bez slucajnosti, pa igrac unaprijed vidi procjenu.
function decideKinRequest(kind, context = {}) {
  if (!isKinRequestKind(kind)) return { accepted: false, score: -100, reason: 'Nepoznat zahtjev.' };
  const relation = Number(context.relation) || 0;
  const recent = Math.max(0, Number(context.recentRequests) || 0);
  const situation = situationModifier(kind, context);
  const parts = {
    loyalty: KIN_REQUEST_LOYALTY,
    relation: Math.round(relation / 2),
    dependence: context.isExile ? KIN_REQUEST_EXILE_DEPENDENCE : 0,
    fatigue: -recent * KIN_REQUEST_FATIGUE,
    cost: -KIN_REQUEST_KINDS[kind].cost,
    situation: situation.value
  };
  const score = Object.values(parts).reduce((sum, value) => sum + value, 0);
  const accepted = score >= 0;
  const why = [
    `odnos ${Math.round(relation)}`,
    context.isExile ? 'zavisi od maticne drzave' : 'drzi svoju teritoriju',
    recent ? `${recent} skorih zahtjeva` : null,
    situation.note
  ].filter(Boolean).join(', ');
  return { accepted, score, parts, reason: `${accepted ? 'Prihvata' : 'Odbija'}: ${why}.` };
}

// Kratka procjena za prikaz prije slanja.
function describeKinRequestOutlook(score) {
  if (score >= 20) return 'sigurno prihvata';
  if (score >= 0) return 'vjerovatno prihvata';
  if (score >= -20) return 'vjerovatno odbija';
  return 'odbija';
}

export {
  KIN_REQUEST_ACCEPTED_DELTA,
  KIN_REQUEST_FATIGUE_TURNS,
  KIN_REQUEST_KINDS,
  KIN_REQUEST_MILITARY_SHARE,
  KIN_REQUEST_REFUSED_DELTA,
  KIN_REQUEST_STANCE_DELTA,
  decideKinRequest,
  describeKinRequestOutlook,
  isKinRequestKind
};
