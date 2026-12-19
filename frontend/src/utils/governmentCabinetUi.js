import { PENDING_DECISION_STATUS_LABELS, findMandateOption, resolveMandatePostLabel } from './governmentEngine.js';
import { formatStrength, postColor, postIcon, postShortLabel } from './governmentUi.js';
import { RIGHTS_ANSWER_KIND, describeRightsAnswer } from '../../../shared/confederation/index.js';
import { describeChangeActor, describeChangeLine } from './mandateUi.js';
import { OFFER_ANSWER_KIND, describeOfferAnswer } from '../../../shared/diplomacy/index.js';
import { MINISTER_RETIRED_KIND, describeMinisterRetirement } from '../../../shared/government/ministerRetirementPolicy.js';

// Vlada "Moje drzave" (REQ-SW-624): kartice kabineta, kartice odluka koje cekaju premijera,
// vremenska linija resora i poredjenje kandidata. Sve funkcije su ciste (bez Reacta).

const KIND_CONSEQUENCE = Object.freeze({
  exile_unit_formation: 'Odobrenje formira jedinicu u vojsci vlade u egzilu (naoružanje iz njene Rezerve).',
  exile_uprising_approval: 'Odobrenje pokreće ustanak vlade u egzilu i otvara rat protiv države jurisdikcije.',
  independence_response: 'Rat ili mir odlučuje glasanje članica (prosta većina, kod izjednačenja jače članice); tvoj izbor važi samo bez datih glasova. Mirno rjesenje traži prolaz jedinica i procenat raspada.',
  independence_vote: 'Odlučuje prosta većina datih glasova članica; kod izjednačenja prevladava strana jačih članica (vojna snaga). Glas bez odgovora do sljedećeg poteza se ne računa.',
  confederation_join: 'Prijem traži 2/3 glasova članica; država druge nacije u miru ulazi samo kad su sve članice sa njom u dobrim odnosima.',
  confederation_join_vote: 'Za prijem trebaju 2/3 svih članica. Glas bez odgovora do sljedećeg poteza računa se kao da nema podrške.',
  confederation_admission_offer: 'Prihvatanjem tražiš pristup konfederaciji sa teritorijom koju držiš; o prijemu glasa polovina članica bez napadnute. Odbijanje vodi do pritiska, a odbijen ultimatum daje konfederaciji povod za rat.',
  secession_pact_offer: 'Prihvatanjem sklapaš dogovor o zajedničkom izlasku iz konfederacije: prva republika koja proglasi nezavisnost računa na podršku druge. Dogovor bez tvog prihvatanja ne nastaje; odbijanje nema posljedica, a ista republika ne nudi ponovo narednih 12 poteza.',
  confederation_rights_demand: 'Prihvatanjem republika dobija tražena prava; kontrom mijenjaš doprinos koji plaća.',
  confederation_budget_request: 'Preporuka KF za budžet republike (samo obavještenje): KF javlja koliko smanjuje svoja ulaganja i koliko budžeta preporučuje po kasama. Ne prihvata se niti odbija i nema posljedica na odnos; potvrda samo zatvara stari zahtjev.',
  confederation_rights_propose: 'Pošalji premijeru KF traženi doprinos i prava; odbijanjem preskačeš ovaj godišnji ciklus. Odgovor stiže kao depeša: AI premijer odgovara u sljedećem potezu, igrač ili GM do isteka roka. Stanje pratiš na kartici Odnosi.'
});
const DEFAULT_CONSEQUENCE = 'Prihvaćena se izvršava pri obračunu poteza; odbijena ili istekla se ne izvršava.';
const DECISION_TONES = Object.freeze({ confirmed: 'green', rejected: 'red', expired: 'neutral', failed: 'red', pending: 'gold' });

function initialsOf(holder) {
  return `${holder?.firstName?.[0] ?? holder?.fullName?.[0] ?? ''}${holder?.lastName?.[0] ?? ''}`.toUpperCase();
}

