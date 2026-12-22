import { useMemo, useState } from 'react';
import { buildRegroupPlan, findWidestFormation, listRegroupLevels, previewRegroup } from '../utils/armyRegroupUi';

const NONE = Object.freeze(new Set());

// Prijedlog pregrupisavanja po teritoriji (REQ-SW-1362): sve stavke su prihvaćene dok ih igrač ne skine.
function useRegroupProposal(index, positions) {
  const [levelKey, setLevelKey] = useState('units');
  const [rejected, setRejected] = useState(NONE);
  const levels = useMemo(() => listRegroupLevels(index, positions), [index, positions]);
  const activeKey = levels.some((level) => level.key === levelKey) ? levelKey : levels[0]?.key ?? 'units';
  const plan = useMemo(() => buildRegroupPlan(index, positions, activeKey), [index, positions, activeKey]);
  const acceptedIds = useMemo(() => new Set(plan.moves.map((move) => move.memberId).filter((id) => !rejected.has(id))), [plan, rejected]);
  const preview = useMemo(() => previewRegroup(index, plan, acceptedIds), [index, plan, acceptedIds]);
  const widest = useMemo(() => findWidestFormation(index, plan), [index, plan]);
  const toggle = (id) => setRejected((current) => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  const setLevel = (key) => {
    setRejected(NONE);
    setLevelKey(key);
  };
  return { levels, levelKey: activeKey, setLevel, acceptedIds, toggle, widest, ...preview };
}

export default useRegroupProposal;
