import { modesAllowConfederationTakeover } from '../../../../shared/game/confederationPlay.js';
import { run } from '../../config/database.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import {
  findDissolutionChoice, findPlayerStateIds, listFreeFormerMembers, saveDissolutionChoice
} from '../../repositories/confederation/dissolutionChoiceRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { getSimulationMode } from '../../repositories/simulationPlayerRepository.js';
import { bootstrapAiState } from '../multiplayer/aiStateBootstrap.js';
import { conflictError } from '../warErrors.js';

// Izbor republike poslije mirnog raspuštanja KF koju je igrač vodio (REQ-SW-1319, SP/MP). Igrač i dalje prelazi
// na pravnog nasljednika; zatim DISSOLUTION_CHOICE_TURNS poteza jednom bira drugu bivšu republiku bez igrača.
const DISSOLUTION_CHOICE_TURNS = 4;
const NO_CHOICE = Object.freeze({ available: false, confederationName: null, currentStateIds: [], options: [], expiresTurn: null });

async function seatPlayer(simulationId, playerId, stateId) {
  await run('UPDATE simulation_states SET player_id = ? WHERE simulation_id = ? AND id = ?;', [playerId, simulationId, stateId]);
}

// Poslije primjene sporazuma: igrač bez države (nasljednika vodi drugi igrač) dobija najveću slobodnu bivšu članicu.
async function offerDissolutionChoice(simulationId, { playerId, confederationName, memberIds, turn }) {
  if (playerId === null || playerId === undefined) return null;
  if (!modesAllowConfederationTakeover(await getSimulationMode(simulationId))) return null;
  const seats = await findPlayerStateIds(simulationId, playerId);
  if (!seats.length) {
    const [fallback] = await listFreeFormerMembers(simulationId, memberIds);
    if (fallback) await seatPlayer(simulationId, playerId, fallback.stateId);
  }
  const choice = { confederationName, memberIds, expiresTurn: Number(turn) + DISSOLUTION_CHOICE_TURNS };
  await saveDissolutionChoice(simulationId, playerId, choice);
  return choice;
}

async function resolveDissolutionChoice(simulationId, playerId) {
  const choice = await findDissolutionChoice(simulationId, playerId);
  if (!choice) return NO_CHOICE;
  if (await findSimulationTurnNumber(simulationId) > Number(choice.expiresTurn)) return NO_CHOICE;
  const options = (await listFreeFormerMembers(simulationId, choice.memberIds)).map(({ stateId, name }) => ({ stateId, name }));
  return {
    available: options.length > 0,
    confederationName: choice.confederationName,
    currentStateIds: await findPlayerStateIds(simulationId, playerId),
    options,
    expiresTurn: Number(choice.expiresTurn)
  };
}

// stateId === null: igrač ostaje u državi koju sada vodi i izbor se zatvara. Kao preuzimanje republike (REQ-SW-612)
// radi bez spoljne transakcije, jer bootstrapAiState pokreće vladu i generale ostavljene države.
async function chooseDissolutionState(simulationId, playerId, stateId) {
  return runExclusive(async () => {
    const status = await resolveDissolutionChoice(simulationId, playerId);
    if (!status.confederationName) throw conflictError('Izbor republike poslije raspuštanja nije otvoren.', 'dissolution_choice_closed');
    if (stateId === null) {
      await saveDissolutionChoice(simulationId, playerId, null);
      return { stateId: status.currentStateIds[0] ?? null, dissolutionChoice: NO_CHOICE };
    }
    if (!status.options.some((option) => option.stateId === stateId)) {
      throw conflictError('Izabrana republika nije slobodna bivša članica konfederacije.', 'dissolution_choice_invalid');
    }
    const choice = await findDissolutionChoice(simulationId, playerId);
    for (const currentId of status.currentStateIds.filter((id) => choice.memberIds.includes(id))) {
      await run('UPDATE simulation_states SET player_id = NULL WHERE simulation_id = ? AND id = ?;', [simulationId, currentId]);
      await bootstrapAiState(simulationId, currentId, { createArmy: false });
    }
    await seatPlayer(simulationId, playerId, stateId);
    await saveDissolutionChoice(simulationId, playerId, null);
    return { stateId, dissolutionChoice: NO_CHOICE };
  });
}

export { DISSOLUTION_CHOICE_TURNS, chooseDissolutionState, offerDissolutionChoice, resolveDissolutionChoice };
