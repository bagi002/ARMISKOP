import { formatEur, formatPercent, formatPopulation, formatWorkerProfit, formatXp } from '../../utils/cityEconomyUi';
import { resolveFactoryOutput, resolveWorkerProfit } from '../../utils/cityFactoryPanelUi';
import { formatShare } from '../../utils/educationUi';

function FactoryOutputNote({ output }) {
  if (output.isFull) return <p className="asset-output-note is-full">Sva radna mjesta su popunjena: fabrika daje pun profit.</p>;
  return (
    <p className="asset-output-note">
      Nedostaje {formatPopulation(output.missingWorkers)} radnika (−{formatEur(output.lostProfit)} po potezu). Inženjeri
      racionalizacije smanjuju broj potrebnih radnika, pa isti ljudi popunjavaju veći dio fabrike.
    </p>
  );
}

// Stanje fabrike (REQ-SW-1581): svaka vrijednost jednom; nivo i napredak su u XP traci iznad, a novo stanje u ishodu ulaganja.
function CityFactoryFacts({ factory }) {
  const discount = factory.engineerEffects?.development ?? 0;
  const savedJobs = Math.max(0, (factory.baseCapacity ?? factory.capacity) - factory.capacity);
  const output = resolveFactoryOutput(factory);
  const worker = resolveWorkerProfit(factory);
  return (
    <>
      <dl className="asset-facts is-three">
        <div>
          <dt>Radnici / mjesta</dt>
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
          <small>osnova nivoa {formatWorkerProfit(worker.base)}</small>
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
      <FactoryOutputNote output={output} />
    </>
  );
}

export default CityFactoryFacts;
