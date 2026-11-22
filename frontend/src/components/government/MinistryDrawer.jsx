import { useState } from 'react';
import useActionToasts from '../../hooks/useActionToasts';
import { postColor, postIcon } from '../../utils/governmentUi';
import { GameModal } from '../ui';
import CandidatePicker from './CandidatePicker';
import MandateSection from './mandate/MandateSection';
import MinisterSection from './MinisterSection';

function headerSubtitle(post, managed) {
  if (!post.holder) return managed ? 'Funkcija je prazna · v.d. vodi po mandatu' : 'Funkcija je prazna';
  return managed ? `${post.holder.fullName} · vodi po mandatu` : post.holder.fullName;
}

// Resor kao bocni panel kita (REQ-SW-624; ranije REQ-SW-380): nosilac, smjernice mandata kao lista
// "smjernica → stanje → izmijeni", istorija resora kao vremenska linija i izbor kandidata sa poredjenjem.
function MinistryDrawer({ simulationId, stateId, record, postKey, startPicking = false, canEdit, government, onClose }) {
  const [picking, setPicking] = useState(startPicking);
  useActionToasts({ notice: government.notice, error: government.error });
  const post = record.posts.find((entry) => entry.post === postKey);
  if (!post) return null;
  const appoint = async (candidate) => {
    if (await government.appoint(post.post, candidate, post.label)) setPicking(false);
  };

  return (
    <GameModal isOpen size="side" className="gov-drawer" eyebrow={`${postIcon(post.post)} Resor`} title={post.label}
      subtitle={headerSubtitle(post, record.managed?.[post.post])} onClose={onClose}>
      <div className="gov-drawer-body" style={{ '--gov-color': postColor(post.post) }}>
        {picking ? (
          <CandidatePicker record={record} post={post} busy={government.busy} onPick={appoint} onBack={() => setPicking(false)} />
        ) : (
          <>
            <MinisterSection simulationId={simulationId} post={post} canEdit={canEdit} busy={government.busy}
              onAppoint={() => setPicking(true)} onDismiss={() => government.dismiss(post.post, post.label)} />
            <MandateSection simulationId={simulationId} stateId={stateId} post={post.post} canEdit={canEdit}
              decisions={record.recentDecisions ?? []} refreshKey={post.holder?.id ?? 'none'} onChanged={government.reload} />
          </>
        )}
      </div>
    </GameModal>
  );
}

export default MinistryDrawer;
