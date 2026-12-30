import { useState } from 'react';
import { fitToGuidance } from '../../utils/universityControlUi';
import { GameButton } from '../ui';
import SkillWeightFields, { sameWeights, totalWeight } from './SkillWeightFields';

// Usmerenje diplomaca jednog univerziteta; menja se bilo kad posle osnivanja (REQ-SW-260).
// canEdit=false: samo pregled (tudji grad u multiplayeru).
function UniversityFocusEditor({ university, isBusy, onSave, canEdit = true, guidance = null, reference = null }) {
  const saved = fitToGuidance(university.skillWeights, guidance);
  const [draft, setDraft] = useState(saved);
  const isDirty = !sameWeights(draft, university.skillWeights);
  const outsideGuidance = !sameWeights(saved, university.skillWeights);

  return (
    <section className="asset-detail-section university-focus" aria-label="Usmjerenje diplomaca">
      <header className="university-focus-head">
        <h3>Usmjerenje diplomaca</h3>
        <small className="ui-muted">{canEdit ? 'važi od sljedećeg poteza, bez troška' : 'samo vlasnik može mijenjati usmjerenje'}</small>
      </header>
      <SkillWeightFields weights={draft} disabled={isBusy || !canEdit} guidance={guidance} reference={reference} onChange={setDraft} />
      {outsideGuidance ? (
        <p className="so-note">Sadašnje usmjerenje je van smjernica KF; klizači su već vraćeni u dozvoljeni opseg, sačuvaj ga.</p>
      ) : null}
      {canEdit ? (
        <div className="university-focus-actions">
          <GameButton variant="primary" disabled={!isDirty || totalWeight(draft) === 0 || isBusy} onClick={() => onSave(draft)}>
            {isBusy ? 'Čuvanje…' : 'Sačuvaj usmjerenje'}
          </GameButton>
          {isDirty ? <GameButton variant="ghost" disabled={isBusy} onClick={() => setDraft(saved)}>Poništi</GameButton> : null}
        </div>
      ) : null}
    </section>
  );
}

export default UniversityFocusEditor;
