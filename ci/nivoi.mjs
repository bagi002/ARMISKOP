#!/usr/bin/env node
// Čuva podjelu testova (REQ-SW-1465): folder testa mora da odgovara onome što test stvarno koristi.
import { listRepositoryFiles, levelOf } from './alati/fajlovi.mjs';
import { buildGraph, closureOf } from './alati/graf.mjs';

const DATABASE = 'backend/src/config/databaseConnection.js';
const SCREEN_HARNESS = /^backend\/test\/helpers\/(?:frontend\w+|hookTestRunner)\.js$/;

function checkLevel(graph, file) {
  const level = levelOf(file);
  if (!level) return `${file}: test mora biti u backend/test/unit, integration ili qa`;
  const imports = [...closureOf(graph, file, 'imports').files];
  const usesDatabase = imports.includes(DATABASE);
  const usesScreens = imports.some((target) => SCREEN_HARNESS.test(target));
  if (level !== 'qa' && usesScreens) return `${file}: iscrtava ekrane, mjesto mu je u qa`;
  if (level === 'unit' && usesDatabase) return `${file}: koristi bazu, mjesto mu je u integration`;
  if (level === 'integration' && !usesDatabase) return `${file}: ne koristi bazu, mjesto mu je u unit`;
  return null;
}

// Dokumentacija pravi oznaku testa od imena fajla, pa isto ime u dva foldera obara njenu gradnju (REQ-SW-1466).
function findDuplicateNames(tests) {
  const firstByName = new Map();
  return tests.flatMap((file) => {
    const name = file.split('/').at(-1);
    const first = firstByName.get(name);
    if (!first) firstByName.set(name, file);
    return first ? [`${file}: isto ime ima i ${first}; ime testa mora biti jedinstveno`] : [];
  });
}

function findMisplacedTests(files = listRepositoryFiles(), graph = buildGraph({ files })) {
  const tests = files.filter((file) => /^backend\/test\/.*\.test\.js$/.test(file));
  return [...tests.map((file) => checkLevel(graph, file)).filter(Boolean), ...findDuplicateNames(tests)];
}

if (process.argv[1]?.endsWith('nivoi.mjs')) {
  const problems = findMisplacedTests();
  problems.forEach((problem) => console.error(problem));
  if (problems.length) process.exitCode = 1;
  else console.log('Svi testovi stoje na svom nivou i imaju jedinstveno ime.');
}

export { findDuplicateNames, findMisplacedTests };
