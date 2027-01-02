import { TREATY_KINDS } from '../../../shared/diplomacy/index.js';
import { withReturnPath } from './cityReturnPath.js';
import { stateRelationsHref } from './diplomacyNavigationUi.js';
import { armyMarketLink } from './marketArmyContext.js';
import { describeOfferOutcome, describeUnificationOutcome } from './relationsDeskUi.js';

// Dugme, simbol i put jedne stavke „Za ovaj potez“ (REQ-SW-1401): svaka vodi tačno na mjesto rješenja.
const TASK_TYPES = {
  negotiation: { label: 'Otvori ponudu', symbol: 'vojska' },
  decision: { label: 'Odgovori', symbol: 'funkcija' },
  offer: { label: 'Odgovori', symbol: 'pakt' },
  peace: { label: 'Odgovori', symbol: 'pakt', consequence: 'Odgovor određuje da li pregovori idu dalje prema mirovnom sporazumu.' },
  proposal: { label: 'Odgovori', symbol: 'raspored', consequence: 'Tvoj odgovor ulazi u odluku o izvršenju predloga.' },
  un_vote: { label: 'Glasaj', symbol: 'funkcija' },
  government: { label: 'Otvori Vladu', symbol: 'funkcija' },
  shortage: { label: 'Naruči', symbol: 'vojska' },
  pot_deficit: { label: 'Rasporedi', symbol: 'raspored' },
  factory_keep: { label: 'Rasporedi', symbol: 'industrija', consequence: 'Fabrika nižeg nivoa zapošljava manje ljudi, pa padaju prihod i BDP.' },
  idle_money: { label: 'Rasporedi', symbol: 'raspored' },
  investment: { label: 'Riješi', symbol: 'obrazovanje', consequence: 'Novac za razvoj bez dobrih ulaganja odlazi u uređenje gradova ili stoji.' },
  unemployment: { label: 'Uloži u fabrike', symbol: 'industrija' },
  engineers: { label: 'Pogledaj', symbol: 'obrazovanje' },
  war: { label: 'Otvori rat', symbol: 'vojska' }
};

function describeMailConsequence(offer, turnNumber) {
  if (offer.type === 'unification') return describeUnificationOutcome({ absorbedName: offer.toName }).accept[0];
  if (offer.kind === 'ultimatum' || offer.kind === 'alliance_call' || Object.hasOwn(TREATY_KINDS, offer.kind)) {
    return describeOfferOutcome(offer, { turnNumber }).accept[0];
  }
  return offer.summary;
}

function resolvePath({ target, stateId }, simulationId) {
  const base = `/simulations/${simulationId}`;
  switch (target.type) {
    case 'peace': return `${base}/wars/${target.id}?tab=negotiations`;
    case 'un_vote': return `${base}/un?tab=resolutions&section=votes&resolution=${target.id}`;
    case 'negotiation': return `${base}/market?state=${stateId}&tab=negotiations&negotiation=${target.id}`;
    case 'government': return `${base}/states/${target.id}?tab=government`;
    case 'budgets': return `${base}/states/${target.id}?tab=economy&view=budgets${target.pot ? `&pot=${target.pot}` : ''}`;
    case 'factories': return `${base}/states/${target.id}?tab=factories`;
    case 'engineers': return `${base}/engineers?state=${target.id}&status=unemployed`;
    case 'war': return `${base}/wars/${target.id}`;
    case 'schooling': return `${base}/states/${target.id}?tab=government&cabinetPost=education`;
    case 'industry': return `${base}/states/${target.id}?tab=government&cabinetPost=industry`;
    case 'science': return `${base}/states/${target.id}?tab=science`;
    default: return null;
  }
}

// Put na stranicu (`to`) ili radnja u ljusci (`action`); returnTo je adresa na koju ekran vraća igrača.
function resolveTaskTarget(item, simulationId, returnTo) {
  const { target, count, stateId } = item;
  if (target.type === 'decision') return { action: { type: 'dispatch', id: target.id, isQueue: count > 1 } };
  if (target.type === 'proposal') return { action: { type: 'inbox', id: target.id } };
  if (target.type === 'treaty_offer') return { to: stateRelationsHref(simulationId, stateId, { offer: target.id, returnTo }) };
  if (target.type === 'unification') return { to: stateRelationsHref(simulationId, stateId, { unification: target.id, returnTo }) };
  if (target.type === 'shortage') return { to: armyMarketLink(simulationId, { id: target.id, stateId }, returnTo, target.category) };
  return { to: withReturnPath(resolvePath(item, simulationId) ?? `/simulations/${simulationId}`, returnTo) };
}

export { TASK_TYPES, describeMailConsequence, resolveTaskTarget };
