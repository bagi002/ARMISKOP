import { resolveModeCapabilities } from '../../../../shared/game/gameModes.js';
import {
  defaultOwnershipControl,
  listOwnershipKeys,
  parseControlValue,
  toOwnershipPlayerIndexes,
  validateOwnershipControl
} from '../../../../shared/game/confederationPlay.js';
import { STATE_CONTROL } from '../../../../shared/game/stateControl.js';
import { saveSimulationMapName } from '../../repositories/simulationListRepository.js';
import { deleteSimulation } from '../../repositories/simulationRepository.js';
import { createSimulationRecord, getSimulationRecordById } from '../simulationService.js';
import { findMapTemplate } from './mapLibraryService.js';
import { describeTemplateStartProblem, resolveTemplateScenario, toCreationPayload } from './mapTemplateFormat.js';
import { applyTemplateScenario } from './scenarioApplyService.js';

// Nova igra iz mape kataloga (REQ-SW-579, REQ-SW-612): mod + mapa + ko vodi KF / republiku / drzavu.
// stateControl: { s0, s0m2, s1, ... } = indeks igraca | 'ai' | 'manual'.

function parseOwnershipControl(template, raw, mode) {
  const capabilities = resolveModeCapabilities(mode);
  const fallback = capabilities.usesSeats ? STATE_CONTROL.AI : STATE_CONTROL.MANUAL;
  const ownership = defaultOwnershipControl(mode, template, 0);
  for (const key of listOwnershipKeys(template)) {
    ownership[key] = parseControlValue(raw?.[key], fallback);
  }
  // Kompatibilnost: stari klijent salje samo sN — clanice ostaju AI (KF-only).
  return ownership;
}

async function loadTemplate(mapTemplateId) {
  try {
    return (await findMapTemplate(mapTemplateId)).template;
  } catch {
    throw new Error('Izaberi mapu iz kataloga.');
  }
}

async function createSimulationFromTemplate(payload) {
  const template = await loadTemplate(payload.mapTemplateId);
  const scenario = resolveTemplateScenario(template);
  const startProblem = describeTemplateStartProblem(template);
  if (startProblem) throw new Error(startProblem);
  const mode = payload.mode ?? 'gm';
  const players = Array.isArray(payload.players) ? payload.players : [];
  const ownership = parseOwnershipControl(template, payload.stateControl, mode);
  const error = validateOwnershipControl(mode, {
    ownership,
    playerCount: resolveModeCapabilities(mode).usesSeats ? players.length : 0,
    template
  });
  if (error) throw new Error(error);
  const ownershipByKey = toOwnershipPlayerIndexes(ownership);
  // Top-level playerIndex za normalizeMultiplayerCreation (samo sN); clanice idu preko ownershipByKey.
  const stateExtras = template.states.map((_state, index) => ({
    playerIndex: ownershipByKey[`s${index}`] ?? null
  }));
  // Top-level control niz za scenario AI bootstrap kompatibilnost (AI samo kada je sN AI i nema igracke clanice).
  const topControl = template.states.map((_state, index) => ownership[`s${index}`] ?? STATE_CONTROL.AI);
  const created = await createSimulationRecord(toCreationPayload(template, {
    name: String(payload.name ?? '').trim() || template.name,
    startYear: payload.startYear ?? template.suggestedStartYear,
    mode,
    ...(resolveModeCapabilities(mode).usesSeats ? { players } : {}),
    stateExtras,
    ownershipByKey
  }));
  try {
    await saveSimulationMapName(created.id, template.name);
    await applyTemplateScenario(await getSimulationRecordById(created.id), template, topControl, mode, scenario);
  } catch (prepareError) {
    await deleteSimulation(Number(created.id)).catch(() => null);
    throw prepareError;
  }
  return getSimulationRecordById(created.id);
}

function isTemplateCreation(payload) {
  return payload !== null && typeof payload === 'object' && payload.mapTemplateId !== undefined;
}

export { createSimulationFromTemplate, isTemplateCreation, parseOwnershipControl, parseOwnershipControl as parseStateControl };
