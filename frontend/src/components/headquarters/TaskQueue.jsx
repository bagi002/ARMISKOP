import { useState } from 'react';
import { Link } from 'react-router-dom';
import { TOUR } from '../../tutorial/tutorialTargets';
import { requestOpenDecision, requestOpenDispatch } from '../../utils/dispatchUi';
import { describeRowDeadline, describeTaskCount } from '../../utils/headquartersDecisionUi';
import { countAwaiting, isNothingWaiting, limitTaskRows } from '../../utils/headquartersTasksUi';
import { requestOpenInboundMail } from '../../utils/inboundMailUi';
import { GameButton, GamePanel, ViewState } from '../ui';
import PanelHead from './PanelHead';

// Stavka vodi na stranicu (`to`) ili otvara dosije u ljusci (`action`).
export function TaskTarget({ to, action, onOpenInbox, onOpen, className, children, ...rest }) {
  if (to) return <Link className={className} to={to} onClick={onOpen} {...rest}>{children}</Link>;
  const open = () => {
    onOpen?.();
    if (action.type === 'inbox') onOpenInbox(action.id);
    else if (action.type === 'inbound-mail') requestOpenInboundMail(action.id ?? null);
    else if (action.id) requestOpenDecision(action.id, { isQueue: Boolean(action.isQueue) });
    else requestOpenDispatch();
  };
  return <button type="button" className={className} onClick={open} {...rest}>{children}</button>;
}

// Izvor koji nije učitan mora da se vidi: bez njega spisak nije potpun.
export function FailedSources({ sources, onRetry }) {
  if (!sources?.length) return null;
  return (
    <p className="ks-hq-stale" role="status">
      Nije učitano: {sources.join(', ')}. Spisak nije potpun. <GameButton size="small" variant="ghost" onClick={onRetry}>Pokušaj ponovo</GameButton>
    </p>
  );
}

// Zajednički prikazi po vrsti, sa brojem stavki u svakom.
export function TaskRegisters({ registers, onOpenInbox }) {
  if (!registers?.length) return null;
  return (
    <details className="ks-hq-registers">
      <summary>Registri i pošta</summary>
      <ul>{registers.map((entry) => (
        <li key={entry.key}><TaskTarget to={entry.to} action={entry.action} onOpenInbox={onOpenInbox}>{entry.label} · {entry.count}</TaskTarget></li>
      ))}</ul>
    </details>
  );
}

function TaskRow({ item, showState, onOpenInbox }) {
  const states = showState ? item.states.map((state) => state.name).join(', ') : '';
  const note = describeRowDeadline(item) || item.detail;
  return (
    <li>
      <TaskTarget className="hq-task" to={item.to} action={item.action} onOpenInbox={onOpenInbox}>
        <span className="hq-task-title" title={[item.title, item.detail].filter(Boolean).join(' · ')}>{item.title}</span>
        <span className="hq-task-info">
          {states ? <span className="hq-task-state" title={states}>{states}</span> : null}
          {note ? <span>{note}</span> : null}
        </span>
        <span className="hq-task-arrow">{item.label}</span>
      </TaskTarget>
    </li>
  );
}

function TaskGroup({ group, showState, onOpenInbox, onHide }) {
  const hidden = showState && group.hiddenStates.length ? `još ${group.hiddenCount}: ${group.hiddenStates.join(', ')}` : `još ${group.hiddenCount}`;
  return (
    <section className={`hq-task-group is-${group.key}`} aria-label={`${group.label}: ${group.count}`}>
      <div className="hq-task-kind">
        <strong>{group.count}</strong>
        <span>{group.label}</span>
        {group.hiddenCount ? <small title={hidden}>{hidden}</small> : null}
        {group.key === 'better' ? <GameButton variant="ghost" size="small" className="hq-task-hide" onClick={() => onHide(group.items)}>Sakrij na pet poteza</GameButton> : null}
      </div>
      <ul>{group.items.map((item) => <TaskRow key={item.key} item={item} showState={showState} onOpenInbox={onOpenInbox} />)}</ul>
    </section>
  );
}

// "Za ovaj potez" na starom prikazu (REQ-SW-1401): isti spisak i isti redoslijed kao na Komandnom stolu.
// Ucitavanje, greska i stvarno prazan red su razlicita stanja (REQ-SW-602).
function TaskQueue({ summary, groups, registers, isLoading, error, onRetry, hasStates = true, showState = false, hasProposals = false, onOpenInbox, onHide, hiddenCount = 0, onRestore }) {
  const [showAll, setShowAll] = useState(false);
  const awaiting = countAwaiting(groups);
  const nothing = hasStates
    ? { title: 'Ništa ne čeka', message: 'Nema odluka, predloga ni ponuda za tebe.' }
    : { title: 'Bez države', message: 'Ovaj igrač ne vodi nijednu državu. Kartu i hroniku i dalje možeš pratiti.' };
  const shown = limitTaskRows(groups, showAll ? Infinity : undefined);
  const isCut = shown.some((group) => group.hiddenCount);
  return (
    <GamePanel main className={`hq-tasks${showState ? ' has-states' : ''}`} data-tour={TOUR.hqMyState}>
      <PanelHead title="Za ovaj potez" note={summary && awaiting ? describeTaskCount(awaiting) : null}
        action={hasProposals ? <GameButton size="small" variant="ghost" onClick={() => onOpenInbox()}>Svi predlozi</GameButton> : null} />
      <ViewState isLoading={isLoading} error={error} hasData={Boolean(summary)} onRetry={onRetry}
        errorTitle="Odluke i ponude nisu učitane" loadingMessage="Učitavanje odluka i ponuda…">
        {() => (
          <div className="hq-task-groups">
            <FailedSources sources={summary.tasks?.failedSources} onRetry={onRetry} />
            {isNothingWaiting(summary, groups) ? <p className="hq-task-none">{nothing.title}. {nothing.message}</p> : null}
            {shown.map((group) => <TaskGroup key={group.key} group={group} showState={showState} onOpenInbox={onOpenInbox} onHide={onHide} />)}
            {isCut || showAll ? <GameButton size="small" variant="ghost" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? 'Prikaži manje' : 'Prikaži sve'}</GameButton> : null}
            {hiddenCount ? <GameButton size="small" variant="ghost" onClick={onRestore}>Vrati sakrivene savjete ({hiddenCount})</GameButton> : null}
            <TaskRegisters registers={registers} onOpenInbox={onOpenInbox} />
          </div>
        )}
      </ViewState>
    </GamePanel>
  );
}

export default TaskQueue;
