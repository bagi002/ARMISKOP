import { useMemo, useState } from 'react';
import SimulationSidebar from './SimulationSidebar';
import UnAssemblyTab from './UnAssemblyTab';
import UnComplianceTab from './UnComplianceTab';
import UnFeedbackBanner from './UnFeedbackBanner';
import UnHeader from './UnHeader';
import UnMainNav from './UnMainNav';
import UnOverviewTab from './UnOverviewTab';
import UnResolutionsTab from './UnResolutionsTab';
import UnTreasuryTab from './UnTreasuryTab';
import { buildUnOverview, resolveInitialSections } from '../utils/unOverviewUi';

// UN stranica (REQ-SW-208): zaglavlje sa metrikama, Pregled kao pocetni tab i radne celine kojima se moze prici precicom.
function SimulationUnView({ simulation, simulationId, unActions }) {
  const unOrganization = simulation.unOrganization;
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
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="un" />

      <div className="simulation-main-content un-page">
        <UnHeader simulationName={simulation.name} metrics={overview.metrics} />
        <UnMainNav tabs={overview.tabs} activeTab={activeTab} onSelect={(tabKey) => navigate(tabKey)} />
        <UnFeedbackBanner feedback={unActions.feedback} onDismiss={unActions.clearFeedback} />

        <section className="un-board" role="tabpanel">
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
        </section>
      </div>
    </div>
  );
}

export default SimulationUnView;
