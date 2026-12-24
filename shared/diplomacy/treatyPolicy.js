// Sporazumi i ponude (REQ-SW-364..368): vrste, trajanja, bonusi po potezu i provjera uslova ponude.
const TREATY_KINDS = Object.freeze({
  non_aggression: { label: 'Pakt o nenapadanju', minTurns: 8, maxTurns: 40, perTurn: 1 },
  passage: { label: 'Pravo prolaza', minTurns: 4, maxTurns: 40, perTurn: 1 },
  alliance: { label: 'Savez', minTurns: null, maxTurns: null, perTurn: 2 },
  trade: { label: 'Trgovinski sporazum', minTurns: 8, maxTurns: 40, perTurn: 1 }
});

const PASSAGE_DIRECTIONS = Object.freeze({
  mutual: 'Obostrano',
  to_sender: 'Samo pošiljaocu',
  to_receiver: 'Samo primaocu'
});

const ULTIMATUM_DEMANDS = Object.freeze({
  cells: 'Granične ćelije',
  city: 'Grad',
  money: 'Novac',
  leave_alliance: 'Izlazak iz saveza'
});

const OFFER_KIND_LABELS = Object.freeze({
  ...Object.fromEntries(Object.entries(TREATY_KINDS).map(([key, kind]) => [key, kind.label])),
  ultimatum: 'Ultimatum',
  alliance_call: 'Poziv saveznika u rat'
});

const OFFER_VALID_TURNS = 2;
const ULTIMATUM_MIN_DEADLINE = 1;
const ULTIMATUM_MAX_DEADLINE = 2;
const ALLIANCE_CALL_DEADLINE = 1;
const ALLIANCE_NOTICE_TURNS = 2;
const TRADE_DISCOUNT_SHARE = 0.05;

function isTreatyKind(kind) {
  return Object.prototype.hasOwnProperty.call(TREATY_KINDS, kind);
}

function parseWholeNumber(value) {
  const number = Number(value);
  return Number.isInteger(number) ? number : null;
}

// Vraca { error } ili { terms } sa normalizovanim uslovima sporazuma.
function normalizeTreatyTerms(kind, terms = {}) {
  if (!isTreatyKind(kind)) return { error: 'Nepoznata vrsta sporazuma.' };
  const definition = TREATY_KINDS[kind];
  const normalized = {};
  if (definition.minTurns !== null) {
    const duration = parseWholeNumber(terms.durationTurns);
    if (duration === null || duration < definition.minTurns || duration > definition.maxTurns) {
      return { error: `${definition.label} traje od ${definition.minTurns} do ${definition.maxTurns} poteza.` };
    }
    normalized.durationTurns = duration;
  }
  if (kind === 'passage') {
    const direction = terms.direction ?? 'mutual';
    if (!PASSAGE_DIRECTIONS[direction]) return { error: 'Nepoznat smjer prava prolaza.' };
    normalized.direction = direction;
  }
  return { terms: normalized };
}

// Ko smije proci po cijoj teritoriji: [[korisnik, vlasnik teritorije], ...].
function resolvePassageGrants(treaty) {
  const a = Number(treaty.stateAId);
  const b = Number(treaty.stateBId);
  if (treaty.kind === 'alliance') return [[a, b], [b, a]];
  if (treaty.kind !== 'passage') return [];
  const granteeId = treaty.granteeStateId === null || treaty.granteeStateId === undefined ? null : Number(treaty.granteeStateId);
  if (granteeId === null) return [[a, b], [b, a]];
  return [[granteeId, granteeId === a ? b : a]];
}

function resolveTreatyEndTurn(kind, startTurn, terms) {
  return TREATY_KINDS[kind]?.minTurns === null ? null : Number(startTurn) + Number(terms.durationTurns);
}

function describeTreatyTerms(kind, terms = {}) {
  const parts = [];
  if (terms.durationTurns) parts.push(`${terms.durationTurns} poteza`);
  if (kind === 'passage') parts.push(PASSAGE_DIRECTIONS[terms.direction ?? 'mutual']);
  if (kind === 'alliance') parts.push('bez roka, raskid uz najavu 2 poteza');
  return parts.join(', ');
}

export {
  ALLIANCE_CALL_DEADLINE,
  ALLIANCE_NOTICE_TURNS,
  OFFER_KIND_LABELS,
  OFFER_VALID_TURNS,
  PASSAGE_DIRECTIONS,
  TRADE_DISCOUNT_SHARE,
  TREATY_KINDS,
  ULTIMATUM_DEMANDS,
  ULTIMATUM_MAX_DEADLINE,
  ULTIMATUM_MIN_DEADLINE,
  describeTreatyTerms,
  isTreatyKind,
  normalizeTreatyTerms,
  resolvePassageGrants,
  resolveTreatyEndTurn
};
