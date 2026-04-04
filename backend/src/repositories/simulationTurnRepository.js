import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';

const BUDGET_GAIN_PER_TERRITORY = 10;
const ARMY_STACK_DEGRADATION_FACTOR = 0.9;
const MARKET_WEAPON_DEGRADATION_FACTOR = 0.95;
const NEXT_TURN_MONTH_INCREMENT = 3;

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

    await run(
      `
        UPDATE simulation_states
        SET starting_budget = starting_budget + (? * territories)
        WHERE simulation_id = ?;
      `,
      [BUDGET_GAIN_PER_TERRITORY, simulationId]
    );

    await run(
      `
        UPDATE simulation_army_weapon_stacks
        SET
          attack = attack * ?,
          defense = defense * ?,
          health = health * ?
        WHERE simulation_id = ?;
      `,
      [ARMY_STACK_DEGRADATION_FACTOR, ARMY_STACK_DEGRADATION_FACTOR, ARMY_STACK_DEGRADATION_FACTOR, simulationId]
    );

    await run(
      `
        UPDATE simulation_market_weapons
        SET
          attack = attack * ?,
          defense = defense * ?,
          health = health * ?,
          price = price * ?
        WHERE simulation_id = ?;
      `,
      [
        MARKET_WEAPON_DEGRADATION_FACTOR,
        MARKET_WEAPON_DEGRADATION_FACTOR,
        MARKET_WEAPON_DEGRADATION_FACTOR,
        MARKET_WEAPON_DEGRADATION_FACTOR,
        simulationId
      ]
    );

    await run(
      `
        UPDATE simulations
        SET current_year = ?, current_month = ?
        WHERE id = ?;
      `,
      [nextYear, nextMonth, simulationId]
    );

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { executeSimulationNextTurn };
