import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TOUR } from '../../tutorial/tutorialTargets';
import { HQ_DECISION_PARAM } from '../../utils/headquartersReturnUi';
import { describeRowDeadline, describeTaskCount } from '../../utils/headquartersDecisionUi';
import { countAwaiting, isNothingWaiting } from '../../utils/headquartersTasksUi';
import KomandaSymbol from '../komanda/KomandaSymbol';
import { EmptyState, GameButton, ViewState } from '../ui';
import { FailedSources, TaskRegisters, TaskTarget } from './TaskQueue';

function LeadDecision({ row, showState, onOpenInbox }) {
  const facts = [showState && row.states.length ? row.states.map((state) => state.name).join(', ') : null, row.detail, row.urgent ? null : describeRowDeadline(row)];
  return (
    <li>
      <article className="ks-hq-lead">
        <h3 title={row.title}><KomandaSymbol name={row.symbol} /> {row.title}</h3>
        {facts.some(Boolean) ? <p>{facts.filter(Boolean).join(' · ')}</p> : null}
        {row.consequence ? <p className="ks-hq-consequence">{row.consequence}</p> : null}
        <TaskTarget className="ui-button variant-primary" to={row.to} action={row.action} onOpenInbox={onOpenInbox} data-hq-row={row.key}>
          {row.label}
        </TaskTarget>
      </article>
    </li>
  );
}

function DecisionRow({ row, showState, onOpenInbox, onHide }) {
  const meta = [showState ? row.states.map((state) => state.name).join(', ') : null, row.urgent ? null : describeRowDeadline(row), row.detail].filter(Boolean).join(' · ');
  return (
    <li className={onHide ? 'ks-hq-advice' : undefined}>
      <TaskTarget className="ks-hq-row" to={row.to} action={row.action} onOpenInbox={onOpenInbox} data-hq-row={row.key}>
        <KomandaSymbol name={row.symbol} />
        <span><strong title={row.title}>{row.title}</strong>{meta ? <span className="ks-hq-row-meta" title={meta}>{meta}</span> : null}</span>
        <span className="ks-hq-go">{row.label}</span>
      </TaskTarget>
      {onHide ? <GameButton variant="ghost" size="small" aria-label={`Sakrij na pet poteza: ${row.title}`} title="Sakrij na pet poteza" onClick={() => onHide([row])}>Sakrij</GameButton> : null}
    </li>
  );
}

// „Za ovaj potez“ (REQ-SW-1401): grupe po hitnosti; prva stavka koja čeka odgovor je istaknuta sa posljedicom.
function HeadquartersDecisionQueue({
  rows, groups, registers, summary, isLoading, error, onRetry, hasStates, showState, stale, hasProposals, onOpenInbox, onHide, hiddenCount, onRestore, children
}) {
  const [params] = useSearchParams();
  const returnKey = params.get(HQ_DECISION_PARAM);
  const hasReturn = rows.some(({ key }) => key === returnKey);
  const queueRef = useRef(null);
  const titleRef = useRef(null);
  const isReady = Boolean(summary || error);
  useEffect(() => {
    if (!returnKey || !isReady) return;
    const item = hasReturn && [...queueRef.current.querySelectorAll('[data-hq-row]')]
      .find((target) => target.getAttribute('data-hq-row') === returnKey);
    if (item) {
      item.focus();
      return;
    }
    titleRef.current.focus();
  }, [returnKey, hasReturn, isReady]);

  const awaiting = countAwaiting(groups);
  const lead = rows.find((row) => !row.info && row.group !== 'better');
  return (
    <section className="ks-plate ks-hq-queue" aria-label="Red odluka" ref={queueRef} data-tour={TOUR.hqMyState}>
      <header className="ks-hq-panel-head">
        <div><h2 ref={titleRef} tabIndex={-1}>Za ovaj potez</h2>
          {awaiting ? <p>{describeTaskCount(awaiting)}</p> : null}
        </div>
        {hasProposals ? <GameButton variant="ghost" size="small" onClick={() => onOpenInbox()}>Svi predlozi</GameButton> : null}
      </header>
      {stale && summary ? <p className="ks-hq-stale" role="status">Zastarjelo stanje · prikazani su posljednji dostupni podaci.</p> : null}
      <FailedSources sources={summary?.tasks?.failedSources} onRetry={onRetry} />
      <div className="ks-hq-queue-scroll">
        <ViewState isLoading={isLoading} error={error} hasData={Boolean(summary)}
          onRetry={onRetry} errorTitle="Odluke i ponude nisu učitane" loadingMessage="Učitavanje odluka i ponuda…">
          {isNothingWaiting(summary, groups) ? (hasStates
            ? <EmptyState title="Ništa ne čeka" message="Možeš pregledati mapu ili vijesti od prošlog poteza." />
            : <EmptyState title="Nemaš državu" message="Mapu i Hroniku i dalje možeš pratiti." />) : null}
          {groups.map((group) => (
            <section key={group.key} className={`ks-hq-section is-${group.key}`} aria-label={`${group.label}: ${group.count}`}>
              <h3>{group.label}<span>{group.count}</span></h3>
              <ul className="ks-hq-rows">
                {rows.filter((row) => row.group === group.key).map((row) => (row === lead
                  ? <LeadDecision key={row.key} row={row} showState={showState} onOpenInbox={onOpenInbox} />
                  : <DecisionRow key={row.key} row={row} showState={showState} onOpenInbox={onOpenInbox} onHide={group.key === 'better' ? onHide : undefined} />))}
              </ul>
            </section>
          ))}
          {hiddenCount ? <GameButton variant="ghost" size="small" onClick={onRestore}>Vrati sakrivene savjete ({hiddenCount})</GameButton> : null}
        </ViewState>
        {children}
      </div>
      <TaskRegisters registers={registers} onOpenInbox={onOpenInbox} />
    </section>
  );
}

export default HeadquartersDecisionQueue;
