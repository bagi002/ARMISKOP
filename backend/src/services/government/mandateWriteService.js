import {
  canPremierTunePost,
  describeMandateChange,
  findMandateOption,
  normalizeMandateParams,
  PREMIER_POST
} from '../../../../shared/government/index.js';
import { insertMandateChange } from '../../repositories/government/mandateChangeRepository.js';
import {
  findPremierMayTune,
  loadMandateOptionState,
  saveMandateOptionRow,
  savePremierMayTune
} from '../../repositories/government/mandateRepository.js';
import { conflictError, validationError } from '../warErrors.js';

// Upis mandata uz istoriju izmjena (REQ-SW-375); poziva se unutar transakcije.
// actor = { actor: 'gm' | 'player' | 'premier', playerId }.
function optionOrThrow(post, optionKey) {
  const option = findMandateOption(optionKey);
  if (!option || option.post !== String(post).split(':')[0]) {
    throw validationError('Ova funkcija nema tu opciju mandata.', 'mandate_option_not_found');
  }
  return option;
}

async function writeMandateOption({ simulationId, stateId, post, optionKey, enabled, params, actor, turnNumber }) {
  optionOrThrow(post, optionKey);
  const before = await loadMandateOptionState(stateId, optionKey, post);
  const after = {
    enabled: enabled === undefined ? before.enabled : Boolean(enabled),
    params: params === undefined ? before.params : normalizeMandateParams(optionKey, params)
  };
  const changes = describeMandateChange(before, after);
  if (changes.length === 0) return false;
  await saveMandateOptionRow({ simulationId, stateId, post, optionKey, enabled: after.enabled, params: after.params, turnNumber });
  await insertMandateChange({ simulationId, stateId, post, optionKey, turnNumber, actor: actor.actor, playerId: actor.playerId, changes });
  return true;
}

async function writePremierMayTune({ simulationId, stateId, post, premierMayTune, actor, turnNumber }) {
  const before = await findPremierMayTune(stateId, post);
  const after = Boolean(premierMayTune);
  if (before === after) return false;
  await savePremierMayTune({ simulationId, stateId, post, premierMayTune: after });
  const changes = [{ field: 'premierMayTune', label: 'Premijer smije mijenjati', from: before, to: after }];
  await insertMandateChange({ simulationId, stateId, post, optionKey: null, turnNumber, actor: actor.actor, playerId: actor.playerId, changes });
  return true;
}

async function isPremierTuningAllowed(stateId, post) {
  const premierOption = await loadMandateOptionState(stateId, 'premier.tuneMinisters');
  return canPremierTunePost(post, { premierTuneEnabled: premierOption.enabled, premierMayTune: await findPremierMayTune(stateId, post) });
}

// Izmjena koju pravi premijer (paket B): dozvoljena samo uz opciju premier.tuneMinisters i zastavicu funkcije.
async function applyPremierMandateChange({ simulationId, stateId, post, optionKey, enabled, params, turnNumber }) {
  if (post === PREMIER_POST || !(await isPremierTuningAllowed(stateId, post))) {
    throw conflictError('Premijer ne smije mijenjati mandat ove funkcije.', 'premier_tuning_not_allowed');
  }
  return writeMandateOption({ simulationId, stateId, post, optionKey, enabled, params, actor: { actor: 'premier', playerId: null }, turnNumber });
}

export { applyPremierMandateChange, isPremierTuningAllowed, writeMandateOption, writePremierMayTune };
