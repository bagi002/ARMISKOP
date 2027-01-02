import { useLocation } from 'react-router-dom';
import useUniversityLinks from '../../hooks/useUniversityLinks';
import { formatEur } from '../../utils/cityEconomyUi';
import { describeCenter, describeGraduateRate, describeProfessionFocus, profileLabel } from '../../utils/educationUi';
import { selectedDirectoryEntry, worldDirectoryReturn } from '../../utils/worldDirectoryUi';
import UniversitiesWorldTable from '../education/UniversitiesWorldTable';
import UniversityWorldCards from '../education/UniversityWorldCards';
import { EmptyState, GameButton } from '../ui';
import { ResetWorldFilters, WorldDirectoryDesk, WorldDirectoryPreview } from './WorldDirectoryDesk';

function UniversityPreview({ university, canOpen, href, centerHref }) {
  if (!university) return <WorldDirectoryPreview />;
  const facts = [
    { label: 'Profil', value: profileLabel(university.profile) },
    { label: 'Nivo', value: university.level },
    { label: 'Diplomci po potezu', value: university.isClosed ? '—' : describeGraduateRate(university.expectedGraduates) },
    { label: 'Aktivni diplomci', value: university.activeGraduates },
    { label: 'Održavanje', value: university.isClosed ? '—' : formatEur(university.upkeep) },
    { label: 'Struke diplomaca', value: describeProfessionFocus(university.professionShares, 6) },
    { label: 'Naučni centar', value: describeCenter(university.center) }
  ];
  return (
    <WorldDirectoryPreview title={university.name} subtitle={`${university.cityName}, ${university.stateName}`}
      access={{ label: university.isClosed ? 'Zatvoren' : canOpen ? 'Dosije dostupan' : 'Samo pregled', tone: university.isClosed ? 'red' : 'neutral' }}
      facts={facts}>
      {canOpen ? <GameButton size="small" variant="primary" to={href}>Otvori univerzitet</GameButton> : null}
      {canOpen && centerHref ? <GameButton size="small" to={centerHref}>{university.center ? 'Otvori centar' : 'Izgradi centar'}</GameButton> : null}
      {!canOpen && university.isClosed ? <p className="ks-tone-quiet">Grad druge države je samo za pregled.</p> : null}
    </WorldDirectoryPreview>
  );
}

function WorldUniversitiesDesk({
  simulationId, universities, total, filters, params, setParam, sortBy, toolbar,
  title = 'Univerziteti', scope, actions, onClear, emptyState = null
}) {
  const { pathname } = useLocation();
  const selected = selectedDirectoryEntry(universities, params.get('entry'));
  const returnTo = (id) => worldDirectoryReturn(pathname, params, id);
  const { canOpen, universityHref } = useUniversityLinks(simulationId, returnTo);
  // Centar se otvara i gradi na kartici Nauka grada (REQ-SW-1749).
  const centerHref = selected ? universityHref(selected).replace('tab=universities', 'tab=science')
    .replace(`university=${selected.id}`, selected.center ? `university=centar-${selected.center.id}` : `university=${selected.id}`) : null;
  const selection = { id: selected?.id, onChange: (id) => setParam('entry', id) };
  const Listings = filters.view === 'cards' ? UniversityWorldCards : UniversitiesWorldTable;
  const empty = emptyState ?? (total ? { title: 'Nema pogodaka', message: 'Nijedan univerzitet ne odgovara filterima.', action: <ResetWorldFilters onClick={onClear} /> }
    : { title: 'Još nema univerziteta', message: 'Univerzitet se gradi u dosijeu grada.', action: <GameButton size="small" to={`/simulations/${simulationId}/cities`}>Izaberi grad</GameButton> });
  return (
    <WorldDirectoryDesk title={title} scope={scope} actions={actions} tour="page-universities" restoreKey={params.get('entry')}
      toolbar={toolbar}
      list={universities.length ? <Listings simulationId={simulationId} universities={universities} sort={filters.sort}
        direction={filters.direction} returnTo={returnTo} selection={selection} onSortChange={sortBy} /> : <EmptyState {...empty} announce />}
      detail={<UniversityPreview university={selected} canOpen={Boolean(selected && canOpen(selected))} href={selected ? universityHref(selected) : null} centerHref={centerHref} />} />
  );
}

export default WorldUniversitiesDesk;
