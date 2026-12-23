import { all } from '../../config/database.js';
import { findChronicleEdition } from '../../repositories/simulationChronicleRepository.js';
import { listPlayerTurnReports } from '../../repositories/turnReport/turnReportRepository.js';
import { editionStories } from '../chronicle/chronicleEditionFilters.js';

const HOME_LIMIT = 5;

const presentStory = ({ key, category, title, body }) => ({ key, category, title, body });

async function listIds(sql, params) {
  return new Set((await all(sql, params)).map((row) => Number(row.id)));
}

// Domaća vijest pominje moju državu, njen grad ili vojsku, ili rat u kom učestvuje.
async function buildHomeMatcher(stateIds) {
  const marks = stateIds.map(() => '?').join(', ');
  const states = new Set(stateIds);
  const wars = await listIds(`SELECT DISTINCT war_id AS id FROM simulation_war_participants WHERE state_id IN (${marks});`, stateIds);
  const mine = {
    state: states, engineers: states, war: wars,
    city: await listIds(`SELECT id FROM simulation_cities WHERE state_id IN (${marks});`, stateIds),
    army: await listIds(`SELECT id FROM simulation_armies WHERE state_id IN (${marks});`, stateIds)
  };
  return (link) => (link.kind === 'battle' ? wars.has(Number(link.warId)) : Boolean(mine[link.kind]?.has(Number(link.id))));
}

async function splitStories(simulationId, turnNumber, stateIds) {
  const edition = await findChronicleEdition(simulationId, turnNumber);
  if (!edition) return null;
  const isMine = await buildHomeMatcher(stateIds);
  const isHome = (story) => (story.links ?? []).some(isMine);
  const stories = editionStories(edition);
  const home = stories.filter(isHome);
  const world = stories.find((story) => !isHome(story));
  return {
    turnNumber, homeTotal: home.length,
    home: home.slice(0, HOME_LIMIT).map((story) => ({
      ...presentStory(story), stateIds: story.links.filter((link) => link.kind === 'state' && stateIds.includes(Number(link.id))).map((link) => Number(link.id))
    })),
    world: world ? presentStory(world) : null
  };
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