// Nacrt rekonstrukcije (REQ-SW-917): mjesta sa izabranim kandidatom prikazuju novog ministra i oznaku "Nacrt".
function applyReshuffleDraft(cabinet, draft) {
  const mark = (seat) => {
    const candidate = draft[seat.key];
    if (!candidate) return seat;
    return {
      ...seat, name: candidate.fullName, initials: initialsOf(candidate), control: { tone: 'gold', label: 'Nacrt' },
      retirement: seatRetirement(candidate)
    };
  };
  return { ...cabinet, ministers: cabinet.ministers.map(mark) };
}

// Ministar blizu penzije (REQ-SW-1183): oznaka na kartici mjesta.
function seatRetirement(holder) {
  const retirement = holder?.retirement;
  if (!retirement?.warning) return null;
  return { label: `Penzija za ${retirement.remainingTurns}`, text: retirement.text };
}

function seatEffect(post) {
  if (post.isPremier && post.coordination) return `Jača sve ministre za ${formatStrength(post.coordination - 1)}`;
  return post.contribution?.effectText ?? '';
}

// Kartica jednog mjesta u kabinetu; control (AI vodi / igrac) samo kada je trazeno (GM).
function buildCabinetSeat(post, { managed = false, showControl = false } = {}) {
  const { holder } = post;
  const level = Math.max(0, Math.min(10, Number(holder?.perkLevel) || 0));
  return {
    key: post.post,
    label: post.label,
    role: postShortLabel(post.post),
    icon: postIcon(post.post),
    color: postColor(post.post),
    isPremier: Boolean(post.isPremier),
    vacant: !holder,
    initials: holder ? initialsOf(holder) : '',
    name: holder?.fullName ?? (post.isPremier ? 'Bez premijera' : 'Upraznjeno'),
    style: holder ? (holder.perkLabel ? `Perk ${holder.perkLabel}` : 'bez perka') : (managed ? 'vodi v.d. po mandatu' : 'resor ne daje bonus'),
    competence: holder ? { percent: level * 10, text: `${level}/10` } : null,
    effect: seatEffect(post),
    weak: Boolean(post.contribution && !post.contribution.matching && !post.isPremier),
    retirement: seatRetirement(holder),
    control: showControl ? (managed ? { label: 'AI vodi', tone: 'blue' } : { label: 'Igrač', tone: 'neutral' }) : null
  };
}

function buildCabinet(record, { showControl = false } = {}) {
  const seats = (record?.posts ?? []).map((post) => buildCabinetSeat(post, { managed: Boolean(record.managed?.[post.post]), showControl }));
  const [premier = null, ...ministers] = seats;
  return { premier, ministers };
}

// Pokazatelji iznad kabineta: popunjenost, koordinacija, odluke i resori pod mandatom.
function buildCabinetKpis(record) {
  const posts = record?.posts ?? [];
  const filled = posts.filter((post) => post.holder).length;
  const managed = posts.filter((post) => record.managed?.[post.post]).length;
  const pending = record?.pendingDecisions?.length ?? 0;
  const coordination = Number(record?.coordination) || 1;
  return [
    { key: 'filled', label: 'Popunjena mjesta', value: `${filled}/${posts.length}`, hint: filled < posts.length ? 'prazan resor ne daje bonus' : 'kabinet je pun', tone: filled < posts.length ? 'gold' : 'green' },
    { key: 'coordination', label: 'Koordinacija premijera', value: coordination > 1 ? `+${formatStrength(coordination - 1)}` : '—', hint: 'jača bonuse svih ministara', tone: coordination > 1 ? 'green' : 'neutral' },
    { key: 'pending', label: 'Odluke na čekanju', value: pending ? String(pending) : 'Nema', hint: pending ? 'čekaju tvoj odgovor' : 'ništa ne čeka', tone: pending ? 'red' : 'neutral' },
    { key: 'managed', label: 'Resori pod mandatom', value: `${managed}/${posts.length}`, hint: 'sami rade po smjernicama', tone: managed ? 'blue' : 'neutral' }
  ];
}

