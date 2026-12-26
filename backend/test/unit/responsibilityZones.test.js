import assert from 'node:assert/strict';
import test from 'node:test';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { partitionCells } from '../../../shared/map/zoneGrowth.js';
import { buildStateZones, resolveResponsibilityZone } from '../../../shared/map/responsibilityZones.js';

// Zona odgovornosti (REQ-SW-1246): particija, bez izlaska van roditelja, determinizam, jaca dobija vise.
const grid = createHexGrid(20, 12);
const landCells = Array.from({ length: grid.size }, (_value, index) => index);
// Lijeva polovina (kolone 0-9) je drzava 1, desna drzava 2; drzava 1 ima i ostrvo u desnom uglu.
const ISLAND = [11 * 20 + 19];
const holderKeys = landCells.map((cell) => (cell % 20 < 10 || ISLAND.includes(cell) ? '1' : '2'));
const cellAt = (col, row) => row * 20 + col;

const unit = (id, parentId, cell, soldiers, stateId = 1) => ({ id, parentId, stateId, type: 'unit', level: 0, cell, soldiers, personnel: soldiers });
const formation = (id, parentId, level, soldiers, stateId = 1) => ({ id, parentId, stateId, type: 'holding', level, cell: null, soldiers, personnel: soldiers });

const nodes = [
  formation(1, null, 2, 3000), formation(2, null, 2, 1000),
  formation(11, 1, 1, 2000), formation(12, 1, 1, 1000), formation(21, 2, 1, 1000),
  unit(111, 11, cellAt(1, 1), 1000), unit(112, 11, cellAt(2, 3), 1000), unit(121, 12, cellAt(3, 9), 1000),
  unit(211, 21, cellAt(8, 10), 1000), formation(13, 1, 1, 500),
  unit(901, null, cellAt(15, 5), 4000, 2)
];

const sorted = (cells) => [...cells].sort((left, right) => left - right);

function assertPartition(parent, parts) {
  const seen = new Set();
  parts.forEach((cells) => cells.forEach((cell) => {
    assert.ok(!seen.has(cell), `ćelija ${cell} je u dvije zone`);
    seen.add(cell);
  }));
  const parentSet = new Set(parent);
  seen.forEach((cell) => assert.ok(parentSet.has(cell), `ćelija ${cell} je van roditelja`));
  assert.equal(seen.size, parentSet.size);
}

test('najviše jedinice države pokrivaju tačno njenu teritoriju, i ostrvo', () => {
  const zones = buildStateZones({ grid, landCells, holderKeys, nodes, stateId: 1 });
  const stateCells = landCells.filter((_cell, local) => holderKeys[local] === '1');
  assertPartition(stateCells, [zones.get(1), zones.get(2)]);
  assert.ok([...zones.get(1), ...zones.get(2)].includes(ISLAND[0]));
});

test('djeca dijele zonu roditelja bez preklapanja i bez izlaska van nje, na svakom nivou', () => {
  const zones = buildStateZones({ grid, landCells, holderKeys, nodes, stateId: 1 });
  assertPartition(zones.get(1), [zones.get(11), zones.get(12), zones.get(13)]);
  assertPartition(zones.get(11), [zones.get(111), zones.get(112)]);
  assertPartition(zones.get(2), [zones.get(21)]);
  assert.deepEqual(zones.get(13), [], 'formacija bez jedinica na mapi nema zonu');
});

test('zona jednog čvora je ista kao u punoj podjeli i ne zavisi od redoslijeda ulaza', () => {
  const zones = buildStateZones({ grid, landCells, holderKeys, nodes, stateId: 1 });
  const reversed = [...nodes].reverse();
  for (const id of [1, 11, 12, 112]) {
    assert.deepEqual(resolveResponsibilityZone({ grid, landCells, holderKeys, nodes: reversed, unitId: id }), sorted(zones.get(id)));
  }
  assert.deepEqual(resolveResponsibilityZone({ grid, landCells, holderKeys, nodes, unitId: 13 }), []);
});

