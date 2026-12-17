import { findBlocWave, findSecessionOpportunity, wantsOpportuneSecession } from '../../../../shared/confederation/index.js';
import { hasActiveBattle } from '../../repositories/cabinet/cabinetLookupRepository.js';
import {
  findLastReintegrationTurn, listConfederationWars, listOtherSecessions
} from '../../repositories/confederation/secessionOpportunityRepository.js';
import { listSecessionPactPartnerIds } from '../../repositories/confederation/secessionCoalitionRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { loadSecessionStrength } from './secessionForceService.js';

// Pogodan trenutak za AI republiku (REQ-SW-787). Igrac ne prolazi kroz ovu procjenu: proglasava kada zeli.

async function loadForceRatio(simulationId, confederationId, republicId) {
  const { federalPoints, republicPoints } = await loadSecessionStrength(simulationId, confederationId, republicId);
  return republicPoints > 0 ? federalPoints / republicPoints : null;
}

// opportunity: razlog ili null; waiting: prisilno vracena republika bez nove prilike ne proglasava ponovo.
// bloc: prilika je saveznik iz dogovora koji je upravo proglasio nezavisnost (talas, REQ-SW-863).
async function loadSecessionMoment(simulationId, confederationId, republicId) {
  const returnedTurn = await findLastReintegrationTurn(simulationId, confederationId, republicId);
  const pacts = await listSecessionPactPartnerIds(simulationId, confederationId, republicId);
  const context = {
    secessions: (await listOtherSecessions(simulationId, confederationId, republicId))
      .map((entry) => ({ ...entry, bloc: pacts.has(entry.stateId) })),
    wars: await listConfederationWars(simulationId, confederationId, republicId),
    turnNumber: await findSimulationTurnNumber(simulationId),
    returnedTurn
  };
  // Za prvi izlazak dovoljan je dogadjaj. Vracena republika uvijek procjenjuje snagu.
  // Vracena republika i u talasu trazi odnos snaga ispod 1.2 (Issue #197), pa za nju talas bloka ne vazi.
  const wave = returnedTurn === null ? findBlocWave(context) : null;
  if (wave) {
    const reason = `${wave.name} iz dogovora republika ${wave.atWar ? 'ratuje za nezavisnost' : 'je proglasila nezavisnost'}, talas`;
    return { opportunity: reason, cascade: true, bloc: true, waiting: false };
  }
  const opportunity = findSecessionOpportunity(context)
    ?? findSecessionOpportunity({ ...context, forceRatio: await loadForceRatio(simulationId, confederationId, republicId) });
  const fresh = (turn) => returnedTurn === null || turn > returnedTurn;
  const cascade = context.secessions.some((entry) => entry.atWar && fresh(entry.declaredTurn)) || context.wars.some((entry) => fresh(entry.sinceTurn));
  return { opportunity, cascade: Boolean(opportunity) && cascade, bloc: false, waiting: returnedTurn !== null && !opportunity };
}

// membership: clanstvo sa stavom i odnosom, ili null. action je gotova odluka kada republika koristi priliku.
async function planOpportuneSecession(simulationId, republicId, membership) {
  if (!membership) return { action: null, waiting: false };
  const moment = await loadSecessionMoment(simulationId, membership.confederationId, republicId);
  const seize = moment.opportunity && wantsOpportuneSecession({ ...membership, cascade: moment.cascade, bloc: moment.bloc }) && !await hasActiveBattle(simulationId, republicId);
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
