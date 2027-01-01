import { STATE_BUDGET } from '../../../../../shared/economy/index.js';
import { promiseOf, resolveTrust } from '../../../../../shared/government/offers/index.js';
import { insertOfferOutcome, loadOfferOutcomes } from '../../../repositories/premier/offerOutcomeRepository.js';
import { listStateGovernmentPosts } from '../../../repositories/simulationGovernmentRepository.js';

// Obećano i ostvareno (REQ-SW-1527): svaki budžet prvo zatvara prethodni, pa premijer zna kome koliko da vjeruje.
const POST_OF = Object.freeze({
  [STATE_BUDGET.MILITARY]: 'defense', [STATE_BUDGET.EDUCATION]: 'education', [STATE_BUDGET.INDUSTRY]: 'industry',
  [STATE_BUDGET.INFRASTRUCTURE]: 'infrastructure', [STATE_BUDGET.FOREIGN]: 'foreign'
});

async function loadMinisterIds(stateId) {
  const posts = new Map((await listStateGovernmentPosts(stateId)).map((entry) => [entry.post, Number(entry.engineer?.id) || 0]));
  return Object.fromEntries(Object.entries(POST_OF).map(([key, post]) => [key, posts.get(post) ?? 0]));
}

// Poređenje prethodnog budžeta sa sadašnjim mjerama; bez protekle godine ostvareno se računa srazmjerno vremenu.
function closeCycle(previous, measures, turnNumber) {
  const promises = previous?.decision?.promises ?? {};
  const elapsed = turnNumber - (previous?.turnNumber ?? turnNumber);
  if (elapsed <= 0) return [];
  const part = Math.min(1, elapsed / (previous.forecast?.cycleTurns || elapsed));
  return Object.entries(promises).filter(([, promise]) => promise.gain > 0)
    .map(([budgetKey, promise]) => ({
      budgetKey, engineerId: promise.engineerId, promised: promise.gain * part, achieved: (measures[budgetKey] ?? promise.from) - promise.from
    }));
}

// { trust: { [kasa]: x }, closed: [...], ministers } - zatvoreni ciklus već ulazi u povjerenje.
async function loadMinisterTrust(stateId, previous, measures, turnNumber) {
  const ministers = await loadMinisterIds(stateId);
  const outcomes = await loadOfferOutcomes(stateId, ministers);
  const closed = closeCycle(previous, measures, turnNumber);
  const trust = Object.fromEntries(Object.keys(POST_OF).map((key) => {
    const fresh = closed.filter((entry) => entry.budgetKey === key && entry.engineerId === ministers[key]);
    return [key, resolveTrust([...(outcomes.get(key) ?? []), ...fresh])];
  }));
  return { trust, closed, ministers };
}

function buildPromises(offers, amounts, measures, ministers) {
  return Object.fromEntries(Object.entries(offers).filter(([key]) => measures[key] !== undefined).map(([key, offer]) => [
    key, { gain: promiseOf(offer, amounts[key] ?? 0), from: measures[key], engineerId: ministers[key] }
  ]));
}

async function saveClosedCycle({ simulationId, stateId, turnNumber, closed }) {
  for (const entry of closed) await insertOfferOutcome({ simulationId, stateId, turnNumber, ...entry });
}

export { buildPromises, closeCycle, loadMinisterTrust, saveClosedCycle };
