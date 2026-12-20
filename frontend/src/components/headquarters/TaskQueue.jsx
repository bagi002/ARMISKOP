import { Link } from 'react-router-dom';
import { TOUR } from '../../tutorial/tutorialTargets';
import { requestOpenDecision, requestOpenDispatch } from '../../utils/dispatchUi';
import { countAwaiting, limitTaskRows } from '../../utils/headquartersTasksUi';
import { requestOpenInboundMail } from '../../utils/inboundMailUi';
import { GameButton, GamePanel, ViewState } from '../ui';
import PanelHead from './PanelHead';

// Stavka vodi na stranicu (`to`) ili otvara dosije u ljusci (`action`).
export function TaskTarget({ to, action, onOpenInbox, className, children, ...rest }) {
  if (to) return <Link className={className} to={to} {...rest}>{children}</Link>;
  const open = () => {
    if (action.type === 'inbox') onOpenInbox(action.id);
    else if (action.type === 'inbound-mail') requestOpenInboundMail(action.id ?? null);
    else if (action.id) requestOpenDecision(action.id);
    else requestOpenDispatch();
  };
  return <button type="button" className={className} onClick={open} {...rest}>{children}</button>;
}

function TaskRow({ item, showState, onOpenInbox }) {
  const states = showState ? item.states.map((state) => state.name).join(', ') : '';
  return (
    <li>
      <TaskTarget className="hq-task" to={item.to} action={item.action} onOpenInbox={onOpenInbox}>
        <span className="hq-task-title" title={item.title}>{item.title}</span>
        <span className="hq-task-info">
          {states ? <span className="hq-task-state" title={states}>{states}</span> : null}
          {item.meta ? <span>{item.meta}</span> : null}
        </span>
        <span className="hq-task-arrow" aria-hidden="true">›</span>
      </TaskTarget>
    </li>
  );
}

function TaskGroup({ group, showState, onOpenInbox }) {
  const hidden = showState && group.hiddenStates.length ? `još ${group.hiddenCount}: ${group.hiddenStates.join(', ')}` : `još ${group.hiddenCount}`;
  return (
    <section className={`hq-task-group is-${group.key}`} aria-label={`${group.label}: ${group.count}`}>
      <TaskTarget className="hq-task-kind" to={group.to} action={group.action} onOpenInbox={onOpenInbox}>
        <strong>{group.count}</strong>
        <span>{group.label}</span>
        {group.hiddenCount ? <small title={hidden}>{hidden}</small> : null}
      </TaskTarget>
      {group.items.length ? (
        <ul>{group.items.map((item) => <TaskRow key={item.id} item={item} showState={showState} onOpenInbox={onOpenInbox} />)}</ul>
      ) : null}
    </section>
  );
}

// "Za ovaj potez" (REQ-SW-954): red zadataka po vrstama, svaki red vodi na svoju odluku, ponudu, pregovor ili rat.
// Ucitavanje, greska i stvarno prazan red su razlicita stanja (REQ-SW-602).
function TaskQueue({ summary, groups, isLoading, error, onRetry, hasStates = true, showState = false, hasProposals = false, onOpenInbox }) {
  const awaiting = countAwaiting(groups);
  const nothing = hasStates
    ? { title: 'Ništa ne čeka', message: 'Nema odluka, predloga ni ponuda za tebe.' }
    : { title: 'Bez države', message: 'Ovaj igrač ne vodi nijednu državu. Kartu i hroniku i dalje možeš pratiti.' };
  return (
    <GamePanel main className={`hq-tasks${showState ? ' has-states' : ''}`} data-tour={TOUR.hqMyState}>
      <PanelHead title="Za ovaj potez" note={summary && awaiting ? `čeka odgovor: ${awaiting}` : null}
        action={hasProposals ? <GameButton size="small" variant="ghost" onClick={() => onOpenInbox()}>Svi predlozi</GameButton> : null} />
      <ViewState isLoading={isLoading} error={error} hasData={Boolean(summary)} isEmpty={!groups.length} onRetry={onRetry}
        errorTitle="Odluke i ponude nisu učitane" loadingMessage="Učitavanje odluka i ponuda…" empty={nothing}>
        {() => (
          <div className="hq-task-groups">
            {awaiting ? null : <p className="hq-task-none">{nothing.title}. {nothing.message}</p>}
            {limitTaskRows(groups).map((group) => <TaskGroup key={group.key} group={group} showState={showState} onOpenInbox={onOpenInbox} />)}
          </div>
        )}
      </ViewState>
    </GamePanel>
  );
}

export default TaskQueue;
