import { formatEur, formatPercent, formatPopulation, formatWorkerProfit, formatXp } from '../../utils/cityEconomyUi';
import { resolveFactoryOutput, resolveFactoryStatus, resolveWorkerProfit } from '../../utils/cityFactoryPanelUi';
import { formatShare } from '../../utils/educationUi';
import FactoryEngineerEffects from '../education/FactoryEngineerEffects';
import FactoryNameEditor from '../FactoryNameEditor';
import FactoryXpMeter from '../FactoryXpMeter';
import CityFactoryDecisions from './CityFactoryDecisions';
import { Chip, GamePanel } from '../ui';

const STATUS_TONE = { good: 'green', warn: 'gold', bad: 'red' };

function FactoryOutputNote({ factory, output }) {
  if (output.isFull) return <p className="asset-output-note is-full">Sva radna mjesta su popunjena: fabrika daje pun profit.</p>;
  return (
    <p className="asset-output-note">
      Popunjeno je {formatPercent(factory.staffingPercent ?? 0, 0)} radnih mjesta, pa fabrika daje{' '}
      <strong>{formatPercent(output.profitPercent, 0)} punog profita</strong>. Nedostaje {formatPopulation(output.missingWorkers)} radnika
      {' '}(−{formatEur(output.lostProfit)} po potezu). Inženjeri racionalizacije smanjuju broj potrebnih radnika, pa isti ljudi popunjavaju veći dio fabrike.
    </p>
  );
}

function FactoryFacts({ factory }) {
  const discount = factory.engineerEffects?.development ?? 0;
  const savedJobs = Math.max(0, (factory.baseCapacity ?? factory.capacity) - factory.capacity);
  const output = resolveFactoryOutput(factory);
  const worker = resolveWorkerProfit(factory);
  return (
    <>
      <dl className="asset-facts is-three">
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
        <div title="Osnova raste sa nivoom fabrike; inženjeri i vlada je uvećavaju, a okupacija umanjuje.">
          <dt>Zarada po radniku</dt>
          <dd>{worker.actual === null ? '—' : formatWorkerProfit(worker.actual)}</dd>
          <small>osnova {formatWorkerProfit(worker.base)} · nivo {factory.level + 1}: {formatWorkerProfit(worker.nextBase)}</small>
        </div>
        <div>
          <dt>Pad XP / potez</dt>
          <dd className={factory.dropsNextTurn ? 'negative' : ''}>−{formatXp(factory.xpDecay)}</dd>
          <small>{factory.dropsNextTurn ? 'pada nivo sljedećeg poteza' : 'nivo se drži'}</small>
        </div>
        <div>
          <dt>Cijena XP poena</dt>
          <dd>{formatEur(factory.xpPointCost)}</dd>
          <small>{discount > 0 ? `−${formatShare(discount)} zbog razvoja` : 'bez popusta'}</small>
        </div>
      </dl>
      <FactoryOutputNote factory={factory} output={output} />
    </>
  );
}

function CityFactoryDetail({ city, factory, otherNames, costs, fund, isPayerOwner, busyAction, onInvest, onRename }) {
  const status = resolveFactoryStatus(factory);
  const isInvesting = busyAction === `invest-${factory.id}`;
  const decisions = <CityFactoryDecisions city={city} factory={factory} costs={costs} fund={fund} isPayerOwner={isPayerOwner} isInvesting={isInvesting} onInvest={onInvest} />;

  return (
    <GamePanel as="article" className="asset-detail" aria-label={`Fabrika ${factory.name}`}>
      <header className="asset-detail-head">
        <FactoryNameEditor
          key={factory.name}
          name={factory.name}
          otherNames={otherNames}
          isBusy={busyAction === `rename-factory-${factory.id}`}
          onRename={(name) => onRename(factory.id, name)}
        />
        <Chip tone={STATUS_TONE[status.tone]}>{status.label}</Chip>
      </header>
      {factory.ministerInvestment ? (
        <p className="gov-minister-invest" title="Ulaganje ministra industrije po mandatu (REQ-SW-312)">
          🏭 Ministar industrije u potezu {factory.ministerInvestment.turnNumber} uložio {formatEur(factory.ministerInvestment.cost)}
          {' '}({formatXp(factory.ministerInvestment.xp)}) · cilj: {factory.ministerInvestment.goals.join(', ')}
        </p>
      ) : null}

      <FactoryXpMeter factory={factory} />

      {decisions}
      <FactoryFacts factory={factory} />

      <FactoryEngineerEffects factory={factory} />
    </GamePanel>
  );
}

export default CityFactoryDetail;
