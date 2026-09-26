import BattleRoundProposalCard from './BattleRoundProposalCard';
import WarModalShell from './WarModalShell';
import { resetBattleDraft, stepFrontPercent, stepLossPercent } from '../utils/battleRoundApprovalUi';
import { formatWarDate } from '../utils/simulationWarsUi';

function BattleRoundApprovalModal({ preview, draft, onDraftChange, approvalError, isBusy, onApprove, onClose }) {
  return (
    <WarModalShell
      kicker={`Sledeci potez: ${formatWarDate(preview.nextYear, preview.nextMonth)}`}
      title="Obracun bitaka"
      titleId="battle-round-approval-title"
      isBusy={isBusy}
      onClose={onClose}
      className="battle-round-approval-modal"
    >
      <p className="war-modal-note">
        Gubici po kategorijama i pomeraj fronta predlozeni su po borbenom algoritmu. Svaku vrednost mozes smanjiti ili
        povecati u koracima od 10% u odnosu na predlog. Potez se izvrsava tek kada odobris obracun svih bitaka.
      </p>

      <div className="round-proposal-list">
        {preview.battles.map((proposal) => (
          <BattleRoundProposalCard
            key={proposal.battleId}
            proposal={proposal}
            battleDraft={draft[proposal.battleId]}
            defaultOpen={preview.battles.length <= 2}
            onLossStep={(target, role, category, delta) => onDraftChange(stepLossPercent(draft, target, role, category, delta))}
            onFrontStep={(target, delta) => onDraftChange(stepFrontPercent(draft, target, delta))}
            onReset={(target) => onDraftChange(resetBattleDraft(draft, target))}
            isBusy={isBusy}
          />
        ))}
      </div>

      {approvalError ? <p className="form-message error">{approvalError}</p> : null}

      <div className="form-actions">
        <button type="button" className="button primary" onClick={onApprove} disabled={isBusy}>
          {isBusy ? 'Obrada poteza...' : `Odobri obracun (${preview.battles.length}) i izvrsi potez`}
        </button>
        <button type="button" className="button ghost" onClick={onClose} disabled={isBusy}>
          Odustani
        </button>
      </div>
    </WarModalShell>
  );
}

export default BattleRoundApprovalModal;
