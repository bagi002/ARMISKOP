import { useParams, useSearchParams } from 'react-router-dom';
import { ErrorState, LoadingState, GameButton } from '../components/ui';
import CompaniesDesk from '../components/companies/desk/CompaniesDesk';
import WorldDirectoryScope from '../components/world/WorldDirectoryScope';
import useCompaniesData from '../hooks/useCompaniesData';
import { readCompanyFilters, selectCompanies } from '../utils/companiesDeskUi';

function CompaniesFailure({ simulationId, data }) {
  return (
    <ErrorState title="Kompanije nisu dostupne" message={data.error || 'Došlo je do greške prilikom učitavanja podataka.'} onRetry={data.reload} isRetrying={data.isLoading}
      action={<GameButton to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />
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
  const Companies = DeskCompanies;
  return <WorldDirectoryScope><Companies key={simulationId} simulationId={simulationId} companyId={companyId} section={section} /></WorldDirectoryScope>;
}

export default SimulationCompaniesPage;
