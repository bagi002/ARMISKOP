import { AsyncLocalStorage } from 'node:async_hooks';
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
// Proba izmjene ima svoju konekciju; ostali zahtjevi je ne vide ni dok traje (REQ-SW-1392).
const trialConnection = new AsyncLocalStorage();

function runOn(connection, query, params) {
  return new Promise((resolve, reject) => {
    connection.run(query, params, function onRun(error) {
      if (error) reject(error);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function allOn(connection, query, params) {
  return new Promise((resolve, reject) => {
    connection.all(query, params, (error, rows) => (error ? reject(error) : resolve(rows)));
  });
}

function run(query, params = []) {
  const trial = trialConnection.getStore();
  if (trial) return runOn(trial, query, params);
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
  const trial = trialConnection.getStore();
  if (trial) return allOn(trial, query, params);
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

function openTrialConnection() {
  return new Promise((resolve, reject) => {
    const connection = new sqlite3.Database(dbPath, sqlite3.OPEN_READWRITE, (error) => (error ? reject(error) : resolve(connection)));
  });
}

// Izvrsava stvarne izmjene na odvojenoj konekciji i odbacuje ih: pregled tako prolazi iste provjere kao radnja,
// a baza ostaje netaknuta. Poziva se van transakcije, pod katancem pisanja.
async function runTrial(work) {
  const connection = await openTrialConnection();
  try {
    await runOn(connection, 'PRAGMA foreign_keys = ON;', []);
    await runOn(connection, 'PRAGMA busy_timeout = 5000;', []);
    await runOn(connection, 'BEGIN IMMEDIATE;', []);
    try {
      return await trialConnection.run(connection, work);
    } finally {
      await runOn(connection, 'ROLLBACK;', []);
    }
  } finally {
    await new Promise((resolve) => { connection.close(resolve); });
  }
}

function getDatabasePath() {
  return dbPath;
}

export { all, database, dbPath, getDatabasePath, run, runTrial };
