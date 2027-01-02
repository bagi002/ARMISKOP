import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { readDirectoryOrder, updateDirectoryOrder } from '../utils/atlasDirectoryUi';
import { sortRows } from '../utils/uiKit';
import StateOwnerChip from './StateOwnerChip';
import OwnedLink from './multiplayer/OwnedLink';
import { useMultiplayer } from '../context/MultiplayerContext';
import { useCityLink } from '../context/ConfederationViewContext';
import { formatEur, formatInfrastructure, formatPercent, formatPopulation, resolveUnemploymentTone, statePath } from '../utils/cityEconomyUi';
import { OCCUPATION_PENALTY_PERCENT, occupationBadgeLabel, occupationTitle } from '../utils/cityOccupationUi';
import { CITY_TABLE_COLUMNS, resolveRowActivation, selectColumns } from '../utils/dossierUi';
import { DataTable } from './ui';

const CITY_DEFAULT_ORDER = { key: 'population', direction: 'desc' };
const TONE_CLASS = { positive: 'is-positive', negative: 'is-negative' };

// Pored imena je samo znak glavnog grada (REQ-SW-1316, Issue #750); okupacija je u koloni prihoda,
// a fabrike koje padaju u koloni fabrika, uz objašnjenje na prelazu mišem.
function CityName({ city, simulationId, canOpen, cityHref }) {
  const stop = (event) => event.stopPropagation();
  return (
    <span className="dossier-cell-name">
      <OwnedLink owned={canOpen} to={cityHref(simulationId, city.id, city.stateId)} onClick={stop}><span>{city.name}</span></OwnedLink>
      {city.isCapital ? <span className="city-capital-mark" role="img" aria-label="Glavni grad" title="Glavni grad">★</span> : null}
    </span>
  );
}

// Tabela gradova (REQ-SW-587): DataTable sa sortiranjem; klik bira red, drugi klik (ili Enter) otvara grad.
// showState = false sakriva kolonu drzave (stranica drzave); highlightId je grad iz ?city=.
// showUniversities = true prikazuje kolonu Univerzitet sa brojem i ukupnim nivoom (REQ-SW-1345, #848).
function SimulationCitiesTable({ simulationId, cities, showState = true, showUniversities = false, emptyText = 'Nema gradova za prikaz.', highlightId = '', rememberOrder = false, defaultOrder = CITY_DEFAULT_ORDER, stickyHeader = false, selection, emptyAction }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { ownsState } = useMultiplayer();
  const { cityHref, canOpenCity } = useCityLink();
  const [localSelected, setLocalSelected] = useState(highlightId ? Number(highlightId) : null);
  const selectedKey = selection ? selection.id : localSelected;
  const stop = (event) => event.stopPropagation();

  const columns = useMemo(() => {
    const renderers = {
      name: (city) => <CityName city={city} simulationId={simulationId} canOpen={canOpenCity(city.stateId)} cityHref={cityHref} />,
      stateName: (city) => (
        <span className="dossier-cell-name">
          <OwnedLink owned={ownsState(city.stateId)} to={statePath(simulationId, city.stateId)} onClick={stop}>
            <span className="map-legend-swatch" style={{ background: city.stateColor ?? 'var(--ui-dim)' }} />
            {city.stateName}
          </OwnedLink>
          <StateOwnerChip stateId={city.stateId} />
        </span>
      ),
      population: (city) => formatPopulation(city.population),
      infrastructure: (city) => formatInfrastructure(city.infrastructure),
      unemploymentPercent: (city) => <span className={TONE_CLASS[resolveUnemploymentTone(city.unemploymentPercent)]}>{formatPercent(city.unemploymentPercent)}</span>,
      factoryCount: (city) => (
        <span title={`Ukupno ${city.factoryLevelTotal ?? 0} nivoa`}>
          {city.factoryCount}{city.factoryCount > 0 ? <small> · nv. {city.factoryLevelTotal}</small> : null}
          {city.decliningFactoryCount > 0
            ? <small className="is-negative" title="Fabrike koje bez ulaganja sljedećeg poteza padaju nivo"> · {city.decliningFactoryCount} pada</small>
            : null}
        </span>
      ),
      universityLevelTotal: (city) => {
        const count = Number(city.universityCount ?? 0);
        const level = Number(city.universityLevelTotal ?? 0);
        if (count === 0) return <span className="ui-muted">—</span>;
        return (
          <span title={`${count} ${count === 1 ? 'univerzitet' : 'univerziteta'}, ukupni nivo ${level}`}>
            {count === 1 ? `nv. ${level}` : `${count} · nv. ${level}`}
          </span>
        );
      },
      projectedIncome: (city) => {
        const penalized = city.isOccupied && !city.occupationPenaltyExempt;
        return (
          <span title={penalized ? `Kazna okupacije -${formatEur(city.occupationPenalty)}` : undefined}>
            {formatEur(Number(city.projectedTaxIncome ?? 0) + Number(city.projectedFactoryIncome ?? 0) + Number(city.projectedDevelopmentIncome ?? 0))}
            {penalized ? <span className="is-negative"> -{OCCUPATION_PENALTY_PERCENT}%</span> : null}
            {city.isOccupied ? <small className="is-negative" title={occupationTitle(city)}> · {occupationBadgeLabel(city, { short: true })}</small> : null}
          </span>
        );
      },
      lastChange: (city) => (
        <span className={city.lastChange > 0 ? 'is-positive' : city.lastChange < 0 ? 'is-negative' : undefined}
          title={`rođeno ${formatPopulation(city.lastBirths)} · umrlo ${formatPopulation(city.lastDeaths)} · migracija ${city.lastMigration > 0 ? '+' : ''}${formatPopulation(city.lastMigration)}`}>
          {city.lastChange > 0 ? '+' : ''}{formatPopulation(city.lastChange)}
        </span>
      )
    };
    return selectColumns(CITY_TABLE_COLUMNS, { showState, showUniversities }).map((column) => ({ ...column, longText: column.key === 'name' || column.key === 'stateName', render: renderers[column.key] }));
  }, [showState, showUniversities, simulationId, ownsState, canOpenCity, cityHref]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSelect = (city) => {
    const action = resolveRowActivation({ selectedKey, rowKey: city.id, canOpen: canOpenCity(city.stateId) });
    if (action === 'open') navigate(cityHref(simulationId, city.id, city.stateId));
    else if (selection) selection.onChange(city.id);
    else setLocalSelected(city.id);
  };

  const order = readDirectoryOrder(searchParams, columns, defaultOrder);
  const ordered = rememberOrder ? sortRows(cities, columns, order) : cities;
  const onSortChange = rememberOrder
    ? (key) => setSearchParams((current) => updateDirectoryOrder(current, order, key), { replace: true })
    : undefined;

  return (
    <DataTable columns={columns} rows={ordered} initialSort={defaultOrder} sort={order}
      onSortChange={onSortChange} selectedKey={selectedKey}
      stickyHeader={stickyHeader} onSelect={onSelect} rowProps={selection ? (city) => ({ 'data-world-entry': city.id }) : undefined}
      emptyAction={emptyAction} emptyTitle="Nema gradova" emptyMessage={emptyText} label="Gradovi" />
  );
}

export { CITY_DEFAULT_ORDER };
export default SimulationCitiesTable;
