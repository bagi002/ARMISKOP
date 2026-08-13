import { run } from '../config/database.js';
import { STACK_MERGE_DECIMAL_PLACES } from '../models/armyWeaponStackMergeModel.js';

const ARMY_STACK_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR = 0.95;
const ARMY_STACK_AGE_10_TO_20_TURN_DEGRADATION_FACTOR = 0.9;
const ARMY_STACK_AGE_OVER_20_TURN_DEGRADATION_FACTOR = 0.75;
const MARKET_WEAPON_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR = 0.975;
const MARKET_WEAPON_AGE_10_TO_20_TURN_DEGRADATION_FACTOR = 0.95;
const MARKET_WEAPON_AGE_OVER_20_TURN_DEGRADATION_FACTOR = 0.9;

async function applyArmyStackTurnDegradation(simulationId, referenceYear) {
  await run(
    `
      UPDATE simulation_army_weapon_stacks
      SET
        attack = ROUND(attack * (
          CASE
            WHEN purchase_year IS NULL THEN ?
            WHEN (? - purchase_year) > 20 THEN ?
            WHEN (? - purchase_year) > 10 THEN ?
            ELSE ?
          END
        ), ${STACK_MERGE_DECIMAL_PLACES}),
        defense = ROUND(defense * (
          CASE
            WHEN purchase_year IS NULL THEN ?
            WHEN (? - purchase_year) > 20 THEN ?
            WHEN (? - purchase_year) > 10 THEN ?
            ELSE ?
          END
        ), ${STACK_MERGE_DECIMAL_PLACES}),
        health = ROUND(health * (
          CASE
            WHEN purchase_year IS NULL THEN ?
            WHEN (? - purchase_year) > 20 THEN ?
            WHEN (? - purchase_year) > 10 THEN ?
            ELSE ?
          END
        ), ${STACK_MERGE_DECIMAL_PLACES})
      WHERE simulation_id = ?;
    `,
    [
      ARMY_STACK_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR,
      referenceYear,
      ARMY_STACK_AGE_OVER_20_TURN_DEGRADATION_FACTOR,
      referenceYear,
      ARMY_STACK_AGE_10_TO_20_TURN_DEGRADATION_FACTOR,
      ARMY_STACK_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR,
      ARMY_STACK_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR,
      referenceYear,
      ARMY_STACK_AGE_OVER_20_TURN_DEGRADATION_FACTOR,
      referenceYear,
      ARMY_STACK_AGE_10_TO_20_TURN_DEGRADATION_FACTOR,
      ARMY_STACK_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR,
      ARMY_STACK_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR,
      referenceYear,
      ARMY_STACK_AGE_OVER_20_TURN_DEGRADATION_FACTOR,
      referenceYear,
      ARMY_STACK_AGE_10_TO_20_TURN_DEGRADATION_FACTOR,
      ARMY_STACK_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR,
      simulationId
    ]
  );
}

async function applyMarketTurnDegradation(simulationId, referenceYear) {
  await run(
    `
      UPDATE simulation_market_weapons
      SET
        attack = attack * (
          CASE
            WHEN listed_year IS NULL THEN ?
            WHEN (? - listed_year) > 20 THEN ?
            WHEN (? - listed_year) > 10 THEN ?
            ELSE ?
          END
        ),
        defense = defense * (
          CASE
            WHEN listed_year IS NULL THEN ?
            WHEN (? - listed_year) > 20 THEN ?
            WHEN (? - listed_year) > 10 THEN ?
            ELSE ?
          END
        ),
        health = health * (
          CASE
            WHEN listed_year IS NULL THEN ?
            WHEN (? - listed_year) > 20 THEN ?
            WHEN (? - listed_year) > 10 THEN ?
            ELSE ?
          END
        ),
        price = price * (
          CASE
            WHEN listed_year IS NULL THEN ?
            WHEN (? - listed_year) > 20 THEN ?
            WHEN (? - listed_year) > 10 THEN ?
            ELSE ?
          END
        )
      WHERE simulation_id = ? AND is_withdrawn = 0;
    `,
    [
      MARKET_WEAPON_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR,
      referenceYear,
      MARKET_WEAPON_AGE_OVER_20_TURN_DEGRADATION_FACTOR,
      referenceYear,
      MARKET_WEAPON_AGE_10_TO_20_TURN_DEGRADATION_FACTOR,
      MARKET_WEAPON_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR,
      MARKET_WEAPON_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR,
      referenceYear,
      MARKET_WEAPON_AGE_OVER_20_TURN_DEGRADATION_FACTOR,
      referenceYear,
      MARKET_WEAPON_AGE_10_TO_20_TURN_DEGRADATION_FACTOR,
      MARKET_WEAPON_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR,
      MARKET_WEAPON_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR,
      referenceYear,
      MARKET_WEAPON_AGE_OVER_20_TURN_DEGRADATION_FACTOR,
      referenceYear,
      MARKET_WEAPON_AGE_10_TO_20_TURN_DEGRADATION_FACTOR,
      MARKET_WEAPON_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR,
      MARKET_WEAPON_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR,
      referenceYear,
      MARKET_WEAPON_AGE_OVER_20_TURN_DEGRADATION_FACTOR,
      referenceYear,
      MARKET_WEAPON_AGE_10_TO_20_TURN_DEGRADATION_FACTOR,
      MARKET_WEAPON_AGE_UP_TO_10_TURN_DEGRADATION_FACTOR,
      simulationId
    ]
  );
}

async function applyTurnDegradationMutations(simulationId, referenceYear) {
  await applyArmyStackTurnDegradation(simulationId, referenceYear);
  await applyMarketTurnDegradation(simulationId, referenceYear);
}

export { applyTurnDegradationMutations };
