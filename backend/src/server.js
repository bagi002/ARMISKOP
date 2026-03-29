import app from './app.js';
import { initializeDatabase } from './config/database.js';

const PORT = process.env.PORT ?? 3001;

async function bootstrapServer() {
  await initializeDatabase();

  app.listen(PORT, () => {
    console.log(`ARMISKOP backend listening on port ${PORT}`);
  });
}

bootstrapServer().catch((error) => {
  console.error('Server bootstrap failed:', error);
  process.exit(1);
});