test('jača jedinica dobija veći dio zone', () => {
  const cells = landCells.filter((cell) => cell % 20 < 10);
  const zones = partitionCells(grid, cells, [
    { id: 'a', x: 3, y: 9, weight: 4000 },
    { id: 'b', x: 14, y: 9, weight: 500 }
  ]);
  assert.ok(zones.get('a').length > zones.get('b').length * 2);
  assertPartition(cells, [zones.get('a'), zones.get('b')]);
});

test('vojska konfederacije dijeli ćelije koje drže članice (Issue #660)', () => {
  const states = [
    { id: 10, isConfederation: true },
    { id: 1, confederationId: 10 },
    { id: 3, confederationId: 10 }
  ];
  const kfHolders = landCells.map((cell) => (cell % 20 < 10 || ISLAND.includes(cell) ? '1' : '3'));
  const kfNodes = [
    formation(1, null, 1, 2000, 10),
    unit(11, 1, cellAt(1, 1), 1000, 10),
    unit(12, 1, cellAt(8, 8), 1000, 10)
  ];
  const withoutMembers = resolveResponsibilityZone({ grid, landCells, holderKeys: kfHolders, nodes: kfNodes, unitId: 1 });
  assert.deepEqual(withoutMembers, [], 'bez članica federacija nema svojih holderKeys');
  const zone = resolveResponsibilityZone({ grid, landCells, holderKeys: kfHolders, nodes: kfNodes, unitId: 1, states });
  assert.equal(zone.length, landCells.length);
  assert.ok(zone.includes(ISLAND[0]));
  const memberOnly = resolveResponsibilityZone({
    grid, landCells, holderKeys: kfHolders, states,
    nodes: [formation(2, null, 1, 500, 1), unit(21, 2, cellAt(2, 2), 500, 1)],
    unitId: 2
  });
  assert.ok(memberOnly.length > 0 && memberOnly.length < landCells.length);
  assert.ok(memberOnly.every((cell) => kfHolders[cell] === '1'));
});

test('samostalni bataljon pored brigade ne pokriva teritoriju (Issue #665)', () => {
  const stateCells = landCells.filter((_cell, local) => holderKeys[local] === '1');
  const balkanika = [
    formation(1, null, 1, 2000), unit(11, 1, cellAt(2, 2), 2000),
    unit(50, null, cellAt(8, 10), 5000)
  ];
  const zone = resolveResponsibilityZone({ grid, landCells, holderKeys, nodes: balkanika, unitId: 1 });
  assert.deepEqual(zone, sorted(stateCells));
  const zones = buildStateZones({ grid, landCells, holderKeys, nodes: balkanika, stateId: 1 });
  assert.equal(zones.has(50), false);
  assert.deepEqual(sorted(zones.get(11)), sorted(stateCells), 'bataljoni u brigadi i dalje dijele njenu zonu');
});

