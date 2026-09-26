import { Link } from 'react-router-dom';
import {
  cityPath,
  formatEur,
  formatPercent,
  formatPopulation,
  formatXp,
  resolveUnemploymentTone
} from '../utils/cityEconomyUi';

function StateEconomyStats({ simulationId, state }) {
  const tiles = [
    {
      label: 'Stanovnistvo',
      value: formatPopulation(state.population),
      hint: `${state.cityCount} gradova · ${Number(state.territoryKm2 ?? 0).toLocaleString('sr-RS')} km2`
    },
    {
      label: 'Glavni grad',
      value: state.capital ? <Link to={cityPath(simulationId, state.capital.id)}>{state.capital.name}</Link> : '-',
      hint: state.capital ? `${formatPopulation(state.capital.population)} stanovnika` : 'Drzava nema gradove'
    },
    {
      label: 'Nezaposlenost',
      value: formatPercent(state.unemploymentPercent),
      hint: `${formatPopulation(state.employed)} zaposlenih · ${formatPopulation(state.unemployed)} nezaposlenih`,
      tone: resolveUnemploymentTone(state.unemploymentPercent)
    },
    {
      label: 'Prihod gradova po potezu',
      value: formatEur(state.projectedTaxIncome + state.projectedFactoryIncome),
      hint: `porez ${formatEur(state.projectedTaxIncome)} · fabrike ${formatEur(state.projectedFactoryIncome)}`,
      tone: 'positive'
    },
    {
      label: 'Fabrike',
      value: state.factoryCount > 0 ? `${state.factoryCount} · nv. ${state.factoryLevelTotal}` : '0',
      hint: state.decliningFactoryCount > 0
        ? `${state.decliningFactoryCount} pada nivo sledeceg poteza`
        : `${formatPopulation(state.jobCapacity)} radnih mesta · -${formatXp(state.factoryXpDecay)} po potezu`,
      tone: state.decliningFactoryCount > 0 ? 'negative' : ''
    },
    {
      label: 'Prethodni potez',
      value: `${state.lastChange >= 0 ? '+' : ''}${formatPopulation(state.lastChange)}`,
      hint: 'Promena broja stanovnika u gradovima',
      tone: state.lastChange > 0 ? 'positive' : state.lastChange < 0 ? 'negative' : ''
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

export default StateEconomyStats;
