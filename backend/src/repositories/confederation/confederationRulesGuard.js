import { resolveArmyDenial, resolveUnDenial } from '../../../../shared/confederation/memberRulesPolicy.js';
import { countStateSoldiers, findMemberRules } from './confederationRulesRepository.js';

// Provjere pravila konfederacije (REQ-SW-611) na zajednickim mjestima upisa: nova vojska, regrutacija i zahtjev za UN.
// Vazi za igraca, GM-a i AI ministre jer svi prolaze kroz iste repozitorijume.

async function resolveStateArmyDenial(simulationId, stateId, projectedSoldiers = undefined) {
  const rules = await findMemberRules(simulationId, stateId);
  if (!rules) return null;
  const soldiers = projectedSoldiers === undefined
    ? await countStateSoldiers(simulationId, stateId)
    : Number(projectedSoldiers);
  return resolveArmyDenial(rules, soldiers, rules.confederationName);
}

async function ensureArmyAllowedByConfederation(simulationId, stateId) {
  const denial = await resolveStateArmyDenial(simulationId, stateId);
  if (denial) throw Object.assign(new Error(denial), { statusCode: 409, code: 'confederation_army_denied' });
}

async function ensureSoldiersAllowedByConfederation(simulationId, stateId, additionalSoldiers = 0) {
  const extra = Math.max(0, Math.floor(Number(additionalSoldiers) || 0));
  if (extra === 0) {
    await ensureArmyAllowedByConfederation(simulationId, stateId);
    return;
  }
  const rules = await findMemberRules(simulationId, stateId);
  if (!rules) return;
  const projected = (await countStateSoldiers(simulationId, stateId)) + extra;
  const denial = resolveArmyDenial(rules, projected, rules.confederationName);
  if (denial) throw Object.assign(new Error(denial), { statusCode: 409, code: 'confederation_army_denied' });
}

async function resolveStateUnDenial(simulationId, stateId) {
  const rules = await findMemberRules(simulationId, stateId);
  return rules ? resolveUnDenial(rules, rules.confederationName) : null;
}

async function ensureUnAllowedByConfederation(simulationId, stateId) {
  const denial = await resolveStateUnDenial(simulationId, stateId);
  if (denial) throw Object.assign(new Error(denial), { statusCode: 409, code: 'confederation_un_denied' });
}

export {
  ensureArmyAllowedByConfederation,
  ensureSoldiersAllowedByConfederation,
  ensureUnAllowedByConfederation,
  resolveStateArmyDenial,
  resolveStateUnDenial
};
