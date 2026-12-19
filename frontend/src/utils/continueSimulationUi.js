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
  const playable = simulations.filter((entry) => entry && canContinueSimulation(entry.mode));
  return playable.find((entry) => Number(entry.id) === Number(lastSimulationId)) ?? playable[0] ?? null;
}

// Stanje glavnog menija iz iste liste (REQ-SW-959): partija za "Nastavi", broj pauziranih GM partija i ukupno.
function summarizeContinueState(simulations, lastSimulationId) {
  const list = Array.isArray(simulations) ? simulations : [];
  return {
    simulation: pickContinueSimulation(list, lastSimulationId),
    pausedCount: list.filter((entry) => entry && !canContinueSimulation(entry.mode)).length,
    totalCount: list.length
  };
}

// 1 država, 2-4 države, 5+ država (11-14 uvijek država).
function formatStateCount(count) {
  const lastTwo = count % 100;
  const last = count % 10;
  const isFew = last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14);
  return `${count} ${isFew ? 'države' : 'država'}`;
}

function formatContinueSummary(simulation) {
  const date = `${resolveCurrentMonthName(simulation.currentMonth)} ${resolveCurrentYear(simulation)}`;
  const turn = `Potez ${Number(simulation.turnNumber) || 0}`;
  const states = formatStateCount(Number(simulation.stateCount) || 0);
  return [turn, date, states].join(' · ');
}

export { formatContinueSummary, pickContinueSimulation, readLastSimulationId, rememberLastSimulation, summarizeContinueState };
