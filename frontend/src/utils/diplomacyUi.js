import {
  OFFER_KIND_LABELS,
  PASSAGE_DIRECTIONS,
  TREATY_KINDS,
  ULTIMATUM_DEMANDS,
  describeTreatyTerms,
  resolveRelationLevel
} from '../../../shared/diplomacy/index.js';

// Prikaz diplomatije (REQ-SW-371): boje odnosa, opisi sporazuma, ponuda i dogadjaja.
const EVENT_KIND_LABELS = Object.freeze({
  grant: 'Grant',
  credit_repaid: 'Kredit otplaćen',
  credit_default: 'Kredit nije vraćen',
  un_same_vote: 'Isti glas u UN',
  un_sanction: 'UN sankcije',
  war_declared: 'Rat',
  peace_signed: 'Mir',
  treaty_signed: 'Sporazum',
  treaty_broken: 'Prekršen sporazum',
  treaty_ended: 'Sporazum raskinut',
  treaty_expired: 'Sporazum završen',
  alliance_notice: 'Najava raskida saveza',
  alliance_call: 'Poziv u rat',
  alliance_joined: 'Saveznik u ratu',
  alliance_refused: 'Odbijen poziv u rat',
  ultimatum_sent: 'Ultimatum',
  ultimatum_accepted: 'Ultimatum prihvaćen',
  ultimatum_rejected: 'Ultimatum odbijen',
  unification: 'Ujedinjenje',
  contract_fulfilled: 'Ispunjen ugovor',
  embassy_built: 'Ambasada izgrađena',
  embassy_upgraded: 'Ambasada proširena',
  diplomat_sent: 'Poslat diplomata',
  diplomat_recalled: 'Diplomata se vratio',
  rights_demand_rejected: 'Odbijeni uslovi članice',
  rights_demand_accepted: 'Prihvaćeni uslovi članice',
  confederation_policy_grant: 'Ustupak po politici KF',
  confederation_voluntary_concession: 'Dobrovoljan ustupak KF',
  confederation_concession_withdrawn: 'KF povukla ustupak',
  confederation_territorial_defense_grant: 'Teritorijalna odbrana republike',
  confederation_member_attitude: 'Stav KF prema članici',
  confederation_admission_pressure: 'Pritisak KF za prijem ustanika',
  confederation_budget_request_accepted: 'Republika prihvatila budžetski zahtjev KF',
  confederation_budget_request_ignored: 'Republika se oglušila o budžetski zahtjev KF',
  confederation_budget_request_fulfilled: 'Republika ispunila budžetski zahtjev KF',
  confederation_budget_request_partial: 'Republika djelimično ispunila budžetski zahtjev KF',
  confederation_budget_request_unfulfilled: 'Republika ne ulaze kako je obećala KF',
  kin_request_accepted: 'Stvorena država prihvatila zahtjev',
  kin_request_refused: 'Stvorena država odbila zahtjev',
  kin_stance: 'Stav po zahtjevu matične države',
  secession_lobby: 'Lobiranje za nezavisnost',
  secession_coordination: 'Usklađivanje republika za nezavisnost',
  secession_pact: 'Dogovor republika o izlasku iz KF',
  secession_foreign_lobby: 'Lobiranje za podršku nezavisnosti',
  independence_aid: 'Pomoć u ratu za nezavisnost',
  independence_volunteers: 'Dobrovoljci u ratu za nezavisnost',
  independence_withdrawal: 'Povlačenje iz tuđeg rata za nezavisnost'
});

const OFFER_STATUS_LABELS = Object.freeze({
  pending: 'Čeka odgovor', accepted: 'Prihvaćena', rejected: 'Odbijena', expired: 'Istekla', withdrawn: 'Povučena'
});

const TREATY_STATUS_LABELS = Object.freeze({
  active: 'Aktivan', expired: 'Istekao', cancelled: 'Raskinut', broken: 'Prekršen'
});

function relationTone(value) {
  return resolveRelationLevel(value).key;
}

function formatRelation(value) {
  const rounded = Math.round(Number(value || 0));
  return rounded > 0 ? `+${rounded}` : String(rounded);
}

function formatSigned(value) {
  const number = Math.round(Number(value || 0) * 10) / 10;
  return number > 0 ? `+${number}` : String(number);
}

// formerStates: ujedinjene drzave, samo za istoriju (REQ-SW-643).
function stateNameMap(states, formerStates = []) {
  return new Map([...(formerStates ?? []), ...(states ?? [])].map((state) => [state.id, state.name]));
}

function describeUltimatum(terms, names, cityNames) {
  const demand = ULTIMATUM_DEMANDS[terms.demand] ?? 'Zahtjev';
  if (terms.demand === 'cells') return `${demand}: ${terms.cellCount}`;
  if (terms.demand === 'city') return `${demand}: ${cityNames?.get(terms.cityId) ?? `#${terms.cityId}`}`;
  if (terms.demand === 'money') return `${demand}: ${Number(terms.amount).toLocaleString('sr-RS')} EUR`;
  return `${demand} sa državom ${names.get(terms.allyStateId) ?? terms.allyStateId}`;
}

function describeOffer(offer, names, cityNames = null) {
  if (offer.kind === 'ultimatum') return describeUltimatum(offer.terms, names, cityNames);
  if (offer.kind === 'alliance_call') return `Rat #${offer.warId}, strana ${offer.terms.side ?? 'B'}`;
  return describeTreatyTerms(offer.kind, offer.terms);
}

function describeTreaty(treaty, names) {
  const parts = [describeTreatyTerms(treaty.kind, treaty.terms)];
  if (treaty.kind === 'passage' && treaty.granteeStateId) parts.push(`prolaz ima ${names.get(treaty.granteeStateId) ?? treaty.granteeStateId}`);
  if (treaty.endTurn !== null) parts.push(`do poteza ${treaty.endTurn}`);
  if (treaty.noticeTurn !== null) parts.push('raskid najavljen');
  return parts.filter(Boolean).join(', ');
}

export {
  EVENT_KIND_LABELS,
  OFFER_KIND_LABELS,
  OFFER_STATUS_LABELS,
  PASSAGE_DIRECTIONS,
  TREATY_KINDS,
  TREATY_STATUS_LABELS,
  ULTIMATUM_DEMANDS,
  describeOffer,
  describeTreaty,
  formatRelation,
  formatSigned,
  relationTone,
  stateNameMap
};
