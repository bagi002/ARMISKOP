import { useId } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMultiplayer } from '../../../context/MultiplayerContext';
import { buildIndustryFacts, matchesCompany, readCompanyFilters, selectCompanies } from '../../../utils/companiesDeskUi';
import { withParam } from '../../../utils/educationDirectoryUi';
import { ModuleBar } from '../../komanda';
import { ErrorState, GameTabPanels, GameTabs } from '../../ui';
import CompaniesStatisticsView from '../CompaniesStatisticsView';
import MarketPolicyEditor from '../MarketPolicyEditor';
import CompaniesRegistry from './CompaniesRegistry';
import CompanyDossier from './CompanyDossier';

const GM_VIEWS = Object.freeze([
  { key: 'registry', label: 'Registar' },
  { key: 'statistics', label: 'Statistika' },
  { key: 'policy', label: 'Pravila tržišta' }
]);

// Kompanije na Komandnom stolu (REQ-SW-1389): registar lijevo, dosije desno. Izabrana firma i sekcija su u putanji, a
// pretraga, status i sortiranje u upitu. GM ima i Statistiku i Pravila tržišta kao kartice trake.
function CompaniesDesk({ simulationId, companyId, section, data }) {
  const { canUseGmTools } = useMultiplayer();
  const navigate = useNavigate();
  const groupId = useId();
  const [params] = useSearchParams();
  const { industry } = data;
  const basePath = `/simulations/${simulationId}/companies`;
  const filters = readCompanyFilters(params);
  const rows = selectCompanies(industry.companies, filters);
  const selectedId = companyId ?? rows[0]?.id ?? null;
  const selected = industry.companies.find(({ id }) => id === selectedId) ?? null;
  const requested = !companyId && GM_VIEWS.some(({ key }) => key === params.get('view')) ? params.get('view') : 'registry';
  const view = canUseGmTools ? requested : 'registry';

  const go = (path, next) => navigate(`${path}${next.size ? `?${next}` : ''}`, { replace: true });
  const openCompany = (id, key = section) => go(`${basePath}/${id}/${key}`, withParam(params, 'view', ''));
  // Firma koju novi filter sakrije više nije izabrana, pa dosije prelazi na prvu vidljivu.
  const applyFilter = (changes) => {
    const next = { ...filters, ...changes };
    const search = withParam(withParam(params, 'q', next.query), 'status', next.status);
    const keeps = companyId && selected && matchesCompany(selected, next);
    go(keeps ? `${basePath}/${companyId}/${section}` : basePath, search);
  };

  const facts = view === 'registry' ? buildIndustryFacts(industry.companies) : [];
  const content = view === 'statistics' ? <div className="ks-plate ks-scroll ks-company-wide"><CompaniesStatisticsView simulationId={simulationId} /></div>
    : view === 'policy' ? <div className="ks-plate ks-scroll ks-company-wide"><MarketPolicyEditor simulationId={simulationId} onSaved={data.refreshIndustry} /></div>
      : (
        <div className="ks-split ks-company-split">
          <CompaniesRegistry industry={industry} rows={rows} filters={filters} selectedId={selectedId} onSelect={(id) => openCompany(id)} onFilter={applyFilter} />
          <CompanyDossier simulationId={simulationId} section={section} summary={selected} data={data} onSectionChange={(key) => openCompany(selectedId, key)}
            empty={selectedId ? undefined : { title: 'Nema izabrane kompanije', message: 'Promijeni pretragu ili status.' }} />
        </div>
      );
  return (
    <div className="ks-world-directory ks-companies" data-tour="page-companies">
      <ModuleBar title="Kompanije" note={canUseGmTools ? 'Industrija naoružanja' : 'Samo pregled: kompanijama upravljaju njihove uprave'} facts={facts} factsLabel="Zbir industrije"
        tabs={canUseGmTools ? <GameTabs tabs={GM_VIEWS} groupId={groupId} activeKey={view} label="Prikaz kompanija"
          onChange={(key) => go(basePath, withParam(params, 'view', key === 'registry' ? '' : key))} /> : null} />
      {data.error && data.detail ? <ErrorState compact message={data.error} onRetry={data.reload} isRetrying={data.isLoading} /> : null}
      {canUseGmTools ? <GameTabPanels tabs={GM_VIEWS} groupId={groupId} activeKey={view} className="ks-company-panel">{content}</GameTabPanels> : content}
    </div>
  );
}

export default CompaniesDesk;
