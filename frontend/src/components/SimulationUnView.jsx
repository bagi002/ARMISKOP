import { useMemo, useState } from 'react';
import PageHero from './PageHero';
import SimulationSidebar from './SimulationSidebar';
import UnAssemblyTab from './UnAssemblyTab';
import UnComplianceTab from './UnComplianceTab';
import UnMetricsBar from './UnMetricsBar';
import UnResolutionsTab from './UnResolutionsTab';
import UnTreasuryTab from './UnTreasuryTab';

const unTabs = [
  { key: 'assembly', label: 'Skupstina' },
  { key: 'resolutions', label: 'Rezolucije' },
  { key: 'compliance', label: 'Nadzor' },
  { key: 'treasury', label: 'Trezor' }
];

function countOpenVotes(unOrganization) {
  const openRequests = unOrganization.membershipRequests.filter((request) => request.status === 'pending').length;
  const openResolutions = unOrganization.resolutions.filter((resolution) => resolution.status === 'pending').length;

  return openRequests + openResolutions;
}

function SimulationUnView({ simulation, simulationId, unActions }) {
  const [activeTab, setActiveTab] = useState('assembly');
  const unOrganization = simulation.unOrganization;
  const complianceByStateId = useMemo(
    () => new Map((unOrganization.complianceBoard ?? []).map((row) => [Number(row.stateId), row])),
    [unOrganization.complianceBoard]
  );
  const metrics = {
    memberCount: unOrganization.memberStates.length,
    majorityThreshold: unOrganization.majorityThreshold,
    treasuryBudget: unOrganization.treasuryBudget ?? 0,
    openVoteCount: countOpenVotes(unOrganization),
    enforcedResolutionCount: unOrganization.resolutions.filter((resolution) => resolution.isEnforced).length,
    violationCount: unOrganization.totalViolationCount ?? 0
  };

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="un" />

      <div className="simulation-main-content">
        <PageHero
          title={`${simulation.name} - UN`}
          description="Skupstina, rezolucije, nadzor nad njihovim sprovodjenjem i trezor medjunarodne organizacije."
          actions={<UnMetricsBar metrics={metrics} />}
        />

        {unActions.feedback.message ? (
          <p className={`form-message ${unActions.feedback.tone === 'error' ? 'error' : 'success'}`}>
            {unActions.feedback.message}
          </p>
        ) : null}

        <section className="panel-card un-board">
          <div className="un-tabbar" role="tablist" aria-label="UN oblasti rada">
            {unTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                className={`un-tab${activeTab === tab.key ? ' is-active' : ''}`}
                onClick={() => {
                  setActiveTab(tab.key);
                  unActions.clearFeedback();
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'assembly' ? (
            <UnAssemblyTab
              unOrganization={unOrganization}
              complianceByStateId={complianceByStateId}
              isBusy={unActions.isBusy}
              actions={unActions}
            />
          ) : null}

          {activeTab === 'resolutions' ? (
            <UnResolutionsTab unOrganization={unOrganization} isBusy={unActions.isBusy} actions={unActions} />
          ) : null}

          {activeTab === 'compliance' ? <UnComplianceTab unOrganization={unOrganization} /> : null}

          {activeTab === 'treasury' ? (
            <UnTreasuryTab
              simulationId={simulationId}
              unOrganization={unOrganization}
              armies={simulation.armies}
              isBusy={unActions.isBusy}
              actions={unActions}
            />
          ) : null}
        </section>
      </div>
    </div>
  );
}

export default SimulationUnView;
