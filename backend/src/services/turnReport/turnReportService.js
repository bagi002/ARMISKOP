import { all } from '../../config/database.js';
import { loadConfederationMembers } from '../../repositories/confederationMembershipRepository.js';
import { findChronicleEdition } from '../../repositories/simulationChronicleRepository.js';
import { listPlayerTurnReports } from '../../repositories/turnReport/turnReportRepository.js';
import { editionStories } from '../chronicle/chronicleEditionFilters.js';
import { buildHomeMatcher } from '../chronicle/homeStoryMatcher.js';

const HOME_LIMIT = 5;
// Rat i mir mojih država uvijek stoje prije ostalih domaćih vijesti (REQ-SW-1423).
const WAR_AND_PEACE = new Set(['war_start', 'war_joined', 'war_exit', 'war_end', 'peace', 'ceasefire', 'ceasefire_end', 'independence_vote', 'uprising']);

const presentStory = ({ key, category, title, body }) => ({ key, category, title, body });

// Konfederaciji pripadaju i vijesti njenih članica, i kada ih ne vodi igrač.
async function loadStateScopes(simulationId, stateIds) {
  const members = await loadConfederationMembers(simulationId);
  return stateIds.map((id) => ({ id, scope: [id, ...(members.get(id) ?? [])] }));
}

async function splitStories(simulationId, turnNumber, stateIds) {
  const edition = await findChronicleEdition(simulationId, turnNumber);
  if (!edition) return null;
  const scopes = [];
  for (const { id, scope } of await loadStateScopes(simulationId, stateIds)) scopes.push({ id, isMine: await buildHomeMatcher(scope) });
  const stories = editionStories(edition);
  const home = stories
    .map((story) => ({ story, stateIds: scopes.filter(({ isMine }) => (story.links ?? []).some(isMine)).map(({ id }) => id) }))
    .filter((entry) => entry.stateIds.length)
    .sort((left, right) => Number(WAR_AND_PEACE.has(right.story.type)) - Number(WAR_AND_PEACE.has(left.story.type)));
  const homeKeys = new Set(home.map(({ story }) => story.key));
  const world = stories.find((story) => !homeKeys.has(story.key));
  return {
    turnNumber, homeTotal: home.length,
    home: limitHome(home, stateIds).map((entry) => ({ ...presentStory(entry.story), links: entry.story.links, stateIds: entry.stateIds })),
    world: world ? presentStory(world) : null
  };
}

// Svaka država zadržava svojih prvih pet vijesti, da njena kartica ne ostane prazna zbog druge države.
function limitHome(home, stateIds) {
  const kept = new Set(stateIds.flatMap((id) => home.filter((entry) => entry.stateIds.includes(id)).slice(0, HOME_LIMIT)));
  return home.filter((entry) => kept.has(entry));
}

// Posljednji izvještaj igrača (REQ-SW-1382, REQ-SW-1383); null dok nijedan potez nije obračunat.
async function getTurnReport(simulationId, playerId) {
  const rows = await listPlayerTurnReports(simulationId, playerId);
  if (!rows.length) return null;
  const { turnNumber } = rows[0];
  const [simulation] = await all('SELECT turn_number, current_year, current_month FROM simulations WHERE id = ?;', [simulationId]);
  const isCurrent = Number(simulation.turn_number) === turnNumber;
  return {
    turnNumber, isCurrent, year: isCurrent ? Number(simulation.current_year) : null, month: isCurrent ? Number(simulation.current_month) : null,
    states: rows.map((row) => ({ id: row.stateId, ...row.content })),
    chronicle: await splitStories(simulationId, turnNumber, rows.map((row) => row.stateId))
  };
}

export { getTurnReport };
