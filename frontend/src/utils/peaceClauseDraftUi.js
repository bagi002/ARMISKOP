import {
  PEACE_CLAUSE_LIMITS,
  PEACE_WEAPON_CATEGORIES,
  isIntegerInRange,
  isValidObligationMonths
} from '../../../shared/peace/peaceClauseCatalog.js';

const clauseTypeOptions = [
  { value: 'territory_transfer', group: 'Teritorija', label: 'Korekcija teritorije',
    effect: 'Davalac odmah predaje km2 ili izabrane celije primaocu; granica se priznaje.' },
  { value: 'territory_restoration', group: 'Teritorija', label: 'Ponisti sve teritorijalne promene u ovom ratu (i vec priznate)',
    effect: 'Neto dobitnici rata vracaju teritoriju neto gubitnicima.' },
  { value: 'state_restoration', group: 'Teritorija', label: 'Obnova drzave bez teritorije',
    effect: 'Izabrane celije davaoca postaju zvanicna teritorija obnovljene drzave; njen najveci grad postaje glavni.' },
  { value: 'demilitarized_zone', group: 'Teritorija', label: 'Demilitarizovana zona',
    effect: 'Izabrane celije mape ne mogu biti deo nove bitke dok zona traje.' },
  { value: 'reparation', group: 'Finansije', label: 'Novcana reparacija u ratama',
    effect: 'Duznik svaki potez placa jednaku ratu poveriocu dok se iznos ne isplati.' },
  { value: 'lump_sum_payment', group: 'Finansije', label: 'Jednokratna isplata',
    effect: 'Iznos odmah prelazi iz budzeta platioca u budzet primaoca (platilac mora imati dovoljno budzeta).' },
  { value: 'income_tribute', group: 'Finansije', label: 'Danak iz prihoda',
    effect: 'Svaki potez tokom trajanja duznik placa zadati procenat svog bruto prihoda poteza.' },
  { value: 'disarmament', group: 'Vojska', label: 'Razoruzanje',
    effect: 'Drzava odmah gubi zadati procenat komada izabrane kategorije naoruzanja.' },
  { value: 'arms_limitation', group: 'Vojska', label: 'Ogranicenje naoruzanja',
    effect: 'Drzava ne moze kupiti naoruzanje kategorije iznad zadate ukupne kolicine dok ogranicenje traje.' },
  { value: 'non_aggression', group: 'Bezbednost', label: 'Pakt o nenapadanju',
    effect: 'Dve drzave ne mogu voditi bitku, objaviti rat niti uci u rat jedna protiv druge dok pakt traje.' },
  { value: 'confederation_withdrawal', group: 'Politika', label: 'Istupanje iz konfederacije',
    effect: 'Clanica odmah napusta konfederaciju.' },
  { value: 'confederation_territory_assign', group: 'Politika', label: 'Raspodjela federalne teritorije',
    effect: 'Celije koje konfederacija privremeno drzi prelaze na izabranu republiku.' }
];

const weaponCategoryOptions = Object.entries(PEACE_WEAPON_CATEGORIES).map(([value, label]) => ({ value, label }));
const durationOptions = Array.from({ length: PEACE_CLAUSE_LIMITS.obligationMonths.max / 3 }, (_, index) => (index + 1) * 3)
  .filter((months) => months <= 24 || months % 12 === 0);

const EMPTY_DRAFTS = {
  territory_transfer: { fromParticipantId: '', toParticipantId: '', fromTerritorialStateId: '', toTerritorialStateId: '',
    amountKm2: '', selectionMode: 'border', mapAnchor: null, mapLocals: [] },
  territory_restoration: {},
  state_restoration: { fromParticipantId: '', fromTerritorialStateId: '', restoredStateId: '', mapLocals: [] },
  demilitarized_zone: { mapLocals: [], durationMonths: '24' },
  reparation: { debtorParticipantId: '', creditorParticipantId: '', totalAmount: '', installmentCount: '' },
  lump_sum_payment: { payerParticipantId: '', payeeParticipantId: '', amount: '' },
  income_tribute: { debtorParticipantId: '', creditorParticipantId: '', percent: '10', durationMonths: '12' },
  disarmament: { participantId: '', category: 'tanks', percent: '25' },
  arms_limitation: { participantId: '', category: 'tanks', maxQuantity: '', durationMonths: '24' },
  non_aggression: { firstParticipantId: '', secondParticipantId: '', durationMonths: '24' },
  confederation_withdrawal: { confederationParticipantId: '', memberStateId: '' },
  confederation_territory_assign: {
    confederationParticipantId: '', toParticipantId: '', toStateId: '', mapLocals: [], recognize: true
  }
};

function createEmptyClauseDraft(type = 'territory_transfer') {
  const key = Object.hasOwn(EMPTY_DRAFTS, type) ? type : 'territory_transfer';
  return { type: key, ...structuredClone(EMPTY_DRAFTS[key]) };
}

