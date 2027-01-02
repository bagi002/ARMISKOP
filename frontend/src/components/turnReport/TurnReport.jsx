import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useReportTasks from '../../hooks/useReportTasks';
import { chronicleEditionPath } from '../../utils/chronicleArchiveUi';
import { requestOpenDecision, requestOpenDispatch } from '../../utils/dispatchUi';
import { ALL_STATES, buildReportView, selectTasks } from '../../utils/turnReport/turnReportView';
import { GameButton, GameModal, GameTabPanels, GameTabs, ViewState } from '../ui';
import ReportCash from './ReportCash';
import ReportNews from './ReportNews';
import ReportTasks, { ReportExpired, ReportRules } from './ReportTasks';

function ReportMetrics({ metrics }) {
  if (!metrics.length) return null;
  return (
    <dl className="tr-metrics">
      {metrics.map((metric) => (
        <div key={metric.key}><dt>{metric.label}</dt><dd>{metric.value}<span className={`tr-change is-${metric.tone}`}>{metric.change}</span></dd></div>
      ))}
    </dl>
  );
}

function ReportTechnology({ rows, onOpen }) {
  if (!rows.length) return null;
  return (
    <section className="tr-plate tr-technology-plate" aria-label="Tehnologija">
      <h3>Tehnologija</h3>
      <ul className="tr-list">
        {rows.map((row) => (
          <li key={row.key} className="tr-technology">
            <div className={`tr-change is-${row.tone}`}>{row.text}</div>
            <GameButton size="small" variant="ghost" onClick={() => onOpen(row.stateId)}>Otvori Nauku</GameButton>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReportBody({ view, tasks, onOpenTask, onOpenScience }) {
  return (
    <div className="tr-grid">
      <ReportCash view={view} />
      <div className="tr-column">
        <ReportExpired items={view.expired} />
        <ReportRules rows={view.rules} />
        <ReportTasks tasks={tasks} rows={selectTasks(tasks.rows, view.stateId)} showState={view.showState} onOpen={onOpenTask} />
      </div>
      <div className="tr-column">
        <ReportMetrics metrics={view.metrics} />
        <ReportTechnology rows={view.technology} onOpen={onOpenScience} />
        <ReportNews home={view.home} near={view.near} world={view.world} />
      </div>
    </div>
  );
}

// Zadržan Enter iz prethodnog prozora ne smije odmah pritisnuti glavnu radnju.
function ignoreHeldKey(event) {
  if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
}

// Izvještaj poteza (REQ-SW-1383): otvara se poslije Hronike i ostaje dok ga igrač ne zatvori. Redoslijed: kasa, šta je
// propalo, šta traži odgovor, šta se desilo kod nas i jedna vijest iz svijeta.
function TurnReport({ simulationId, turnNumber, record, onRetry, onClose }) {
  const { report, status, error } = record;
  const navigate = useNavigate();
  const { setInboxOpen } = useMultiplayer();
  const groupId = useId();
  const [selected, setSelected] = useState(ALL_STATES);
  const tasks = useReportTasks(simulationId, turnNumber ?? report?.turnNumber);
  const view = report ? buildReportView(report, selected) : null;
  const [first] = tasks.rows.filter((row) => !row.info);

  const go = (path) => {
    onClose();
    navigate(path);
  };
  const openTask = (row, isQueue = false) => {
    if (row.to) {
      go(row.to);
      return;
    }
    onClose();
    if (row.action.type === 'inbox') setInboxOpen(true, row.action.id);
    else if (row.action.id) requestOpenDecision(row.action.id, { isQueue });
    else requestOpenDispatch();
  };
  const goHome = () => go(`/simulations/${simulationId}`);
  const openScience = (stateId) => go(`/simulations/${simulationId}/states/${stateId}?tab=science`);
  const body = view ? <ReportBody view={view} tasks={tasks} onOpenTask={openTask} onOpenScience={openScience} /> : null;

  return (
    <GameModal isOpen onClose={onClose} className="turn-report" title={report ? `Izvještaj poteza ${report.turnNumber}` : 'Izvještaj poteza'}
      subtitle={view ? [view.title, view.date].filter(Boolean).join(' · ') : null}
      footer={(
        <div className="tr-actions" onKeyDown={ignoreHeldKey}>
          <GameButton variant="primary" data-autofocus="" onClick={first ? () => openTask(first, true) : goHome}>{first ? 'Riješi zahtjeve' : 'Na Središte'}</GameButton>
          {report ? <GameButton onClick={() => go(chronicleEditionPath(simulationId, report.turnNumber))}>Otvori hroniku</GameButton> : null}
          {first ? <GameButton onClick={goHome}>Na Središte</GameButton> : null}
        </div>
      )}>
      <ViewState isLoading={status === 'loading'} error={error} hasData={status === 'ready' || Boolean(report)} isEmpty={!view} onRetry={onRetry}
        errorTitle="Izvještaj nije učitan" loadingMessage="Učitavanje izvještaja…"
        empty={{ title: 'Još nema izvještaja', message: 'Prvi stiže čim se obračuna sljedeći potez: kasa, zahtjevi i vijesti na jednom mjestu.' }}>
        {() => view.tabs.length ? (
          <>
            <GameTabs tabs={view.tabs} activeKey={view.selectedKey} onChange={setSelected} label="Država" groupId={groupId} />
            <GameTabPanels tabs={view.tabs} groupId={groupId} activeKey={view.selectedKey}>{body}</GameTabPanels>
          </>
        ) : body}
      </ViewState>
    </GameModal>
  );
}

export default TurnReport;
