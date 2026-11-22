import {
  OCCUPIED_RULES, applyOccupiedRules, classifyOccupiedCity, findDirectiveOption, resolvePostLabel
} from '../../../../shared/government/index.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';
import { loadCityCompositions } from '../../repositories/simulationCityNationalityRepository.js';
import { findTitularNationalityId } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { attempt } from '../general/generalReport.js';
import { writeMandateOption } from '../government/mandateWriteService.js';

// Odnos prema okupiranim gradovima (REQ-SW-431): gradovi koje drzimo, a zvanicno nisu nasi, u mandatima ministara.
const DIRECTIVE_MINISTRIES = Object.freeze(['industry', 'infrastructure', 'education']);
const INTERIOR_ACTOR = Object.freeze({ actor: 'interior', playerId: null });

function sharePercent(composition, nationalityId) {
  if (!composition) return 0;
  const total = [...composition.values()].reduce((sum, value) => sum + value, 0);
  return total > 0 ? ((composition.get(nationalityId) ?? 0) / total) * 100 : 0;
}

function isAtWarWith(wars, stateId, otherId) {
  return wars.some((war) => (war.sides.A.includes(stateId) && war.sides.B.includes(otherId))
    || (war.sides.B.includes(stateId) && war.sides.A.includes(otherId)));
}

function createOccupiedHandler() {
  async function plan(world, params) {
    const occupied = world.cities.filter((city) => city.holderStateId !== null && world.ownStates.has(city.holderStateId)
      && city.officialStateId !== null && !world.ownStates.has(city.officialStateId));
    if (!occupied.length) return { actions: [], skipped: [], notes: ['Drzava ne drzi tudje gradove.'] };
    const compositions = await loadCityCompositions(world.simulationId);
    const nationalityId = await findTitularNationalityId(world.simulationId, world.stateId);
    const wars = await listActiveWarSides(world.simulationId);
    const rules = occupied.map((city) => ({
      cityId: city.id,
      name: city.name,
      ...classifyOccupiedCity({
        sharePercent: sharePercent(compositions.get(city.id), nationalityId),
        atWar: isAtWarWith(wars, world.stateId, city.officialStateId)
      }, params)
    }));
    const notes = rules.map((entry) => `${entry.name}: ${OCCUPIED_RULES[entry.rule]} (${entry.reason})`);
    const actions = [];
    for (const ministry of DIRECTIVE_MINISTRIES) {
      const optionKey = findDirectiveOption(ministry).key;
      const current = await loadMandateOptionState(world.stateId, optionKey, ministry);
      const params = applyOccupiedRules(current.params, occupied.map((city) => city.id), rules);
      if (params) actions.push({ ministry, optionKey, params, reason: `${resolvePostLabel(ministry)}: upisani okupirani gradovi (prvo ovdje ${params.priorityCityIds.length}, nikad ${params.excludedCityIds.length})` });
    }
    return { actions, skipped: [], notes };
  }

  async function execute({ simulationId, world, plan: decided, report, turnNumber }) {
    for (const action of decided.actions) {
      await attempt(report, action.reason, () => withTransaction(() => writeMandateOption({
        simulationId, stateId: world.stateId, post: action.ministry, optionKey: action.optionKey, params: action.params, actor: INTERIOR_ACTOR, turnNumber
      })));
    }
  }

  return { plan, execute };
}

export { createOccupiedHandler };
