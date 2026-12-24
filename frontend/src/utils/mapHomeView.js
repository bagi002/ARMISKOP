import { cellCenterX, cellCenterY } from './mapEngine.js';

// Prvi kadar mape za igrača (REQ-SW-1447): njegova teritorija, pojas susjeda i front, umjesto cijelog svijeta.
const NEIGHBOR_BAND = 0.2;
// Mala država se ne uvećava preko trećine svijeta, da se vidi i okolina.
const MIN_WORLD_SHARE = 1 / 3;
const cameras = new Map();

function resolveOwnKeys(states, ownIds) {
  const own = new Set([...ownIds].map(Number));
  return new Set((states ?? []).filter((state) => own.has(Number(state.id)) || own.has(Number(state.confederationId ?? NaN))).map((state) => String(state.id)));
}

// Zvanična teritorija ulazi i kad je drži protivnik, a držana i kad zvanično nije moja.
function listOwnCells(scene, keys) {
  return [...scene.holderByCell].filter(([cell, holder]) => keys.has(String(holder)) || keys.has(String(scene.ownerByCell.get(cell)))).map(([cell]) => cell);
}

function growBox(box, world) {
  const band = Math.max(box.width, box.height) * NEIGHBOR_BAND;
  const width = Math.max(box.width + band * 2, world.width * MIN_WORLD_SHARE);
  const height = Math.max(box.height + band * 2, world.height * MIN_WORLD_SHARE);
  return { x: box.x + box.width / 2 - width / 2, y: box.y + box.height / 2 - height / 2, width, height };
}

// null kad igrač nema ni polja na mapi: tada se prikazuje cijela mapa.
function resolveHomeBox({ scene, states, ownIds }) {
  const keys = resolveOwnKeys(states, ownIds);
  const points = listOwnCells(scene, keys).map((cell) => ({ x: cellCenterX(scene.grid, cell), y: cellCenterY(scene.grid, cell) }));
  if (!points.length) return null;
  const front = scene.battles.filter((battle) => keys.has(String(battle.attackerStateId)) || keys.has(String(battle.defenderStateId)));
  const all = [...points, ...front];
  const [minX, maxX] = all.reduce(([min, max], { x }) => [Math.min(min, x), Math.max(max, x)], [Infinity, -Infinity]);
  const [minY, maxY] = all.reduce(([min, max], { y }) => [Math.min(min, y), Math.max(max, y)], [Infinity, -Infinity]);
  return growBox({ x: minX, y: minY, width: maxX - minX, height: maxY - minY }, scene.worldBox);
}

// Posljednja kamera živi dok je igra otvorena; ključ sadrži i igrača, da promjena mjesta ne otkrije tuđi kadar.
const readMapCamera = (key) => cameras.get(key) ?? null;
const rememberMapCamera = (key, camera) => cameras.set(key, camera);

export { readMapCamera, rememberMapCamera, resolveHomeBox };
