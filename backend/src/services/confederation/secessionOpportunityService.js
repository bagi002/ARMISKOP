import { findSecessionOpportunity, wantsOpportuneSecession } from '../../../../shared/confederation/index.js';
import { hasActiveBattle } from '../../repositories/cabinet/cabinetLookupRepository.js';
import {
  findLastReintegrationTurn, listConfederationWars, listOtherSecessions
} from '../../repositories/confederation/secessionOpportunityRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { loadSecessionStrength } from './secessionForceService.js';

// Pogodan trenutak za AI republiku (REQ-SW-787). Igrac ne prolazi kroz ovu procjenu: proglasava kada zeli.

async function loadForceRatio(simulationId, confederationId, republicId) {
  const { federalPoints, republicPoints } = await loadSecessionStrength(simulationId, confederationId, republicId);
  return republicPoints > 0 ? federalPoints / republicPoints : null;
}

// opportunity: razlog ili null; waiting: prisilno vracena republika bez nove prilike ne proglasava ponovo.
async function loadSecessionMoment(simulationId, confederationId, republicId) {
  const returnedTurn = await findLastReintegrationTurn(simulationId, confederationId, republicId);
  const context = {
    secessions: await listOtherSecessions(simulationId, confederationId, republicId),
    wars: await listConfederationWars(simulationId, confederationId, republicId),
    turnNumber: await findSimulationTurnNumber(simulationId),
    returnedTurn
  };
  // Za prvi izlazak dovoljan je dogadjaj. Vracena republika uvijek procjenjuje snagu.
  const opportunity = findSecessionOpportunity(context)
    ?? findSecessionOpportunity({ ...context, forceRatio: await loadForceRatio(simulationId, confederationId, republicId) });
  const fresh = (turn) => returnedTurn === null || turn > returnedTurn;
  const cascade = context.secessions.some((entry) => entry.atWar && fresh(entry.declaredTurn)) || context.wars.some((entry) => fresh(entry.sinceTurn));
  return { opportunity, cascade: Boolean(opportunity) && cascade, waiting: returnedTurn !== null && !opportunity };
}

// membership: clanstvo sa stavom i odnosom, ili null. action je gotova odluka kada republika koristi priliku.
async function planOpportuneSecession(simulationId, republicId, membership) {
  if (!membership) return { action: null, waiting: false };
  const moment = await loadSecessionMoment(simulationId, membership.confederationId, republicId);
  const seize = moment.opportunity && wantsOpportuneSecession({ ...membership, cascade: moment.cascade }) && !await hasActiveBattle(simulationId, republicId);
  return {
    waiting: moment.waiting,
    action: seize
      ? {
        action: 'declare_independence',
        reason: `${membership.name}: pogodan trenutak, ${moment.opportunity} (zelja ${membership.independenceDesire}%), proglasenje nezavisnosti`
      }
      : null
  };
}

export { loadSecessionMoment, planOpportuneSecession };
