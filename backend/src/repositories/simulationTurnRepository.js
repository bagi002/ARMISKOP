import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import { withdrawObsoleteMarketWeapons } from './simulationMarketRepository.js';
import {
  applyTurnDegradationMutations,
  applyTurnStateBudgetMutations,
  NEXT_TURN_MONTH_INCREMENT
} from './simulationTurnMutationsRepository.js';
import { applyYearlyAgingDegradationMutations } from './simulationTurnAgingMutationsRepository.js';

function normalizeYear(value, fallbackValue) {
  const parsedYear = Number(value);

  if (Number.isInteger(parsedYear)) {
    return parsedYear;
  }

  return Number(fallbackValue);
}

function normalizeMonth(value) {
  const parsedMonth = Number(value);

  if (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12) {
    return 1;
  }

  return parsedMonth;
}

function resolveNextDate(currentYear, currentMonth) {
  const absoluteMonth = currentYear * 12 + (currentMonth - 1) + NEXT_TURN_MONTH_INCREMENT;
  const nextYear = Math.floor(absoluteMonth / 12);
  const nextMonth = (absoluteMonth % 12) + 1;

  return {
    nextYear,
    nextMonth
  };
}

async function findSimulationTimelineRow(simulationId) {
  const [simulationRow] = await all(
    `
      SELECT id, start_year, current_year, current_month
      FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  return simulationRow ?? null;
}

async function updateSimulationTimeline(simulationId, nextYear, nextMonth) {
  await run(
    `
      UPDATE simulations
      SET current_year = ?, current_month = ?
      WHERE id = ?;
    `,
    [nextYear, nextMonth, simulationId]
  );
}

async function executeSimulationNextTurn(simulationId) {
  await run('BEGIN TRANSACTION;');

  try {
    const simulationRow = await findSimulationTimelineRow(simulationId);

    if (!simulationRow) {
      throw new Error('Simulacija nije pronadjena.');
    }

    const currentYear = normalizeYear(simulationRow.current_year, simulationRow.start_year);
    const currentMonth = normalizeMonth(simulationRow.current_month);
    const { nextYear, nextMonth } = resolveNextDate(currentYear, currentMonth);
    const yearChanged = nextYear > currentYear;

    await applyTurnStateBudgetMutations(simulationId);
    await applyTurnDegradationMutations(simulationId);

    if (yearChanged) {
      await applyYearlyAgingDegradationMutations(simulationId, nextYear);
    }

    await withdrawObsoleteMarketWeapons(simulationId, nextYear, nextMonth);
    await updateSimulationTimeline(simulationId, nextYear, nextMonth);

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { executeSimulationNextTurn };
