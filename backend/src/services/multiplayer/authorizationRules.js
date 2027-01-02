import {
  all,
  allowAny,
  bodyStates,
  denyWith,
  gmDisabled,
  optionalBodyArmy,
  ownedGroups,
  paramArmy,
  paramCity,
  paramCityOrConfederation,
  paramCityOrPayer,
  paramContract,
  paramNegotiation,
  paramState,
  paramStateOrConfederationMember,
  paramTender,
  paramUnitCommander,
  playerInWar,
  sideGroups
} from './accessGuards.js';
import { paramOffer, paramTreaty, paramUnification } from './diplomacyAccessGuards.js';
import { bodyRole, bodySide, playerOnBattleSide, renamesOwnSides } from './warAccessGuards.js';

const UN_AUTO_CLOSE = 'U ovoj partiji glasanje traje kroz više poteza i zatvara se samo automatski po pravilima prebrojavanja.';
// Iskljucenje sprovodi usvojena rezolucija, pa ga moze pokrenuti bilo koji igrac; istupanje samo vlasnik.
const withdrawalOrExpulsion = async (ctx) => (ctx.body?.mode === 'expulsion' ? null : paramState()(ctx));
// Brisanje cele simulacije je radnja sa liste simulacija, ne GM alat unutar igre.
const listLevelAction = async () => null;
// Zauzimanje i oslobadjanje sjedista ide prije izbora igraca (REQ-SW-583).
const seatAction = async () => null;
const NO_PLAYER_GUARDS = new Set([listLevelAction, seatAction]);
// Red odluka trazi izabranog igraca; filtriranje po vlasniku radi servis (REQ-SW-575).
const seatedPlayer = async () => null;
const AI_COMPANIES = 'U ovoj partiji AI kompanijama naoružanja upravljaju isključivo njihovi agenti.';
const USE_READY = 'U ovoj partiji potez se pokreće kada svi igrači označe da su spremni.';

