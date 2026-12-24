import { Link } from 'react-router-dom';
import { useTurnReportControls } from '../../context/TurnReportContext';
import { TOUR } from '../../tutorial/tutorialTargets';
import { chronicleEditionPath } from '../../utils/chronicleArchiveUi';
import { STORY_CATEGORY_LABELS } from '../../utils/headquartersUi';
import { buildHomeChanges } from '../../utils/headquartersChangesUi';
import { GameButton, GamePanel, ViewState } from '../ui';
import PanelHead from './PanelHead';

function ChangeMetrics({ metrics }) {
  return (
    <ul className="hq-change-metrics" aria-label="Promjene od prošlog poteza">
      {metrics.map(({ key, label, value, change, tone, to }) => {
        const body = <><span>{label}</span><strong>{value}</strong><em className={`is-${tone}`}>{change}</em></>;
        return <li key={key}>{to ? <Link to={to}>{body}</Link> : <span className="hq-change-metric">{body}</span>}</li>;
      })}
    </ul>
  );
}

function ChangeEvents({ events }) {
  return (
    <ul className="hq-change-events" aria-label="Događaji kod nas">
      {events.map(({ key, category, title, body, to }) => {
        const text = <><span className="hq-feed-tag">{STORY_CATEGORY_LABELS[category] ?? category}</span><strong>{title}</strong>{body ? <span className="hq-change-body">{body}</span> : null}</>;
        return <li key={key}>{to ? <Link to={to}>{text}</Link> : <span className="hq-change-event">{text}</span>}</li>;
      })}
    </ul>
  );
}

// „Šta se promijenilo kod mene“ (REQ-SW-1423): bez vijesti iz svijeta. Kad događaja nema, traka je jedan red, a karta veća.
// Uz „Stanje države“ (REQ-SW-1445) brojevi su tamo, a ovdje samo događaji.
function StateChanges({ simulationId, stateId, eventsOnly = false }) {
  const controls = useTurnReportControls();
  const { report = null, status = 'ready', error = '' } = controls?.record ?? {};
  const changes = buildHomeChanges(report, stateId, simulationId);
  const isCompact = !changes?.events.length;
  const quietNote = changes?.hasEdition ? 'Hronika ovog poteza nema događaja kod nas.' : 'Izdanje Hronike za ovaj potez još nije stiglo.';
  return (
    <GamePanel className={`hq-changes${isCompact ? ' is-compact' : ''}${eventsOnly ? ' is-events' : ''}`} data-tour={TOUR.hqFeed}>
      <PanelHead title="Šta se promijenilo kod mene" note={changes ? [changes.date, `potez ${changes.turnNumber}`].filter(Boolean).join(' · ') : null} action={(
        <span className="hq-feed-actions">
          {controls ? <GameButton size="small" onClick={controls.open}>Izvještaj poteza{changes?.moreCount ? ` · još ${changes.moreCount}` : ''}</GameButton> : null}
          <GameButton size="small" to={chronicleEditionPath(simulationId, report?.turnNumber)}>Otvori hroniku</GameButton>
        </span>
      )} />
      <ViewState isLoading={status === 'loading'} error={error} hasData={status === 'ready' || Boolean(report)} onRetry={controls?.reload}
        errorTitle="Promjene nisu učitane" loadingMessage="Učitavanje promjena…">
        {() => !changes ? <p className="hq-change-quiet">Promjena još nema. Prve stižu kad se obračuna ovaj potez.</p> : (
          <div className="hq-change-body-grid">
            {eventsOnly ? null : <ChangeMetrics metrics={changes.metrics} />}
            {isCompact ? <p className="hq-change-quiet">{quietNote}</p>
              : <ChangeEvents events={changes.events} />}
          </div>
        )}
      </ViewState>
    </GamePanel>
  );
}

export default StateChanges;
