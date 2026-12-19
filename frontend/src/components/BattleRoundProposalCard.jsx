import BattleRoundCategoryLossTable from './BattleRoundCategoryLossTable';
import BattleRoundStrengthPanel from './BattleRoundStrengthPanel';
import PercentStepper from './PercentStepper';
import { resolveDraftBattleSummary } from '../utils/battleRoundApprovalUi';
import { formatFortuneFactor, formatShareRatio, resolveSharePercents } from '../utils/battleStrengthUi';
import { formatTerritory } from '../utils/simulationWarsUi';
import { GameButton } from './ui';


function FrontAdjustment({ proposal, summary, onStep, isBusy }) {
  if (summary.proposedFrontShift === 0) {
    return null;
  }

  return (
    <div className={`round-front-adjust ${summary.frontPercent !== 100 ? 'adjusted' : ''}`}>
      <span>Teritorija</span>
      <strong>
        Pomjeraj fronta {formatTerritory(summary.frontShift)}
        <span className="ui-muted"> (predlog {formatTerritory(summary.proposedFrontShift)})</span>
      </strong>
      <PercentStepper
        percent={summary.frontPercent}
        maxPercent={summary.frontMaxPercent}
        onStep={onStep}
        disabled={isBusy}
        label="Pomjeraj fronta"
      />
      <span className="ui-muted">
        Front poslije kruga: {formatTerritory(summary.frontPositionAfter)} (cilj {formatTerritory(proposal.targetTerritory)},
        zaleđe {formatTerritory(-proposal.backlineTerritory)})
      </span>
    </div>
  );
}

function StrengthChip({ label, domain }) {
  if (!domain) {
    return null;
  }

  const shares = resolveSharePercents(domain.attacker.fund, domain.defender.fund);

  return (
    <span className={`round-chip strength leader-${domain.leader}`} title="Odnos efektivnih fondova napad : odbrana">
      {label} {formatShareRatio(shares)}
    </span>
  );
}

function FortuneChip({ fortune }) {
  if (!fortune?.seed) {
    return null;
  }

  return (
    <span className="round-chip" title="Sreća kruga množi fondove AIR / GROUND koje strana nanosi (najviše +-15%)">
      Sreća N {formatFortuneFactor(fortune.attacker.air)}/{formatFortuneFactor(fortune.attacker.ground)}
      {' '}O {formatFortuneFactor(fortune.defender.air)}/{formatFortuneFactor(fortune.defender.ground)}
    </span>
  );
}

function BattleRoundProposalCard({ proposal, battleDraft, defaultOpen, onLossStep, onFrontStep, onReset, isBusy }) {
  const summary = resolveDraftBattleSummary(proposal, battleDraft);

  return (
    <details className={`round-proposal-card ${summary.isAdjusted ? 'adjusted' : ''}`} open={defaultOpen}>
      <summary className="round-proposal-summary">
        <span className="round-proposal-title">
          <strong>{proposal.battleName}</strong>
          <span className="ui-muted">
            {proposal.warName} / krug {proposal.roundNumber}
          </span>
        </span>
        <span className="round-proposal-chips">
          <StrengthChip label="Kopno" domain={proposal.strengthComparison?.ground} />
          <StrengthChip label="Vazduh" domain={proposal.strengthComparison?.air} />
          <FortuneChip fortune={proposal.fortune} />
          <span className="round-chip attacker">Napad -{summary.attacker.lostQuantity}</span>
          <span className="round-chip defender">Odbrana -{summary.defender.lostQuantity}</span>
          {summary.isAdjusted ? <span className="round-chip adjusted">Korigovano</span> : null}
          {summary.completionLabel ? <span className="round-chip ends">Završava se</span> : null}
        </span>
      </summary>

      <div className="round-proposal-body">
        <BattleRoundStrengthPanel
          comparison={proposal.strengthComparison}
          attackerName={proposal.attackerName}
          defenderName={proposal.defenderName}
        />

        <FrontAdjustment proposal={proposal} summary={summary} onStep={(delta) => onFrontStep(proposal, delta)} isBusy={isBusy} />

        <BattleRoundCategoryLossTable
          summary={summary}
          attackerName={proposal.attackerName}
          defenderName={proposal.defenderName}
          onStep={(role, category, delta) => onLossStep(proposal, role, category, delta)}
          isBusy={isBusy}
        />

        <footer className="round-proposal-footer">
          <p className={`round-proposal-outcome ${summary.completionReason ? 'ends' : ''}`}>
            {summary.completionLabel ? `Bitka se završava: ${summary.completionLabel}.` : 'Bitka ostaje aktivna.'}
          </p>
          <GameButton variant="ghost" size="small" onClick={() => onReset(proposal)} disabled={isBusy || !summary.isAdjusted}>
            Vrati predlog
          </GameButton>
        </footer>
      </div>
    </details>
  );
}

export default BattleRoundProposalCard;
