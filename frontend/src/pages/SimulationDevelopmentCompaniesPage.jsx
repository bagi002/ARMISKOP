import { useMemo } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { DEVELOPMENT_COMPANY_TYPES } from '../../../shared/economy/index.js';
import { DevelopmentCompanyPreview, DevelopmentStatesPreview } from '../components/development/DevelopmentCompaniesPreview';
import EducationFilterStatus from '../components/education/EducationFilterStatus';
import { DataTable, EmptyState, ErrorState, GameButton, LoadingState, ScopeSwitch } from '../components/ui';
import { WorldDirectoryDesk } from '../components/world/WorldDirectoryDesk';
import WorldDirectoryScope from '../components/world/WorldDirectoryScope';
import { useCityLink } from '../context/ConfederationViewContext';
import { useMultiplayer } from '../context/MultiplayerContext';
import useDevelopmentCompanies from '../hooks/useDevelopmentCompanies';
import { formatEur } from '../utils/cityEconomyUi';
import { filterDevelopmentCompanies, readDevelopmentFilters } from '../utils/developmentCompaniesUi';
import {
  clearEducationFilters, describeActiveFilters, educationCountLabel, withEducationFilterParam, withParam
} from '../utils/educationDirectoryUi';
import { resolveStateFilterIds, stateFilterLabel } from '../utils/stateFilterUi';
import { selectedDirectoryEntry, worldDirectoryReturn } from '../utils/worldDirectoryUi';

const NOUNS = ['kompanija', 'kompanija'];
const EMPTY_LIST = [];
const COLUMNS = [
  { key: 'stateName', label: 'Država', longText: true, render: (company) => (
    <span className="engineer-state-cell">
      <span className="state-color-dot" style={{ background: company.stateColor ?? 'var(--ks-tih)' }} aria-hidden="true" />{company.stateName}
    </span>
  ) },
  { key: 'name', label: 'Razvojna kompanija', longText: true, render: (company) => <strong>{company.name}</strong> },
  { key: 'typeLabel', label: 'Vrsta', longText: true },
  { key: 'cityName', label: 'Grad', longText: true, render: (company) => `${company.cityName}${company.isOccupied ? ' (okupiran)' : ''}` },
  { key: 'level', label: 'Nivo', numeric: true },
  { key: 'filledSeats', label: 'Inženjeri', numeric: true, render: (company) => `${company.filledSeats} / ${company.seats}` },
  { key: 'income', label: 'Prihod po potezu', numeric: true, render: (company) => formatEur(company.income) }
];

function describeFilters(filters, states) {
  const state = states.find((candidate) => String(candidate.id) === filters.stateId);
  return describeActiveFilters([
    { key: 'q', label: 'Pretraga', value: filters.query.trim() },
    { key: 'state', label: 'Država', value: state ? stateFilterLabel(state) : filters.stateId },
    { key: 'type', label: 'Vrsta', value: DEVELOPMENT_COMPANY_TYPES.find((type) => type.key === filters.type)?.label ?? filters.type }
  ]);
}

