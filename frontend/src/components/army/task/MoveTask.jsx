import { useMemo, useState } from 'react';
import { describeSelection } from '../../../utils/armyFormationBoardUi';
import { listMoveTargets, toParentId } from '../../../utils/armyFormationMoveUi';
import { formatKm } from '../../../utils/armyFormationPositionsUi';
import TaskPanel from './TaskPanel';

// Premještanje izbora (REQ-SW-1361, REQ-SW-1417): formacije po udaljenosti, nemoguće na kraju sa razlogom. Jedan klik premješta.
function MoveTask({ work, isSaving, onMove }) {
  const { index, positions, summary: { roots } } = work.formations;
  const [removeEmptied, setRemoveEmptied] = useState(false);
  const targets = useMemo(() => listMoveTargets(index, roots, positions), [index, roots, positions]);
  const move = async (targetId) => {
    if (await onMove(roots, toParentId(targetId), removeEmptied)) work.finish('move');
  };
  return (
    <TaskPanel ref={work.panelRef} task="move" title="Premjesti" note={`U koju formaciju ide ${describeSelection(index, roots)}?`} backLabel="Izbor" onBack={work.back}
      footer={(
        <label className="ks-formation-check">
          <input type="checkbox" checked={removeEmptied} onChange={(event) => setRemoveEmptied(event.target.checked)} />
          Ukloni formaciju koja ostane prazna
        </label>
      )}>
      <ul className="ks-formation-targets" aria-label="Prebaci izbor u formaciju">
        {targets.map((target) => (
          <li key={target.id} className={target.error ? 'is-blocked' : undefined}>
            <button type="button" disabled={isSaving || Boolean(target.error)} aria-label={target.error ? undefined : `Prebaci u: ${target.name}`} onClick={() => move(target.id)}>
              <strong>{target.name}</strong>
              <small>{target.error || (target.km === null ? '' : formatKm(target.km))}</small>
              {target.error ? null : <span>Prebaci ›</span>}
            </button>
          </li>
        ))}
      </ul>
    </TaskPanel>
  );
}

export default MoveTask;
