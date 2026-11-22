import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import OwnedLink from './multiplayer/OwnedLink';
import { useMultiplayer } from '../context/MultiplayerContext';
import { useCityLink } from '../context/ConfederationViewContext';
import { formatEur, formatInfrastructure, formatPercent, formatPopulation, resolveUnemploymentTone, statePath } from '../utils/cityEconomyUi';
import { OCCUPATION_PENALTY_PERCENT, occupationBadgeLabel, occupationTitle } from '../utils/cityOccupationUi';
import { CITY_TABLE_COLUMNS, resolveRowActivation, selectColumns } from '../utils/dossierUi';
import { Chip, DataTable } from './ui';

const TONE_CLASS = { positive: 'is-positive', negative: 'is-negative' };

function CityName({ city, simulationId, canOpen, cityHref }) {
  const stop = (event) => event.stopPropagation();
  return (
    <span className="dossier-cell-name">
      <OwnedLink owned={canOpen} to={cityHref(simulationId, city.id)} onClick={stop}>{city.name}</OwnedLink>
      {city.isCapital ? <Chip tone="gold">Glavni</Chip> : null}
      {city.isOccupied ? <Chip tone="red" title={occupationTitle(city)}>{occupationBadgeLabel(city, { short: true })}</Chip> : null}
      {city.decliningFactoryCount > 0 ? <Chip tone="red" title="Fabrike koje bez ulaganja sledeceg poteza padaju nivo">{city.decliningFactoryCount} pada</Chip> : null}
    </span>
  );
}

// Tabela gradova (REQ-SW-587): DataTable sa sortiranjem; klik bira red, drugi klik (ili Enter) otvara grad.
// showState = false sakriva kolonu drzave (stranica drzave); highlightId je grad iz ?city=.
function SimulationCitiesTable({ simulationId, cities, showState = true, emptyText = 'Nema gradova za prikaz.', highlightId = '' }) {
  const navigate = useNavigate();
  const { ownsState } = useMultiplayer();
  const { cityHref, canOpenCity } = useCityLink();
  const [selectedKey, setSelectedKey] = useState(highlightId ? Number(highlightId) : null);
  const stop = (event) => event.stopPropagation();

  const columns = useMemo(() => {
    const renderers = {
      name: (city) => <CityName city={city} simulationId={simulationId} canOpen={canOpenCity(city.stateId)} cityHref={cityHref} />,
      stateName: (city) => (
        <OwnedLink owned={ownsState(city.stateId)} to={statePath(simulationId, city.stateId)} className="dossier-cell-name" onClick={stop}>
          <span className="map-legend-swatch" style={{ background: city.stateColor ?? 'var(--ui-dim)' }} />
          {city.stateName}
        </OwnedLink>
      ),
      population: (city) => formatPopulation(city.population),
      infrastructure: (city) => formatInfrastructure(city.infrastructure),
      unemploymentPercent: (city) => <span className={TONE_CLASS[resolveUnemploymentTone(city.unemploymentPercent)]}>{formatPercent(city.unemploymentPercent)}</span>,
      factoryCount: (city) => <span title={`Ukupno ${city.factoryLevelTotal ?? 0} nivoa`}>{city.factoryCount}{city.factoryCount > 0 ? <small> · nv. {city.factoryLevelTotal}</small> : null}</span>,
      projectedIncome: (city) => {
        const penalized = city.isOccupied && !city.occupationPenaltyExempt;
        return (
          <span title={penalized ? `Kazna okupacije -${formatEur(city.occupationPenalty)}` : undefined}>
            {formatEur(Number(city.projectedTaxIncome ?? 0) + Number(city.projectedFactoryIncome ?? 0))}
            {penalized ? <span className="is-negative"> -{OCCUPATION_PENALTY_PERCENT}%</span> : null}
          </span>
        );
      },
      lastChange: (city) => (
        <span className={city.lastChange > 0 ? 'is-positive' : city.lastChange < 0 ? 'is-negative' : undefined}
          title={`rodjeno ${formatPopulation(city.lastBirths)} · umrlo ${formatPopulation(city.lastDeaths)} · migracija ${city.lastMigration > 0 ? '+' : ''}${formatPopulation(city.lastMigration)}`}>
          {city.lastChange > 0 ? '+' : ''}{formatPopulation(city.lastChange)}
        </span>
      )
    };
    return selectColumns(CITY_TABLE_COLUMNS, { showState }).map((column) => ({ ...column, render: renderers[column.key] }));
  }, [showState, simulationId, ownsState, canOpenCity, cityHref]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSelect = (city) => {
    const action = resolveRowActivation({ selectedKey, rowKey: city.id, canOpen: canOpenCity(city.stateId) });
    if (action === 'open') navigate(cityHref(simulationId, city.id));
    else setSelectedKey(city.id);
  };

  return (
    <DataTable columns={columns} rows={cities} initialSort={{ key: 'population', direction: 'desc' }} selectedKey={selectedKey}
      onSelect={onSelect} emptyTitle="Nema gradova" emptyMessage={emptyText} label="Gradovi" />
  );
}

export default SimulationCitiesTable;