// Redosled je bitan: prvo pravilo koje odgovara metodi i putanji odlucuje.
// Mutacije bez pravila su zabranjene; citanja bez pravila su dozvoljena (tabele i statistike su javne).
const RULE_DEFINITIONS = [
  ['GET', '/states/:stateId/economy', paramStateOrConfederationMember()],
  ['GET', '/states/:stateId/finances', paramStateOrConfederationMember()],
  ['GET', '/states/:stateId/confederation-budget-recommendation', paramStateOrConfederationMember()],
  ['GET', '/states/:stateId/confederation-members', paramStateOrConfederationMember()],
  ['GET', '/states/:stateId/confederation-dissolution', paramState()],
  ['PUT', '/states/:stateId/confederation-contributions', paramState()],
  // Pravila republika mijenja samo vlasnik konfederacije (REQ-SW-611).
  ['PUT', '/states/:stateId/confederation-rules', paramState()],
  // Budzetske zahtjeve republikama salje samo vlasnik konfederacije (REQ-SW-874).
  ['POST', '/states/:stateId/confederation-budget-requests', paramState()],
  // Ciljeve clanice (kontinuum stava) postavlja vlasnik republike (REQ-SW-669).
  ['POST', '/states/:stateId/confederation-members', paramState()],
  ['GET', '/pending-decisions/open', seatedPlayer],
  ['GET', '/multiplayer/command-summary', seatedPlayer],
  ['GET', '/multiplayer/turn-report', seatedPlayer],
  // Odnosi i prihodi republika uz zajednicki odgovor (REQ-SW-1410) su podaci vlasnika konfederacije.
  ['GET', '/states/:stateId/government/rights-demands', paramState()],
  ['GET', '/states/:stateId/government/demand-rules', paramState()],
  // Pokazatelji Sredista (REQ-SW-1445): kasa i odnosi vodjene drzave.
  ['GET', '/states/:stateId/indicators', paramState()],
  ['GET', '/states/:stateId/army-budgets', paramState()],
  ['GET', '/states/:stateId/army-shortages', paramState()],
  ['GET', '/states/:stateId/uprising', paramState()],
  ['GET', '/states/:stateId/guerrilla', paramState()],
  ['GET', '/states/:stateId/national-support', paramState()],
  // Jedinice poslate savezniku vidi i vraca samo posiljalac (REQ-SW-936).
  ['GET', '/states/:stateId/allied-deployments', paramState()],
  ['GET', '/states/:stateId/embassies/:hostId', paramState()],
  ['GET', '/armies/:armyId', paramArmy],
  ['GET', '/armies/:armyId/general', paramArmy],
  ['GET', '/armies/:armyId/groups/:groupId/order-preview', paramUnitCommander],
  ['GET', '/cities/:cityId', paramCityOrConfederation],
  ['DELETE', '/', listLevelAction],
  ['POST', '/map', gmDisabled],
  ['POST', '/next-turn', denyWith(USE_READY)],
  ['POST', '/multiplayer/seats/:playerId/claim', seatAction],
  ['DELETE', '/multiplayer/seats/:playerId/claim', seatAction],
  ['POST', '/multiplayer/*', allowAny],
  ['DELETE', '/multiplayer/*', allowAny],
  ['POST', '/states', gmDisabled],
  ['PATCH', '/states/:stateId', gmDisabled],
  ['DELETE', '/states/:stateId', gmDisabled],
  ['POST', '/states/:stateId/*', paramState()],
  ['PATCH', '/cities/:cityId', paramCity],
  ['POST', '/cities/:cityId/*', paramCityOrPayer],
  // Igrač KF upravlja univerzitetom u gradu članice kao i gradnjom i ulaganjem (REQ-SW-1322, Issue #788).
  ['PATCH', '/cities/:cityId/universities/:universityId', paramCityOrPayer],
  ['PATCH', '/cities/:cityId/science-centers/:centerId', paramCityOrPayer],
  ['GET', '/states/:stateId/science', paramState()],
  ['PATCH', '/cities/:cityId/*', paramCity],
  ['POST', '/state-budget-transfers', bodyStates('fromStateId')],
  ['POST', '/armies', bodyStates('stateId')],
  ['DELETE', '/armies/:armyId', paramArmy],
  ['POST', '/armies/:armyId/groups/:groupId/order', paramUnitCommander],
  ['DELETE', '/armies/:armyId/groups/:groupId/order', paramUnitCommander],
  ['DELETE', '/armies/:armyId/*', paramArmy],
  ['PATCH', '/armies/:armyId/*', paramArmy],
  // Elitnost jedinice (REQ-SW-489) je PUT; bez pravila je mutacija bila zabranjena igracu.
  ['PUT', '/armies/:armyId/*', paramArmy],
  ['POST', '/armies/:armyId/*', all(paramArmy, optionalBodyArmy('targetArmyId'))],
  ['PUT', '/battle-rules', gmDisabled],
  // Diplomatija za vlasnika drzave (REQ-SW-576); ostale diplomatske izmjene nemaju pravilo, pa su zabranjene.
  ['POST', '/diplomacy/offers', bodyStates('fromStateId')],
  ['POST', '/diplomacy/offers/:offerId/accept', paramOffer('to')],
  ['POST', '/diplomacy/offers/:offerId/reject', paramOffer('to')],
  ['POST', '/diplomacy/offers/:offerId/withdraw', paramOffer('from')],
  ['POST', '/diplomacy/unifications', bodyStates('fromStateId')],
  ['POST', '/diplomacy/unifications/:unificationId/accept', paramUnification('to')],
  ['POST', '/diplomacy/unifications/:unificationId/reject', paramUnification('to')],
  ['POST', '/diplomacy/unifications/:unificationId/withdraw', paramUnification('from')],
  ['POST', '/diplomacy/treaties/:treatyId/cancel', paramTreaty],
  ['POST', '/air-bases', bodyStates('stateId')],
  ['POST', '/market-weapons/price-preview', allowAny],
  ['PUT', '/market/policy', denyWith(AI_COMPANIES)],
  ['POST', '/companies/*', denyWith(AI_COMPANIES)],
  ['PUT', '/companies/*', denyWith(AI_COMPANIES)],
  ['PATCH', '/companies/*', denyWith(AI_COMPANIES)],
  ['DELETE', '/companies/*', denyWith(AI_COMPANIES)],
  ['POST', '/negotiations', all(bodyStates('stateId'), optionalBodyArmy('armyId'))],
  ['POST', '/negotiations/:negotiationId/*', paramNegotiation],
  ['POST', '/contracts/:contractId/*', paramContract],
  ['POST', '/tenders', all(bodyStates('stateId'), optionalBodyArmy('armyId'))],
  ['POST', '/tenders/:tenderId/*', paramTender],
  ['POST', '/wars', bodyStates('sideAParticipantIds')],
  ['POST', '/wars/preview', bodyStates('sideAParticipantIds')],
  ['PATCH', '/wars/:warId', all(playerInWar, renamesOwnSides)],
  ['POST', '/wars/:warId/participants', playerInWar],
  ['POST', '/wars/:warId/peace-agreements', playerInWar],
  // Posrednik je van rata; servis provjerava vlasništvo i pravo povlačenja.
  ['POST', '/wars/:warId/uprising-mediation', seatedPlayer],
  ['POST', '/wars/:warId/peace-negotiations/:negotiationId/withdraw', seatedPlayer],
  // Pregovori o miru (REQ-SW-609): servis provjerava da runda ceka bas ovog igraca.
  ['POST', '/wars/:warId/peace-negotiations/*', playerInWar],
  ['PATCH', '/wars/:warId/battles/:battleId', playerInWar],
  ['POST', '/wars/:warId/battles/:battleId/withdrawals', all(playerOnBattleSide(bodySide), ownedGroups(sideGroups))],
  ['POST', '/wars/:warId/battles/:battleId/conclude', playerOnBattleSide(bodyRole)],
  ['POST', '/un/membership-requests', bodyStates('stateId')],
  ['POST', '/un/membership-requests/:requestId/votes', bodyStates('voterStateId')],
  ['POST', '/un/membership-requests/:requestId/close', denyWith(UN_AUTO_CLOSE)],
  ['DELETE', '/un/members/:stateId', withdrawalOrExpulsion],
  ['POST', '/un/resolutions', bodyStates('proposerStateId')],
  ['POST', '/un/resolutions/:resolutionId/votes', bodyStates('voterStateId')],
  ['POST', '/un/resolutions/:resolutionId/close', denyWith(UN_AUTO_CLOSE)],
  ['POST', '/un/transfers', bodyStates('fromStateId')],
  ['POST', '/un/armies', allowAny],
  ['POST', '/un/imf-loans', bodyStates('proposerStateId')],
  ['POST', '/un/imf-loans/:loanId/withdraw', bodyStates('proposerStateId')]
];

