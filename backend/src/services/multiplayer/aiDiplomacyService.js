import { normalizeMandateParams } from '../../../../shared/government/index.js';
import { invalidatePhaseCache } from '../../repositories/cache/phaseCache.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { listPendingOffers } from '../../repositories/diplomacy/treatyOfferRepository.js';
import { answerDiplomacyOffer } from '../diplomacy/diplomacyOfferService.js';
import { planAnswers } from '../foreign/foreignTreatyHandler.js';
import { loadPremierWorld } from '../premier/premierWorldService.js';

// Ponude upucene AI drzavi (REQ-SW-576): odgovara pravilo ministra spoljnih poslova (foreign.treaties) i bez
// ukljucene opcije, sa podrazumijevanim parametrima i uvijek ukljucenim odgovorom na ultimatume. Sto ostane
// bez odgovora (npr. poziv saveznika bez pravila) se odbija, pa svaka ponuda AI drzavi dobija odgovor u istom potezu.
async function treatyParams(stateId) {
  const option = await loadMandateOptionState(stateId, 'foreign.treaties', 'foreign');
  return { ...normalizeMandateParams('foreign.treaties', option.params), answerUltimatums: true };
}

async function answerStateOffers(simulationId, stateId, pending) {
  const world = await loadPremierWorld(simulationId, stateId);
  if (!world) return [];
  const actions = await planAnswers(world, await treatyParams(stateId), pending);
  const answered = [];
  for (const action of actions) {
    try {
      if (action.answer === 'accept') invalidatePhaseCache();
      await answerDiplomacyOffer(simulationId, action.offerId, action.answer);
      answered.push({ offerId: action.offerId, stateId, answer: action.answer });
    } catch (error) {
      console.error(`AI država ${stateId}: ponuda ${action.offerId}:`, error);
    }
  }
  return answered;
}

async function answerAiStateOffers(simulationId, aiStateIds) {
  const answered = [];
  const pending = await listPendingOffers(simulationId);
  for (const stateId of aiStateIds) {
    if (!pending.some((offer) => offer.toStateId === stateId)) continue;
    answered.push(...await answerStateOffers(simulationId, stateId, pending));
  }
  for (const offer of (await listPendingOffers(simulationId)).filter((entry) => aiStateIds.has(entry.toStateId))) {
    await answerDiplomacyOffer(simulationId, offer.id, 'reject').catch(() => null);
    answered.push({ offerId: offer.id, stateId: offer.toStateId, answer: 'reject' });
  }
  return answered;
}

export { answerAiStateOffers };
