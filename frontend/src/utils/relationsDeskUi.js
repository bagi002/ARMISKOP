import { ALLIANCE_NOTICE_TURNS, RELATION_DELTAS, TRADE_DISCOUNT_SHARE } from '../../../shared/diplomacy/index.js';
import { OFFER_KIND_LABELS, TREATY_KINDS, formatRelation } from './diplomacyUi.js';
import { formatEffect } from './embassyUi.js';

// Kratka imena za uski red; puni naziv, uslovi i rok su u dosijeu.
const SHORT_TREATIES = Object.freeze({ alliance: 'Savez', trade: 'Trgovina', non_aggression: 'Pakt', passage: 'Prolaz' });
// "Pakt važi od poteza…": duži naziv je već u naslovu ponude.
const SUBJECTS = Object.freeze({ alliance: 'Savez', trade: 'Sporazum', non_aggression: 'Pakt', passage: 'Prolaz' });
const ACCEPT_LABELS = Object.freeze({
  alliance: 'Prihvati savez', trade: 'Prihvati sporazum', non_aggression: 'Prihvati pakt', passage: 'Prihvati prolaz',
  ultimatum: 'Prihvati ultimatum', alliance_call: 'Uđi u rat'
});
const CASUS_BELLI_TURNS = 12;
// Filteri koji stoje u redu; ostali su u spisku "Još" zajedno sa ostalim prikazima Odnosa.
const MAIN_FILTERS = Object.freeze(['all', 'awaiting', 'treaties', 'neighbors', 'war']);
// Zaglavlje kolone zamjenjuje spisak "Sortiraj": [sortiranje, smjer, opis]; drugi klik na Odnos okreće redoslijed.
const COLUMN_SORTS = Object.freeze({
  name: { name: 'asc' }, status: { priority: 'asc' }, value: { best: 'desc', worst: 'asc' }, change: { change: 'desc' }
});

// Pravi znak minus, iste širine kao plus, pa kolone brojeva stoje poravnate.
const toMinus = (text) => String(text).replace('-', '−');
const signedEffect = (value) => toMinus(formatEffect(value));
const signedRelation = (value) => toMinus(formatRelation(value));

// Stanje države u registru Komandnog stola (REQ-SW-1285): prvo rat i rokovi, pa sporazumi. Dok nešto
// gori, red pokazuje samo to; sporazumi, susjedstvo i ambasada tada se čitaju u dosijeu.
function describeRelationStatus(row, isOwn = true) {
  const count = (value) => (value > 1 ? ` ×${value}` : '');
  const treaties = [...new Set(row.treaties.map((treaty) => SHORT_TREATIES[treaty.kind] ?? treaty.kind))];
  const parts = [
    row.atWar && { tone: 'bad', text: 'U ratu' },
    row.atWarThroughConfederation && { tone: 'bad', text: 'Rat sa KF' },
    row.hasCasusBelli && { tone: 'bad', text: 'Povod za rat' },
    row.awaitingCount > 0 && { tone: 'warn', text: `${isOwn ? 'Čeka tebe' : 'Čeka odgovor'}${count(row.awaitingCount)}` },
    row.isWarPartner && { tone: 'good', text: 'Ista strana u ratu' },
    row.sentCount > 0 && { tone: 'quiet', text: `Poslato${count(row.sentCount)}` },
    row.confederationLabel && { tone: 'plain', text: row.confederationLabel },
    treaties.length > 0 && { tone: 'plain', text: treaties.join(', ') }
  ].filter(Boolean);
  const urgent = parts.filter((part) => ['bad', 'warn'].includes(part.tone));
  if (urgent.length) return urgent;
  return parts.length ? parts : [{ tone: 'quiet', text: 'Bez sporazuma' }];
}

// Podnaslov dosijea: odnos, reputacija i sve oznake reda koje nemaju svoj dio ispod.
function describeDossierFacts(row) {
  const hasReputation = row.reputation !== null && row.reputation !== undefined;
  return {
    level: `${row.levelLabel} odnosi.${hasReputation ? ` Reputacija ${Math.round(row.reputation)}.` : ''}`,
    tags: [
      row.atWar && { tone: 'bad', text: 'U ratu' },
      row.atWarThroughConfederation && { tone: 'bad', text: 'Rat sa KF' },
      row.isWarPartner && { tone: 'good', text: 'Ista strana u ratu' },
      row.hasCasusBelli && { tone: 'bad', text: 'Povod za rat' },
      row.confederationLabel && { tone: 'plain', text: row.confederationLabel },
      row.isNeighbor && { tone: 'plain', text: 'Susjed' },
      row.embassy && { tone: 'plain', text: `Ambasada nivo ${row.embassy.level}` }
    ].filter(Boolean)
  };
}

