import { buildChronicleEdition } from '../../chronicle/chronicleEditionPolicy.js';
import { neutralizeExileMilitaryEvents } from '../../chronicle/chronicleExileNews.js';
import { STREAK_LOOKBACK, applyEventStreaks } from '../../chronicle/chronicleStreaks.js';
import { applyWartimeBonus } from '../../chronicle/chronicleWartimeBonus.js';
import {
  findChronicleEdition,
  findPreviousChronicleSnapshot,
  insertChronicleEdition,
  insertChronicleEvents,
  listChronicleEditions,
  listChronicleEventHistory,
  listChronicleEvents
} from '../../repositories/simulationChronicleRepository.js';
import { listEducationChronicleEvents } from '../../repositories/simulationChronicleEducationEventsRepository.js';
import { listPoliticsChronicleEvents } from '../../repositories/simulationChroniclePoliticsEventsRepository.js';
import { listWarChronicleEvents } from '../../repositories/simulationChronicleWarEventsRepository.js';
import { findSimulationTurn } from '../../repositories/simulationStatisticsRepository.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { notFoundError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { buildChronicleSnapshot } from './chronicleSnapshotService.js';
import { deriveChronicleHistory } from './chronicleSnapshotExtras.js';
import { collectChronicleChangeEvents } from './chronicleChangeEvents.js';
import { editionStories, filterChronicleEditions, presentChronicleEdition } from './chronicleEditionFilters.js';
import { buildEditionSubjects } from './chronicleSubjectsService.js';
import { buildEditionVisuals } from './chronicleVisualsService.js';

async function loadTurnOrThrow(simulationIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const turn = await findSimulationTurn(simulationId);
  if (!turn) throw notFoundError('Simulacija nije pronađena.', 'simulation_not_found');
  return { simulationId, turn };
}

// Izdanje tekuceg poteza; vec postojece izdanje se ne prepisuje (REQ-SW-240).
async function generateChronicleEdition(simulationId) {
  const turn = await findSimulationTurn(simulationId);
  if (!turn) return null;
  const existing = await findChronicleEdition(simulationId, turn.turnNumber);
  if (existing) return existing;

  const previousSnapshot = await findPreviousChronicleSnapshot(simulationId, turn.turnNumber);
  const snapshot = deriveChronicleHistory(await buildChronicleSnapshot(simulationId, turn.turnNumber), previousSnapshot);
  const sourceEvents = [
    ...(await listWarChronicleEvents(simulationId, turn.turnNumber)),
    ...(await listPoliticsChronicleEvents(simulationId, turn)),
    ...(await listEducationChronicleEvents(simulationId, turn.turnNumber))
  ];
  const changeEvents = await collectChronicleChangeEvents(simulationId, turn.turnNumber, previousSnapshot, snapshot);
  const history = await listChronicleEventHistory(simulationId, turn.turnNumber - STREAK_LOOKBACK, turn.turnNumber - 1);
  const publicEvents = neutralizeExileMilitaryEvents([...sourceEvents, ...changeEvents], snapshot, turn.turnNumber);
  const streakEvents = applyEventStreaks(publicEvents, history, turn.turnNumber);
  await insertChronicleEvents(simulationId, turn.turnNumber, applyWartimeBonus(streakEvents, snapshot?.world?.activeWars));

  const edition = buildChronicleEdition({
    simulationId,
    turn,
    events: await listChronicleEvents(simulationId, turn.turnNumber),
    previousSnapshot,
    snapshot
  });
  await insertChronicleEdition(simulationId, edition, snapshot);
  return findChronicleEdition(simulationId, turn.turnNumber);
}

// Citanje dopunjuje izdanje koje nedostaje; upis ceka zakljucavanje da se ne bi preplitao sa transakcijom poteza.
async function ensureCurrentEdition(simulationId, turnNumber) {
  return (await findChronicleEdition(simulationId, turnNumber))
    ?? runExclusive(() => generateChronicleEdition(simulationId));
}

// Slike i stanje predmeta (REQ-SW-1381, REQ-SW-1455) računaju se pri čitanju i ne mijenjaju zapis izdanja.
async function presentForReader(simulationId, edition, currentTurn) {
  if (!edition) return null;
  const stories = editionStories(edition);
  return {
    ...presentChronicleEdition(edition),
    visuals: await buildEditionVisuals(simulationId, edition, stories),
    subjects: await buildEditionSubjects(simulationId, edition, stories, currentTurn)
  };
}

async function getLatestChronicleEdition(simulationIdValue) {
  const { simulationId, turn } = await loadTurnOrThrow(simulationIdValue);
  return presentForReader(simulationId, await ensureCurrentEdition(simulationId, turn.turnNumber), turn.turnNumber);
}

async function getChronicleEdition(simulationIdValue, turnValue) {
  const { simulationId, turn } = await loadTurnOrThrow(simulationIdValue);
  const turnNumber = Number(turnValue);
  if (!Number.isInteger(turnNumber) || turnNumber < 0) {
    throw notFoundError('Izdanje hronike nije pronađeno.', 'chronicle_edition_not_found');
  }
  const edition = turnNumber === turn.turnNumber
    ? await ensureCurrentEdition(simulationId, turnNumber)
    : await findChronicleEdition(simulationId, turnNumber);
  if (!edition) throw notFoundError('Izdanje hronike nije pronađeno.', 'chronicle_edition_not_found');
  return presentForReader(simulationId, edition, turn.turnNumber);
}

async function listChronicleEditionRecords(simulationIdValue, query = {}) {
  const { simulationId, turn } = await loadTurnOrThrow(simulationIdValue);
  await ensureCurrentEdition(simulationId, turn.turnNumber);
  return { editions: filterChronicleEditions(await listChronicleEditions(simulationId), query) };
}

export { generateChronicleEdition, getChronicleEdition, getLatestChronicleEdition, listChronicleEditionRecords };
