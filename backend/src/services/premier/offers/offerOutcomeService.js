import { STATE_BUDGET } from '../../../../../shared/economy/index.js';
import { promiseOf, resolveTrust } from '../../../../../shared/government/offers/index.js';
import { insertOfferOutcome, loadOfferOutcomes } from '../../../repositories/premier/offerOutcomeRepository.js';
import { listStateGovernmentPosts } from '../../../repositories/simulationGovernmentRepository.js';

// Obećano i ostvareno (REQ-SW-1527): svaki budžet prvo zatvara prethodni, pa premijer zna kome koliko da vjeruje.
const POST_OF = Object.freeze({
  [STATE_BUDGET.MILITARY]: 'defense', [STATE_BUDGET.EDUCATION]: 'education', [STATE_BUDGET.INDUSTRY]: 'industry',
  [STATE_BUDGET.INFRASTRUCTURE]: 'infrastructure', [STATE_BUDGET.FOREIGN]: 'foreign'
});

// Istraživanje ministra prosvjete mjeri se po poenima, odvojeno od diplomaca, i tek poslije više godina (REQ-SW-1527).
const RESEARCH_KEY = 'research';
const RESEARCH_HORIZON_TURNS = 12;

async function loadMinisterIds(stateId) {
  const posts = new Map((await listStateGovernmentPosts(stateId)).map((entry) => [entry.post, Number(entry.engineer?.id) || 0]));
  const ministers = Object.fromEntries(Object.entries(POST_OF).map(([key, post]) => [key, posts.get(post) ?? 0]));
  return { ...ministers, [RESEARCH_KEY]: ministers[STATE_BUDGET.EDUCATION] };
}

const isResearchDue = (promise, turnNumber) => turnNumber - promise.madeTurn >= RESEARCH_HORIZON_TURNS;

function closeResearch(promise, measures, turnNumber) {
  if (!(promise?.gain > 0) || !isResearchDue(promise, turnNumber)) return [];
  return [{
    budgetKey: RESEARCH_KEY, engineerId: promise.engineerId, promised: promise.gain,
    achieved: (measures[RESEARCH_KEY] ?? promise.from) - promise.from
  }];
}

// Poređenje prethodnog budžeta sa sadašnjim mjerama; bez protekle godine ostvareno se računa srazmjerno vremenu.
function closeCycle(previous, measures, turnNumber) {
  const promises = previous?.decision?.promises ?? {};
  const elapsed = turnNumber - (previous?.turnNumber ?? turnNumber);
  if (elapsed <= 0) return [];
  const part = Math.min(1, elapsed / (previous.forecast?.cycleTurns || elapsed));
  const yearly = Object.entries(promises).filter(([key, promise]) => key !== RESEARCH_KEY && promise.gain > 0)
    .map(([budgetKey, promise]) => ({
      budgetKey, engineerId: promise.engineerId, promised: promise.gain * part, achieved: (measures[budgetKey] ?? promise.from) - promise.from
    }));
  return [...yearly, ...closeResearch(promises[RESEARCH_KEY], measures, turnNumber)];
}

// { trust: { [kasa]: x }, closed: [...], ministers } - zatvoreni ciklus već ulazi u povjerenje.
async function loadMinisterTrust(stateId, previous, measures, turnNumber) {
  const ministers = await loadMinisterIds(stateId);
  const outcomes = await loadOfferOutcomes(stateId, ministers);
  const closed = closeCycle(previous, measures, turnNumber);
  const trust = Object.fromEntries(Object.keys(POST_OF).map((key) => {
    const keys = key === STATE_BUDGET.EDUCATION ? [key, RESEARCH_KEY] : [key];
    const fresh = closed.filter((entry) => keys.includes(entry.budgetKey) && entry.engineerId === ministers[key]);
    return [key, resolveTrust([...keys.flatMap((one) => outcomes.get(one) ?? []), ...fresh])];
  }));
  return { trust, closed, ministers };
}

// Obećanje istraživanja se nosi iz budžeta u budžet dok mu ne istekne rok, pa se tek onda uzima novo.
function researchPromise({ offers, amounts, measures, ministers, previous, turnNumber }) {
  const held = previous?.decision?.promises?.[RESEARCH_KEY];
  const engineerId = ministers[RESEARCH_KEY];
  if (held?.gain > 0 && held.engineerId === engineerId && !isResearchDue(held, turnNumber)) return held;
  const offer = offers[STATE_BUDGET.EDUCATION];
  const gain = offer ? promiseOf(offer, amounts[STATE_BUDGET.EDUCATION] ?? 0, 'research') : 0;
  return gain > 0 ? { gain, from: measures[RESEARCH_KEY] ?? 0, engineerId, madeTurn: turnNumber } : null;
}

function buildPromises(offers, amounts, measures, ministers, { previous = null, turnNumber = 0 } = {}) {
  const yearly = Object.fromEntries(Object.entries(offers).filter(([key]) => measures[key] !== undefined).map(([key, offer]) => [
    key, { gain: promiseOf(offer, amounts[key] ?? 0), from: measures[key], engineerId: ministers[key] }
  ]));
  const research = researchPromise({ offers, amounts, measures, ministers, previous, turnNumber });
  return research ? { ...yearly, [RESEARCH_KEY]: research } : yearly;
}

async function saveClosedCycle({ simulationId, stateId, turnNumber, closed }) {
  for (const entry of closed) await insertOfferOutcome({ simulationId, stateId, turnNumber, ...entry });
}

export { RESEARCH_HORIZON_TURNS, buildPromises, closeCycle, loadMinisterTrust, saveClosedCycle };
