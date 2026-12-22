import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useUiModule from '../../hooks/useUiModule';
import { DEFENSE_POST, defenseDeskHref } from '../../utils/defenseDeskUi';
import useStateGovernment from '../../hooks/useStateGovernment';
import { applyReshuffleDraft, buildCabinet, buildCabinetKpis } from '../../utils/governmentCabinetUi';
import { CANDIDATE_PARAM } from '../../utils/governmentDeskUi';
import { EmptyState, ErrorState, GameButton, LoadingState } from '../ui';
import StateTaskOverview from '../state/StateTaskOverview';
import CabinetBoard from './cabinet/CabinetBoard';
import CabinetDesk from './cabinet/CabinetDesk';
import MinistryDrawer from './MinistryDrawer';
import PendingDecisionsBar from './PendingDecisionsBar';
import CabinetReshuffle from './cabinet/CabinetReshuffle';
import useCabinetReshuffleDraft from '../../hooks/useCabinetReshuffleDraft';

// Sekcija "Vlada" (REQ-SW-624; ranije REQ-SW-308, REQ-SW-311, REQ-SW-312): pokazatelji, odluke koje cekaju
// premijera kao kartice sa akcijama, kabinet kao kartice i resor u bocnom panelu kita.
// Oznaka AI/igrac na karticama postoji samo u GM partiji.
function StateGovernmentTab({ simulationId, stateId, desk = false }) {
  const { ownsState, canUseGmTools } = useMultiplayer();
  const government = useStateGovernment(simulationId, stateId);
  const [open, setOpen] = useState(null);
  const decisionsRef = useRef(null);
  const cabinetRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const close = useCallback(() => {
    setOpen(null);
    const next = new URLSearchParams(location.search);
    if (next.get(CANDIDATE_PARAM) === '1') {
      next.delete(CANDIDATE_PARAM);
      const query = next.toString();
      navigate(query ? `${location.pathname}?${query}` : location.pathname, { replace: true });
    }
  }, [location.pathname, location.search, navigate]);
  const defenseDesk = useUiModule('defense');
  const { record } = government;
  const reshuffle = useCabinetReshuffleDraft({ record, government });
  const cabinet = useMemo(() => {
    if (!record) return null;
    const built = buildCabinet(record, { showControl: Boolean(canUseGmTools) });
    return reshuffle.active ? applyReshuffleDraft(built, reshuffle.draft) : built;
  }, [record, canUseGmTools, reshuffle.active, reshuffle.draft]);
  const canEdit = ownsState(Number(stateId));

  const openPost = (postKey, { pick = false } = {}) => {
    if (postKey === DEFENSE_POST && defenseDesk && !reshuffle.active) {
      navigate(defenseDeskHref(simulationId, stateId, location.pathname + location.search, { pick }));
    } else {
      setOpen({ postKey, pick });
    }
  };
  const searchParams = new URLSearchParams(location.search);
  const requestedPost = searchParams.get('cabinetPost') ?? searchParams.get('focusPost');
  const wantsCandidate = searchParams.get(CANDIDATE_PARAM) === '1';
  const hasGovernment = record?.canHaveGovernment;
  useEffect(() => {
    if (!hasGovernment) return;
    if (canEdit && wantsCandidate && requestedPost && !desk) {
      const target = record?.posts?.find(({ post: key, holder, isPremier }) => key === requestedPost && (!holder || isPremier));
      if (target) setOpen({ postKey: target.post, pick: true });
      return;
    }
    if (requestedPost === DEFENSE_POST) {
      cabinetRef.current?.querySelector('[data-post="defense"]')?.focus();
    }
  }, [canEdit, desk, hasGovernment, record?.posts, requestedPost, wantsCandidate]);

  if (!record) {
    return government.error
      ? <ErrorState message={government.error} action={<GameButton onClick={government.reload}>Pokušaj ponovo</GameButton>} />
      : <LoadingState message="Učitavanje vlade…" />;
  }
  if (!record.canHaveGovernment) return <EmptyState title="UN nema vladu" message="Ujedinjene nacije nemaju premijera ni ministre." />;

  if (desk) return <CabinetDesk government={government} cabinet={cabinet} reshuffle={reshuffle} simulationId={simulationId}
    stateId={stateId} canEdit={canEdit} canUseGmTools={canUseGmTools} defenseDesk={defenseDesk} />;

  const openCabinet = () => cabinetRef.current?.focus();
  const summaryActions = {
    filled: { label: 'Sastav vlade', open: openCabinet },
    pending: { label: 'Pogledaj odluke', open: () => decisionsRef.current?.focus() }
  };
  const nationalGoals = canUseGmTools && Array.isArray(record.nationalGoals) ? record.nationalGoals : null;

  return (
    <div className="gov-tab">
      <StateTaskOverview title="Pregled kabineta" metrics={buildCabinetKpis(record)} actions={summaryActions} />
      {government.error && !open ? <ErrorState title="Radnja u vladi nije uspjela" message={government.error} /> : null}
      {nationalGoals?.length ? (
        <section className="gov-national-goals" aria-label="Nacionalni ciljevi">
          <h3>Nacionalni ciljevi (GM)</h3>
          <ul>
            {nationalGoals.map((goal) => (
              <li key={goal.id}>
                <strong>P{goal.priority}</strong> {goal.label ?? goal.kind}
                {goal.status === 'completed' ? ' — ispunjen' : ''}
                {goal.params?.formedStateName ? ` → ${goal.params.formedStateName}` : ''}
                {goal.params?.targetStateId ? ` → #${goal.params.targetStateId}` : ''}
                {goal.params?.hostStateId ? ` (host #${goal.params.hostStateId})` : ''}
                {goal.params?.cityIds?.length ? ` (gradovi: ${goal.params.cityIds.join(', ')})` : ''}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section ref={decisionsRef} tabIndex={-1} className="state-task-destination" aria-label="Odluke na čekanju">
        <PendingDecisionsBar simulationId={simulationId} stateId={stateId} record={record} canEdit={canEdit} onAnswered={government.reload} />
      </section>
      {canEdit && record.reshuffle ? <CabinetReshuffle key={stateId} record={record} government={government} reshuffle={reshuffle} /> : null}
      <section ref={cabinetRef} tabIndex={-1} className="state-task-destination" aria-label="Sastav vlade">
        <CabinetBoard cabinet={cabinet} bonusTexts={record.bonusTexts} canEdit={canEdit} onOpen={openPost} />
      </section>
      {open ? (
        <MinistryDrawer key={open.postKey} simulationId={simulationId} stateId={stateId} record={record} postKey={open.postKey}
          startPicking={open.pick} reshuffle={reshuffle.active ? reshuffle : null} canEdit={canEdit} government={government} onClose={close} />
      ) : null}
    </div>
  );
}

export default StateGovernmentTab;
