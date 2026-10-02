import app from './app.js';
import { initializeDatabase } from './config/database.js';
import { releaseStuckContractFunds } from './services/companies/contractFundsService.js';

const PORT = process.env.PORT ?? 3001;

async function bootstrapServer() {
  await initializeDatabase();
  const released = await releaseStuckContractFunds();
  if (released > 0) console.log(`Uplate kupaca prenete firmama za ${released} ugovora.`);

  app.listen(PORT, () => {
    console.log(`ARMISKOP backend listening on port ${PORT}`);
  });
}

bootstrapServer().catch((error) => {
  console.error('Server bootstrap failed:', error);
  process.exit(1);
});