function compilePattern(path) {
  const names = [];
  const source = path
    .split('/')
    .map((segment) => {
      if (segment === '*') return '.+';
      if (segment.startsWith(':')) {
        names.push(segment.slice(1));
        return '([^/]+)';
      }
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  return { regex: new RegExp(`^${source === '' ? '/' : source}/?$`), names };
}

const RULES = RULE_DEFINITIONS.map(([method, path, guard]) => ({ method, path, guard, ...compilePattern(path) }));

function matchRule(method, path) {
  for (const rule of RULES) {
    if (rule.method !== method) continue;
    const match = rule.regex.exec(path);
    if (!match) continue;
    const params = Object.fromEntries(rule.names.map((name, index) => [name, decodeURIComponent(match[index + 1])]));
    return { rule, params };
  }
  return null;
}

const NOT_ALLOWED = 'Ova radnja nije dozvoljena u ovoj partiji.';

// Vraca null kada je pristup dozvoljen ili poruku zabrane (REQ-SW-573). Vazi za svaki mod sa sjedistima.
// Prikljucak za GM sjediste (US-12): igrac sa isGm prolazi bez provjere vlasnistva.
async function authorizeMultiplayerRequest({ method, path, simulationId, player = null, playerId = player?.id ?? null, body }) {
  if (player?.isGm) return null;
  const matched = matchRule(method, path);
  if (!matched) {
    return method === 'GET' ? null : NOT_ALLOWED;
  }
  if (method !== 'GET' && !playerId && !NO_PLAYER_GUARDS.has(matched.rule.guard)) return 'Izaberi igrača prije izmjena u simulaciji.';
  if (method === 'GET' && !playerId && matched.rule.guard !== allowAny) return 'Izaberi igrača da bi otvorio ovu stranicu.';
  return matched.rule.guard({ simulationId, playerId, params: matched.params, body: body ?? {} });
}

export { authorizeMultiplayerRequest, matchRule };
