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
  paramTender,
  playerInWar,
  sideGroups
} from './accessGuards.js';
import { bodyRole, bodySide, playerOnBattleSide, renamesOwnSides } from './warAccessGuards.js';

const UN_AUTO_CLOSE = 'U multiplayer simulaciji glasanje traje kroz vise poteza i zatvara se samo automatski po pravilima prebrojavanja.';
// Iskljucenje sprovodi usvojena rezolucija, pa ga moze pokrenuti bilo koji igrac; istupanje samo vlasnik.
const withdrawalOrExpulsion = async (ctx) => (ctx.body?.mode === 'expulsion' ? null : paramState()(ctx));
// Brisanje cele simulacije je radnja sa liste simulacija, ne GM alat unutar igre.
const listLevelAction = async () => null;
const AI_COMPANIES = 'U multiplayer simulaciji AI kompanijama naoruzanja upravljaju iskljucivo njihovi agenti.';
// Diplomatske radnje vodi GM dok ne postoji ministar spoljnih poslova (REQ-SW-364).
const DIPLOMACY_GM_ONLY = 'U multiplayer simulaciji diplomatske ponude i odgovore jos nema ko da vodi; bice dostupni uz ministra spoljnih poslova.';
const USE_READY = 'U multiplayer simulaciji potez se pokrece kada svi igraci oznace da su spremni.';

// Redosled je bitan: prvo pravilo koje odgovara metodi i putanji odlucuje.
// Mutacije bez pravila su zabranjene; citanja bez pravila su dozvoljena (tabele i statistike su javne).
const RULE_DEFINITIONS = [
  ['GET', '/states/:stateId/economy', paramState()],
  ['GET', '/states/:stateId/finances', paramState()],
  ['GET', '/states/:stateId/confederation-members', paramState()],
  ['PUT', '/states/:stateId/confederation-contributions', paramState()],
  ['POST', '/states/:stateId/confederation-members', paramState()],
  ['GET', '/pending-decisions/open', allowAny],
  ['GET', '/states/:stateId/army-budgets', paramState()],
  ['GET', '/states/:stateId/uprising', paramState()],
  ['GET', '/armies/:armyId', paramArmy],
  ['GET', '/armies/:armyId/general', paramArmy],
  ['GET', '/cities/:cityId', paramCityOrConfederation],
  ['DELETE', '/', listLevelAction],
  ['POST', '/map', gmDisabled],
  ['POST', '/next-turn', denyWith(USE_READY)],
  ['POST', '/multiplayer/*', allowAny],
  ['DELETE', '/multiplayer/*', allowAny],
  ['POST', '/states', gmDisabled],
  ['PATCH', '/states/:stateId', gmDisabled],
  ['DELETE', '/states/:stateId', gmDisabled],
  ['POST', '/states/:stateId/*', paramState()],
  ['PATCH', '/cities/:cityId', paramCity],
  ['POST', '/cities/:cityId/*', paramCityOrPayer],
  ['PATCH', '/cities/:cityId/*', paramCity],
  ['POST', '/state-budget-transfers', bodyStates('fromStateId')],
  ['POST', '/armies', bodyStates('stateId')],
  ['DELETE', '/armies/:armyId', paramArmy],
  ['DELETE', '/armies/:armyId/*', paramArmy],
  ['PATCH', '/armies/:armyId/*', paramArmy],
  ['POST', '/armies/:armyId/*', all(paramArmy, optionalBodyArmy('targetArmyId'))],
  ['PUT', '/battle-rules', gmDisabled],
  ['POST', '/diplomacy/*', denyWith(DIPLOMACY_GM_ONLY)],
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
  ['PATCH', '/wars/:warId', all(playerInWar, renamesOwnSides)],
  ['POST', '/wars/:warId/participants', playerInWar],
  ['POST', '/wars/:warId/peace-agreements', playerInWar],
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

// Vraca null kada je pristup dozvoljen ili poruku zabrane.
async function authorizeMultiplayerRequest({ method, path, simulationId, playerId, body }) {
  const matched = matchRule(method, path);
  if (!matched) {
    return method === 'GET' ? null : 'Ova radnja nije dozvoljena u multiplayer simulaciji.';
  }
  if (method !== 'GET' && !playerId && matched.rule.guard !== listLevelAction) return 'Izaberi igraca pre izmena u simulaciji.';
  if (method === 'GET' && !playerId && matched.rule.guard !== allowAny) return 'Izaberi igraca da bi otvorio ovu stranicu.';
  return matched.rule.guard({ simulationId, playerId, params: matched.params, body: body ?? {} });
}

export { authorizeMultiplayerRequest, matchRule };