function describeDeadline(expiresTurn, turnNumber) {
  const left = Number(expiresTurn) - Number(turnNumber ?? 0);
  if (left <= 0) return { text: 'Rok: ovaj potez', urgent: true };
  return { text: `Rok: još ${left} ${left === 1 ? 'potez' : 'poteza'} (potez ${expiresTurn})`, urgent: false };
}

function describeConsequence(decision) {
  if (decision.kind === MINISTER_RETIRED_KIND) return describeMinisterRetirement(decision.payload);
  if (decision.kind === RIGHTS_ANSWER_KIND) return describeRightsAnswer(decision.payload);
  if (decision.kind === OFFER_ANSWER_KIND) return describeOfferAnswer(decision.payload);
  return KIND_CONSEQUENCE[decision.kind] ?? DEFAULT_CONSEQUENCE;
}

// Kartica odluke: ko predlaze, sta, posljedica i rok.
function describePendingDecision(decision, record) {
  const post = record?.posts?.find((entry) => entry.post === decision.post);
  const office = post?.label ?? resolveMandatePostLabel(decision.post);
  return {
    id: decision.id,
    title: decision.summary || findMandateOption(decision.optionKey)?.label || decision.kind,
    proposer: `${office} · ${post?.holder?.fullName ?? 'v.d.'}`,
    option: findMandateOption(decision.optionKey)?.label ?? '',
    color: postColor(decision.post),
    consequence: describeConsequence(decision),
    answerDetail: decision.kind === RIGHTS_ANSWER_KIND ? decision.payload?.detail ?? null : null,
    answerNote: decision.kind === RIGHTS_ANSWER_KIND ? decision.payload?.note ?? null : null,
    deadline: describeDeadline(decision.expiresTurn, record?.turnNumber)
  };
}

// Vremenska linija resora: izmjene mandata i rijesene odluke funkcije, najnovije prvo.
function buildMinistryTimeline({ changes = [], decisions = [], post }) {
  const fromChanges = changes.map((change) => ({
    key: `c${change.id}`,
    turn: Number(change.turnNumber) || 0,
    tag: 'Smjernica',
    tone: 'blue',
    title: change.optionKey ? findMandateOption(change.optionKey)?.label ?? change.optionKey : 'Mandat',
    text: describeChangeLine(change),
    actor: describeChangeActor(change)
  }));
  const fromDecisions = decisions.filter((decision) => decision.post === post).map((decision) => ({
    key: `d${decision.id}`,
    turn: Number(decision.resolvedTurn ?? decision.createdTurn) || 0,
    tag: PENDING_DECISION_STATUS_LABELS[decision.status] ?? decision.status,
    tone: DECISION_TONES[decision.status] ?? 'neutral',
    title: decision.summary || decision.kind,
    text: decision.resultNote ?? '',
    actor: ''
  }));
  return [...fromChanges, ...fromDecisions].sort((left, right) => right.turn - left.turn || right.key.localeCompare(left.key));
}

// Poredjenje kandidata: kompetencija, snaga na ovoj funkciji i razlika prema sadasnjem nosiocu.
function buildCandidateRows(ranked, post) {
  const current = post?.holder ? Number(post.contribution?.strength) || 0 : 0;
  const best = Math.max(0, ...ranked.map((entry) => entry.strength));
  return ranked.map((entry) => {
    const strength = Number(entry.strength) || 0;
    const delta = Math.round((strength - current) * 100);
    return {
      ...entry,
      level: Number(entry.candidate.perkLevel) || 0,
      strengthPercent: Math.round(strength * 100),
      barPercent: best > 0 ? Math.round((strength / best) * 100) : 0,
      delta,
      deltaText: post?.holder ? `${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${Math.abs(delta)}% od sadašnjeg` : 'popunjava prazno mjesto',
      isBest: strength > 0 && strength === best
    };
  });
}

export { applyReshuffleDraft, buildCabinet, buildCabinetKpis, buildCabinetSeat, buildCandidateRows, buildMinistryTimeline, describeDeadline, describePendingDecision };