const sameOrMissing = (first, second) => !first || !second || Number(first) === Number(second);
const durationError = (value) => (isValidObligationMonths(value) ? '' : 'Trajanje mora biti od 3 do 240 meseci, u koracima od 3.');

function validateTerritoryDraft(clause, participants) {
  if (sameOrMissing(clause.fromParticipantId, clause.toParticipantId)) return 'Izaberi dva razlicita ucesnika.';
  const from = participants.find((item) => Number(item.id) === Number(clause.fromParticipantId));
  const to = participants.find((item) => Number(item.id) === Number(clause.toParticipantId));
  if (from?.participantType === 'confederation' && !clause.fromTerritorialStateId) return 'Izaberi clanicu koja daje teritoriju za konfederaciju.';
  if (to?.participantType === 'confederation' && !clause.toTerritorialStateId) return 'Izaberi clanicu koja prima teritoriju za konfederaciju.';
  if (clause.selectionMode === 'cells') return clause.mapLocals?.length > 0 ? '' : 'Izaberi celije davaoca na mapi.';
  return Number(clause.amountKm2) > 0 ? '' : 'Unesi pozitivan broj km2.';
}

function validateStateRestorationDraft(clause, participants, existing) {
  const from = participants.find((item) => Number(item.id) === Number(clause.fromParticipantId));
  if (!from) return 'Izaberi davaoca teritorije.';
  if (from.participantType === 'confederation' && !clause.fromTerritorialStateId) return 'Izaberi clanicu koja daje teritoriju za konfederaciju.';
  if (!clause.restoredStateId) return 'Izaberi drzavu koja se obnavlja.';
  if (existing.some((item) => item.type === clause.type && Number(item.restoredStateId) === Number(clause.restoredStateId))) {
    return 'Ova drzava se vec obnavlja u sporazumu.';
  }
  return clause.mapLocals?.length > 0 ? '' : 'Izaberi celije davaoca na mapi.';
}

const VALIDATORS = {
  territory_transfer: validateTerritoryDraft,
  state_restoration: validateStateRestorationDraft,
  territory_restoration: (clause, participants, existing) => (existing.some((item) => item.type === clause.type)
    ? 'Sporazum moze imati samo jednu odredbu o ponistavanju teritorijalnih promena.' : ''),
  demilitarized_zone: (clause) => (clause.mapLocals?.length > 0 ? durationError(clause.durationMonths) : 'Oznaci celije zone na mapi.'),
  reparation: (clause) => {
    if (sameOrMissing(clause.debtorParticipantId, clause.creditorParticipantId)) return 'Izaberi razlicitog duznika i poverioca.';
    if (Number(clause.totalAmount) <= 0) return 'Unesi pozitivan iznos reparacije.';
    return isIntegerInRange(clause.installmentCount, PEACE_CLAUSE_LIMITS.installments) ? '' : 'Broj rata mora biti izmedju 1 i 120.';
  },
  lump_sum_payment: (clause) => {
    if (sameOrMissing(clause.payerParticipantId, clause.payeeParticipantId)) return 'Izaberi razlicitog platioca i primaoca.';
    return Number(clause.amount) > 0 ? '' : 'Unesi pozitivan iznos isplate.';
  },
  income_tribute: (clause) => {
    if (sameOrMissing(clause.debtorParticipantId, clause.creditorParticipantId)) return 'Izaberi razlicitog platioca i primaoca danka.';
    if (!isIntegerInRange(clause.percent, PEACE_CLAUSE_LIMITS.tributePercent)) return 'Procenat danka mora biti ceo broj od 1 do 50.';
    return durationError(clause.durationMonths);
  },
  disarmament: (clause) => {
    if (!clause.participantId) return 'Izaberi drzavu koja se razoruzava.';
    return isIntegerInRange(clause.percent, PEACE_CLAUSE_LIMITS.disarmamentPercent) ? '' : 'Procenat razoruzanja mora biti ceo broj od 1 do 100.';
  },
  arms_limitation: (clause) => {
    if (!clause.participantId) return 'Izaberi drzavu pod ogranicenjem.';
    if (clause.maxQuantity === '' || !isIntegerInRange(clause.maxQuantity, PEACE_CLAUSE_LIMITS.maxQuantity)) return 'Unesi najvecu dozvoljenu kolicinu (ceo broj, 0 ili vise).';
    return durationError(clause.durationMonths);
  },
  non_aggression: (clause) => (sameOrMissing(clause.firstParticipantId, clause.secondParticipantId)
    ? 'Izaberi dve razlicite drzave pakta.' : durationError(clause.durationMonths)),
  confederation_withdrawal: (clause) => (clause.confederationParticipantId && clause.memberStateId ? '' : 'Izaberi konfederaciju i clanicu koja istupa.'),
  confederation_territory_assign: (clause) => {
    if (!clause.confederationParticipantId || !clause.toParticipantId) return 'Izaberi konfederaciju i primaoca.';
    return clause.mapLocals?.length > 0 ? '' : 'Izaberi celije federalne teritorije na mapi.';
  }
};

