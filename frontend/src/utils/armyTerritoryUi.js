import { ZONE_SPLIT, holdsLoneZone, isZoneFormation, resolveZoneDomain } from '../../../shared/map/zoneDomains.js';
import { buildStateZones } from '../../../shared/map/responsibilityZones.js';
import { neighborIndex } from '../../../shared/map/hexGrid.js';
import { cellAtPoint, createHexGrid } from './mapEngine.js';
import { FORMATION_COLORS, resolveFormationColor } from './armyLayoutUi.js';

// Stvarni prostor formacija na karti vojske (REQ-SW-1432): isti račun kao zona odgovornosti na glavnoj mapi (REQ-SW-1246),
// za sve formacije izabranog nivoa odjednom. Prostori jednog nivoa i jednog roda pokrivaju teritoriju i ne preklapaju se.
const AREA_LEVELS = Object.freeze([
  { key: 1, label: 'Brigade', airLabel: 'Pukovi i brigade', loose: 'Van brigada' },
  { key: 2, label: 'Divizije', airLabel: 'Divizije', loose: 'Van divizija' },
  { key: 3, label: 'Armije', airLabel: 'Armije', loose: 'Van armija' }
]);
const AREA_DOMAINS = Object.freeze([
  { key: 'ground', label: 'Kopnene' }, { key: 'air', label: 'Avijacija' }, { key: 'air_defense', label: 'PVO' }
]);
const NEIGHBOR_COUNT = 6;

// Čvorovi karte koji pripadaju prikazanom vidu vojske, sa nivoom svake formacije; nivo bez naziva je za jedan iznad podređenih.
function buildFormationTree(nodes, visibleIds) {
  const own = nodes.filter((node) => visibleIds.has(node.id));
  const children = new Map();
  own.forEach((node) => {
    const parentId = visibleIds.has(node.parentId) ? node.parentId : null;
    children.set(parentId, [...(children.get(parentId) ?? []), node]);
  });
  const levels = new Map();
  const visit = (node) => {
    const below = (children.get(node.id) ?? []).map(visit);
    if (!isZoneFormation(node)) return 0;
    const level = Math.min(AREA_LEVELS.at(-1).key, Number(node.level ?? 0) || Math.max(0, ...below) + 1);
    levels.set(node.id, level);
    return level;
  };
  const tops = children.get(null) ?? [];
  tops.forEach(visit);
  return { byId: new Map(own.map((node) => [node.id, node])), children, levels, tops, domains: resolveDomains(tops, children) };
}

// Rod je rod najviše formacije: PVO brigada unutar kopnene divizije dijeli kopneni prostor.
function resolveDomains(tops, children) {
  const domains = new Map();
  const visit = (node, inherited) => {
    const domain = inherited ?? resolveZoneDomain(node, children);
    domains.set(node.id, domain);
    (children.get(node.id) ?? []).forEach((child) => visit(child, domain === ZONE_SPLIT ? null : domain));
  };
  tops.forEach((node) => visit(node, null));
  return domains;
}

// Prostor drži formacija, a u avijaciji i PVO i jedinica koja nije ni u jednoj (REQ-SW-1497).
const isLoneHolder = (tree, node) => holdsLoneZone(node, tree.domains.get(node.id));
const isHolder = (tree, node) => tree.levels.has(node.id) || isLoneHolder(tree, node);
function holdersUnder(tree, id) {
  const below = tree.children.get(id) ?? [];
  return below.some((node) => tree.levels.has(node.id)) ? below.filter((node) => isHolder(tree, node)) : [];
}

function listDomains(tree) {
  const held = new Set([...tree.byId.values()].filter((node) => isHolder(tree, node)).map((node) => tree.domains.get(node.id)));
  return AREA_DOMAINS.filter(({ key }) => held.has(key));
}

// U RV i PVO prvi nivo su pukovi avijacije i brigade PVO.
function listLevels(tree) {
  const isAir = [...tree.levels.keys()].every((id) => tree.domains.get(id) !== 'ground');
  return AREA_LEVELS.filter(({ key }) => [...tree.levels.values()].includes(key)).map((level) => (isAir ? { ...level, label: level.airLabel } : level));
}

