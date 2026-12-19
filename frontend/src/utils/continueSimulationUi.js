import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';
import { resolveCurrentMonthName, resolveCurrentYear } from './simulationDate.js';

// Posljednja otvorena partija za karticu "Nastavi" na pocetnoj stranici (REQ-SW-569).
const LAST_SIMULATION_KEY = 'armiskop:last-simulation-id';

function readLastSimulationId() {
  try {
    const value = Number(globalThis.localStorage?.getItem(LAST_SIMULATION_KEY));
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function canContinueSimulation(mode) {
  return resolveModeCapabilities(mode).navProfile === 'play';
}

function rememberLastSimulation(simulationId, mode) {
  if (!canContinueSimulation(mode)) return;
  const value = Number(simulationId);
  if (!Number.isInteger(value) || value <= 0) return;
  try {
    globalThis.localStorage?.setItem(LAST_SIMULATION_KEY, String(value));
  } catch {
    // Bez skladista kartica pada na najnoviju partiju.
  }
}

// Zapamcena partija ako jos postoji, inace najnovija sa liste (lista stize od najnovije).
function pickContinueSimulation(simulations, lastSimulationId) {
  if (!Array.isArray(simulations)) return null;
  const playable = simulations.filter((entry) => canContinueSimulation(entry.mode));
  return playable.find((entry) => Number(entry.id) === Number(lastSimulationId)) ?? playable[0] ?? null;
}

// 1 drzava, 2-4 drzave, 5+ drzava (11-14 uvijek drzava).
function formatStateCount(count) {
  const lastTwo = count % 100;
  const last = count % 10;
  const isFew = last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14);
  return `${count} ${isFew ? 'drzave' : 'drzava'}`;
}

function formatContinueSummary(simulation) {
  const date = `${resolveCurrentMonthName(simulation.currentMonth)} ${resolveCurrentYear(simulation)}`;
  const turn = `Potez ${Number(simulation.turnNumber) || 0}`;
  const states = formatStateCount(Number(simulation.stateCount) || 0);
  return [turn, date, states].join(' · ');
}

export { formatContinueSummary, pickContinueSimulation, readLastSimulationId, rememberLastSimulation };
