import { run } from '../config/database.js';

const ARMY_STACK_YEARLY_AGE_10_DEGRADATION_FACTOR = 0.9;
const ARMY_STACK_YEARLY_AGE_20_DEGRADATION_FACTOR = 0.75;
const MARKET_WEAPON_YEARLY_AGE_20_DEGRADATION_FACTOR = 0.9;
const MARKET_WEAPON_YEARLY_DEFAULT_DEGRADATION_FACTOR = 0.95;

async function applyArmyStackYearlyAgeDegradation(simulationId, nextYear) {
  await run(
    `
      UPDATE simulation_army_weapon_stacks
      SET
        attack = attack * (
          CASE
            WHEN purchase_year IS NULL THEN 1
            WHEN (? - purchase_year) > 20 THEN ?
            WHEN (? - purchase_year) > 10 THEN ?
            ELSE 1
          END
        ),
        defense = defense * (
          CASE
            WHEN purchase_year IS NULL THEN 1
            WHEN (? - purchase_year) > 20 THEN ?
            WHEN (? - purchase_year) > 10 THEN ?
            ELSE 1
          END
        ),
        health = health * (
          CASE
            WHEN purchase_year IS NULL THEN 1
            WHEN (? - purchase_year) > 20 THEN ?
            WHEN (? - purchase_year) > 10 THEN ?
            ELSE 1
          END
        )
      WHERE simulation_id = ?;
    `,
    [
      nextYear,
      ARMY_STACK_YEARLY_AGE_20_DEGRADATION_FACTOR,
      nextYear,
      ARMY_STACK_YEARLY_AGE_10_DEGRADATION_FACTOR,
      nextYear,
      ARMY_STACK_YEARLY_AGE_20_DEGRADATION_FACTOR,
      nextYear,
      ARMY_STACK_YEARLY_AGE_10_DEGRADATION_FACTOR,
      nextYear,
      ARMY_STACK_YEARLY_AGE_20_DEGRADATION_FACTOR,
      nextYear,
      ARMY_STACK_YEARLY_AGE_10_DEGRADATION_FACTOR,
      simulationId
    ]
  );
}

async function applyMarketWeaponYearlyAgeDegradation(simulationId, nextYear) {
  await run(
    `
      UPDATE simulation_market_weapons
      SET
        attack = attack * (
          CASE
            WHEN listed_year IS NULL THEN 1
            WHEN (? - listed_year) > 20 THEN ?
            ELSE ?
          END
        ),
        defense = defense * (
          CASE
            WHEN listed_year IS NULL THEN 1
            WHEN (? - listed_year) > 20 THEN ?
            ELSE ?
          END
        ),
        health = health * (
          CASE
            WHEN listed_year IS NULL THEN 1
            WHEN (? - listed_year) > 20 THEN ?
            ELSE ?
          END
        )
      WHERE simulation_id = ? AND is_withdrawn = 0;
    `,
    [
      nextYear,
      MARKET_WEAPON_YEARLY_AGE_20_DEGRADATION_FACTOR,
      MARKET_WEAPON_YEARLY_DEFAULT_DEGRADATION_FACTOR,
      nextYear,
      MARKET_WEAPON_YEARLY_AGE_20_DEGRADATION_FACTOR,
      MARKET_WEAPON_YEARLY_DEFAULT_DEGRADATION_FACTOR,
      nextYear,
      MARKET_WEAPON_YEARLY_AGE_20_DEGRADATION_FACTOR,
      MARKET_WEAPON_YEARLY_DEFAULT_DEGRADATION_FACTOR,
      simulationId
    ]
  );
}

async function applyYearlyAgingDegradationMutations(simulationId, nextYear) {
  await applyArmyStackYearlyAgeDegradation(simulationId, nextYear);
  await applyMarketWeaponYearlyAgeDegradation(simulationId, nextYear);
}

export { applyYearlyAgingDegradationMutations };
