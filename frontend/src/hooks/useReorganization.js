import { useMemo, useState } from 'react';
import { listLayoutMembers } from '../utils/armyLayoutUi';
import { listRegroupLevels } from '../utils/armyRegroupUi';
import { buildModeMoves, describeModes, describeMoves } from '../utils/armyReorganizationUi';
import { isOnTheWay } from '../utils/mapUnitOrdersUi';

const NONE = Object.freeze(new Set());
const NO_MOVES = Object.freeze([]);

// Reorganizacija na Karti (REQ-SW-1376): načini sa ishodom, izabrani način i njegove stavke. Dok način nije izabran karta
// pokazuje sadašnje stanje; sve stavke su prihvaćene dok ih igrač ne skine.
function useReorganization(formations) {
  const { branchRows, index, mapState: { record }, mapUnits, positions, stateIds } = formations;
  const [wantedLevel, setWantedLevel] = useState('units');
  const [modeKey, setModeKey] = useState(null);
  const [rejected, setRejected] = useState(NONE);
  const [isAfter, setAfter] = useState(true);
  const levels = useMemo(() => listRegroupLevels(index, positions), [index, positions]);
  const levelKey = levels.some((level) => level.key === wantedLevel) ? wantedLevel : 'units';
  const members = useMemo(() => listLayoutMembers(branchRows, levelKey), [branchRows, levelKey]);
  const nodeById = useMemo(() => new Map(mapUnits.nodes.map((node) => [node.id, node])), [mapUnits.nodes]);

  const modes = useMemo(() => {
    const unitById = new Map(branchRows.map((row) => [row.id, row.group]));
    // Jedinica u bici, u rezervnom sastavu ili već na putu ne dobija novo naređenje.
    const isOrderable = (id) => {
      const unit = unitById.get(id);
      return Boolean(nodeById.get(id)) && unit.zone === 'active' && unit.engagedBattleId == null && !isOnTheWay(nodeById.get(id));
    };
    const cities = (record.cities ?? []).filter((city) => stateIds.has(Number(city.stateId)));
    const moves = buildModeMoves({
      index, positions, levelKey, memberIds: new Set(members.map((member) => member.id)), relocation: { members, unitById, cities, positions, isOrderable }
    });
    return describeModes({ rows: branchRows, members, moves }).filter((mode) => levelKey === 'units' || mode.key !== 'relocate');
  }, [branchRows, index, levelKey, members, nodeById, positions, record.cities, stateIds]);

  const mode = modes.find((entry) => entry.key === modeKey && entry.moves.length > 0) ?? null;
  const planned = mode?.moves ?? NO_MOVES;
  const acceptedIds = useMemo(() => new Set(planned.map((move) => move.memberId).filter((id) => !rejected.has(id))), [planned, rejected]);
  const preview = useMemo(() => describeMoves({ rows: branchRows, members, moves: planned, acceptedIds }), [branchRows, members, planned, acceptedIds]);

  const choose = (key) => {
    setRejected(NONE);
    setAfter(true);
    setModeKey(key);
  };
  const toggle = (id) => setRejected((current) => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  const setLevel = (key) => {
    choose(null);
    setWantedLevel(key);
  };
  return { ...preview, acceptedIds, choose, isAfter: Boolean(mode) && isAfter, levelKey, levels, mode, modes, setAfter, setLevel, toggle };
}

export default useReorganization;