// Svijet → Razvojne kompanije (REQ-SW-1744, REQ-SW-1745): odvojeno od Kompanija, koje su proizvođači oružja.
function DevelopmentCompaniesWorkspace({ simulationId }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { pathname } = useLocation();
  const { record, error, reload } = useDevelopmentCompanies(simulationId);
  const { usesSeats, canUseGmTools, ownsCityState, isLoading: seatLoading, loadError, reloadOwnership } = useMultiplayer();
  const { cityHref, canOpenCity } = useCityLink();
  const filters = readDevelopmentFilters(searchParams, { usesSeats, canUseGmTools });
  const update = (change) => setSearchParams(change, { replace: true });
  const setParam = (key, value) => update((current) => withEducationFilterParam(current, 'developmentCompanies', key, value, filters.mineOnly));
  const clearFilters = () => update((current) => clearEducationFilters(current, 'developmentCompanies'));
  const all = record?.companies ?? EMPTY_LIST;
  const own = useMemo(() => all.filter((company) => ownsCityState(company.stateId)), [all, ownsCityState]);
  const scoped = filters.mineOnly ? own : all;
  const companies = filterDevelopmentCompanies(scoped, { ...filters, stateIds: resolveStateFilterIds(record?.states, filters.stateId) });

  if (error || loadError) {
    return <ErrorState title="Razvojne kompanije nisu učitane" message={error || loadError} onRetry={error ? reload : reloadOwnership}
      action={<GameButton variant="ghost" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />;
  }
  if (!record || seatLoading) return <LoadingState message="Učitavanje razvojnih kompanija…" />;

  const selected = filters.entry ? selectedDirectoryEntry(companies, filters.entry) : null;
  const hrefOf = (company) => {
    if (!canOpenCity(company.stateId)) return null;
    const [path, query] = cityHref(simulationId, company.cityId, company.stateId).split('?');
    const params = new URLSearchParams(query);
    params.set('tab', 'factories');
    params.set('factory', `dev-${company.id}`);
    params.set('from', worldDirectoryReturn(pathname, searchParams, company.id));
    return `${path}?${params}`;
  };
  const filterStates = (record.states ?? []).filter((state) => !filters.mineOnly || ownsCityState(state.id) || String(state.id) === filters.stateId);
  const citiesHref = `/simulations/${simulationId}/cities?mine=1`;
  const emptyList = !all.length
    ? <EmptyState title="Još nema razvojnih kompanija" announce
      message="Razvojna kompanija se otvara na stranici grada sa univerzitetom, u Ekonomiji grada."
      action={<GameButton size="small" variant="primary" to={citiesHref}>Izaberi grad</GameButton>} />
    : <EmptyState title="Nema pogodaka" announce message="Nijedna razvojna kompanija ne odgovara filterima."
      action={<GameButton size="small" onClick={scoped.length ? clearFilters : () => update((current) => withParam(current, 'scope', 'all'))}>
        {scoped.length ? 'Poništi filtere' : 'Prikaži sve'}</GameButton>} />;

  const actions = (
    <>
      {usesSeats && !canUseGmTools ? (
        <ScopeSwitch label="Opseg razvojnih kompanija" mineOnly={filters.mineOnly}
          onChange={(mine) => update((current) => withParam(current, 'scope', mine ? 'mine' : 'all'))} mineCount={own.length} allCount={all.length} />
      ) : null}
      <GameButton size="small" to={`/simulations/${simulationId}/engineers?kind=development`}>Njihovi inženjeri</GameButton>
    </>
  );
  const toolbar = all.length ? (
    <>
      <div className="education-filters"><div className="education-toolbar">
        <input type="search" className="education-search" value={filters.query} onChange={(event) => setParam('q', event.target.value)}
          placeholder="Traži kompaniju, grad ili državu…" aria-label="Pretraga razvojnih kompanija" />
        <select value={filters.stateId} aria-label="Filter po državi" onChange={(event) => setParam('state', event.target.value)}>
          <option value="">Sve države</option>
          {filterStates.map((state) => <option key={state.id} value={String(state.id)}>{stateFilterLabel(state)}</option>)}
        </select>
        <select value={filters.type} aria-label="Filter po vrsti" onChange={(event) => setParam('type', event.target.value)}>
          <option value="">Sve vrste</option>
          {DEVELOPMENT_COMPANY_TYPES.map((type) => <option key={type.key} value={type.key}>{type.label}</option>)}
        </select>
      </div></div>
      <EducationFilterStatus countLabel={educationCountLabel(companies.length, scoped.length, NOUNS)}
        activeFilters={describeFilters(filters, record.states ?? [])} onClear={clearFilters} />
    </>
  ) : null;

  return (
    <WorldDirectoryDesk title={filters.mineOnly ? 'Moje razvojne kompanije' : 'Razvojne kompanije'}
      scope={`Civilni razvoj, ne proizvodnja oružja · potez ${record.turnNumber}`} actions={actions} restoreKey={filters.entry}
      toolbar={toolbar}
      list={companies.length ? (
        <DataTable columns={COLUMNS} rows={companies} stickyHeader label="Razvojne kompanije" emptyTitle="Nema razvojnih kompanija"
          selectedKey={selected?.id} rowProps={(company) => ({ 'data-world-entry': company.id })}
          onSelect={(company) => setParam('entry', String(company.id))} />
      ) : emptyList}
      detail={selected
        ? <DevelopmentCompanyPreview simulationId={simulationId} company={selected} href={hrefOf(selected)} />
        : <DevelopmentStatesPreview simulationId={simulationId} companies={scoped} />} />
  );
}

function SimulationDevelopmentCompaniesPage() {
  const { simulationId } = useParams();
  return <WorldDirectoryScope><DevelopmentCompaniesWorkspace key={simulationId} simulationId={simulationId} /></WorldDirectoryScope>;
}

export default SimulationDevelopmentCompaniesPage;
