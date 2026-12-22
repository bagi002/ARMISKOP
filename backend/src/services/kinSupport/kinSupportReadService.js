import {
  EXILE_GOVERNMENT_MIN_FUND,
  FOREIGN_BIRTH_SHARE_MULTIPLIER,
  MAX_BIRTH_SHARE_POINTS_PER_ACTION,
  SPONSORED_UPRISING_SHARE,
  STATE_BUDGET,
  resolveSponsoredUprisingCost
} from '../../../../shared/economy/index.js';
import { resolveGovernmentCostFactors } from '../../../../shared/government/index.js';
import { loadBirthShares } from '../../repositories/nationality/cityBirthShareRepository.js';
import { listNationalities } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { loadStateGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';
import { loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { listStateNamesById } from '../../repositories/simulationEconomyReadRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadUprisingContext } from '../simulationUprisingService.js';
import { loadKinSituation, loadSponsor } from './kinSupportContext.js';
import { listHostCandidates } from './kinHostCandidates.js';
import { loadKinRequestOptions } from './kinRequestService.js';

function describeController(movementPlayerId, sponsorPlayerId) {
  if (movementPlayerId === null) return 'ai';
  return movementPlayerId === sponsorPlayerId ? 'sponsor' : 'player';
}

// Sve sto panel "Sunarodnici" treba: pokreti, mete ustanka i tudji gradovi (REQ-SW-649, REQ-SW-650, REQ-SW-657).
async function getKinSupportRecord(simulationIdValue, stateIdValue) {
  const { id } = await loadEconomySimulation(simulationIdValue);
  const sponsor = await loadSponsor(id, stateIdValue);
  const { foreignCities, movements, activeMovement, movementByHost, foundBlocker } = await loadKinSituation(id, sponsor);
  // Mete ustanka u svim drzavama; postojeca vlada sa tom jurisdikcijom vodi ustanak, inace nova (Issue #272).
  const uprising = await loadUprisingContext(id, sponsor.id, { baseShare: SPONSORED_UPRISING_SHARE });
  const shares = await loadBirthShares(id);
  const names = await listStateNamesById(id);
  const pots = await loadPotBalances(sponsor.id);
  const hosts = (await listHostCandidates(id, sponsor, foreignCities))
    .map((host) => ({ ...host, movementName: movementByHost.get(host.stateId)?.name ?? null }));
  return {
    nationality: (await listNationalities(id)).find((entry) => entry.id === sponsor.nationalityId),
    budgets: { foreign: pots?.[STATE_BUDGET.FOREIGN] ?? 0, infrastructure: pots?.[STATE_BUDGET.INFRASTRUCTURE] ?? 0 },
    infrastructureFactor: resolveGovernmentCostFactors(await loadStateGovernmentBonuses(sponsor.id)).infrastructure,
    birthMultiplier: FOREIGN_BIRTH_SHARE_MULTIPLIER,
    maxPointsPerAction: MAX_BIRTH_SHARE_POINTS_PER_ACTION,
    minFund: EXILE_GOVERNMENT_MIN_FUND,
    majorityPercent: SPONSORED_UPRISING_SHARE * 100,
    // Ko vodi pokret (REQ-SW-706) i nad kojom drzavom ima jurisdikciju (REQ-SW-697).
    movements: movements.map(({ playerId, ...movement }) => ({
      ...movement,
      hostName: movement.hostStateId ? (names.get(Number(movement.hostStateId)) ?? '') : '',
      controlledBy: describeController(playerId, sponsor.playerId)
    })),
    sponsorHasPlayer: sponsor.playerId !== null,
    activeMovement: activeMovement ? { id: activeMovement.id, name: activeMovement.name } : null,
    foundBlocker,
    // Zahtjevi stvorenim drzavama (REQ-SW-914).
    requests: await loadKinRequestOptions(id, sponsor, movements),
    uprisingBlocker: movementByHost.size ? null : foundBlocker,
    hosts,
    targets: uprising.targets.map((target) => ({
      ...target,
      movementId: movementByHost.get(target.stateId)?.id ?? null,
      movementName: movementByHost.get(target.stateId)?.name ?? null,
      cost: resolveSponsoredUprisingCost(target.cities),
      cities: target.cities.map(({ cell, ...city }) => city)
    })),
    cities: foreignCities
      .map((city) => ({
        id: city.id,
        name: city.name,
        stateId: Number(city.stateId),
        stateName: names.get(Number(city.stateId)) ?? '',
        population: city.population,
        sharePercent: city.share * 100,
        birthPercent: shares.get(city.id)?.get(sponsor.nationalityId) ?? 0
      }))
      .sort((left, right) => right.sharePercent - left.sharePercent || left.name.localeCompare(right.name))
  };
}

export { getKinSupportRecord };
