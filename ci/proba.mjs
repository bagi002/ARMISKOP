#!/usr/bin/env node
// Proba izgrađene igre (REQ-SW-1465): server nad praznom bazom, izgrađen frontend i glavni meni u pravom pregledaču.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './alati/fajlovi.mjs';

const API = 'http://localhost:3001/api';
const GAME = 'http://localhost:4173';
const work = mkdtempSync(path.join(os.tmpdir(), 'armiskop-proba-'));
const processes = [];

function start(folder, args) {
  const child = spawn(process.execPath, args, {
    cwd: path.join(ROOT, folder), stdio: 'inherit', env: { ...process.env, ARMISKOP_DB_PATH: path.join(work, 'proba.sqlite') }
  });
  processes.push(child);
}

async function waitFor(url) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (processes.some((child) => child.exitCode !== null)) throw new Error('Igra se ugasila pri pokretanju.');
    const response = await fetch(url).catch(() => null);
    if (response?.ok) return response;
    await new Promise((resolve) => { setTimeout(resolve, 500); });
  }
  throw new Error(`${url} se nije javio za 30 sekundi.`);
}

function readMainMenu() {
  return execFileSync(process.env.CHROME_BIN ?? 'google-chrome', [
    '--headless=new', '--no-sandbox', '--disable-gpu', `--user-data-dir=${path.join(work, 'chrome')}`,
    '--window-size=1920,1080', '--virtual-time-budget=15000', '--dump-dom', GAME
  ], { encoding: 'utf8', timeout: 60_000, maxBuffer: 32 * 1024 * 1024 });
}

try {
  start('backend', ['src/server.js']);
  start('frontend', ['node_modules/vite/bin/vite.js', 'preview', '--port', '4173', '--strictPort']);
  await waitFor(`${API}/health`);
  await waitFor(`${API}/simulations`);
  await waitFor(GAME);
  if (!readMainMenu().includes('Nova igra')) throw new Error('Glavni meni se nije iscrtao u pregledaču.');
  console.log('Proba je prošla: server radi, a glavni meni se iscrtava.');
} catch (error) {
  console.error(`Proba nije prošla: ${error.message}`);
  process.exitCode = 1;
} finally {
  processes.forEach((child) => child.kill());
  rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
