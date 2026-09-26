import { runWeaponHealthAndBattleResetMigration } from './weaponHealthMigration/runMigration.js';

if (!process.argv.includes('--apply')) {
  console.error('Migracija nije pokrenuta. Dodajte eksplicitni argument --apply.');
  process.exitCode = 2;
} else {
  try {
    const result = await runWeaponHealthAndBattleResetMigration();
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
