import { mergeSameTasks, sortTasks } from '../../../../shared/turnTasks/turnTaskPolicy.js';
import { findTurnNumber } from '../../repositories/diplomacy/relationRepository.js';
import { listSimulationPlayers } from '../../repositories/simulationPlayerRepository.js';
import { decisionTasks, negotiationTasks, offerTasks, peaceTasks, proposalTasks, unVoteTasks } from './answerTaskSources.js';
import { factoryKeepTasks } from './factoryKeepTasks.js';
import { investmentTasks } from './investmentTasks.js';
import { engineerTasks, governmentTasks, potTasks, shortageTasks, unemploymentTasks } from './stateTaskSources.js';

// Jedan spisak "Za ovaj potez" (REQ-SW-1401): isti koriste Srediste, broj na Depesama i izvjestaj poteza.
// Izvor koji ne uspije ne obara ostale; njegov naziv ide u failedSources, pa prikaz ne tvrdi da nista ne ceka.
const SOURCES = Object.freeze([
  { label: 'ponude nabavke', build: negotiationTasks },
  { label: 'odluke', build: decisionTasks },
  { label: 'diplomatske ponude', build: offerTasks },
  { label: 'pregovori o miru', build: peaceTasks },
  { label: 'predlozi igrača', build: proposalTasks },
  { label: 'glasanja u UN-u', build: unVoteTasks },
  { label: 'vlada', build: governmentTasks },
  { label: 'manjak opreme', build: shortageTasks },
  { label: 'kase', build: potTasks },
  { label: 'čuvanje fabrika', build: factoryKeepTasks },
  { label: 'ulaganja', build: investmentTasks },
  { label: 'zaposlenost', build: unemploymentTasks },
  { label: 'inženjeri', build: engineerTasks }
]);

// states su samo drzave ovog igraca; konfederacija nema svoje gradove ni inzenjere, pa te stavke daju njene clanice.
async function buildTurnTasks(simulationId, { playerId, states, decisions, incomingMail, proposals }, sources = SOURCES) {
  const [turnNumber, players] = await Promise.all([findTurnNumber(simulationId), listSimulationPlayers(simulationId)]);
  const context = {
    simulationId, playerId, states, stateIds: states.map((state) => state.id), decisions, incomingMail, proposals, turnNumber,
    players: new Map(players.map((player) => [Number(player.id), player.name]))
  };
  const failedSources = [];
  const items = await Promise.all(sources.map(async ({ label, build }) => {
    try {
      return await build(context);
    } catch (error) {
      console.error(`Spisak "Za ovaj potez": izvor "${label}" nije učitan.`, error);
      failedSources.push(label);
      return [];
    }
  }));
  const names = new Map(states.map((state) => [state.id, state.name]));
  return {
    turnNumber, failedSources,
    items: sortTasks(mergeSameTasks(items.flat())).map((item) => ({ ...item, stateName: names.get(item.stateId) ?? null }))
  };
}

export { SOURCES, buildTurnTasks };
