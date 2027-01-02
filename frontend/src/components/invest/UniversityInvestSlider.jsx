import { formatEur, formatXp } from '../../utils/cityEconomyUi';
import { describeGraduateRate, formatLevelRange } from '../../utils/educationUi';
import { resolveExpectedGraduates, resolveUniversityLevel, resolveUniversityUpkeep } from '../../../../shared/education/index.js';
import { resolveFactoryLevelThreshold } from '../../utils/economyEngine.js';
import { currentXp } from '../../utils/factoryInvestUi';
import { buildLevelMarks, resolveAffordablePoints } from '../../utils/investSliderUi';
import InvestSlider, { InvestEffect } from './InvestSlider';

const levelTarget = ({ level, points }) => ({ points, label: `Nivo ${level}` });

// Ulaganje u univerzitet (REQ-SW-1453): isti klizač, a učinak su diplomci i održavanje.
function UniversityInvestSlider({ university, costs, fund, isBusy, onInvest, outcomeOnly = false }) {
  const costOf = (points) => points * costs.xpPointCost;
  const xp = currentXp(university);
  const max = costs.maxXpPerAction;
  // Umanjenje održavanja od Rektora u vladi (REQ-SW-737) već je u prikazanom iznosu.
  const upkeepFactor = university.upkeep / resolveUniversityUpkeep(university.level);
  const upkeepAt = (level) => formatEur(resolveUniversityUpkeep(level) * upkeepFactor);
  const marks = buildLevelMarks(xp, university.level, resolveAffordablePoints({ max, budget: fund.amount, costOf }));
  return (
    <InvestSlider label={`Ulaganje u ${university.name}`} unit="XP" stamp={`${university.id}-${xp}`} max={max} fund={fund} costOf={costOf}
      ticks={marks.ticks.map(levelTarget)} jumps={marks.jumps.map(levelTarget)}
      goal={{ label: `Za nivo ${university.level + 1}`, points: university.xpToNextLevel }}
      isBusy={isBusy} onSubmit={(points, cost) => onInvest(university.id, points, cost)}
      outcomeTitle={outcomeOnly ? 'Poslije ulaganja' : null}
      renderEffect={(points) => {
        const level = Math.max(university.level, resolveUniversityLevel(xp + points));
        return (
          <>
            <InvestEffect onlyAfter={outcomeOnly} label="Nivo" before={university.level} after={level}
              note={`još ${formatXp(Math.ceil(resolveFactoryLevelThreshold(level + 1) - xp - points))} do nivoa ${level + 1}`} />
            <InvestEffect onlyAfter={outcomeOnly} label="Diplomci / potez" before={describeGraduateRate(resolveExpectedGraduates(university.level))} after={describeGraduateRate(resolveExpectedGraduates(level))} />
            <InvestEffect onlyAfter={outcomeOnly} label="Održavanje / potez" before={upkeepAt(university.level)} after={upkeepAt(level)} />
            {outcomeOnly && level === university.level + 1 && university.nextLevelPreview
              ? <InvestEffect label="Početni nivo inženjera" before={formatLevelRange(university.nextLevelPreview.startLevelRange)} />
              : null}
          </>
        );
      }} />
  );
}

export default UniversityInvestSlider;