// Ponude i ujedinjenja između ove dvije države koja još čekaju odgovor jedne od strana.
function pendingBetween(otherId, { offers = [], unifications = [] }) {
  const open = (entry) => entry.status === 'pending';
  return {
    offers: offers.filter((offer) => open(offer) && [offer.fromStateId, offer.toStateId].includes(otherId)),
    unifications: unifications.filter((offer) => open(offer) && [offer.hostStateId, offer.absorbedStateId].includes(otherId))
  };
}

function splitFilters(options, activeKey) {
  const inRow = (option) => MAIN_FILTERS.includes(option.key) || option.key === activeKey;
  const order = (option) => (MAIN_FILTERS.indexOf(option.key) + 1) || MAIN_FILTERS.length + 1;
  return { main: options.filter(inRow).sort((a, b) => order(a) - order(b)), more: options.filter((option) => !inRow(option)) };
}

function resolveColumnSort(sort) {
  const [key, sorts] = Object.entries(COLUMN_SORTS).find(([, entry]) => entry[sort]) ?? ['status', COLUMN_SORTS.status];
  return { key, direction: sorts[sort] ?? 'asc' };
}

function nextColumnSort(columnKey, sort) {
  const keys = Object.keys(COLUMN_SORTS[columnKey]);
  return keys[(keys.indexOf(sort) + 1) % keys.length];
}

function offerTitle(offer) {
  const label = OFFER_KIND_LABELS[offer.kind] ?? offer.kind;
  return offer.terms?.durationTurns ? `${label} na ${offer.terms.durationTurns} poteza` : label;
}

// Posebna pravila po vrsti sporazuma; brojevi su iz istih pravila po kojima računa server.
function treatyRule(kind) {
  if (kind === 'non_aggression') return `Ako objaviš rat dok pakt važi, odnos sa svim državama pada za\u00a0${-RELATION_DELTAS.pactBreakWithEveryone}.`;
  if (kind === 'alliance') return `Saveznik te može pozvati u rat; odbijen poziv obara odnos za\u00a0${-RELATION_DELTAS.allianceRefused}.`;
  if (kind === 'trade') return `Naoružanje između vas je ${Math.round(TRADE_DISCOUNT_SHARE * 100)}% jeftinije.`;
  return 'Vojske smiju preko teritorije u dogovorenom smjeru.';
}

// Posljedice odgovora na ponudu (REQ-SW-1285), samo ono što pravila igre zaista rade.
function describeOfferOutcome(offer, { change = 0, turnNumber = 0, treatyCount = 0 }) {
  const falls = (delta) => `Odnos odmah pada za ${-delta}.`;
  if (offer.kind === 'ultimatum') {
    return { accept: ['Zahtjev se izvršava odmah.', falls(RELATION_DELTAS.ultimatumAccepted)],
      reject: [falls(RELATION_DELTAS.ultimatumRejected), `Druga strana dobija povod za rat na ${CASUS_BELLI_TURNS} poteza.`] };
  }
  if (offer.kind === 'alliance_call') {
    return { accept: ['Ulaziš u rat na strani saveznika.'], reject: [falls(RELATION_DELTAS.allianceRefused), 'Reputacija pada, a u rat ne ulaziš.'] };
  }
  const { perTurn } = TREATY_KINDS[offer.kind];
  const subject = SUBJECTS[offer.kind];
  const duration = offer.terms?.durationTurns;
  return {
    accept: [
      duration ? `${subject} važi od poteza ${turnNumber} do poteza ${turnNumber + duration}.` : `${subject} nema rok; raskida se najavom ${ALLIANCE_NOTICE_TURNS} poteza ranije.`,
      `Odnos se mijenja za ${signedEffect(change + perTurn)} po potezu umjesto ${signedEffect(change)}.`,
      treatyRule(offer.kind)
    ],
    reject: [
      'Ponuda se zatvara bez kazne.',
      `Odnos se i dalje mijenja za ${signedEffect(change)} po potezu.`,
      treatyCount ? 'Ostali sporazumi sa ovom državom ostaju na snazi.' : null
    ].filter(Boolean)
  };
}

// Potvrda poslije odgovora; ostaje u dosijeu dok igrač ne pređe dalje.
function describeAnswer({ offer, answer, turnNumber }) {
  const label = OFFER_KIND_LABELS[offer.kind] ?? 'Ponuda';
  if (answer === 'withdraw') return 'Ponuda je povučena.';
  if (answer === 'reject') return `${label}: odbijeno.`;
  return offer.terms?.durationTurns ? `${label} je na snazi do poteza ${turnNumber + offer.terms.durationTurns}.` : `${label}: prihvaćeno.`;
}

export {
  ACCEPT_LABELS, describeAnswer, describeDossierFacts, describeOfferOutcome, describeRelationStatus, nextColumnSort, offerTitle, pendingBetween,
  resolveColumnSort, signedEffect, signedRelation, splitFilters
};
