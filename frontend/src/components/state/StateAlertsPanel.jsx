import { Link } from 'react-router-dom';
import { cityPath } from '../../utils/cityEconomyUi';
import { buildStateAlerts } from '../../utils/stateAlertsUi';
import DashCard from './DashCard';

const TONE_LABEL = { bad: 'Hitno', warn: 'Paznja', info: 'Predlog' };

function AlertAction({ simulationId, action, onOpenTab }) {
  if (!action) return null;
  if (action.cityId) {
    return (
      <Link to={`${cityPath(simulationId, action.cityId)}?tab=universities&university=new`} className="button secondary state-alert-action">
        {action.label}
      </Link>
    );
  }
  return <button type="button" className="button secondary state-alert-action" onClick={() => onOpenTab(action.tab)}>{action.label} →</button>;
}

// Sta trazi paznju: najhitnije prvo, svaka stavka sa jednom akcijom (REQ-SW-259).
function StateAlertsPanel({ simulationId, state, education, onOpenTab }) {
  const alerts = buildStateAlerts(state, education);
  const urgent = alerts.filter((alert) => alert.tone === 'bad').length;
  return (
    <DashCard
      title="Sta trazi paznju"
      meta={alerts.length === 0 ? 'sve je u redu' : `${alerts.length} stavki${urgent > 0 ? ` · ${urgent} hitno` : ''}`}
      className={`state-alerts-card ${alerts.length === 0 ? 'calm' : ''}`}
    >
      {alerts.length === 0 ? (
        <div className="state-alerts-calm">
          <span className="state-alert-dot good" aria-hidden="true" />
          <p><strong>Drzava je stabilna.</strong> <span className="muted-text">Nema fabrika u padu, okupacije ni velike nezaposlenosti.</span></p>
        </div>
      ) : (
        <ul className="state-alerts-list">
          {alerts.map((alert) => (
            <li key={alert.key} className={`state-alert ${alert.tone}`}>
              <span className="state-alert-tag">{TONE_LABEL[alert.tone]}</span>
              <div className="state-alert-text">
                <strong>{alert.title}</strong>
                <span>{alert.detail}</span>
              </div>
              <AlertAction simulationId={simulationId} action={alert.action} onOpenTab={onOpenTab} />
            </li>
          ))}
        </ul>
      )}
    </DashCard>
  );
}

export default StateAlertsPanel;