// Zona formacije u jednom rodu; mješovita formacija RV i PVO drži zbir zona svojih podređenih tog roda.
function cellsOf(tree, zones, node, domain) {
  const own = tree.domains.get(node.id);
  if (own !== ZONE_SPLIT) return own === domain ? zones.get(node.id) ?? [] : [];
  return (tree.children.get(node.id) ?? []).flatMap((child) => cellsOf(tree, zones, child, domain));
}

// Presjek stabla na nivou: formacija do tog nivoa, ili viša koja ispod sebe nema nijednu. openIds su formacije koje se otvaraju
// na podređene, pa se unutar izabrane divizije vide njene brigade.
function cutFormations(tree, level, openIds = new Set()) {
  const shown = [];
  const visit = (node) => {
    const below = holdersUnder(tree, node.id);
    if (below.length && (tree.levels.get(node.id) > level || openIds.has(node.id))) below.forEach(visit);
    else shown.push(node);
  };
  tree.tops.filter((node) => isHolder(tree, node)).forEach(visit);
  return shown;
}

function listAncestors(tree, id) {
  const chain = [];
  for (let node = tree.byId.get(id); node && !chain.includes(node.id); node = tree.byId.get(node.parentId)) chain.push(node.id);
  return chain;
}

function findTouching(grid, areas) {
  const ownerByCell = new Map(areas.flatMap((area) => area.cells.map((cell) => [cell, area.id])));
  const touching = new Map(areas.map((area) => [area.id, new Set()]));
  ownerByCell.forEach((id, cell) => {
    for (let direction = 0; direction < NEIGHBOR_COUNT; direction += 1) {
      const other = ownerByCell.get(neighborIndex(grid, cell, direction));
      if (other !== undefined && other !== id) touching.get(id).add(other);
    }
  });
  return touching;
}

// Boja po redu formacije u svom nivou; susjed koji bi dobio istu uzima sljedeću slobodnu. Ne zavisi od izbora.
function colorFormations({ tree, zones, grid }) {
  const colorById = new Map();
  const levels = listLevels(tree).map(({ key }) => key);
  (levels.length ? levels : [null]).forEach((key) => {
    const cut = cutFormations(tree, key);
    const shown = cut.filter((node) => (tree.levels.has(node.id) ? tree.levels.get(node.id) === key : !colorById.has(node.id)));
    const touching = AREA_DOMAINS.map((domain) => findTouching(grid, cut.map((node) => ({ id: node.id, cells: cellsOf(tree, zones, node, domain.key) }))));
    shown.forEach(({ id }, order) => {
      const taken = new Set(touching.flatMap((byId) => [...byId.get(id)]).map((other) => colorById.get(other)));
      const wanted = FORMATION_COLORS.map((_color, step) => resolveFormationColor(order + step));
      colorById.set(id, wanted.find((color) => !taken.has(color)) ?? wanted[0]);
    });
  });
  return colorById;
}

// Zone svih formacija države i boje, bez izbora i nivoa: računa se samo kada se jedinice ili teritorija promijene.
function buildTerritoryBase({ map, holderKeys, nodes, states, visibleIds }) {
  if (!map) return null;
  const tree = buildFormationTree(nodes, visibleIds);
  const [top] = tree.tops;
  if (!top) return null;
  const grid = createHexGrid(map.cols, map.rows);
  const zones = buildStateZones({ grid, landCells: map.landCells, holderKeys, nodes, stateId: top.stateId, states });
  return { grid, tree, zones, levels: listLevels(tree), domains: listDomains(tree), colorById: colorFormations({ tree, zones, grid }) };
}

const pickDomain = (options, wanted) => (options.some(({ key }) => key === wanted) ? wanted : options[0]?.key ?? null);
// Vojska bez traženog nivoa pokazuje najviši koji ima ispod njega.
const pickLevel = (options, wanted) => (options.filter(({ key }) => key <= wanted).at(-1) ?? options[0])?.key ?? null;

