import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ErrorState, LoadingState, GameButton } from '../components/ui';
import CompaniesView from '../components/companies/CompaniesView';
import CompaniesDesk from '../components/companies/desk/CompaniesDesk';
import WorldDirectoryScope from '../components/world/WorldDirectoryScope';
import useCompaniesData from '../hooks/useCompaniesData';
import useUiModule from '../hooks/useUiModule';
import { readCompanyFilters, selectCompanies } from '../utils/companiesDeskUi';

function CompaniesFailure({ simulationId, data }) {
  return (
    <ErrorState title="Kompanije nisu dostupne" message={data.error || 'Došlo je do greške prilikom učitavanja podataka.'} onRetry={data.reload} isRetrying={data.isLoading}
      action={<GameButton to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />
  );
}

// AI kompanije (REQ-SW-172): kartica „Industrija“, „Statistika“ (?view=statistics, REQ-SW-182) i po jedna kartica za svaku firmu.
function ClassicCompanies({ simulationId, companyId, section }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { search } = useLocation();
  const data = useCompaniesData(simulationId, companyId);
  if (data.isLoading && !data.industry) return <LoadingState message="Učitavanje kompanija…" />;
  if (!data.industry) return <CompaniesFailure simulationId={simulationId} data={data} />;

  return (
    <CompaniesView
      simulationId={simulationId}
      companyId={companyId ? Number(companyId) : null}
      section={section ?? 'overview'}
      view={searchParams.get('view')}
      data={data}
      onSectionChange={(nextSection) => navigate(`/simulations/${simulationId}/companies/${companyId}/${nextSection}${search}`)}
    />
  );
}

// Komandni sto (REQ-SW-1389): adresa bez firme otvara dosije prve firme u registru.
function DeskCompanies({ simulationId, companyId, section }) {
  const [searchParams] = useSearchParams();
  const data = useCompaniesData(simulationId, companyId, (industry) => selectCompanies(industry.companies, readCompanyFilters(searchParams))[0]?.id);
  if (data.isLoading && !data.industry) return <LoadingState message="Učitavanje kompanija…" />;
  if (!data.industry) return <CompaniesFailure simulationId={simulationId} data={data} />;
  return <CompaniesDesk simulationId={simulationId} companyId={companyId ? Number(companyId) : null} section={section ?? 'overview'} data={data} />;
}

function SimulationCompaniesPage() {
  const { simulationId, companyId, section } = useParams();
  const desk = useUiModule('companies');
  const Companies = desk ? DeskCompanies : ClassicCompanies;
  return <WorldDirectoryScope desk={desk}><Companies key={simulationId} simulationId={simulationId} companyId={companyId} section={section} /></WorldDirectoryScope>;
}

export default SimulationCompaniesPage;
