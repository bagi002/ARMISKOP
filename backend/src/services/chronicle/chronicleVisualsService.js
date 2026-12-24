import { packRanges, packValues } from '../../../../shared/chronicle/cellRuns.js';
import { loadHiddenExileIds } from '../../repositories/exile/exileVisibilityRepository.js';
import { listCityCells, listEditionHistory, listEditionHolders, listWarStates } from '../../repositories/simulationChronicleVisualsRepository.js';
import { findSimulationMapForEconomy } from '../../repositories/simulationMapRepository.js';
import { buildSectionCharts, buildStoryCharts } from './chronicleCharts.js';

// Slike iz same igre uz izdanje (REQ-SW-1381): karta granica na dan izdanja i grafikoni. Crta ih klijent.
const HISTORY_LIMIT = 12;

// Karta u snimku izdanja; geografija (kopno) se ne ponavlja, jer se u partiji ne mijenja.
function buildMapSnapshot(map) {
  return map ? { cols: map.cols, rows: map.rows, holders: packValues(map.holders.map(Number)) } : null;
}

function linkedCityIds(stories) {
  return [...new Set(stories
    .filter((story) => ['war', 'politics', 'un'].includes(story.category))
    .flatMap((story) => story.links.filter((link) => link.kind === 'city').map((link) => Number(link.id))))];
}

function linkedWarIds(stories) {
  return [...new Set(stories.flatMap((story) => story.links.filter((link) => link.kind === 'war').map((link) => Number(link.id))))];
}

// Članstvo na dan izdanja (REQ-SW-1426): zato i stari broj poslije raspada pokazuje tadašnju konfederaciju. Konfederacija koja je
// raspuštena baš u ovom izdanju ostaje u `former`, da vijest o raspadu istakne njenu teritoriju. Bez podatka nema polja.
function describeConfederations(confederations, previous, holders) {
  if (!confederations) return {};
  const onMap = (source, isKept) => Object.fromEntries(Object.entries(source ?? {})
    .map(([id, members]) => [id, members.map(Number).filter((member) => holders.has(member))])
    .filter(([id, members]) => members.length && isKept(id)));
  return { confederations: onMap(confederations, () => true), former: onMap(previous, (id) => !confederations[id]) };
}

async function buildEditionMap(simulationId, turnNumber, stories, stateNames) {
  const { current, previous, confederations, previousConfederations } = await listEditionHolders(simulationId, turnNumber);
  if (!current?.holders?.length) return null;
  const map = await findSimulationMapForEconomy(simulationId);
  if (!map || map.cols !== current.cols || map.rows !== current.rows) return null;
  const holders = new Set(current.holders.filter((value, index) => index % 2 === 1));
  const unions = describeConfederations(confederations, previousConfederations, holders);
  const isNamed = (id) => holders.has(Number(id)) || unions.confederations?.[id] || unions.former?.[id];
  return {
    cols: map.cols,
    rows: map.rows,
    cellKm2: Number(map.cellKm2) || 0,
    land: packRanges(map.landCells.map(Number)),
    holders: current.holders,
    previous: previous?.holders ?? null,
    states: Object.fromEntries(Object.entries(stateNames ?? {}).filter(([id]) => isNamed(id))),
    ...unions,
    cities: await listCityCells(simulationId, linkedCityIds(stories)),
    wars: await listWarStates(simulationId, linkedWarIds(stories), turnNumber)
  };
}

// Slike su dodatak: ako se ne mogu izračunati, izdanje se i dalje čita.
async function buildEditionVisuals(simulationId, edition, stories) {
  try {
    const history = await listEditionHistory(simulationId, edition.turnNumber, HISTORY_LIMIT);
    const hiddenIds = await loadHiddenExileIds(simulationId, null);
    return {
      map: await buildEditionMap(simulationId, edition.turnNumber, stories, edition.snapshot?.stateNames),
      storyCharts: buildStoryCharts(stories, history, hiddenIds),
      sectionCharts: buildSectionCharts(history, hiddenIds)
    };
  } catch (error) {
    console.error(`[ARMISKOP] Slike uz Hroniku nisu izračunate (simulacija ${simulationId}):`, error);
    return { map: null, storyCharts: {}, sectionCharts: {} };
  }
}

export { buildEditionVisuals, buildMapSnapshot };