function validatePeaceClauseDraft(clause, participants = [], existingClauses = []) {
  const validator = VALIDATORS[clause.type];
  return validator ? validator(clause, participants, existingClauses) : 'Izaberi vrstu odredbe.';
}

const toId = (value) => Number(value);
const PAYLOADS = {
  territory_restoration: () => ({}),
  state_restoration: (clause, toCells) => ({
    fromParticipantId: toId(clause.fromParticipantId),
    fromTerritorialStateId: clause.fromTerritorialStateId ? toId(clause.fromTerritorialStateId) : null,
    restoredStateId: toId(clause.restoredStateId),
    restoredStateName: clause.restoredStateName ?? '',
    mapCells: toCells ? toCells(clause.mapLocals) : []
  }),
  demilitarized_zone: (clause, toCells) => ({ mapCells: toCells ? toCells(clause.mapLocals) : [], durationMonths: toId(clause.durationMonths) }),
  reparation: (clause) => ({ debtorParticipantId: toId(clause.debtorParticipantId), creditorParticipantId: toId(clause.creditorParticipantId),
    totalAmount: Number(clause.totalAmount), installmentCount: toId(clause.installmentCount) }),
  lump_sum_payment: (clause) => ({ payerParticipantId: toId(clause.payerParticipantId), payeeParticipantId: toId(clause.payeeParticipantId), amount: Number(clause.amount) }),
  income_tribute: (clause) => ({ debtorParticipantId: toId(clause.debtorParticipantId), creditorParticipantId: toId(clause.creditorParticipantId),
    percent: toId(clause.percent), durationMonths: toId(clause.durationMonths) }),
  disarmament: (clause) => ({ participantId: toId(clause.participantId), category: clause.category, percent: toId(clause.percent) }),
  arms_limitation: (clause) => ({ participantId: toId(clause.participantId), category: clause.category,
    maxQuantity: toId(clause.maxQuantity), durationMonths: toId(clause.durationMonths) }),
  non_aggression: (clause) => ({ firstParticipantId: toId(clause.firstParticipantId), secondParticipantId: toId(clause.secondParticipantId),
    durationMonths: toId(clause.durationMonths) }),
  confederation_withdrawal: (clause) => ({ confederationParticipantId: toId(clause.confederationParticipantId), memberStateId: toId(clause.memberStateId) }),
  confederation_territory_assign: (clause, toCells) => ({
    confederationParticipantId: toId(clause.confederationParticipantId),
    toParticipantId: toId(clause.toParticipantId),
    toStateId: clause.toStateId ? toId(clause.toStateId) : null,
    mapCells: toCells ? toCells(clause.mapLocals) : [],
    recognize: clause.recognize !== false
  }),
  territory_transfer: (clause, toCells) => ({
    fromParticipantId: toId(clause.fromParticipantId),
    toParticipantId: toId(clause.toParticipantId),
    fromTerritorialStateId: clause.fromTerritorialStateId ? toId(clause.fromTerritorialStateId) : null,
    toTerritorialStateId: clause.toTerritorialStateId ? toId(clause.toTerritorialStateId) : null,
    ...(clause.selectionMode === 'cells' && toCells
      ? { mapCells: toCells(clause.mapLocals) }
      : { amountKm2: Number(clause.amountKm2), ...(clause.mapAnchor ? { mapAnchor: clause.mapAnchor } : {}) })
  })
};

// toCells pretvara lokalne indekse izbora na mapi u celije mape (celije korekcije i zone).
function normalizePeaceClausePayload(clause, { toCells = null } = {}) {
  return { type: clause.type, ...PAYLOADS[clause.type](clause, toCells) };
}

// Ucesnici koje odredba obavezuje; svi moraju biti potpisnici sporazuma.
function clauseParticipantIds(clause) {
  const ids = {
    territory_transfer: [clause.fromParticipantId, clause.toParticipantId],
    state_restoration: [clause.fromParticipantId],
    reparation: [clause.debtorParticipantId, clause.creditorParticipantId],
    income_tribute: [clause.debtorParticipantId, clause.creditorParticipantId],
    lump_sum_payment: [clause.payerParticipantId, clause.payeeParticipantId],
    disarmament: [clause.participantId],
    arms_limitation: [clause.participantId],
    non_aggression: [clause.firstParticipantId, clause.secondParticipantId],
    confederation_withdrawal: [clause.confederationParticipantId],
    confederation_territory_assign: [clause.confederationParticipantId, clause.toParticipantId]
  }[clause.type];
  return ids ?? [];
}

export {
  clauseParticipantIds,
  clauseTypeOptions,
  createEmptyClauseDraft,
  durationOptions,
  normalizePeaceClausePayload,
  validatePeaceClauseDraft,
  weaponCategoryOptions
};
