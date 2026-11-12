import { resolveFactoryInvestmentCost } from '../../utils/economyEngine.js';
import { formatEur, formatPercent, formatPopulation, formatXp } from '../../utils/cityEconomyUi';
import { resolveFactoryOutput, resolveFactoryStatus } from '../../utils/cityFactoryPanelUi';
import { formatShare } from '../../utils/educationUi';
import FactoryEngineerEffects from '../education/FactoryEngineerEffects';
import FactoryNameEditor from '../FactoryNameEditor';
import FactoryXpMeter from '../FactoryXpMeter';
import QuickPointsForm from '../QuickPointsForm';
import { shortageText } from '../../utils/stateBudgetSpendUi';

const QUICK_XP = [10, 50, 100, 500];

function FactoryOutputNote({ factory, output }) {
  if (output.isFull) return <p className="asset-output-note is-full">Sva radna mesta su popunjena: fabrika daje pun profit.</p>;
  return (
    <p className="asset-output-note">
      Popunjeno je {formatPercent(factory.staffingPercent ?? 0, 0)} radnih mesta, pa fabrika daje{' '}
      <strong>{formatPercent(output.profitPercent, 0)} punog profita</strong>. Nedostaje {formatPopulation(output.missingWorkers)} radnika
      {' '}(−{formatEur(output.lostProfit)} po potezu). Inzenjeri racionalizacije smanjuju broj potrebnih radnika, pa isti ljudi popunjavaju veci deo fabrike.
    </p>
  );
}

function FactoryFacts({ factory }) {
  const discount = factory.engineerEffects?.development ?? 0;
  const savedJobs = Math.max(0, (factory.baseCapacity ?? factory.capacity) - factory.capacity);
  const output = resolveFactoryOutput(factory);
  return (
    <>
      <dl className="asset-facts">
        <div>
          <dt>Radnici</dt>
          <dd>{formatPopulation(factory.workers)} / {formatPopulation(factory.capacity)}</dd>
          <small>{formatPercent(factory.staffingPercent ?? 0, 0)} popunjeno{savedJobs > 0 ? ` · −${formatPopulation(savedJobs)} racionalizacijom` : ''}</small>
        </div>
        <div>
          <dt>Profit / potez</dt>
          <dd className={output.isFull ? 'positive' : 'asset-profit-low'}>{formatEur(factory.profit)}</dd>
          <small>{formatPercent(output.profitPercent, 0)} od punih {formatEur(factory.plannedProfit)}</small>
        </div>
        <div>
          <dt>Pad XP / potez</dt>
          <dd className={factory.dropsNextTurn ? 'negative' : ''}>−{formatXp(factory.xpDecay)}</dd>
          <small>{factory.dropsNextTurn ? 'pada nivo sledeceg poteza' : 'nivo se drzi'}</small>
        </div>
        <div>
          <dt>Cena XP poena</dt>
          <dd>{formatEur(factory.xpPointCost)}</dd>
          <small>{discount > 0 ? `−${formatShare(discount)} zbog razvoja` : 'bez popusta'}</small>
        </div>
      </dl>
      <FactoryOutputNote factory={factory} output={output} />
    </>
  );
}

function CityFactoryDetail({ factory, otherNames, costs, stateBudget, busyAction, onInvest, onRename }) {
  const status = resolveFactoryStatus(factory);
  const isInvesting = busyAction === `invest-${factory.id}`;
  const canReachNext = factory.nextLevelCost <= stateBudget;
  const discount = factory.engineerEffects?.development ?? 0;

  return (
    <article className="asset-detail" aria-label={`Fabrika ${factory.name}`}>
      <header className="asset-detail-head">
        <FactoryNameEditor
          key={factory.name}
          name={factory.name}
          otherNames={otherNames}
          isBusy={busyAction === `rename-factory-${factory.id}`}
          onRename={(name) => onRename(factory.id, name)}
        />
        <span className={`asset-status ${status.tone}`}>{status.label}</span>
      </header>
      {factory.ministerInvestment ? (
        <p className="gov-minister-invest" title="Ulaganje ministra industrije po mandatu (REQ-SW-312)">
          🏭 Ministar industrije u potezu {factory.ministerInvestment.turnNumber} ulozio {formatEur(factory.ministerInvestment.cost)}
          {' '}({formatXp(factory.ministerInvestment.xp)}) · cilj: {factory.ministerInvestment.goals.join(', ')}
        </p>
      ) : null}

      <section className="asset-detail-primary">
        <FactoryXpMeter factory={factory} />
        <button
          type="button"
          className="button primary"
          disabled={!canReachNext || isInvesting}
          title={canReachNext ? '' : shortageText('factory')}
          onClick={() => onInvest(factory.id, factory.xpToNextLevel, factory.nextLevelCost)}
        >
          {isInvesting ? 'Ulaganje...' : `Podigni na nivo ${factory.level + 1} · ${formatEur(factory.nextLevelCost)}`}
        </button>
        <small className="muted-text">
          +{formatPopulation(factory.nextLevelCapacityGain)} radnih mesta · jos {formatXp(factory.xpToNextLevel)}
        </small>
      </section>

      <FactoryFacts factory={factory} />

      <section className="asset-detail-section">
        <h3>Proizvoljno ulaganje</h3>
        <QuickPointsForm
          quickPoints={QUICK_XP}
          max={costs.maxFactoryXpPerAction}
          budget={stateBudget}
          costOf={(points) => resolveFactoryInvestmentCost(points, discount) * (factory.governmentXpCostFactor ?? 1)}
          label="XP poeni"
          submitLabel="Ulozi"
          isBusy={isInvesting}
          onSubmit={(points, cost) => onInvest(factory.id, points, cost)}
        />
      </section>

      <FactoryEngineerEffects factory={factory} />
    </article>
  );
}

export default CityFactoryDetail;
