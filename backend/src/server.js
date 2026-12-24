import app from './app.js';
import { initializeDatabase } from './config/database.js';
import { releaseStuckContractFunds } from './services/companies/contractFundsService.js';
import { runArmyPersonnelMigration } from './services/armyPersonnelMigrationService.js';
import { runContactBattleMigration } from './services/contactBattleMigrationService.js';

const PORT = process.env.PORT ?? 3001;

async function bootstrapServer() {
  await initializeDatabase();
  const reform = await runArmyPersonnelMigration();
  if (reform) console.log(`Prelaz na ljudstvo: ${reform.armies} vojski, obrisano ${reform.removedGroups} grupa, zatvoreno ${reform.closedBattles} bitaka.`);
  const contact = await runContactBattleMigration();
  if (contact?.closedBattles) console.log(`Prelaz na bitke susreta: zatvoreno ${contact.closedBattles} bitaka starog modela.`);
  const released = await releaseStuckContractFunds();
  if (released > 0) console.log(`Uplate kupaca prenesene firmama za ${released} ugovora.`);

  app.listen(PORT, () => {
    console.log(`ARMISKOP backend listening on port ${PORT}`);
  });
}

bootstrapServer().catch((error) => {
  console.error('Server bootstrap failed:', error);
  process.exit(1);
});
