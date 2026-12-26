import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, listRepositoryFiles } from './fajlovi.mjs';
import { createResolver } from './veze.mjs';

// Docs/feedback je arhiva starih prijava: testovi je čitaju, ali njen sadržaj ne utiče na ishod.
const GRAPHED = /^(?:backend\/(?:src|scripts|test|public)|shared|frontend\/(?:src|scripts|public)|Docs(?!\/feedback\/)|ci)\/|^[^/]+$|^(?:backend|frontend)\/[^/]+$/;
const READABLE = /\.(?:js|jsx|mjs|cjs|css)$/;

function listFolders(files) {
  const folders = new Set();
  for (const file of files) {
    for (let dir = path.posix.dirname(file); dir !== '.'; dir = path.posix.dirname(dir)) folders.add(dir);
  }
  return folders;
}

// Usmjereni graf „fajl → šta koristi“. `removed` su obrisani fajlovi: ostaju kao čvorovi da se vidi ko na njih još pokazuje.
function buildGraph({ files = listRepositoryFiles(), removed = [], read = (file) => readFileSync(path.join(ROOT, file), 'utf8') } = {}) {
  const present = files.filter((file) => GRAPHED.test(file));
  const all = new Set([...present, ...removed.filter((file) => GRAPHED.test(file))]);
  const resolve = createResolver(all, listFolders(all));
  const edges = new Map();
  for (const file of present) {
    if (READABLE.test(file)) edges.set(file, resolve(file, read(file)));
  }
  return { files: all, edges };
}

// `kind`: 'targets' prati i pročitane fajlove, 'imports' samo stvarno uvezene module.
function closureOf(graph, start, kind = 'targets') {
  const seen = new Set([start]);
  const scanned = new Set();
  const queue = [start];
  while (queue.length) {
    const edge = graph.edges.get(queue.pop());
    if (!edge) continue;
    edge.scanned.forEach((folder) => scanned.add(folder));
    for (const target of edge[kind]) {
      if (!seen.has(target)) { seen.add(target); queue.push(target); }
    }
  }
  return { files: seen, scanned };
}

// Da li se `file` čita direktno ili kroz pregled foldera u kojem stoji.
const usesFile = (closure, file) => closure.files.has(file)
  || [...closure.scanned].some((folder) => file.startsWith(`${folder}/`));

function directImporters(graph, targets) {
  const wanted = new Set(targets);
  return [...graph.edges].filter(([, edge]) => [...edge.targets].some((target) => wanted.has(target))).map(([file]) => file);
}

export { buildGraph, closureOf, directImporters, usesFile };
