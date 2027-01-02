import { formatEur, formatPopulation, formatXp } from '../../utils/cityEconomyUi';
import { resolveIncomeAtLevel } from '../../utils/cityDevelopmentUi';
import { buildLevelMarks, resolveAffordablePoints } from '../../utils/investSliderUi';
import { resolveFactoryLevel, resolveFactoryLevelThreshold } from '../../utils/economyEngine.js';
import {
  MAX_DEVELOPMENT_COMPANY_XP_PER_ACTION,
  resolveDevelopmentCompanyInvestmentCost,
  resolveDevelopmentCompanySeats
} from '../../../../shared/economy/developmentCompanyPolicy.js';
import InvestSlider, { InvestEffect } from './InvestSlider';

const levelTarget = ({ level, points }) => ({ points, label: `Nivo ${level}` });

// Ulaganje u razvojnu kompaniju (REQ-SW-1635): isti klizač kao za fabriku, učinak su nivo, mjesta i prihod.
function DevelopmentInvestSlider({ company, fund, isBusy, onInvest }) {
  const marks = buildLevelMarks(company.xp, company.level, resolveAffordablePoints({
    max: MAX_DEVELOPMENT_COMPANY_XP_PER_ACTION, budget: fund.amount, costOf: resolveDevelopmentCompanyInvestmentCost
  }));
  return (
    <InvestSlider label={`Ulaganje u razvojnu kompaniju ${company.name}`} unit="XP" stamp={`${company.id}-${company.xp}`}
      max={MAX_DEVELOPMENT_COMPANY_XP_PER_ACTION} fund={fund} costOf={resolveDevelopmentCompanyInvestmentCost}
      ticks={marks.ticks.map(levelTarget)} jumps={marks.jumps.map(levelTarget)}
      goal={{ label: `Za nivo ${company.level + 1}`, points: company.xpToNextLevel }}
      isBusy={isBusy} onSubmit={(points, cost) => onInvest(company.id, points, cost)} outcomeTitle="Poslije ulaganja"
      renderEffect={(points) => {
        const xp = company.xp + points;
        const level = Math.max(company.level, resolveFactoryLevel(xp));
        const income = resolveIncomeAtLevel(company, level);
        return (
          <>
            <InvestEffect onlyAfter label="Nivo" before={company.level} after={level}
              note={`još ${formatXp(resolveFactoryLevelThreshold(level + 1) - xp)} do nivoa ${level + 1}`} />
            <InvestEffect onlyAfter label="Mjesta za inženjere" before={formatPopulation(company.seats)}
              after={formatPopulation(resolveDevelopmentCompanySeats(level))} />
            <InvestEffect onlyAfter label="Prihod / potez" before={formatEur(company.income)}
              after={formatEur(company.income > 0 ? income : 0)} note="sa inženjerima koji su sada tu" />
          </>
        );
      }} />
  );
}

export default DevelopmentInvestSlider;
