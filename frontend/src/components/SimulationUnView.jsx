import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import UnAssemblyTab from './UnAssemblyTab';
import UnComplianceTab from './UnComplianceTab';
import UnFeedbackBanner from './UnFeedbackBanner';
import UnHeader from './UnHeader';
import UnMainNav from './UnMainNav';
import UnOverviewTab from './UnOverviewTab';
import UnResolutionsTab from './UnResolutionsTab';
import UnTreasuryTab from './UnTreasuryTab';
import { GameTabPanels } from './ui';
import { resolveUnSection, resolveUnTab, unNavigationSearch } from '../utils/unNavigationUi';
import { buildUnOverview, resolveInitialSections } from '../utils/unOverviewUi';

// UN stranica (REQ-SW-208, REQ-SW-591): dosije UN-a sa StatTile metrikama, GameTabs, Pregled kao pocetni tab i radne celine kojima se moze prici precicom.
function SimulationUnView({ simulation, simulationId, unActions }) {
  const unOrganization = simulation.unOrganization;
  const groupId = useId();
  const contentRef = useRef(null);
  const focusContent = useRef(false);
  const [params, setParams] = useSearchParams();
  const activeTab = resolveUnTab(params.get('tab'));
  const [sections, setSections] = useState(() => resolveInitialSections(unOrganization));
  const overview = useMemo(() => buildUnOverview(unOrganization), [unOrganization]);
  const complianceByStateId = useMemo(
    () => new Map((unOrganization.complianceBoard ?? []).map((row) => [Number(row.stateId), row])),
    [unOrganization.complianceBoard]
  );

  const navigate = (tabKey, sectionKey = sections[tabKey]) => {
    if (sectionKey) setSections((previous) => ({ ...previous, [tabKey]: sectionKey }));
    setParams((current) => unNavigationSearch(current, tabKey, sectionKey));
    if (tabKey !== activeTab) unActions.clearFeedback();
  };
  useEffect(() => {
    if (focusContent.current) contentRef.current?.querySelector('[role="tabpanel"]:not([hidden])')?.focus();
    focusContent.current = false;
  }, [activeTab]);

  const openFromOverview = (tabKey, sectionKey) => {
    focusContent.current = true;
    navigate(tabKey, sectionKey);
  };

  const sectionProps = (tabKey) => ({
    activeSection: resolveUnSection(tabKey, params.get('section'), sections[tabKey]),
    onSectionChange: (sectionKey) => navigate(tabKey, sectionKey)
  });

  return (
    <div className="dossier-page un-page" data-tour="page-un">
      <UnHeader simulationName={simulation.name} metrics={overview.metrics} />
      <UnFeedbackBanner feedback={unActions.feedback} onDismiss={unActions.clearFeedback} />
      <div className="un-layout">
        <UnMainNav groupId={groupId} tabs={overview.tabs} activeTab={activeTab} onSelect={navigate} />
        <div className="un-content" ref={contentRef}>
          <GameTabPanels tabs={overview.tabs} groupId={groupId} activeKey={activeTab} className="un-board">
            {activeTab === 'overview' ? (
              <UnOverviewTab unOrganization={unOrganization} attentionItems={overview.attentionItems}
                complianceByStateId={complianceByStateId} onNavigate={openFromOverview} />
            ) : null}
            {activeTab === 'assembly' ? (
              <UnAssemblyTab unOrganization={unOrganization} complianceByStateId={complianceByStateId}
                isBusy={unActions.isBusy} actions={unActions} {...sectionProps('assembly')} />
            ) : null}
            {activeTab === 'resolutions' ? (
              <UnResolutionsTab unOrganization={unOrganization} isBusy={unActions.isBusy} actions={unActions} {...sectionProps('resolutions')} />
            ) : null}
            {activeTab === 'compliance' ? <UnComplianceTab unOrganization={unOrganization} /> : null}
            {activeTab === 'treasury' ? (
              <UnTreasuryTab simulationId={simulationId} unOrganization={unOrganization} armies={simulation.armies} states={simulation.states}
                isBusy={unActions.isBusy} actions={unActions} {...sectionProps('treasury')} />
            ) : null}
          </GameTabPanels>
        </div>
      </div>
    </div>
  );
}

export default SimulationUnView;
