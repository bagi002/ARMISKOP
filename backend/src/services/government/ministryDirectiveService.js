import { findDirectiveOption, findMinistryDirectiveSpec } from '../../../../shared/government/index.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { findMinistryDirective, listMinistryReports } from '../../repositories/simulationMinistryDirectiveRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';
import { conflictError, notFoundError } from '../warErrors.js';
import { findPostHolder } from './governmentHolder.js';
import { writeMandateOption } from './mandateWriteService.js';
import { buildMinistryInput, loadMinistryContext } from './ministryPlannerInput.js';
import { projectMinistryInput } from './ministryPotForecast.js';

// Mandat ministra (REQ-SW-312..314) kao opcija mandata v2 (REQ-SW-373): citanje sa ulazom za pregled i cuvanje uz istoriju.
function specOrThrow(ministry) {
  const spec = findMinistryDirectiveSpec(ministry);
  if (!spec) throw notFoundError('Ovo ministarstvo nema mandat upravljanja.', 'directive_ministry_not_found');
  return spec;
}

async function loadManageableState(simulationIdValue, stateIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  if (state.isUnEntity) {
    throw conflictError('Mandat ministra imaju samo države sa sopstvenom vladom.', 'directive_not_available');
  }
  return { simulation, state };
}

async function buildDirectiveRecord(simulation, state, spec) {
  const context = await loadMinistryContext(simulation.id, spec.ministry);
  return {
    ministry: spec.ministry,
    optionKey: findDirectiveOption(spec.ministry).key,
    potLabel: spec.potLabel,
    state: { id: state.id, name: state.name },
    turnNumber: await findSimulationTurnNumber(simulation.id),
    directive: await findMinistryDirective(state.id, spec.ministry),
    minister: await findPostHolder(state.id, spec.ministry),
    input: await projectMinistryInput(simulation, state.id, spec.ministry, await buildMinistryInput(spec.ministry, context, state.id)),
    reports: await listMinistryReports(state.id, spec.ministry)
  };
}

async function getMinistryDirectiveRecord(simulationIdValue, stateIdValue, ministry) {
  const spec = specOrThrow(ministry);
  const { simulation, state } = await loadManageableState(simulationIdValue, stateIdValue);
  return buildDirectiveRecord(simulation, state, spec);
}

async function saveMinistryDirectiveRecord(simulationIdValue, stateIdValue, ministry, payload, actor) {
  const spec = specOrThrow(ministry);
  const { simulation, state } = await loadManageableState(simulationIdValue, stateIdValue);
  const { enabled, ...params } = spec.policy.normalize(payload?.directive ?? payload);
  const turnNumber = await findSimulationTurnNumber(simulation.id);
  await withTransaction(() => writeMandateOption({
    simulationId: simulation.id,
    stateId: state.id,
    post: spec.ministry,
    optionKey: findDirectiveOption(spec.ministry).key,
    enabled,
    params,
    actor,
    turnNumber
  }));
  return buildDirectiveRecord(simulation, state, spec);
}

export { getMinistryDirectiveRecord, saveMinistryDirectiveRecord };
