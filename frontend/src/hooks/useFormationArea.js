import { useMemo, useRef, useState } from 'react';
import { issueUnitOrder } from '../api/simulationMovementApi';
import { isCellArea, thinAreaPoints } from '../../../shared/military/formationArea.js';
import { NEUTRAL_COLOR, buildAreaOutline, describeSavedArea, listPeerAreas, planFormationArea } from '../utils/armyAreaUi';
import { planAreaReturn } from '../utils/armyBorderPlanUi';
import { runForGroups } from '../utils/mapOrderUi';
import useEscapeLayer from './useEscapeLayer';

const MIN_LINE_POINTS = 6;
const LINE_STEP_PX = 5;
const DRAW_HINT = 'Prevuci mišem oko prostora koji formacija treba da drži. Shift i prevlačenje pomjeraju kartu, a točkić je približava.';

// Prostor izabrane formacije (REQ-SW-1377): crtanje linije na karti, pa prijedlog rasporeda i jedna potvrda.
// Rad važi samo za formaciju za koju je započet; promjena izbora ga napušta.
function useFormationArea({ formations, simulationId, onBatch }) {
  const { branchRows, layout, mapState: { record }, mapUnits, positions, stateIds, summary, territory, territoryView, isPeace, canMove } = formations;
  const [work, setWork] = useState(null);
  const [message, setMessage] = useState('');
  const line = useRef([]);
  const row = summary.roots.length === 1 ? branchRows.find((entry) => entry.id === summary.roots[0] && entry.kind === 'formation' && entry.unitCount > 0) : null;
  const isAvailable = Boolean(row && record.map && positions && mapUnits.commandable.length);
  const active = isAvailable && work?.id === row.id ? work : null;
  const isDrawing = active?.phase === 'draw';
  const saved = isAvailable ? row.group.mapArea ?? null : null;

  // Prostor nastao pomjeranjem granice se ne dijeli iznova: vraćaju se samo jedinice koje su van njega (REQ-SW-1434).
  const plan = useMemo(() => (active?.phase === 'plan' ? (active.usesSaved && isCellArea(active.points) ? planAreaReturn : planFormationArea)({
    record, rows: branchRows, layout, mapUnits, positions, stateIds, formationId: active.id, points: active.points, usesSaved: active.usesSaved, isPeace, canMove
  }) : null), [active, record, branchRows, layout, mapUnits.nodes, positions, stateIds]); // eslint-disable-line react-hooks/exhaustive-deps
  const status = useMemo(() => (saved ? describeSavedArea({
    units: summary.units, nodeById: new Map(mapUnits.nodes.map((node) => [node.id, node])), points: saved, positions
  }) : null), [saved, summary.units, mapUnits.nodes, positions]);

  const cancel = () => { setWork(null); setMessage(''); };
  useEscapeLayer(Boolean(active), cancel);
  const draw = () => {
    mapUnits.cancelPending();
    setMessage('');
    line.current = [];
    setWork({ id: row.id, phase: 'draw', points: [] });
  };
  const showLine = () => setWork({ id: row.id, phase: 'draw', points: [...line.current] });
  const tool = isDrawing ? {
    onDown: ({ x, y }) => { line.current = [[x, y]]; setMessage(''); showLine(); },
    onMove: ({ x, y, scale }) => {
      const [lastX, lastY] = line.current.at(-1);
      if (Math.hypot(x - lastX, y - lastY) * scale < LINE_STEP_PX) return;
      line.current.push([x, y]);
      showLine();
    },
    onUp: () => {
      const points = line.current.length >= MIN_LINE_POINTS ? thinAreaPoints(line.current) : null;
      line.current = [];
      if (points) return setWork({ id: row.id, phase: 'plan', points });
      setMessage('Linija je prekratka. Drži dugme miša i obiđi cijeli prostor.');
      return showLine();
    },
    onCancel: () => { line.current = []; showLine(); }
  } : null;

  // Naređenja idu prva: izmjena vojske poslije njih ponovo učitava jedinice, već sa novim naređenjima.
  const apply = async () => {
    const orders = new Map(plan.moves.map((move) => [move.memberId, move.order]));
    if (orders.size) await mapUnits.runTask(() => runForGroups(plan.moves.map((move) => move.node), (node) => issueUnitOrder(simulationId, node.armyId, node.id, orders.get(node.id))));
    if (!plan.usesSaved) await onBatch({ action: 'area', groupIds: [plan.formationId], area: plan.points });
    cancel();
  };

  const color = layout.find((entry) => entry.id === row?.id)?.color ?? NEUTRAL_COLOR;
  const area = active?.points ?? saved;
  const outline = useMemo(() => (area && (isCellArea(area) || area.length > 1) ? { ...buildAreaOutline({ area, map: record.map, color }), isOpen: isDrawing } : null), [area, record.map, color, isDrawing]);
  // Dok igrač crta i provjerava prostor, vidi šta su već dobile formacije istog ranga, i kad su njihove jedinice stigle (REQ-SW-1515).
  const activeId = active?.id ?? null;
  const peers = useMemo(() => (activeId === null ? [] : listPeerAreas({
    rows: branchRows, peerIds: territoryView.peersOf(activeId), map: record.map, positions, colorById: territory?.colorById
  })), [activeId, branchRows, record.map, positions, territory]); // eslint-disable-line react-hooks/exhaustive-deps
  return {
    peers, row, isAvailable, isDrawing, saved, status, plan, message, tool, cancel, draw, apply,
    hint: isDrawing ? DRAW_HINT : null,
    outline,
    redeploy: () => setWork({ id: row.id, phase: 'plan', points: saved, usesSaved: true }),
    remove: () => onBatch({ action: 'area', groupIds: [row.id], area: null })
  };
}

export default useFormationArea;
