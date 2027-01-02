import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import useActionToasts from '../../../hooks/useActionToasts';
import { DEFENSE_POST, defenseDeskHref } from '../../../utils/defenseDeskUi';
import { describeCandidateShortage, listReshuffleBlockers } from '../../../utils/candidateSupplyUi';
import { CANDIDATE_PARAM, cabinetSearch } from '../../../utils/governmentDeskUi';
import { buildTableDecisions, buildTableSeats, resolveWindowPost } from '../../../utils/governmentTableUi';
import { ModuleBar } from '../../komanda';
import { ErrorState, GameModal } from '../../ui';
import AnnualReport from '../AnnualReport';
import CandidatePicker from '../CandidatePicker';
import CabinetTable from '../table/CabinetTable';
import CabinetTableFoot from '../table/CabinetTableFoot';
import MinisterWindow from '../window/MinisterWindow';

const CLOSED = Object.freeze({ cabinetPost: null, ministryView: null, focusPost: null });

// Vlada kao okrugli sto (REQ-SW-1421): klik na mjesto otvara prozor ministra, odluke su u sredini stola,
// a zamjena ministara se bira na samom stolu. Adresa čuva otvoreni prozor.
function CabinetDesk({ government, cabinet, reshuffle, simulationId, stateId, canEdit, canUseGmTools }) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const tableRef = useRef(null);
  const centreRef = useRef(null);
  const lastPost = useRef(null);
  const [candidatePost, setCandidatePost] = useState(null);
  const { record } = government;
  const seats = buildTableSeats(cabinet, record, reshuffle.draft);
  const canReshuffle = Boolean(canEdit && record.reshuffle);
  const wantsCandidate = params.get(CANDIDATE_PARAM) === '1';
  const requestedPost = params.get('cabinetPost') ?? params.get('focusPost');
  const urlCandidatePost = wantsCandidate && canEdit && !reshuffle.active
    ? record.posts.find(({ post, holder, isPremier }) => post === requestedPost && (!holder || isPremier))?.post ?? null
    : null;
  const actingPost = record.posts.find(({ post }) => (candidatePost ?? urlCandidatePost) === post);
  const windowKey = reshuffle.active ? null : resolveWindowPost(params, cabinet, record);
  const windowPost = record.posts.find(({ post }) => post === windowKey);
  useActionToasts({ notice: government.notice });

  const setSearch = (updates) => setParams((current) => cabinetSearch(current, updates), { replace: true });
  const focusSeat = (post) => tableRef.current?.querySelector(`[data-post="${post}"]`)?.focus();
  const openSeat = ({ key }) => {
    if (reshuffle.active) setCandidatePost(key);
    else setSearch({ ...CLOSED, cabinetPost: key });
  };
  const solveWarning = (target) => {
    if (target === 'science') navigate(`/simulations/${simulationId}/states/${stateId}?tab=science`);
    else setSearch({ ...CLOSED, cabinetPost: target === 'industry' ? 'industry' : 'education' });
  };
  const openDefense = () => {
    const search = cabinetSearch(params, CLOSED);
    navigate(defenseDeskHref(simulationId, stateId, `${location.pathname}?${search}`));
  };

  // Stare adrese kartica: „Odluke“ vode u sredinu stola, „Rekonstrukcija“ uključuje zamjenu ministara kada je dozvoljena.
  const oldView = params.get('cabinetView');
  useEffect(() => {
    if (!oldView) return;
    if (oldView === 'decisions') centreRef.current?.focus();
    if (oldView === 'reshuffle' && canReshuffle && !reshuffle.active && !listReshuffleBlockers(record).length) reshuffle.start();
    setSearch(oldView === 'reshuffle' ? { ...CLOSED, cabinetView: null } : { cabinetView: null });
  }, [oldView]);
  const focusPost = params.get('focusPost');
  useEffect(() => {
    if (focusPost) focusSeat(focusPost);
  }, [focusPost]);
  // Zatvoren prozor ili izbor kandidata vraća fokus na isto mjesto za stolom, i kad je otvoren iz adrese.
  const activePost = windowPost?.post ?? actingPost?.post ?? null;
  useEffect(() => {
    if (!activePost && lastPost.current) focusSeat(lastPost.current);
    lastPost.current = activePost;
  }, [activePost]);

  const drafting = Boolean(reshuffle.active && actingPost?.holder && !actingPost.isPremier);
  const otherChoices = new Set(reshuffle.entries.filter(({ post }) => post !== candidatePost).map(({ candidate }) => candidate.id));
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
      <ModuleBar title="Vlada" heading="h3" note={`${record.posts.filter(({ holder }) => holder).length} od ${record.posts.length} mjesta popunjeno`}>
        <AnnualReport simulationId={simulationId} stateId={stateId} onSolve={solveWarning} />
      </ModuleBar>
      {government.error && !actingPost && !windowPost && !reshuffle.active
        ? <ErrorState compact title="Radnja u vladi nije uspjela" message={government.error} onRetry={government.reload} /> : null}
      <CabinetTable seats={seats} decisions={buildTableDecisions(record)} reshuffle={reshuffle} canEdit={canEdit} tableRef={tableRef} centreRef={centreRef}
        shortageOf={(key) => describeCandidateShortage(record, record.posts.find(({ post }) => post === key))} onOpen={openSeat} onPick={setCandidatePost} />
      <CabinetTableFoot record={record} government={government} reshuffle={reshuffle} canReshuffle={canReshuffle} canUseGmTools={canUseGmTools} />
      {windowPost ? (
        <MinisterWindow key={windowPost.post} post={windowPost} seat={seats.find(({ key }) => key === windowPost.post)} government={government}
          simulationId={simulationId} stateId={stateId} canEdit={canEdit} historyOpen={params.get('ministryView') === 'history'}
          onPick={setCandidatePost} onDefense={windowPost.post === DEFENSE_POST ? openDefense : null} onClose={() => setSearch(CLOSED)} />
      ) : null}
      <GameModal isOpen={Boolean(canEdit && actingPost)} size="wide" title={actingPost ? `Kandidati · ${actingPost.label}` : 'Kandidati'}
        onClose={government.busy ? undefined : closeCandidate}>
        {government.error ? <ErrorState compact title="Imenovanje nije uspjelo" message={government.error} /> : null}
        {actingPost ? <CandidatePicker record={pickerRecord} post={actingPost} busy={government.busy} onPick={pick} onBack={() => { if (!government.busy) closeCandidate(); }} /> : null}
      </GameModal>
    </div>
  );
}

export default CabinetDesk;
