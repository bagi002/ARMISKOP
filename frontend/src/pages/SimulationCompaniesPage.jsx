import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import CompaniesView from '../components/companies/CompaniesView';
import useCompaniesData from '../hooks/useCompaniesData';

// AI kompanije (REQ-SW-172): kartica „Industrija“, „Statistika“ (?view=statistics, REQ-SW-182) i po jedna kartica za svaku firmu.
function SimulationCompaniesPage() {
  const { simulationId, companyId, section } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const data = useCompaniesData(simulationId, companyId);

  if (data.isLoading && !data.industry) {
    return <section className="panel-card"><p className="muted-text">Ucitavanje kompanija...</p></section>;
  }

  if (!data.industry) {
    return (
      <section className="panel-card">
        <h1>Kompanije nisu dostupne</h1>
        <p className="form-message error">{data.error || 'Doslo je do greske prilikom ucitavanja podataka.'}</p>
        <Link to={`/simulations/${simulationId}`} className="button secondary">Nazad na pocetnu simulacije</Link>
      </section>
    );
  }

  return (
    <CompaniesView
      simulationId={simulationId}
      companyId={companyId ? Number(companyId) : null}
      section={section ?? 'overview'}
      view={searchParams.get('view')}
      data={data}
      onSectionChange={(nextSection) => navigate(`/simulations/${simulationId}/companies/${companyId}/${nextSection}`)}
    />
  );
}

export default SimulationCompaniesPage;
