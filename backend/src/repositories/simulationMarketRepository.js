import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import { rememberManualMarketWeapon } from './simulationMarketBotLearningRepository.js';

const MARKET_AUTO_WITHDRAW_THRESHOLD = 1;

function normalizeMonth(value) {
  const monthValue = Number(value);

  if (!Number.isInteger(monthValue) || monthValue < 1 || monthValue > 12) {
    return 1;
  }

  return monthValue;
}

async function ensureSimulationExists(simulationId) {
  const [simulationRow] = await all(
    `
      SELECT id, start_year, current_year, current_month
      FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  if (!simulationRow) {
    throw new Error('Simulacija nije pronadjena.');
  }

  return simulationRow;
}

async function createSimulationMarketWeapon(simulationId, payload) {
  const simulationRow = await ensureSimulationExists(simulationId);
  const listedYear = Number(simulationRow.current_year ?? simulationRow.start_year);
  const listedMonth = normalizeMonth(simulationRow.current_month);
  await run('BEGIN TRANSACTION;');

  try {
    const insertResult = await run(
      `
        INSERT INTO simulation_market_weapons (
          simulation_id,
          name,
          category,
          attack,
          defense,
          health,
          price,
          listed_year,
          listed_month,
          sold_copies
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
      `,
      [
        simulationId,
        payload.name,
        payload.category,
        payload.attack,
        payload.defense,
        payload.health,
        resolveWeaponPrice(payload),
        listedYear,
        listedMonth,
        payload.soldCopies
      ]
    );

    await rememberManualMarketWeapon(
      simulationId,
      Number(insertResult.lastID),
      payload,
      listedYear,
      listedMonth
    );

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

async function findMarketWeaponInSimulation(simulationId, marketWeaponId) {
  const [marketWeaponRow] = await all(
    `
      SELECT id, simulation_id, is_withdrawn
      FROM simulation_market_weapons
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, marketWeaponId]
  );

  return marketWeaponRow ?? null;
}

async function withdrawSimulationMarketWeapon(simulationId, marketWeaponId, reason = 'manual') {
  const simulationRow = await ensureSimulationExists(simulationId);
  const withdrawalYear = Number(simulationRow.current_year ?? simulationRow.start_year);
  const withdrawalMonth = normalizeMonth(simulationRow.current_month);

  const updateResult = await run(
    `
      UPDATE simulation_market_weapons
      SET
        is_withdrawn = 1,
        withdrawn_year = ?,
        withdrawn_month = ?,
        withdrawal_reason = ?
      WHERE simulation_id = ? AND id = ? AND is_withdrawn = 0;
    `,
    [withdrawalYear, withdrawalMonth, reason, simulationId, marketWeaponId]
  );

  if (Number(updateResult.changes ?? 0) !== 1) {
    const marketWeaponRow = await findMarketWeaponInSimulation(simulationId, marketWeaponId);

    if (!marketWeaponRow) {
      throw new Error('Naoruzanje na marketu nije pronadjeno u ovoj simulaciji.');
    }

    if (Number(marketWeaponRow.is_withdrawn ?? 0) === 1) {
      throw new Error('Naoruzanje je vec povuceno iz prodaje.');
    }
  }

  return findSimulationById(simulationId);
}

async function withdrawObsoleteMarketWeapons(simulationId, withdrawalYear, withdrawalMonth) {
  const normalizedMonth = normalizeMonth(withdrawalMonth);

  await run(
    `
      UPDATE simulation_market_weapons
      SET
        is_withdrawn = 1,
        withdrawn_year = COALESCE(withdrawn_year, ?),
        withdrawn_month = COALESCE(withdrawn_month, ?),
        withdrawal_reason = COALESCE(withdrawal_reason, 'automatic')
      WHERE simulation_id = ?
        AND is_withdrawn = 0
        AND (
          attack < ?
          OR defense < ?
          OR health < ?
          OR price < ?
        );
    `,
    [
      withdrawalYear,
      normalizedMonth,
      simulationId,
      MARKET_AUTO_WITHDRAW_THRESHOLD,
      MARKET_AUTO_WITHDRAW_THRESHOLD,
      MARKET_AUTO_WITHDRAW_THRESHOLD,
      MARKET_AUTO_WITHDRAW_THRESHOLD
    ]
  );
}

export { createSimulationMarketWeapon, withdrawObsoleteMarketWeapons, withdrawSimulationMarketWeapon };