test('vazdušne (avioni/helikopteri) i kopnene formacije imaju nezavisne zone (Issue #672)', () => {
  const stateCells = landCells.filter((_cell, local) => holderKeys[local] === '1');
  const mixed = [
    { ...formation(1, null, 1, 2000), unitType: 'infantry' },
    { ...unit(11, 1, cellAt(1, 2), 2000), unitType: 'infantry' },
    { ...formation(2, null, 1, 2000), unitType: 'armored' },
    { ...unit(21, 2, cellAt(8, 9), 2000), unitType: 'armored' },
    { ...formation(3, null, 1, 600), unitType: 'aviation' },
    { ...unit(31, 3, cellAt(5, 5), 600), unitType: 'aviation' }
  ];
  const g1 = resolveResponsibilityZone({ grid, landCells, holderKeys, nodes: mixed, unitId: 1 });
  const g2 = resolveResponsibilityZone({ grid, landCells, holderKeys, nodes: mixed, unitId: 2 });
  const air = resolveResponsibilityZone({ grid, landCells, holderKeys, nodes: mixed, unitId: 3 });
  assertPartition(stateCells, [g1, g2]);
  assert.deepEqual(air, sorted(stateCells), 'jedna vazdušna brigada pokriva cijelu teritoriju države');

  // Sa dvije vazdušne brigade (avioni + helikopteri), one dijele cijelu teritoriju među sobom.
  const withHeli = [
    ...mixed,
    { ...formation(4, null, 1, 600), unitType: 'helicopter' },
    { ...unit(41, 4, cellAt(2, 10), 600), unitType: 'helicopter' }
  ];
  const zones = buildStateZones({ grid, landCells, holderKeys, nodes: withHeli, stateId: 1 });
  assertPartition(stateCells, [zones.get(1), zones.get(2)]);
  assertPartition(stateCells, [zones.get(3), zones.get(4)]);

  // Mješoviti vazduhoplovni puk (unitType: 'mixed' sa avijacijom i helikopterima) je vazdušna formacija (Issue #675).
  const mixedAirRegiment = [
    { ...formation(1, null, 1, 2000), unitType: 'infantry' },
    { ...unit(11, 1, cellAt(1, 2), 2000), unitType: 'infantry' },
    { ...formation(2, null, 1, 2000), unitType: 'armored' },
    { ...unit(21, 2, cellAt(8, 9), 2000), unitType: 'armored' },
    { ...formation(5, null, 1, 600), unitType: 'mixed' },
    { ...unit(51, 5, cellAt(5, 5), 300), unitType: 'aviation' },
    { ...unit(52, 5, cellAt(5, 5), 300), unitType: 'helicopter' }
  ];
  const regZone = resolveResponsibilityZone({ grid, landCells, holderKeys, nodes: mixedAirRegiment, unitId: 5 });
  assert.deepEqual(regZone, sorted(stateCells), 'mješoviti vazduhoplovni puk pokriva cijelu državu');
  assertPartition(stateCells, [
    resolveResponsibilityZone({ grid, landCells, holderKeys, nodes: mixedAirRegiment, unitId: 1 }),
    resolveResponsibilityZone({ grid, landCells, holderKeys, nodes: mixedAirRegiment, unitId: 2 })
  ]);
});

test('samostalna PVO formacija ima svoju nezavisnu zonu, a PVO u kopnenoj formaciji ostaje u njoj (Issue #678)', () => {
  const stateCells = landCells.filter((_cell, local) => holderKeys[local] === '1');
  const withPvo = [
    { ...formation(1, null, 1, 2000), unitType: 'infantry' },
    { ...unit(11, 1, cellAt(1, 2), 1700), unitType: 'infantry' },
    { ...unit(12, 1, cellAt(2, 2), 300), unitType: 'air_defense' },
    { ...formation(2, null, 1, 2000), unitType: 'armored' },
    { ...unit(21, 2, cellAt(8, 9), 2000), unitType: 'armored' },
    { ...formation(3, null, 1, 600), unitType: 'aviation' },
    { ...unit(31, 3, cellAt(5, 5), 600), unitType: 'aviation' },
    { ...formation(4, null, 1, 600), unitType: 'air_defense' },
    { ...unit(41, 4, cellAt(4, 4), 600), unitType: 'air_defense' }
  ];
  const zones = buildStateZones({ grid, landCells, holderKeys, nodes: withPvo, stateId: 1 });
  assertPartition(stateCells, [zones.get(1), zones.get(2)]);
  assert.deepEqual(sorted(zones.get(3)), sorted(stateCells), 'vazdušna pokriva cijelu državu');
  assert.deepEqual(sorted(zones.get(4)), sorted(stateCells), 'samostalna PVO brigada pokriva cijelu državu');
  assertPartition(zones.get(1), [zones.get(11), zones.get(12)]);
  assert.deepEqual(resolveResponsibilityZone({ grid, landCells, holderKeys, nodes: withPvo, unitId: 4 }), sorted(stateCells));
});

