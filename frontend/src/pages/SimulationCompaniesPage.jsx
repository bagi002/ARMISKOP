import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ErrorState, LoadingState, GameButton } from '../components/ui';
import CompaniesView from '../components/companies/CompaniesView';
import useCompaniesData from '../hooks/useCompaniesData';

// AI kompanije (REQ-SW-172): kartica „Industrija“, „Statistika“ (?view=statistics, REQ-SW-182) i po jedna kartica za svaku firmu.
function SimulationCompaniesPage() {
  const { simulationId, companyId, section } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { search } = useLocation();
  const data = useCompaniesData(simulationId, companyId);

  if (data.isLoading && !data.industry) {
    return <LoadingState message="Ucitavanje kompanija..." />;
  }

  if (!data.industry) {
    return (
      <ErrorState title="Kompanije nisu dostupne" message={data.error || 'Doslo je do greske prilikom ucitavanja podataka.'}
        action={<GameButton to={`/simulations/${simulationId}`}>Nazad na srediste</GameButton>} />
    );
  }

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

export default SimulationCompaniesPage;
