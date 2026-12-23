import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import UnAssemblyTab from './UnAssemblyTab';
import UnComplianceTab from './UnComplianceTab';
import UnFeedbackBanner from './UnFeedbackBanner';
import UnHeader from './UnHeader';
import UnMainNav from './UnMainNav';
import UnOverviewTab from './UnOverviewTab';
import UnResolutionsTab from './UnResolutionsTab';
import UnDeskOverview from './un/UnDeskOverview';
import UnDeskResolutionsTab from './un/UnDeskResolutionsTab';
import { toUnGameTabs } from '../utils/unScreenUi';
import { resolveUnDispatchReturn, unResolutionSection } from '../utils/unDeskUi';
import UnTreasuryTab from './UnTreasuryTab';
import { DeskContext } from '../context/DeskContextSlot';
import { ModuleBar } from './komanda';
import { GameButton, GameTabPanels, GameTabs } from './ui';
import { resolveUnSection, resolveUnTab, unNavigationSearch } from '../utils/unNavigationUi';
import { buildUnOverview, resolveInitialSections } from '../utils/unOverviewUi';

// UN stranica (REQ-SW-208, REQ-SW-591): dosije UN-a sa StatTile metrikama, GameTabs, Pregled kao pocetni tab i radne celine kojima se moze prici precicom.
function SimulationUnView({ simulation, simulationId, unActions, desk = false }) {
  const unOrganization = simulation.unOrganization;
  const groupId = useId();
  const contentRef = useRef(null);
  const focusContent = useRef(false);
  const [params, setParams] = useSearchParams();
  const requestedId = params.get('resolution');
  const requested = unOrganization.resolutions.find(({ id }) => String(id) === requestedId);
  const activeTab = desk && requested && !params.has('tab') ? 'resolutions' : resolveUnTab(params.get('tab'));
  const back = resolveUnDispatchReturn(params, simulationId);
  const [sections, setSections] = useState(() => ({
    ...resolveInitialSections(unOrganization), ...(desk ? { resolutions: 'votes' } : {})
  }));
  const overview = useMemo(() => buildUnOverview(unOrganization), [unOrganization]);
  const complianceByStateId = useMemo(
    () => new Map((unOrganization.complianceBoard ?? []).map((row) => [Number(row.stateId), row])),
    [unOrganization.complianceBoard]
  );

  const navigate = (tabKey, sectionKey = sections[tabKey], resolutionId = null) => {
    if (sectionKey) setSections((previous) => ({ ...previous, [tabKey]: sectionKey }));
    setParams((current) => {
      const next = unNavigationSearch(current, tabKey, sectionKey);
      if (resolutionId) next.set('resolution', resolutionId);
      else next.delete('resolution');
      return next;
    });
    if (tabKey !== activeTab) unActions.clearFeedback();
  };
  useEffect(() => {
    if (focusContent.current) contentRef.current?.querySelector('[role="tabpanel"]:not([hidden])')?.focus();
    focusContent.current = false;
  }, [activeTab]);

  const openFromOverview = (tabKey, sectionKey, resolutionId) => {
    focusContent.current = true;
    navigate(tabKey, sectionKey, resolutionId);
  };

  const sectionProps = (tabKey) => ({
    activeSection: tabKey === 'resolutions' && desk && requested ? unResolutionSection(requested)
      : resolveUnSection(tabKey, tabKey === 'resolutions' && !desk && params.get('section') === 'active' ? 'archive' : params.get('section'),
        tabKey === 'resolutions' && desk && !params.has('section') ? 'votes' : sections[tabKey]),
    onSectionChange: (sectionKey) => navigate(tabKey, sectionKey)
  });

  const Resolutions = desk ? UnDeskResolutionsTab : UnResolutionsTab;
  return (
    <div className={desk ? 'un-page ks-un-page' : 'dossier-page un-page'} data-tour="page-un">
      {desk ? (
        <>
          {back ? <DeskContext><GameButton size="small" to={back}>Nazad na depeše</GameButton></DeskContext> : null}
          <ModuleBar title="Ujedinjene nacije" note={`${unOrganization.memberStates.length} članica · za usvajanje treba ${unOrganization.majorityThreshold} glasova`}
            tabs={<GameTabs groupId={groupId} tabs={toUnGameTabs(overview.tabs)} activeKey={activeTab} label="UN oblasti rada" onChange={navigate} />} />
        </>
      ) : <UnHeader simulationName={simulation.name} metrics={overview.metrics} />}
      <UnFeedbackBanner feedback={unActions.feedback} onDismiss={unActions.clearFeedback} />
      <div className="un-layout">
        {desk ? null : <UnMainNav groupId={groupId} tabs={overview.tabs} activeTab={activeTab} onSelect={navigate} />}
        <div className="un-content" ref={contentRef}>
          <GameTabPanels tabs={overview.tabs} groupId={groupId} activeKey={activeTab} className={desk && activeTab === 'resolutions' ? 'un-board ks-un-board' : 'un-board'}>
            {activeTab === 'overview' ? desk ? (
              <UnDeskOverview unOrganization={unOrganization} states={simulation.states} attentionItems={overview.attentionItems}
                complianceByStateId={complianceByStateId} isBusy={unActions.isBusy} actions={unActions} onNavigate={openFromOverview} />
            ) : (
              <UnOverviewTab unOrganization={unOrganization} attentionItems={overview.attentionItems}
                complianceByStateId={complianceByStateId} onNavigate={openFromOverview} />
            ) : null}
            {activeTab === 'assembly' ? (
              <UnAssemblyTab unOrganization={unOrganization} complianceByStateId={complianceByStateId}
                isBusy={unActions.isBusy} actions={unActions} {...sectionProps('assembly')} />
            ) : null}
            {activeTab === 'resolutions' ? (
              <Resolutions requestedId={requestedId} unOrganization={unOrganization} isBusy={unActions.isBusy} actions={unActions} {...sectionProps('resolutions')} />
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
