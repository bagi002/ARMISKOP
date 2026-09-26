import { weaponPriceSql } from '../../models/weaponPricingPolicy.js';

const PRICED_WEAPON_TABLES = [
  'simulation_market_weapons',
  'simulation_army_weapon_stacks',
  'simulation_market_bot_learned_weapons'
];

// Trigeri se uvek prave iznova da nose tekucu formulu, a postojece cene se svode na nju.
async function ensureWeaponPricingSchema(run) {
  for (const table of PRICED_WEAPON_TABLES) {
    for (const [suffix, event] of [
      ['insert', 'INSERT'],
      ['update', 'UPDATE OF attack, defense, health, category, price']
    ]) {
      await run(`DROP TRIGGER IF EXISTS ${table}_derived_price_${suffix};`);
      await run(`CREATE TRIGGER ${table}_derived_price_${suffix}
        AFTER ${event} ON ${table}
        WHEN NEW.price IS NOT ${weaponPriceSql('NEW.')}
        BEGIN
          UPDATE ${table} SET price = ${weaponPriceSql('NEW.')} WHERE id = NEW.id;
        END;`);
    }
    await run(`UPDATE ${table} SET price = ${weaponPriceSql()} WHERE price IS NOT ${weaponPriceSql()};`);
  }
}

export { ensureWeaponPricingSchema, PRICED_WEAPON_TABLES };
