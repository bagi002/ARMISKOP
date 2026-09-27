import {
  formatEur,
  formatInfrastructure,
  formatMultiplier,
  formatPercent,
  formatPopulation,
  formatXp,
  resolveUnemploymentTone
} from '../utils/cityEconomyUi';
import { OCCUPATION_PENALTY_PERCENT } from '../utils/cityOccupationUi';

function CityStatsGrid({ city }) {
  const lastMigration = city.lastMigration ?? 0;
  const lastChange = city.lastChange;
  const signed = (value) => `${value >= 0 ? '+' : ''}${formatPopulation(value)}`;
  const isUnderstaffed = city.projectedFactoryIncome < city.plannedFactoryIncome;
  const tiles = [
    { label: 'Stanovnika', value: formatPopulation(city.population), hint: `${formatPopulation(city.jobCapacity)} radnih mesta u fabrikama` },
    {
      label: 'Nezaposlenost',
      value: formatPercent(city.unemploymentPercent),
      hint: `${formatPopulation(city.employed)} zaposlenih · ${formatPopulation(city.unemployed)} nezaposlenih`,
      tone: resolveUnemploymentTone(city.unemploymentPercent)
    },
    {
      label: 'Infrastruktura',
      value: formatInfrastructure(city.infrastructure),
      hint: `Privlacnost ${formatMultiplier(city.infrastructureAttraction)} u odnosu na nivo 100`
    },
    {
      label: 'Privlacnost za nove stanovnike',
      value: formatMultiplier(city.infrastructureAttraction * city.employmentAttraction),
      hint: `infrastruktura ${formatMultiplier(city.infrastructureAttraction)} × zaposlenost ${formatMultiplier(city.employmentAttraction)}`,
      tone: city.employmentAttraction >= 0.8 ? 'positive' : ''
    },
    {
      label: 'Prihod drzavi po potezu',
      value: formatEur(city.projectedTaxIncome + city.projectedFactoryIncome),
      hint: `porez ${formatEur(city.projectedTaxIncome)} · fabrike ${formatEur(city.projectedFactoryIncome)}${
        isUnderstaffed ? ` od planiranih ${formatEur(city.plannedFactoryIncome)} (nedostaju radnici)` : ''
      }${city.isOccupied ? ` · okupacija -${OCCUPATION_PENALTY_PERCENT}% (-${formatEur(city.occupationPenalty)})` : ''}`,
      tone: city.isOccupied ? 'negative' : 'positive'
    },
    {
      label: 'Fabrike',
      value: city.factoryCount,
      hint: city.factoryCount > 0
        ? `ukupno ${city.factoryLevelTotal} nivoa · -${formatXp(city.factoryXpDecay)} po potezu`
        : 'Grad jos nema fabrika'
    },
    {
      label: 'Prethodni potez',
      value: signed(lastChange),
      hint: `rodjeno ${formatPopulation(city.lastBirths)} · umrlo ${formatPopulation(city.lastDeaths)} · migracija ${signed(lastMigration)}`,
      tone: lastChange > 0 ? 'positive' : lastChange < 0 ? 'negative' : ''
    }
  ];

  return (
    <div className="economy-summary-grid city-stats-grid">
      {tiles.map((tile) => (
        <div key={tile.label} className={`economy-summary-tile ${tile.tone ?? ''}`}>
          <span className="muted-text">{tile.label}</span>
          <strong>{tile.value}</strong>
          <span className="muted-text">{tile.hint}</span>
        </div>
      ))}
    </div>
  );
}

export default CityStatsGrid;
