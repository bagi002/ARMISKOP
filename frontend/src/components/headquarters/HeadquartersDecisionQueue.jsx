import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TOUR } from '../../tutorial/tutorialTargets';
import { HQ_DECISION_PARAM } from '../../utils/headquartersReturnUi';
import { countAwaiting } from '../../utils/headquartersTasksUi';
import KomandaSymbol from '../komanda/KomandaSymbol';
import { GameButton, ViewState } from '../ui';
import { TaskTarget } from './TaskQueue';

function RowStatus({ row }) {
  const label = row.info ? 'Informacija' : row.urgent ? 'Uskoro dospijeva' : 'Čeka odgovor';
  return (
    <span className={'ks-hq-status' + (row.urgent ? ' is-urgent' : '')}>
      {label}{Number.isFinite(row.deadline) ? ` · potez ${row.deadline}` : ''}
    </span>
  );
}

function LeadDecision({ row, showState, onOpenInbox }) {
  return (
    <article className="ks-hq-lead">
      <div className="ks-hq-lead-caption"><KomandaSymbol name={row.symbol} /><RowStatus row={row} /></div>
      <h3 title={row.title}>{row.title}</h3>
      {showState && row.states.length ? <p>{row.states.map((state) => state.name).join(', ')}</p> : null}
      {!Number.isFinite(row.deadline) ? <p>Rok nije naveden.</p> : null}
      {row.consequence ? <p className="ks-hq-consequence">{row.consequence}</p> : null}
      <TaskTarget className="ui-button variant-primary" to={row.to} action={row.action} onOpenInbox={onOpenInbox} data-hq-row={row.key}>
        {row.label}
      </TaskTarget>
    </article>
  );
}

function DecisionRow({ row, showState, onOpenInbox }) {
  const names = row.states.map((state) => state.name).join(', ');
  return (
    <li>
      <TaskTarget className="ks-hq-row" to={row.to} action={row.action} onOpenInbox={onOpenInbox} data-hq-row={row.key}>
        <KomandaSymbol name={row.symbol} />
        <span><strong title={row.title}>{row.title}</strong>
          <span className="ks-hq-row-meta">
            {showState && names ? `${names} · ` : ''}<RowStatus row={row} />
            {!Number.isFinite(row.deadline) && row.meta ? ` · ${row.meta}` : ''}
          </span>
        </span>
        <span className="ks-hq-arrow" aria-hidden="true">›</span>
      </TaskTarget>
    </li>
  );
}

function HeadquartersDecisionQueue({ rows, groups, summary, isLoading, error, onRetry, hasStates, showState, stale, hasProposals, onOpenInbox, children }) {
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

  const awaiting = countAwaiting(groups) - rows.filter((row) => row.readOnly).length;
  const lead = rows.find((row) => !row.info);
  return (
    <section className="ks-plate ks-hq-queue" aria-label="Red odluka" ref={queueRef} data-tour={TOUR.hqMyState}>
      <header className="ks-hq-panel-head">
        <div><h2 ref={titleRef} tabIndex={-1}>Za ovaj potez</h2>
          {groups.length ? <p>{awaiting ? `Čeka odgovor: ${awaiting}` : 'Nema odluka koje čekaju odgovor'}</p> : null}
        </div>
        {hasProposals ? <GameButton variant="ghost" size="small" onClick={() => onOpenInbox()}>Svi predlozi</GameButton> : null}
      </header>
      {stale && summary ? <p className="ks-hq-stale" role="status">Zastarjelo stanje · prikazani su posljednji dostupni podaci.</p> : null}
      {lead ? <LeadDecision row={lead} showState={showState} onOpenInbox={onOpenInbox} /> : null}
      <div className="ks-hq-queue-scroll">
        <ViewState isLoading={isLoading} error={error} hasData={Boolean(summary)} isEmpty={!groups.length}
          onRetry={onRetry} errorTitle="Odluke i ponude nisu učitane" loadingMessage="Učitavanje odluka i ponuda…"
          empty={hasStates
            ? { title: 'Ništa ne čeka', message: 'Možeš pregledati mapu ili vijesti od prošlog poteza.' }
            : { title: 'Nemaš državu', message: 'Mapu i Hroniku i dalje možeš pratiti.' }}>
          <ul className="ks-hq-rows">
            {rows.filter((row) => row !== lead).map((row) => (
              <DecisionRow key={row.key} row={row} showState={showState} onOpenInbox={onOpenInbox} />
            ))}
            {groups.filter((group) => group.items.length < group.count).map((group) => (
              <li key={group.key}>
                <TaskTarget className="ks-hq-row ks-hq-group" to={group.to} action={group.action} onOpenInbox={onOpenInbox}>
                  {group.label} <span>· {group.count}</span>
                </TaskTarget>
              </li>
            ))}
          </ul>
        </ViewState>
        {children}
      </div>
      {groups.length ? (
        <details className="ks-hq-registers">
          <summary>Registri i pošta</summary>
          <ul>{groups.map((group) => (
            <li key={group.key}><TaskTarget to={group.to} action={group.action} onOpenInbox={onOpenInbox}>{group.label} · {group.count}</TaskTarget></li>
          ))}</ul>
        </details>
      ) : null}
    </section>
  );
}

export default HeadquartersDecisionQueue;
