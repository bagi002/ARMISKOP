import { useMemo, useState } from 'react';
import { listMoveTargets, toParentId } from '../../../utils/armyFormationMoveUi';
import { formatKm } from '../../../utils/armyFormationPositionsUi';
import { GameButton } from '../../ui';

// Sastav (REQ-SW-1361): formacije poređane po udaljenosti od izbora, sa razlogom kada prelazak nije moguć, i nova formacija od izbora.
function SelectionStructure({ formations, isSaving, onMove, onCreateFormation }) {
  const { index, positions, summary: { roots } } = formations;
  const [name, setName] = useState('');
  const [removeEmptied, setRemoveEmptied] = useState(false);
  const targets = useMemo(() => listMoveTargets(index, roots, positions), [index, roots, positions]);
  const hasBranch = roots.some((id) => index.groupsById.get(id).branchKind);
  const create = (event) => {
    event.preventDefault();
    onCreateFormation({ name: name.trim(), removeEmptied });
  };
  return (
    <section aria-labelledby="formacije-sastav">
      <h3 id="formacije-sastav">Sastav</h3>
      {hasBranch ? <p className="ui-muted">Vid vojske ostaje na vrhu vojske. Izaberi jedinice ili formacije ispod njega.</p> : (
        <>
          <ul className="ks-formation-targets" aria-label="Prebaci izbor u formaciju">
            {targets.map((target) => (
              <li key={target.id} className={target.error ? 'is-blocked' : undefined}>
                <span title={target.name}>{target.name}</span>
                <small>{target.error || (target.km === null ? '' : formatKm(target.km))}</small>
                {target.error ? null : <GameButton size="small" disabled={isSaving} aria-label={`Prebaci u: ${target.name}`} onClick={() => onMove(roots, toParentId(target.id), removeEmptied)}>Prebaci</GameButton>}
              </li>
            ))}
          </ul>
          <form className="ks-formation-create" onSubmit={create}>
            <input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} placeholder="Naziv (prazno: automatski)" aria-label="Naziv nove formacije" />
            <GameButton size="small" type="submit" disabled={isSaving} title="Napravi formaciju i odmah prebaci izabrane jedinice u nju">Nova formacija</GameButton>
          </form>
          <label className="ks-formation-check">
            <input type="checkbox" checked={removeEmptied} onChange={(event) => setRemoveEmptied(event.target.checked)} />
            Ukloni formaciju koja ostane prazna
          </label>
        </>
      )}
    </section>
  );
}

export default SelectionStructure;