test('helikopterski puk i PVO brigada u mješovitoj RV i PVO diviziji ostaju u svojim domenima', () => {
  const stateCells = landCells.filter((_cell, local) => holderKeys[local] === '1');
  const ground = [
    { ...formation(1, null, 1, 2000), unitType: 'infantry' },
    { ...unit(11, 1, cellAt(1, 2), 2000), unitType: 'infantry' },
    { ...formation(2, null, 1, 2000), unitType: 'armored' },
    { ...unit(21, 2, cellAt(8, 9), 2000), unitType: 'armored' }
  ];
  // Efektivni tip divizije je helikopterski (većina ljudi), ali u njoj je i PVO brigada.
  const division = [
    { ...formation(6, null, 2, 1500), unitType: 'helicopter' },
    { ...formation(61, 6, 1, 900), unitType: 'helicopter' },
    { ...unit(611, 61, cellAt(3, 3), 900), unitType: 'helicopter' },
    { ...formation(62, 6, 1, 600), unitType: 'air_defense' },
    { ...unit(621, 62, cellAt(4, 8), 600), unitType: 'air_defense' }
  ];
  const nodesWithDivision = [...ground, ...division];
  const zoneOf = (list, unitId) => resolveResponsibilityZone({ grid, landCells, holderKeys, nodes: list, unitId });
  assertPartition(stateCells, [zoneOf(nodesWithDivision, 1), zoneOf(nodesWithDivision, 2)]);
  assert.deepEqual(zoneOf(nodesWithDivision, 61), sorted(stateCells), 'helikopterski puk sam pokriva državu');
  assert.deepEqual(zoneOf(nodesWithDivision, 62), sorted(stateCells), 'PVO brigada sama pokriva državu');
  assert.deepEqual(zoneOf(nodesWithDivision, 6), sorted(stateCells), 'mješovita divizija je unija zona svoje djece');

  const zones = buildStateZones({ grid, landCells, holderKeys, nodes: nodesWithDivision, stateId: 1 });
  [1, 2, 6, 61, 62].forEach((id) => assert.deepEqual(sorted(zones.get(id)), zoneOf(nodesWithDivision, id)));

  // Vazduhoplovna brigada van divizije dijeli vazdušni domen sa pukom; PVO ostaje sama.
  const withAviation = [
    ...nodesWithDivision,
    { ...formation(3, null, 1, 600), unitType: 'aviation' },
    { ...unit(31, 3, cellAt(7, 2), 600), unitType: 'aviation' }
  ];
  assertPartition(stateCells, [zoneOf(withAviation, 3), zoneOf(withAviation, 61)]);
  assert.deepEqual(zoneOf(withAviation, 62), sorted(stateCells));
  assertPartition(stateCells, [zoneOf(withAviation, 1), zoneOf(withAviation, 2)]);
});

test('svaka jedinica je u zoni svoje formacije i u svojoj zoni, i kad je jača brigada između', () => {
  const scattered = [
    formation(1, null, 1, 600),
    unit(11, 1, cellAt(1, 1), 300), unit(12, 1, cellAt(8, 10), 300),
    formation(2, null, 1, 9000),
    unit(21, 2, cellAt(5, 5), 4500), unit(22, 2, cellAt(7, 9), 4500)
  ];
  const zones = buildStateZones({ grid, landCells, holderKeys, nodes: scattered, stateId: 1 });
  const byId = new Map(scattered.map((node) => [node.id, node]));
  for (const node of scattered.filter((entry) => entry.type === 'unit')) {
    for (let owner = node; owner; owner = byId.get(owner.parentId)) {
      assert.ok(zones.get(owner.id).includes(node.cell), `jedinica ${node.id} nije u zoni ${owner.id}`);
    }
    assert.ok(resolveResponsibilityZone({ grid, landCells, holderKeys, nodes: scattered, unitId: 1 })
      .includes(byId.get(12).cell));
  }
});

test('izvori na istoj ćeliji i bez položaja: podjela ostaje potpuna', () => {
  const cells = landCells.slice(0, 40);
  const zones = partitionCells(grid, cells, [
    { id: 1, x: 2, y: 2, weight: 10 }, { id: 2, x: 2, y: 2, weight: 10 }, { id: 3, weight: 50 }
  ]);
  assert.deepEqual(zones.get(3), []);
  assert.ok(zones.get(1).length > 0 && zones.get(2).length > 0);
  assertPartition(cells, [zones.get(1), zones.get(2)]);
});
