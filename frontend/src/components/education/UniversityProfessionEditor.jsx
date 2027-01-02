import { useState } from 'react';
import { GameButton } from '../ui';
import ProfessionWeightFields, { sameProfessions, totalProfessionWeight } from './ProfessionWeightFields';

// Na koje struke univerzitet školuje (REQ-SW-1591). Struka se dobija diplomom i poslije se ne mijenja.
function UniversityProfessionEditor({ university, isBusy, canEdit = true, onSave }) {
  const [draft, setDraft] = useState(university.professionWeights);
  const isDirty = !sameProfessions(draft, university.professionWeights);
  return (
    <section className="asset-detail-section university-focus" aria-label="Struke diplomaca">
      <header className="university-focus-head">
        <h3>Struke diplomaca</h3>
        <small className="ui-muted">{canEdit ? 'važi od sljedećeg poteza, bez troška' : 'samo vlasnik može mijenjati usmjerenje'}</small>
      </header>
      <ProfessionWeightFields weights={draft} disabled={isBusy || !canEdit} onChange={setDraft} />
      {canEdit ? (
        <div className="university-focus-actions">
          <GameButton variant="primary" disabled={!isDirty || totalProfessionWeight(draft) === 0 || isBusy} onClick={() => onSave(draft)}>
            {isBusy ? 'Čuvanje…' : 'Sačuvaj struke'}
          </GameButton>
          {isDirty ? <GameButton variant="ghost" disabled={isBusy} onClick={() => setDraft(university.professionWeights)}>Poništi</GameButton> : null}
        </div>
      ) : null}
    </section>
  );
}

export default UniversityProfessionEditor;
