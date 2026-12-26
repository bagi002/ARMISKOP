import { forwardRef, useMemo, useState } from 'react';
import useSelectionActions from '../../../hooks/useSelectionActions';
import { describeSelection } from '../../../utils/armyFormationBoardUi';
import { listMoveTargets, toParentId } from '../../../utils/armyFormationMoveUi';
import { formatKm } from '../../../utils/armyFormationPositionsUi';
import { formatFillWithShortage } from '../../../utils/armyNodeFormationUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { GameButton } from '../../ui';
import ArmyNodeActions from '../node/ArmyNodeActions';

// Traka izbora uz stablo preko cijelog ekrana (REQ-SW-1370): premještanje, nova formacija i sve radnje jednog čvora u jednom redu.
// Više izabranih grupa dobija iste brze radnje kao u ploči (REQ-SW-1469).
const ArmyTreeActions = forwardRef(function ArmyTreeActions({ formations, commandCenter, nodeActions, isSaving, onBatch, onMove, onCreateFormation }, ref) {
  const { index, positions, selection, summary } = formations;
  const { roots } = summary;
  const [targetId, setTargetId] = useState('');
  const targets = useMemo(() => listMoveTargets(index, roots, positions), [index, roots, positions]);
  const target = targets.find((entry) => String(entry.id) === targetId && !entry.error) ?? null;
  const hasBranch = roots.some((id) => index.groupsById.get(id).branchKind);
  const { actions, node, run } = useSelectionActions({ formations, commandCenter, nodeActions, onBatch });
  const batchActions = node ? [] : actions.filter(({ key }) => !['move', 'create'].includes(key));
  const move = () => {
    onMove(roots, toParentId(target.id));
    setTargetId('');
  };
  return (
    <section ref={ref} tabIndex={-1} className="ks-panel ks-tree-actions" aria-label="Izabrane jedinice">
      <h2>{describeSelection(index, roots)}</h2>
      <span>Popuna <strong>{formatFillWithShortage(summary.fill, summary.missing)}</strong></span>
      <span>Ljudi <strong>{formatRoundedNumber(summary.personnel)}</strong></span>
      {hasBranch ? null : (
        <>
          <select value={target ? targetId : ''} onChange={(event) => setTargetId(event.target.value)} aria-label="Prebaci izbor u formaciju">
            <option value="">Prebaci u…</option>
            {targets.filter(({ error }) => !error).map(({ id, name, km }) => <option key={id} value={id}>{km === null ? name : `${name} · ${formatKm(km)}`}</option>)}
          </select>
          <GameButton size="small" variant="primary" disabled={isSaving || !target} onClick={move}>Prebaci</GameButton>
          <GameButton size="small" disabled={isSaving} title="Napravi formaciju i odmah prebaci izbor u nju" onClick={() => onCreateFormation({})}>Nova formacija</GameButton>
        </>
      )}
      {batchActions.map((entry) => <GameButton key={entry.key} size="small" disabled={isSaving || Boolean(entry.error)} title={entry.error || entry.hint} onClick={() => run(entry)}>{entry.label}</GameButton>)}
      {node ? <ArmyNodeActions commandCenter={commandCenter} isSaving={isSaving} {...nodeActions} /> : null}
      <GameButton size="small" variant="ghost" onClick={selection.clear}>Poništi izbor</GameButton>
    </section>
  );
});

export default ArmyTreeActions;
