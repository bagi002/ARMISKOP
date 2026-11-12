import { useEffect, useState } from 'react';
import { groupBonusTexts, ministryColor, postColor, postIcon } from '../../utils/governmentUi';
import CandidatePicker from './CandidatePicker';
import MandateSection from './mandate/MandateSection';
import MinisterSection from './MinisterSection';

function GovernmentBonuses({ record }) {
  const groups = groupBonusTexts(record.bonusTexts);
  return (
    <section className="gov-drawer-card">
      <h4 className="gov-drawer-label">Cela vlada daje drzavi</h4>
      {groups.length === 0 ? <p className="muted-text">Jos nista: imenuj ministre.</p> : (
        <ul className="gov-gives">
          {groups.flatMap((group) => group.items.map((bonus) => (
            <li key={bonus.key} style={{ '--gov-color': ministryColor(group.key) }} className="grouped">{bonus.text}</li>
          )))}
        </ul>
      )}
    </section>
  );
}

function headerSubtitle(post, managed) {
  if (!post.holder) return managed ? 'Funkcija je prazna · v.d. upravlja' : 'Funkcija je prazna';
  return managed ? `${post.holder.fullName} · upravlja` : post.holder.fullName;
}

// Bocni panel funkcije: nosilac, imenovanje/razresenje i kartica Upravljanje sa opcijama mandata (REQ-SW-380).
function MinistryDrawer({ simulationId, stateId, record, postKey, canEdit, government, onClose }) {
  const [picking, setPicking] = useState(false);
  const post = record.posts.find((entry) => entry.post === postKey);

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!post) return null;
  const appoint = async (candidate) => {
    if (await government.appoint(post.post, candidate, post.label)) setPicking(false);
  };

  return (
    <div className="gov-drawer-overlay" role="presentation" onClick={onClose}>
      <aside className="gov-drawer" style={{ '--gov-color': postColor(post.post) }} aria-label={post.label} onClick={(event) => event.stopPropagation()}>
        <header className="gov-drawer-head">
          <span className="gov-drawer-icon" aria-hidden="true">{postIcon(post.post)}</span>
          <div>
            <h2>{post.label}</h2>
            <small>{headerSubtitle(post, record.managed?.[post.post])}</small>
          </div>
          <button type="button" className="gov-drawer-close" onClick={onClose} title="Zatvori (Esc)" aria-label="Zatvori">✕</button>
        </header>
        {government.error ? <p className="form-message error">{government.error}</p> : null}
        {government.notice ? <p className="form-message success">{government.notice}</p> : null}
        {picking ? (
          <CandidatePicker record={record} post={post} busy={government.busy} onPick={appoint} onBack={() => setPicking(false)} />
        ) : (
          <div className="gov-drawer-body">
            <MinisterSection simulationId={simulationId} post={post} canEdit={canEdit} busy={government.busy}
              onAppoint={() => setPicking(true)} onDismiss={() => government.dismiss(post.post, post.label)} />
            {post.isPremier ? <GovernmentBonuses record={record} /> : null}
            <MandateSection simulationId={simulationId} stateId={stateId} post={post.post} canEdit={canEdit}
              refreshKey={post.holder?.id ?? 'none'} onChanged={government.reload} />
          </div>
        )}
      </aside>
    </div>
  );
}

export default MinistryDrawer;
