import path from 'path';
import { fileURLToPath } from 'url';
import sqlite3 from 'sqlite3';
import { lookupRead, noteWrite, registerSchemaReader } from './turnReadCache.js';

// verbose() uz svaki poziv hvata stack trace (oko 10% trajanja poteza); ukljucuje se samo za otklanjanje gresaka (REQ-SW-742).
if (process.env.ARMISKOP_SQLITE_VERBOSE === '1') {
  sqlite3.verbose();
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = process.env.ARMISKOP_DB_PATH
  ? path.resolve(process.env.ARMISKOP_DB_PATH)
  : path.resolve(__dirname, '../../data/armiskop.sqlite');

const database = new sqlite3.Database(dbPath);

function run(query, params = []) {
  noteWrite(query);

  return new Promise((resolve, reject) => {
    database.run(query, params, function onRun(error) {
      noteWrite(query);

      if (error) {
        reject(error);
        return;
      }

      resolve({
        lastID: this.lastID,
        changes: this.changes
      });
    });
  });
}

function all(query, params = []) {
  const read = lookupRead(query, params);

  if (read?.rows) {
    return Promise.resolve(read.rows);
  }

  return new Promise((resolve, reject) => {
    database.all(query, params, (error, rows) => {
      if (error) {
        reject(error);
        return;
      }

      read?.store(rows);
      resolve(rows);
    });
  });
}

// Citanje seme za kes poteza ide mimo samog kesa (REQ-SW-791).
registerSchemaReader((query) => new Promise((resolve, reject) => {
  database.all(query, [], (error, rows) => (error ? reject(error) : resolve(rows)));
}));

function getDatabasePath() {
  return dbPath;
}

export { all, database, dbPath, getDatabasePath, run };
