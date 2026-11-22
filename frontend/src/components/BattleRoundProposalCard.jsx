import BattleRoundCategoryLossTable from './BattleRoundCategoryLossTable';
import BattleRoundStrengthPanel from './BattleRoundStrengthPanel';
import PercentStepper from './PercentStepper';
import { resolveDraftBattleSummary } from '../utils/battleRoundApprovalUi';
import { formatFortuneFactor, formatShareRatio, resolveSharePercents } from '../utils/battleStrengthUi';
import { formatTerritory } from '../utils/simulationWarsUi';
import { GameButton } from './ui';


function FrontAdjustment({ proposal, summary, onStep, isBusy }) {
  if (summary.proposedFrontShift === 0) {
    return (
      <div className="round-front-adjust">
        <span>Teritorija</span>
        <strong>Front ostaje na {formatTerritory(proposal.frontPositionBefore)}</strong>
        <span className="ui-muted">Nema predlozenog pomeraja za korekciju.</span>
      </div>
    );
  }

  return (
    <div className={`round-front-adjust ${summary.frontPercent !== 100 ? 'adjusted' : ''}`}>
      <span>Teritorija</span>
      <strong>
        Pomeraj fronta {formatTerritory(summary.frontShift)}
        <span className="ui-muted"> (predlog {formatTerritory(summary.proposedFrontShift)})</span>
      </strong>
      <PercentStepper
        percent={summary.frontPercent}
        maxPercent={summary.frontMaxPercent}
        onStep={onStep}
        disabled={isBusy}
        label="Pomeraj fronta"
      />
      <span className="ui-muted">
        Front posle kruga: {formatTerritory(summary.frontPositionAfter)} (cilj {formatTerritory(proposal.targetTerritory)},
        zaledje {formatTerritory(-proposal.backlineTerritory)})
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
    <span className="round-chip" title="Sreca kruga mnozi fondove AIR / GROUND koje strana nanosi (najvise +-15%)">
      Sreca N {formatFortuneFactor(fortune.attacker.air)}/{formatFortuneFactor(fortune.attacker.ground)}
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
          <span className="round-chip">Front {formatTerritory(summary.frontShift)}</span>
          {summary.isAdjusted ? <span className="round-chip adjusted">Korigovano</span> : null}
          {summary.completionLabel ? <span className="round-chip ends">Zavrsava se</span> : null}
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
            {summary.completionLabel ? `Bitka se zavrsava: ${summary.completionLabel}.` : 'Bitka ostaje aktivna.'}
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
