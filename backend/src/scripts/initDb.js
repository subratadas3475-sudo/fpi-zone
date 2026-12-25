import { connectToDatabase, disconnectFromDatabase } from '../config/db.js';
import { initializeDatabaseSchema } from '../db/initSchema.js';

async function main() {
  try {
    const { db } = await connectToDatabase();
    const summary = await initializeDatabaseSchema(db);

    console.log('\n[Schema] Database schema & indexes initialized:\n');
    console.table(summary);
  } catch (error) {
    console.error(`[Schema] Initialization failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await disconnectFromDatabase();
  }
}

main();
