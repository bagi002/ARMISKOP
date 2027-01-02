import { buildGraph, closureOf, directImporters, usesFile } from './graf.mjs';
import { LEVELS, levelOf } from './fajlovi.mjs';

// Izmjena ovih fajlova mijenja uslove za sve testove, pa se tada pokreću svi.
const RUNS_ALL = /^(?:ci\/(?!test\/)|\.github\/(?:workflows|actions)\/|(?:backend|frontend)\/package(?:-lock)?\.json$)/;
const LINTED = /^(?:backend\/(?:src|scripts|test)|shared|frontend\/(?:src|scripts)|ci|tools)\/.*\.(?:js|jsx|mjs|cjs)$|^frontend\/[^/]+\.js$/;
const DOCS = /^(?:Docs\/(?:requirements|architecture|sphinx|stil)\/|README\.md$|CONTRIBUTING\.md$|backend\/test\/)/;
const APP = /^(?:frontend|shared|backend\/(?:src|public))\//;
const SHELL = /\.sh$/;
const PYTHON = /\.py$/;
const WORKFLOWS = /^\.github\/(?:workflows|actions)\//;
const SHARD_SIZE = 110;

const groupByLevel = (tests) => Object.fromEntries(LEVELS.map((level) => [level, tests.filter((file) => levelOf(file) === level).sort()]));

function planShards(byLevel) {
  return LEVELS.flatMap((level) => {
    const total = Math.min(3, Math.ceil(byLevel[level].length / SHARD_SIZE));
    return Array.from({ length: total }, (_, index) => ({ level, part: index + 1, total }));
  });
}

function planEverything(graph, reason) {
  const files = [...graph.files];
  const tests = groupByLevel(files.filter(levelOf));
  return {
    all: true, reason, changed: [], tests, shards: planShards(tests), build: true, docs: true,
    lint: files.filter((file) => LINTED.test(file)).sort(),
    shell: files.filter((file) => SHELL.test(file)), python: files.filter((file) => PYTHON.test(file)), workflows: true
  };
}

// Šta pokrenuti za dati spisak izmjena [{ file, deleted }].
function planChanges(changes, graph = buildGraph({ removed: changes.filter((change) => change.deleted).map((change) => change.file) })) {
  const files = changes.map((change) => change.file);
  const present = changes.filter((change) => !change.deleted).map((change) => change.file);
  const trigger = files.find((file) => RUNS_ALL.test(file));
  const affected = [...graph.edges.keys()].filter((test) => {
    if (!levelOf(test)) return false;
    if (trigger) return true;
    const closure = closureOf(graph, test);
    return files.some((file) => usesFile(closure, file));
  });
  const tests = groupByLevel(affected);
  // Izmijenjen fajl može pokvariti i one koji ga uvoze (npr. uklonjen izvoz), pa se i oni gledaju.
  const lint = new Set([...present, ...directImporters(graph, files)].filter((file) => LINTED.test(file)));
  return {
    all: Boolean(trigger), reason: trigger ? `izmijenjen je ${trigger}` : null, changed: files.sort(),
    tests, shards: planShards(tests), build: Boolean(trigger) || files.some((file) => APP.test(file)),
    docs: Boolean(trigger) || files.some((file) => DOCS.test(file)), lint: [...lint].sort(),
    shell: present.filter((file) => SHELL.test(file)), python: present.filter((file) => PYTHON.test(file)),
    workflows: files.some((file) => WORKFLOWS.test(file))
  };
}

export { planChanges, planEverything, planShards };
