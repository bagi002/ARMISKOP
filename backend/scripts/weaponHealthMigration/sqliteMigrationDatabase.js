import fs from 'node:fs/promises';
import path from 'node:path';
import sqlite3 from 'sqlite3';

function openMigrationDatabase(databasePath) {
  const database = new sqlite3.Database(databasePath);

  return {
    all(sql, params = []) {
      return new Promise((resolve, reject) => {
        database.all(sql, params, (error, rows) => error ? reject(error) : resolve(rows));
      });
    },
    backup(destinationPath) {
      return new Promise((resolve, reject) => {
        const backup = database.backup(destinationPath, (initializeError) => {
          if (initializeError) {
            reject(initializeError);
            return;
          }

          backup.step(-1, (stepError) => {
            backup.finish((finishError) => {
              const error = stepError ?? finishError;
              error ? reject(error) : resolve();
            });
          });
        });

        backup.retryErrors = [];
      });
    },
    close() {
      return new Promise((resolve, reject) => {
        database.close((error) => error ? reject(error) : resolve());
      });
    },
    exec(sql) {
      return new Promise((resolve, reject) => {
        database.exec(sql, (error) => error ? reject(error) : resolve());
      });
    },
    get(sql, params = []) {
      return new Promise((resolve, reject) => {
        database.get(sql, params, (error, row) => error ? reject(error) : resolve(row));
      });
    },
    run(sql, params = []) {
      return new Promise((resolve, reject) => {
        database.run(sql, params, function onRun(error) {
          error ? reject(error) : resolve({ changes: this.changes, lastID: this.lastID });
        });
      });
    }
  };
}

async function createTimestampedBackup(database, databasePath) {
  const backupDirectory = path.join(path.dirname(databasePath), 'backups');
  const timestamp = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
  const backupPath = path.join(backupDirectory, `armiskop-before-health-x2-battle12-reset-${timestamp}.sqlite`);

  await fs.mkdir(backupDirectory, { recursive: true });
  await database.backup(backupPath);
  const backupStat = await fs.stat(backupPath);

  if (backupStat.size === 0) {
    throw new Error(`SQLite backup je prazan: ${backupPath}`);
  }

  return backupPath;
}

export { createTimestampedBackup, openMigrationDatabase };
