import { GameButton } from '../ui';

// Potvrda forme ostaje vidljiva dok se sadrzaj modala skroluje.
function ArmyModalFooter({ formId, isSaving, disabled, label, summary, onClose }) {
  return <div className="army-modal-footer">
    <p className="army-modal-consequence" role="status">{summary}</p>
    <div className="state-section-actions">
      <GameButton variant="ghost" disabled={isSaving} onClick={onClose}>Odustani</GameButton>
      <GameButton variant="primary" type="submit" form={formId} disabled={isSaving || disabled}>
        {isSaving ? 'Cuvanje...' : label}
      </GameButton>
    </div>
  </div>;
}

export default ArmyModalFooter;
