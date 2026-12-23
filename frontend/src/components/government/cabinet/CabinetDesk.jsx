import { useEffect, useId, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import useActionToasts from '../../../hooks/useActionToasts';
import { DEFENSE_POST, defenseDeskHref } from '../../../utils/defenseDeskUi';
import { describeCandidateShortage } from '../../../utils/candidateSupplyUi';
import { CABINET_VIEWS, CANDIDATE_PARAM, MINISTRY_VIEWS, buildCabinetRows, cabinetSearch } from '../../../utils/governmentDeskUi';
import { groupBonusTexts } from '../../../utils/governmentUi';
import { ModuleBar } from '../../komanda';
import { ErrorState, GameButton, GameModal, GameTabPanels, GameTabs } from '../../ui';
import CandidatePicker from '../CandidatePicker';
import PendingDecisionsBar from '../PendingDecisionsBar';
import CabinetMinistryDetails from './CabinetMinistryDetails';
import CabinetReshuffle from './CabinetReshuffle';

function CabinetRows({ rows, selected, onSelect, onPick, canEdit, turn, drafting, shortageOf }) {
  return (
    <ul className="ks-cabinet-rows">
      {rows.map((row) => {
        const due = Number.isFinite(row.deadline);
        const urgent = due && row.deadline <= turn;
        return (
          <li key={row.key}>
            <GameButton data-post={row.key} aria-pressed={row.key === selected} onClick={() => onSelect(row)}>
              <span className="ks-cabinet-role">{row.label}</span>
              <strong>{row.vacant ? (row.managed ? 'Vršilac dužnosti' : 'Upražnjeno') : row.name}</strong>
              <small className={urgent ? 'ks-tone-bad' : undefined}>
                {row.decisions.length ? `${row.decisions.length} na čekanju${due ? ` · rok P${row.deadline}` : ''}`
                  : row.control?.label ?? (row.managed ? 'Vodi po mandatu' : row.vacant ? 'Nema nosioca' : 'Nosilac na dužnosti')}
              </small>
              {row.retirement ? <small className="ks-tone-warn" title={row.retirement.text}>{row.retirement.label}</small> : null}
            </GameButton>
            {canEdit && !drafting && row.vacant ? <GameButton size="small" disabled={Boolean(shortageOf(row.key))}
              title={shortageOf(row.key)?.reason} onClick={() => onPick(row.key)}>Imenuj</GameButton> : null}
          </li>
        );
      })}
    </ul>
  );
}

function CabinetNotes({ record, canUseGmTools }) {
  const bonuses = groupBonusTexts(record.bonusTexts ?? []).flatMap(({ items }) => items);
  const goals = canUseGmTools ? record.nationalGoals ?? [] : [];
  if (!bonuses.length && !goals.length) return null;
  return (
    <details className="ks-cabinet-notes">
      <summary>Doprinosi kabineta{goals.length ? ' i ciljevi' : ''}</summary>
      {bonuses.length ? <ul>{bonuses.map((bonus, index) => <li key={index}>{bonus}</li>)}</ul> : null}
      {goals.length ? <ul>{goals.map((goal) => (
        <li key={goal.id}><strong>P{goal.priority}</strong> {goal.label ?? goal.kind}
          {goal.status === 'completed' ? ' · ispunjen' : ''}
          {goal.params?.formedStateName ? ` → ${goal.params.formedStateName}`
            : goal.params?.targetStateId ? ` → #${goal.params.targetStateId}`
              : goal.params?.hostStateId ? ` (host #${goal.params.hostStateId})` : ''}
          {goal.params?.cityIds?.length ? ` · gradovi: ${goal.params.cityIds.join(', ')}` : ''}
        </li>
      ))}</ul> : null}
    </details>
  );
}

function CabinetDesk({ government, cabinet, reshuffle, simulationId, stateId, canEdit, canUseGmTools, defenseDesk }) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const groupId = useId();
  const rowsRef = useRef(null);
  const [candidatePost, setCandidatePost] = useState(null);
  const { record } = government;
  const rows = buildCabinetRows(cabinet, record);
  const filled = rows.filter(({ isPremier, vacant }) => !isPremier && !vacant);
  const requestedPost = params.get('cabinetPost') ?? params.get('focusPost');
  const wantsCandidate = params.get(CANDIDATE_PARAM) === '1';
  const current = rows.find(({ key }) => key === requestedPost) ?? rows[0];
  const post = record.posts.find(({ post: key }) => current?.key === key);
  const urlCandidatePost = wantsCandidate && canEdit && !reshuffle.active
    ? record.posts.find(({ post: key, holder, isPremier }) => key === requestedPost && (!holder || isPremier))?.post ?? null
    : null;
  const actingPost = record.posts.find(({ post: key }) => (candidatePost ?? urlCandidatePost) === key);
  const tabs = CABINET_VIEWS.filter(({ key }) => key !== 'reshuffle' || (canEdit && record.reshuffle));
  const view = tabs.find(({ key }) => key === params.get('cabinetView'))?.key ?? 'cabinet';
  const section = MINISTRY_VIEWS.find(({ key }) => key === params.get('ministryView'))?.key ?? 'office';
  useActionToasts({ notice: government.notice });

  const setSearch = (updates) => setParams((current) => cabinetSearch(current, updates), { replace: true });
  const openDefense = (key, pick = false) => {
    const search = cabinetSearch(params, { cabinetPost: DEFENSE_POST, focusPost: null });
    navigate(defenseDeskHref(simulationId, stateId, `${location.pathname}?${search}`, {
      view: key === 'office' || key === 'overview' ? null : key, pick
    }));
  };
  const selectRow = ({ key }) => {
    if (key === DEFENSE_POST && defenseDesk && !reshuffle.active && view === 'cabinet') openDefense('overview');
    else setSearch({ cabinetPost: key, ministryView: null, focusPost: null });
  };
  const startPick = (key) => {
    if (key === DEFENSE_POST && defenseDesk && !reshuffle.active) openDefense('mandate', true);
    else {
      setSearch({ cabinetPost: key, ministryView: null, focusPost: null });
      setCandidatePost(key);
    }
  };
  useEffect(() => {
    const focusPost = params.get('focusPost');
    if (focusPost === DEFENSE_POST) rowsRef.current?.querySelector('[data-post="defense"]')?.focus();
  }, [params, view]);
  const shortageOf = (key) => describeCandidateShortage(record, record.posts.find(({ post: entry }) => entry === key));
  const drafting = Boolean(reshuffle.active && actingPost?.holder && !actingPost.isPremier);
  const otherChoices = new Set(reshuffle.entries.filter(({ post: key }) => key !== candidatePost).map(({ candidate }) => candidate.id));
  const pickerRecord = drafting ? { ...record, candidates: (record.reshuffle?.candidates ?? record.candidates).filter(({ id }) => !otherChoices.has(id)),
    candidatesTaken: otherChoices.size } : record;
  const closeCandidate = () => {
    setCandidatePost(null);
    if (wantsCandidate) setSearch({ [CANDIDATE_PARAM]: null });
  };
  const pick = async (person) => {
    if (drafting) reshuffle.pick(actingPost.post, person);
    else if (!await government.appoint(actingPost.post, person, actingPost.label)) return;
    closeCandidate();
  };

  return (
    <div className="ks-cabinet-desk">
      <ModuleBar title="Vlada" heading="h3" note={`${record.posts.filter(({ holder }) => holder).length} od ${record.posts.length} mjesta popunjeno`}
        tabs={<GameTabs tabs={tabs} activeKey={view} onChange={(key) => setSearch({ cabinetView: key === 'cabinet' ? null : key, focusPost: null })}
          groupId={groupId} label="Vlada" />} />
      {government.error && !actingPost && !reshuffle.active
        ? <ErrorState compact title="Radnja u vladi nije uspjela" message={government.error} onRetry={government.reload} /> : null}
      <GameTabPanels tabs={tabs} groupId={groupId} activeKey={view} className="ks-cabinet-content">
        {view === 'decisions' ? (
          <div className="ks-plate ks-scroll ks-cabinet-panel">
            <PendingDecisionsBar simulationId={simulationId} stateId={stateId} record={{ ...record,
              pendingDecisions: [...(record.pendingDecisions ?? [])].sort((a, b) => a.expiresTurn - b.expiresTurn || a.id - b.id) }}
              canEdit={canEdit} onAnswered={government.reload} />
          </div>
        ) : (
          <div className="ks-cabinet-work">
            <section className="ks-plate ks-cabinet-registry" ref={rowsRef} aria-label="Sastav vlade">
              <h4>{view === 'reshuffle' ? 'Mjesta ministara' : 'Resori'}</h4>
              <div className="ks-scroll">
                {view === 'reshuffle' && !filled.length ? <p className="ks-tone-quiet">Nijedan resor nema ministra.</p> : null}
                <CabinetRows rows={view === 'reshuffle' ? filled : rows} shortageOf={shortageOf}
                  selected={current?.key} canEdit={canEdit} turn={record.turnNumber}
                  drafting={view === 'reshuffle'} onSelect={view === 'reshuffle' && reshuffle.active ? ({ key }) => startPick(key) : selectRow} onPick={startPick} />
                <CabinetNotes record={record} canUseGmTools={canUseGmTools} />
              </div>
            </section>
            {view === 'reshuffle' ? (
              <section className="ks-plate ks-scroll ks-cabinet-panel">
                <h4>Rekonstrukcija vlade</h4>
                <CabinetReshuffle record={record} government={government} reshuffle={reshuffle} />
              </section>
            ) : post ? <CabinetMinistryDetails key={post.post} post={post} row={current} section={section} onSection={(key) => setSearch({ ministryView: key === 'office' ? null : key, focusPost: null })}
              onCandidate={() => startPick(post.post)} onDefense={openDefense} isDefensePage={defenseDesk && post.post === DEFENSE_POST}
              government={government} simulationId={simulationId} stateId={stateId} canEdit={canEdit} /> : null}
          </div>
        )}
      </GameTabPanels>
      <GameModal isOpen={Boolean(canEdit && actingPost)} size="wide" title={actingPost ? `Kandidati · ${actingPost.label}` : 'Kandidati'}
        onClose={government.busy ? undefined : closeCandidate}>
        {government.error ? <ErrorState compact title="Imenovanje nije uspjelo" message={government.error} /> : null}
        {actingPost ? <CandidatePicker record={pickerRecord} post={actingPost} busy={government.busy} onPick={pick} onBack={() => { if (!government.busy) closeCandidate(); }} /> : null}
      </GameModal>
    </div>
  );
}

export default CabinetDesk;
