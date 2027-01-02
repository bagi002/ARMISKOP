import { formatEur, formatPopulation, formatWorkerProfit, formatXp } from '../../utils/cityEconomyUi';
import { resolveFactoryInvestmentCost, resolveFactoryWorkerProfit } from '../../utils/economyEngine.js';
import { currentXp, resolveFactoryInvestEffect } from '../../utils/factoryInvestUi';
import { buildLevelMarks, resolveAffordablePoints } from '../../utils/investSliderUi';
import { countLabel } from '../../../../shared/turnTasks/turnTaskPolicy.js';
import InvestSlider, { InvestEffect } from './InvestSlider';

const TURN_FORMS = ['potez', 'poteza', 'poteza'];
const levelTarget = ({ level, points }) => ({ points, label: `Nivo ${level}` });

function FactoryEffects({ effect, factory, onlyAfter }) {
  const { jobs, profit, workers, cityGain, payback } = effect;
  const factoryGain = profit.after - profit.before;
  const raised = effect.level > factory.level;
  return (
    <>
      <InvestEffect onlyAfter={onlyAfter} label="Nivo" before={factory.level} after={effect.level}
        note={raised && effect.keepXp > 0 ? `pada na kraju poteza; da ostane, dodaj ${formatXp(effect.keepXp)}` : `još ${formatXp(effect.xpToNextLevel)} do nivoa ${effect.level + 1}`} />
      <InvestEffect onlyAfter={onlyAfter} label="Radna mjesta" before={formatPopulation(jobs.before)} after={formatPopulation(jobs.after)}
        note={`popunjeno ${formatPopulation(workers)}`} />
      {raised ? <InvestEffect onlyAfter={onlyAfter} label="Osnovna zarada po radniku" before={formatWorkerProfit(resolveFactoryWorkerProfit(factory.level))}
        after={formatWorkerProfit(resolveFactoryWorkerProfit(effect.level))} /> : null}
      <InvestEffect onlyAfter={onlyAfter} label="Procjena dobiti / potez" before={formatEur(profit.before)} after={formatEur(profit.after)}
        note={raised && Math.abs(cityGain - factoryGain) >= 1 ? `sve fabrike grada ${cityGain >= 0 ? '+' : '−'}${formatEur(Math.abs(cityGain))}, jer radnici prelaze` : null} />
      {payback ? <InvestEffect onlyAfter={onlyAfter} label="Povrat ulaganja" before={`oko ${countLabel(payback, TURN_FORMS)}`} note="uz XP za održavanje nivoa" /> : null}
    </>
  );
}

// Ulaganje u fabriku (REQ-SW-1453): cijena uključuje popust inženjera i vlade, a učinak se računa pravilima obračuna.
function FactoryInvestSlider({ city, factory, max, fund, isPayerOwner, isBusy, onInvest, outcomeOnly = false }) {
  const discount = factory.engineerEffects?.development ?? 0;
  const costOf = (points) => resolveFactoryInvestmentCost(points, discount) * (factory.governmentXpCostFactor ?? 1);
  const xp = currentXp(factory);
  const marks = buildLevelMarks(xp, factory.level, resolveAffordablePoints({ max, budget: fund.amount, costOf }));
  return (
    <InvestSlider label={`Ulaganje u fabriku ${factory.name}`} unit="XP" stamp={`${factory.id}-${xp}`} max={max} fund={fund} costOf={costOf}
      ticks={marks.ticks.map(levelTarget)} jumps={marks.jumps.map(levelTarget)}
      goal={{ label: `Za nivo ${factory.level + 1}`, points: factory.xpToNextLevel }}
      isBusy={isBusy} onSubmit={(points, cost) => onInvest(factory.id, points, cost)}
      outcomeTitle={outcomeOnly ? 'Poslije ulaganja' : null}
      renderEffect={(points, cost) => (
        <FactoryEffects onlyAfter={outcomeOnly} factory={factory} effect={resolveFactoryInvestEffect({ city, factory, points, cost, isPayerOwner })} />
      )} />
  );
}

export default FactoryInvestSlider;
