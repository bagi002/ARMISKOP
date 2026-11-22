import BattleRoundProposalCard from './BattleRoundProposalCard';
import WarModalShell from './WarModalShell';
import { resetBattleDraft, stepFrontPercent, stepLossPercent } from '../utils/battleRoundApprovalUi';
import { formatWarDate } from '../utils/simulationWarsUi';
import { GameButton } from './ui';


function BattleRoundApprovalModal({ preview, draft, onDraftChange, approvalError, isBusy, onApprove, onClose }) {
  return (
    <WarModalShell
      kicker={`Sledeci potez: ${formatWarDate(preview.nextYear, preview.nextMonth)}`}
      title="Obracun bitaka"
      isBusy={isBusy}
      onClose={onClose}
      className="battle-round-approval-modal"
    >
      <p className="so-note">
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

      {approvalError ? <p className="so-note is-error" role="alert">{approvalError}</p> : null}

      <div className="ui-modal-actions">
        <GameButton variant="primary" onClick={onApprove} disabled={isBusy}>
          {isBusy ? 'Obrada poteza...' : `Odobri obracun (${preview.battles.length}) i izvrsi potez`}
        </GameButton>
        <GameButton variant="ghost" onClick={onClose} disabled={isBusy}>
          Odustani
        </GameButton>
      </div>
    </WarModalShell>
  );
}

export default BattleRoundApprovalModal;
