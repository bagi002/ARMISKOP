import { Link } from 'react-router-dom';
import { COMPANY_STATUS_LABELS } from '../../utils/companyUi';
import PageHero from '../PageHero';
import SimulationSidebar from '../SimulationSidebar';
import CompaniesStatisticsView from './CompaniesStatisticsView';
import CompanyDetailView from './CompanyDetailView';
import IndustryOverview from './IndustryOverview';

// Kartice: „Industrija“ + po jedna za svaku od sedam AI kompanija (REQ-SW-172).
function CompaniesView({ simulationId, companyId, section, view, data, onSectionChange }) {
  const { industry, detail } = data;
  const basePath = `/simulations/${simulationId}/companies`;
  const isStatistics = !companyId && view === 'statistics';

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="companies" />

      <div className="simulation-main-content companies-workspace">
        <PageHero
          title="Kompanije"
          description="Pratite poslovanje, ponudu i proizvodnju sedam kompanija. Izaberite firmu za detalje i GM upravljanje."
        />

        <nav className="companies-tab-strip" aria-label="Kompanije">
          <Link to={basePath} aria-current={!companyId && !isStatistics ? 'page' : undefined} className={`companies-tab ${companyId || isStatistics ? '' : 'active'}`}>Sve kompanije</Link>
          <Link to={`${basePath}?view=statistics`} aria-current={isStatistics ? 'page' : undefined} className={`companies-tab ${isStatistics ? 'active' : ''}`}>Statistika</Link>
          {industry.companies.map((company) => (
            <Link key={company.id} to={`${basePath}/${company.id}/${section}`}
              aria-current={company.id === companyId ? 'page' : undefined}
              className={`companies-tab ${company.id === companyId ? 'active' : ''}`}>
              <span className={`companies-status-dot status-${company.status}`} title={COMPANY_STATUS_LABELS[company.status] ?? company.status} />
              {company.name}
            </Link>
          ))}
        </nav>

        {data.error ? <p className="form-message error">{data.error}</p> : null}

        {companyId ? (
          detail ? (
            <CompanyDetailView simulationId={simulationId} section={section} detail={detail} data={data} onSectionChange={onSectionChange} />
          ) : <section className="panel-card" role="status"><p className="muted-text">{data.error ? 'Podaci nisu ucitani.' : 'Ucitavanje kompanije...'}</p>
            {data.error ? <button type="button" className="button secondary" onClick={data.reload}>Pokusaj ponovo</button> : null}</section>
        ) : isStatistics ? (
          <CompaniesStatisticsView simulationId={simulationId} />
        ) : (
          <IndustryOverview simulationId={simulationId} industry={industry} onPolicyChanged={data.refreshIndustry} />
        )}
      </div>
    </div>
  );
}

export default CompaniesView;
