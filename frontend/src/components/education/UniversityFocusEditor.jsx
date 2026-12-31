import { useState } from 'react';
import { fitToGuidance } from '../../utils/universityControlUi';
import { GameButton } from '../ui';
import SkillWeightFields, { sameWeights, totalWeight } from './SkillWeightFields';

function GuidelineStatus({ reference }) {
  if (reference.isMinisterSteering) return <p className="so-note">Smjernicu sada određuje ministar obrazovanja konfederacije.</p>;
  return (
    <p className="so-note">
      {reference.isManual
        ? 'Ovu smjernicu si zadao ti. Kad je promijeniš, univerzitet je odmah preuzima, a republika ga od sljedećeg poteza može pomjeriti u opsegu.'
        : 'Smjernica još nije zadata ručno, pa prati potrebe fabrika. Sačuvaj je da ostane ovakva.'}
    </p>
  );
}

// Usmerenje diplomaca jednog univerziteta; menja se bilo kad posle osnivanja (REQ-SW-260).
// canEdit=false: samo pregled (tudji grad u multiplayeru).
// reference: grad članice otvoren kao KF pod smjernicama - klizači tada mijenjaju smjernicu, a ne stvarno usmjerenje (REQ-SW-1513).
function UniversityFocusEditor({ university, isBusy, onSave, canEdit = true, guidance = null, reference = null }) {
  const isGuideline = Boolean(reference?.target);
  const saved = isGuideline ? reference.target : fitToGuidance(university.skillWeights, guidance);
  const [draft, setDraft] = useState(saved);
  const isDirty = !sameWeights(draft, isGuideline ? saved : university.skillWeights);
  const canConfirm = isGuideline && !reference.isManual && !reference.isMinisterSteering;
  const outsideGuidance = !isGuideline && !sameWeights(saved, university.skillWeights);
  const saveLabel = isGuideline ? 'Sačuvaj smjernicu' : 'Sačuvaj usmjerenje';

  return (
    <section className="asset-detail-section university-focus" aria-label={isGuideline ? 'Smjernica i stvarno usmjerenje' : 'Usmjerenje diplomaca'}>
      <header className="university-focus-head">
        <h3>{isGuideline ? 'Smjernica i stvarno usmjerenje' : 'Usmjerenje diplomaca'}</h3>
        <small className="ui-muted">{canEdit ? 'važi od sljedećeg poteza, bez troška' : 'samo vlasnik može mijenjati usmjerenje'}</small>
      </header>
      <SkillWeightFields weights={draft} disabled={isBusy || !canEdit} guidance={guidance} onChange={setDraft}
        guideline={isGuideline ? { tolerance: reference.tolerance, actual: university.skillWeights } : null} />
      {isGuideline ? <GuidelineStatus reference={reference} /> : null}
      {outsideGuidance ? (
        <p className="so-note">Sadašnje usmjerenje je van smjernica KF; klizači su već vraćeni u dozvoljeni opseg, sačuvaj ga.</p>
      ) : null}
      {canEdit ? (
        <div className="university-focus-actions">
          <GameButton variant="primary" disabled={(!isDirty && !canConfirm) || totalWeight(draft) === 0 || isBusy} onClick={() => onSave(draft)}>
            {isBusy ? 'Čuvanje…' : saveLabel}
          </GameButton>
          {isDirty ? <GameButton variant="ghost" disabled={isBusy} onClick={() => setDraft(saved)}>Poništi</GameButton> : null}
        </div>
      ) : null}
    </section>
  );
}

export default UniversityFocusEditor;
