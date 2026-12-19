import { useId, useMemo, useState } from 'react';
import UnAssemblyTab from './UnAssemblyTab';
import UnComplianceTab from './UnComplianceTab';
import UnFeedbackBanner from './UnFeedbackBanner';
import UnHeader from './UnHeader';
import UnMainNav from './UnMainNav';
import UnOverviewTab from './UnOverviewTab';
import UnResolutionsTab from './UnResolutionsTab';
import UnTreasuryTab from './UnTreasuryTab';
import { GameTabPanels } from './ui';
import { buildUnOverview, resolveInitialSections } from '../utils/unOverviewUi';

// UN stranica (REQ-SW-208, REQ-SW-591): dosije UN-a sa StatTile metrikama, GameTabs, Pregled kao pocetni tab i radne celine kojima se moze prici precicom.
function SimulationUnView({ simulation, simulationId, unActions }) {
  const unOrganization = simulation.unOrganization;
  const groupId = useId();
  const [activeTab, setActiveTab] = useState('overview');
  const [sections, setSections] = useState(() => resolveInitialSections(unOrganization));
  const overview = useMemo(() => buildUnOverview(unOrganization), [unOrganization]);
  const complianceByStateId = useMemo(
    () => new Map((unOrganization.complianceBoard ?? []).map((row) => [Number(row.stateId), row])),
    [unOrganization.complianceBoard]
  );

  const navigate = (tabKey, sectionKey) => {
    setActiveTab(tabKey);
    if (sectionKey) setSections((previous) => ({ ...previous, [tabKey]: sectionKey }));
    unActions.clearFeedback();
  };
  const sectionProps = (tabKey) => ({
    activeSection: sections[tabKey],
    onSectionChange: (sectionKey) => setSections((previous) => ({ ...previous, [tabKey]: sectionKey }))
  });

  return (
    <div className="dossier-page un-page" data-tour="page-un">
      <UnHeader simulationName={simulation.name} metrics={overview.metrics} />
      <UnMainNav groupId={groupId} tabs={overview.tabs} activeTab={activeTab} onSelect={(tabKey) => navigate(tabKey)} />
      <UnFeedbackBanner feedback={unActions.feedback} onDismiss={unActions.clearFeedback} />

      <GameTabPanels tabs={overview.tabs} groupId={groupId} activeKey={activeTab} className="un-board">
        {activeTab === 'overview' ? (
          <UnOverviewTab unOrganization={unOrganization} attentionItems={overview.attentionItems}
            complianceByStateId={complianceByStateId} onNavigate={navigate} />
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
  );
}

export default SimulationUnView;
