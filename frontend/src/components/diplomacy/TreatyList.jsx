import { TREATY_KINDS, TREATY_STATUS_LABELS, describeTreaty } from '../../utils/diplomacyUi';

// Sporazumi (REQ-SW-371); savez bez najave raskida nudi "Najavi raskid" kada je izmjena dozvoljena.
function TreatyList({ treaties, names, canAct, busy, onCancelAlliance, actingStateId = null, emptyText = 'Nema sporazuma.' }) {
  if (!treaties?.length) return <p className="muted-text">{emptyText}</p>;
  return (
    <ul className="diplomacy-list">
      {treaties.map((treaty) => {
        const canCancel = canAct && treaty.status === 'active' && treaty.kind === 'alliance' && treaty.noticeTurn === null;
        return (
          <li key={treaty.id} className={`diplomacy-item status-${treaty.status}`}>
            <div>
              <strong>{TREATY_KINDS[treaty.kind]?.label ?? treaty.kind}</strong>
              <span>{names.get(treaty.stateAId) ?? treaty.stateAId} - {names.get(treaty.stateBId) ?? treaty.stateBId}</span>
              <span className="muted-text">{describeTreaty(treaty, names)}</span>
            </div>
            <div className="diplomacy-item-side">
              <span className="diplomacy-badge">{TREATY_STATUS_LABELS[treaty.status] ?? treaty.status}</span>
              {canCancel ? (
                <button type="button" className="button secondary" disabled={busy}
                  onClick={() => onCancelAlliance(treaty, actingStateId ?? treaty.stateAId)}>
                  Najavi raskid
                </button>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default TreatyList;
