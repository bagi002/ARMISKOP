import { resolveObstacleAction } from '../../utils/mapEditorUi';
import { GameButton } from '../ui';
import AlertMark from '../ui/AlertMark';

// Poruka čuvanja ispod gornje trake (REQ-SW-1061): prepreka ima radnju koja vodi na korak ili polje,
// greška servera kaže da je nacrt sačuvan u editoru, uspjeh se najavljuje bez pomjeranja fokusa.
function MapEditorNotice({ notice, onAction, onDismiss }) {
  const isError = notice.type === 'error';
  const action = notice.kind === 'obstacle' ? resolveObstacleAction(notice.target) : null;
  return (
    <div className="me-notice-slot" aria-live="polite">
      {notice.text ? (
        <div className={`me-notice is-${notice.type}`} role={isError ? 'alert' : undefined}>
          {isError ? <AlertMark /> : <span className="me-notice-mark" aria-hidden="true" />}
          <p>{notice.text}</p>
          {action ? <GameButton size="small" onClick={() => onAction(action)}>{action.label}</GameButton> : null}
          <GameButton size="small" variant="ghost" onClick={onDismiss} aria-label="Zatvori poruku">Zatvori</GameButton>
        </div>
      ) : null}
    </div>
  );
}

export default MapEditorNotice;