// Prostori za crtanje. focusId: izabrana formacija, koja se otvara na podređene i dobija svoj obris.
function describeTerritory(base, { level: wantedLevel, domain: wantedDomain, focusId = null }) {
  const { tree, zones, levels, domains, colorById } = base;
  const level = pickLevel(levels, wantedLevel);
  const domain = pickDomain(domains, wantedDomain);
  const focus = tree.levels.has(focusId) ? tree.byId.get(focusId) : null;
  const shown = cutFormations(tree, level, new Set(focus ? listAncestors(tree, focus.id) : []));
  const areas = shown.map((node) => ({
    id: node.id, color: colorById.get(node.id), cells: cellsOf(tree, zones, node, domain),
    isFocused: Boolean(focus) && listAncestors(tree, node.id).includes(focus.id)
  })).filter((area) => area.cells.length > 0);
  const held = new Set(shown.map((node) => node.id));
  const areaByUnit = new Map();
  const loose = [];
  tree.byId.forEach((node) => {
    if (node.type !== 'unit') return;
    const holder = listAncestors(tree, node.id).find((id) => held.has(id));
    if (holder !== undefined) areaByUnit.set(node.id, holder);
    else loose.push(node.id);
  });
  return {
    level, levels, domain, areas, areaByUnit, loose, colorById,
    domains: domains.map(({ key, label }) => ({ key, label, count: shown.filter((node) => cellsOf(tree, zones, node, key).length).length })),
    ownerByCell: new Map(areas.flatMap((area) => area.cells.map((cell) => [cell, area.id]))),
    focus: focus && !held.has(focus.id) ? { id: focus.id, color: colorById.get(focus.id), cells: cellsOf(tree, zones, focus, domain) } : null
  };
}

// Rod izbora, da prikaz pređe na avijaciju ili PVO i kada igrač izabere samo jedinicu; miješan izbor ga ne mijenja.
function resolveSelectionDomain(base, ids) {
  const held = new Set([...ids].map((id) => base.tree.domains.get(id)));
  return held.size === 1 ? base.domains.find(({ key }) => held.has(key))?.key ?? null : null;
}

// Formacije istog ranga i roda kao izabrana (REQ-SW-1515); mješovita formacija RV i PVO ide uz oba roda.
function listRankPeers(base, id) {
  const { levels, domains } = base.tree;
  const isSameDomain = (other) => [domains.get(id), domains.get(other)].includes(ZONE_SPLIT) || domains.get(other) === domains.get(id);
  return levels.has(id) ? [...levels.keys()].filter((other) => other !== id && levels.get(other) === levels.get(id) && isSameDomain(other)) : [];
}

// Čvorovi poslije reorganizacije: ko je pod kojom formacijom i na kojoj ćeliji, sa novom snagom formacija.
function applyLayoutToNodes(nodes, layout, positions, map) {
  const grid = createHexGrid(map.cols, map.rows);
  const memberById = new Map(layout.flatMap((entry) => entry.members.map((member) => [member.id, { member, parentId: entry.id }])));
  const moved = nodes.map((node) => {
    const entry = memberById.get(node.id);
    if (!entry) return node;
    const cell = node.type === 'unit' && node.cell !== null ? cellAtPoint(grid, ...positions.toMap(entry.member)) : node.cell;
    return { ...node, parentId: entry.parentId, cell };
  });
  const byId = new Map(moved.map((node) => [node.id, node]));
  const changed = new Set(layout.map((entry) => entry.id));
  changed.forEach((id) => { if (byId.has(byId.get(id)?.parentId)) changed.add(byId.get(id).parentId); });
  const sum = (id, field) => moved.filter((node) => node.parentId === id).reduce((total, node) => total + (node.type === 'unit' ? Number(node[field]) || 0 : sum(node.id, field)), 0);
  return moved.map((node) => (changed.has(node.id) ? { ...node, soldiers: sum(node.id, 'soldiers'), personnel: sum(node.id, 'personnel') } : node));
}

export { AREA_LEVELS, applyLayoutToNodes, buildTerritoryBase, describeTerritory, listRankPeers, resolveSelectionDomain };
