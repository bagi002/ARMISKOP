import { useState } from 'react';
import useActionToasts from '../../hooks/useActionToasts';
import { describeCandidateShortage } from '../../utils/candidateSupplyUi';
import { postColor, postIcon } from '../../utils/governmentUi';
import { ErrorState, GameModal } from '../ui';
import CandidatePicker from './CandidatePicker';
import MandateSection from './mandate/MandateSection';
import MinisterSection from './MinisterSection';

function headerSubtitle(post, managed) {
  if (!post.holder) return managed ? 'Funkcija je prazna · v.d. vodi po mandatu' : 'Funkcija je prazna';
  return managed ? `${post.holder.fullName} · vodi po mandatu` : post.holder.fullName;
}

// Resor kao bocni panel kita (REQ-SW-624; ranije REQ-SW-380): nosilac, smjernice mandata kao lista
// "smjernica → stanje → izmijeni", istorija resora kao vremenska linija i izbor kandidata sa poredjenjem.
function MinistryDrawer({ simulationId, stateId, record, postKey, startPicking = false, reshuffle = null, canEdit, government, onClose }) {
  const [picking, setPicking] = useState(startPicking);
  useActionToasts({ notice: government.notice });
  const post = record.posts.find((entry) => entry.post === postKey);
  if (!post) return null;
  // U nacrtu rekonstrukcije izbor kandidata za popunjen resor samo upisuje izmjenu (REQ-SW-917).
  const drafting = Boolean(reshuffle && canEdit && post.holder && !post.isPremier);
  const takenElsewhere = new Set(Object.entries(reshuffle?.draft ?? {}).filter(([key]) => key !== post.post).map(([, candidate]) => candidate.id));
  const pickerRecord = drafting ? { ...record, candidates: record.candidates.filter(({ id }) => !takenElsewhere.has(id)), candidatesTaken: takenElsewhere.size } : record;
  const appoint = async (candidate) => {
    if (drafting) {
      reshuffle.pick(post.post, candidate);
      onClose();
      return;
    }
    if (await government.appoint(post.post, candidate, post.label)) setPicking(false);
  };

  return (
    <GameModal isOpen size="side" className="gov-drawer" eyebrow={`${postIcon(post.post)} Resor`} title={post.label}
      subtitle={headerSubtitle(post, record.managed?.[post.post])} onClose={onClose}>
      <div className="gov-drawer-body" style={{ '--gov-color': postColor(post.post) }}>
        {government.error ? <ErrorState title="Radnja u resoru nije uspjela" message={government.error} /> : null}
        {picking || drafting ? (
          <CandidatePicker record={pickerRecord} post={post} busy={government.busy} onPick={appoint} onBack={drafting ? onClose : () => setPicking(false)} />
        ) : (
          <>
            <MinisterSection simulationId={simulationId} post={post} canEdit={canEdit} busy={government.busy}
              shortage={describeCandidateShortage(record, post)} onAppoint={() => setPicking(true)} onDismiss={() => government.dismiss(post.post, post.label)} />
            <MandateSection simulationId={simulationId} stateId={stateId} post={post.post} canEdit={canEdit}
              decisions={record.recentDecisions ?? []} refreshKey={post.holder?.id ?? 'none'} onChanged={government.reload} />
          </>
        )}
      </div>
    </GameModal>
  );
}

export default MinistryDrawer;
