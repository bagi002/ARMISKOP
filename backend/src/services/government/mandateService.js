import {
  PREMIER_POST,
  isMinisterPost,
  listMandateOptions,
  parseMandatePost,
  resolveMandatePostLabel
} from '../../../../shared/government/index.js';
import { listMandateChanges } from '../../repositories/government/mandateChangeRepository.js';
import { listMandateReports } from '../../repositories/government/mandateReportRepository.js';
import { findPremierMayTune, loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { findArmyRow } from '../../repositories/simulationArmyStructureShared.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';
import { findPostHolder } from './governmentHolder.js';
import { DEFENSE_POST, buildDefensePreview } from '../defense/defensePlanService.js';
import { buildPremierPreview } from '../premier/premierPlanService.js';
import { cabinetPreviewBuilder } from '../cabinet/cabinetTurnService.js';
import { writeMandateOption, writePremierMayTune } from './mandateWriteService.js';

// Mandat funkcije (REQ-SW-379): opcije, nosilac ili v.d., zastavica premijera i istorija izmjena.
async function loadMandateContext(simulationIdValue, stateIdValue, postValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  if (state.isUnEntity) throw conflictError('UN nema vladu ni mandate.', 'mandate_not_available');
  const parsed = parseMandatePost(postValue);
  if (!parsed) throw validationError('Nepoznata funkcija.', 'invalid_mandate_post');
  let armyName = null;
  if (parsed.armyId) {
    const army = await findArmyRow(simulation.id, parsed.armyId).catch(() => null);
    if (!army || Number(army.state_id) !== state.id) throw notFoundError('Vojska ne pripada ovoj drzavi.', 'mandate_army_not_found');
    armyName = army.name;
  }
  return { simulation, state, post: String(postValue), parsed, armyName, turnNumber: await findSimulationTurnNumber(simulation.id) };
}

async function presentOption(stateId, post, option) {
  const current = await loadMandateOptionState(stateId, option.key, post);
  const [lastReport] = await listMandateReports(stateId, option.key, 1, post);
  return {
    key: option.key,
    label: option.label,
    summary: option.summary,
    enabled: current.enabled,
    params: current.params,
    needsConfirmation: option.needsConfirmation,
    directiveMinistry: option.directiveMinistry,
    paramSpecs: option.paramSpecs ?? null,
    lastReport: lastReport ?? null,
    preview: null
  };
}

// Pregled "sta bih uradio sledeceg poteza" po opciji: ministar odbrane (REQ-SW-409), premijer (REQ-SW-417),
// finansije, unutrasnji i spoljni poslovi (REQ-SW-433, REQ-SW-442).
const PREVIEW_BUILDERS = Object.freeze({
  [DEFENSE_POST]: buildDefensePreview,
  [PREMIER_POST]: buildPremierPreview,
  finance: cabinetPreviewBuilder('finance'),
  interior: cabinetPreviewBuilder('interior'),
  foreign: cabinetPreviewBuilder('foreign'),
  education: cabinetPreviewBuilder('education')
});

async function attachPreview(context, options) {
  const build = PREVIEW_BUILDERS[context.parsed.base];
  if (!build) return options;
  const preview = await build(context.simulation.id, context.state.id);
  return options.map((option) => ({ ...option, preview: preview[option.key] ?? null }));
}

async function buildMandateRecord(context) {
  const { state, post, parsed, armyName, turnNumber } = context;
  const holder = parsed.base === 'general' ? null : await findPostHolder(state.id, post);
  const premierOption = await loadMandateOptionState(state.id, 'premier.tuneMinisters');
  return {
    post,
    label: resolveMandatePostLabel(post, armyName),
    state: { id: state.id, name: state.name },
    turnNumber,
    isMinisterPost: isMinisterPost(post),
    holder,
    acting: parsed.base !== 'general' && !holder,
    premierMayTune: await findPremierMayTune(state.id, post),
    premierTuneEnabled: premierOption.enabled,
    options: await attachPreview(context, await Promise.all(listMandateOptions(post).map((option) => presentOption(state.id, post, option)))),
    changes: await listMandateChanges(state.id, post)
  };
}

async function getMandateRecord(simulationId, stateId, post) {
  return buildMandateRecord(await loadMandateContext(simulationId, stateId, post));
}

async function saveMandateOptionRecord(simulationId, stateId, post, optionKey, payload, actor) {
  const context = await loadMandateContext(simulationId, stateId, post);
  await withTransaction(() => writeMandateOption({
    simulationId: context.simulation.id,
    stateId: context.state.id,
    post: context.post,
    optionKey: String(optionKey),
    enabled: payload?.enabled,
    params: payload?.params,
    actor,
    turnNumber: context.turnNumber
  }));
  return buildMandateRecord(context);
}

// Više opcija iste funkcije u jednoj transakciji (REQ-SW-1373): greška u jednoj ne ostavlja pola stila.
async function saveMandateOptionsRecord(simulationId, stateId, post, payload, actor) {
  const context = await loadMandateContext(simulationId, stateId, post);
  const options = Array.isArray(payload?.options) ? payload.options : [];
  if (!options.length) throw validationError('Nema opcija za cuvanje.', 'mandate_options_empty');
  if (new Set(options.map((option) => String(option?.key))).size !== options.length) throw validationError('Ista opcija je navedena vise puta.', 'mandate_options_duplicate');
  await withTransaction(async () => {
    for (const { key, enabled, params } of options) {
      await writeMandateOption({
        simulationId: context.simulation.id, stateId: context.state.id, post: context.post,
        optionKey: String(key), enabled, params, actor, turnNumber: context.turnNumber
      });
    }
  });
  return buildMandateRecord(context);
}

async function saveMandateSettingsRecord(simulationId, stateId, post, payload, actor) {
  const context = await loadMandateContext(simulationId, stateId, post);
  if (!isMinisterPost(context.post)) {
    throw validationError('Zastavica "Premijer smije mijenjati" postoji samo kod ministara.', 'mandate_settings_not_allowed');
  }
  await withTransaction(() => writePremierMayTune({
    simulationId: context.simulation.id,
    stateId: context.state.id,
    post: context.post,
    premierMayTune: payload?.premierMayTune,
    actor,
    turnNumber: context.turnNumber
  }));
  return buildMandateRecord(context);
}

export { getMandateRecord, saveMandateOptionRecord, saveMandateOptionsRecord, saveMandateSettingsRecord };
