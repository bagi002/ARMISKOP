import { TREATY_KINDS, TREATY_STATUS_LABELS, describeTreaty } from '../../utils/diplomacyUi';
import { resolveTreatyCancelState, resolveTreatyTone } from '../../utils/diplomacyAccessUi';
import { Chip, GameButton } from '../ui';

// Sporazumi (REQ-SW-371, REQ-SW-576); savez bez najave raskida nudi "Najavi raskid" strani koja je moja (GM svima).
function TreatyList({ treaties, names, access, busy, onCancelAlliance, actingStateId = null, emptyText = 'Nema sporazuma.' }) {
  if (!treaties?.length) return <p className="ui-muted">{emptyText}</p>;
  return (
    <ul className="diplomacy-list">
      {treaties.map((treaty) => {
        const hasNotice = treaty.status === 'active' && treaty.noticeTurn != null;
        const cancelBy = resolveTreatyCancelState(treaty, access, actingStateId);
        return (
          <li key={treaty.id} className={`diplomacy-item status-${treaty.status}`}>
            <div>
              <strong>{TREATY_KINDS[treaty.kind]?.label ?? treaty.kind}</strong>
              <span>{names.get(treaty.stateAId) ?? treaty.stateAId} - {names.get(treaty.stateBId) ?? treaty.stateBId}</span>
              <span className="ui-muted">{describeTreaty(treaty, names)}</span>
            </div>
            <div className="diplomacy-item-side">
              <Chip tone={hasNotice ? 'gold' : resolveTreatyTone(treaty.status)}>
                {hasNotice ? 'Najavljen raskid' : TREATY_STATUS_LABELS[treaty.status] ?? treaty.status}
              </Chip>
              {cancelBy !== null ? (
                <GameButton size="small" variant="danger" disabled={busy} onClick={() => onCancelAlliance(treaty, cancelBy)}>Najavi raskid</GameButton>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default TreatyList;
