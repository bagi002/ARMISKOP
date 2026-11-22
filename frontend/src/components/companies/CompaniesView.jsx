import { useNavigate } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { resolveCompaniesBrowseMode } from '../../utils/companyAccessUi';
import { COMPANY_STATUS_LABELS } from '../../utils/companyUi';
import { GamePanel, GameButton, GameTabs, SectionHeader, ErrorState, LoadingState } from '../ui';
import CompaniesStatisticsView from './CompaniesStatisticsView';
import CompanyDetailView from './CompanyDetailView';
import IndustryOverview from './IndustryOverview';

// Kartice: „Industrija“ + po jedna za svaku od sedam AI kompanija (REQ-SW-172); GameTabs traka u stilu igre (REQ-SW-589, REQ-SW-633).
// Bez canUseGmTools (REQ-SW-603): samo pregled liste i read-only kartice, bez GM workspace/statistike.
function CompaniesView({ simulationId, companyId, section, view, data, onSectionChange }) {
  const { canUseGmTools } = useMultiplayer();
  const navigate = useNavigate();
  const { industry, detail } = data;
  const basePath = `/simulations/${simulationId}/companies`;
  const isStatistics = canUseGmTools && !companyId && view === 'statistics';
  const browseMode = resolveCompaniesBrowseMode(canUseGmTools);
  const tabs = [
    { key: 'all', label: 'Sve kompanije' },
    ...(canUseGmTools ? [{ key: 'statistics', label: 'Statistika' }] : []),
    ...industry.companies.map((company) => ({
      key: `company-${company.id}`,
      label: (
        <>
          <span className={`companies-status-dot status-${company.status}`} title={COMPANY_STATUS_LABELS[company.status] ?? company.status} />
          {company.name}
        </>
      )
    }))
  ];
  const activeKey = companyId ? `company-${companyId}` : isStatistics ? 'statistics' : 'all';
  const openTab = (key) => {
    if (key === 'all') navigate(basePath);
    else if (key === 'statistics') navigate(`${basePath}?view=statistics`);
    else navigate(`${basePath}/${key.replace('company-', '')}/${canUseGmTools ? section : 'overview'}`);
  };

  return (
    <div className={`dossier-page companies-${browseMode}`} data-tour="page-companies">
      <SectionHeader
        eyebrow="Industrija naoruzanja"
        title="Kompanije"
        as="h1"
        description={canUseGmTools
          ? 'Pratite poslovanje, ponudu i proizvodnju sedam kompanija. Izaberite firmu za detalje i GM upravljanje.'
          : 'Pregled statusa, cijena i kapaciteta kompanija. Kompanijama upravlja AI; ovdje ih samo pratite.'}
      />

      <div className="companies-tab-strip dossier-tabs">
        <GameTabs tabs={tabs} activeKey={activeKey} onChange={openTab} label="Kompanije" />
      </div>

      {data.error && (!companyId || detail) ? <ErrorState message={data.error} /> : null}

      {companyId ? (
        detail ? (
          <CompanyDetailView simulationId={simulationId} section={section} detail={detail} data={data} onSectionChange={onSectionChange} />
        ) : (
          <GamePanel role="status">
            {data.error ? <ErrorState message={data.error || 'Podaci nisu ucitani.'} /> : <LoadingState message="Ucitavanje kompanije..." />}
            {data.error ? <GameButton onClick={data.reload}>Pokusaj ponovo</GameButton> : null}
          </GamePanel>
        )
      ) : isStatistics ? (
        <CompaniesStatisticsView simulationId={simulationId} />
      ) : (
        <IndustryOverview simulationId={simulationId} industry={industry} onPolicyChanged={data.refreshIndustry} />
      )}
    </div>
  );
}

export default CompaniesView;
