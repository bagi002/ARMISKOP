import { useId } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { resolveCompaniesBrowseMode } from '../../utils/companyAccessUi';
import { COMPANY_STATUS_LABELS } from '../../utils/companyUi';
import { GamePanel, GameButton, GameTabs, GameTabPanels, SectionHeader, ErrorState, LoadingState } from '../ui';
import CompaniesStatisticsView from './CompaniesStatisticsView';
import CompanyDetailView from './CompanyDetailView';
import IndustryOverview from './IndustryOverview';

// Kartice: „Industrija“ + po jedna za svaku od sedam AI kompanija (REQ-SW-172); GameTabs traka u stilu igre (REQ-SW-589, REQ-SW-633).
// Bez canUseGmTools (REQ-SW-603): samo pregled liste i read-only kartice, bez GM workspace/statistike.
function CompaniesView({ simulationId, companyId, section, view, data, onSectionChange }) {
  const { canUseGmTools } = useMultiplayer();
  const navigate = useNavigate();
  const { search } = useLocation();
  const groupId = useId();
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
  const companyKey = `company-${companyId}`;
  const activeKey = tabs.some((tab) => tab.key === companyKey) ? companyKey : isStatistics ? 'statistics' : 'all';
  const browseParams = new URLSearchParams(search);
  browseParams.delete('view');
  const browseSearch = browseParams.size ? `?${browseParams}` : '';
  const companyPath = (id, nextSection = 'overview') => `${basePath}/${id}/${nextSection}${browseSearch}`;
  const openTab = (key) => {
    if (key === 'all') navigate(basePath + browseSearch);
    else if (key === 'statistics') {
      browseParams.set('view', 'statistics');
      navigate(`${basePath}?${browseParams}`);
    } else navigate(companyPath(key.replace('company-', ''), canUseGmTools ? section : 'overview'));
  };

  return (
    <div className={`dossier-page companies-${browseMode}`} data-tour="page-companies">
      <SectionHeader
        eyebrow="Industrija naoružanja"
        title="Kompanije"
        as="h1"
        actions={companyId ? <GameButton to={basePath + browseSearch}>Nazad na kompanije</GameButton> : null}
        description={canUseGmTools
          ? 'Pratite poslovanje, ponudu i proizvodnju sedam kompanija. Izaberite firmu za detalje i GM upravljanje.'
          : 'Pregled statusa, cijena i kapaciteta kompanija. Kompanijama upravljaju njihove uprave; ovdje ih samo pratite.'}
      />

      <div className="companies-tab-strip dossier-tabs">
        <GameTabs tabs={tabs} groupId={groupId} activeKey={activeKey} onChange={openTab} label="Kompanije" />
      </div>

      {data.error && (!companyId || detail) ? <ErrorState message={data.error} /> : null}

      <GameTabPanels tabs={tabs} groupId={groupId} activeKey={activeKey}>
        {companyId ? (
          detail ? (
            <CompanyDetailView simulationId={simulationId} section={section} detail={detail} data={data} onSectionChange={onSectionChange} />
          ) : (
            <GamePanel role="status">
              {data.error ? <ErrorState message={data.error || 'Podaci nisu učitani.'} /> : <LoadingState message="Učitavanje kompanije…" />}
              {data.error ? <GameButton onClick={data.reload}>Pokušaj ponovo</GameButton> : null}
            </GamePanel>
          )
        ) : isStatistics ? (
          <CompaniesStatisticsView simulationId={simulationId} />
        ) : (
          <IndustryOverview simulationId={simulationId} industry={industry} companyPath={companyPath} onPolicyChanged={data.refreshIndustry} />
        )}
      </GameTabPanels>
    </div>
  );
}

export default CompaniesView;
