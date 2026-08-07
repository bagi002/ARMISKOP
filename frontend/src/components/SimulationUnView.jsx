import { useState } from 'react';
import PageHero from './PageHero';
import SimulationSidebar from './SimulationSidebar';
import UnAssemblyHall from './UnAssemblyHall';
import UnBudgetAndArmyPanel from './UnBudgetAndArmyPanel';
import UnMembershipPanel from './UnMembershipPanel';
import UnResolutionForm from './UnResolutionForm';
import UnResolutionsPanel from './UnResolutionsPanel';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { resolveUnMajorityVoteThreshold } from '../utils/simulationUnUi';

const viewTabs = [
  { key: 'membership', label: 'Clanstvo' },
  { key: 'resolutions', label: 'Rezolucije' },
  { key: 'operations', label: 'Operacije' }
];

function SimulationUnView({
  simulation,
  simulationId,
  resolutionDraft,
  membershipError,
  membershipMessage,
  resolutionError,
  resolutionMessage,
  transferError,
  transferMessage,
  imfLoanError,
  imfLoanMessage,
  armyError,
  armyMessage,
  isSubmittingMembershipAction,
  isSubmittingResolutionAction,
  isSubmittingTransfer,
  isSubmittingImfLoan,
  isSubmittingArmy,
  onResolutionDraftChange,
  onCreateMembershipRequest,
  onVoteMembershipRequest,
  onCreateResolution,
  onVoteResolution,
  onCreateTransfer,
  onCreateImfLoan,
  onCreateArmy
}) {
  const [activeTab, setActiveTab] = useState('membership');
  const unOrganization = simulation.unOrganization;
  const memberCount = unOrganization.memberStates.length;
  const pendingMembershipRequests = unOrganization.membershipRequests.filter((request) => request.status === 'pending').length;
  const pendingResolutions = unOrganization.resolutions.filter((resolution) => resolution.status === 'pending').length;
  const requiredMajorityVotes = resolveUnMajorityVoteThreshold(memberCount);

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="un" />

      <div className="simulation-main-content unv2-page">
        <PageHero
          title={`${simulation.name} · UN Situation Room`}
          description="UN modul je potpuno redizajniran: jedna operativna tabla, jasni tabovi i direktan tok od odluke do izvrsenja."
          actions={
            <div className="unv2-header-metrics">
              <span>Clanice: {memberCount}</span>
              <span>Vecina: {requiredMajorityVotes}</span>
              <span>Zahtevi: {pendingMembershipRequests}</span>
              <span>Rezolucije: {pendingResolutions}</span>
              <span>Trezor: {formatRoundedCurrency(unOrganization.treasuryBudget ?? 0)}</span>
            </div>
          }
        />

        <section className="unv2-shell">
          <UnAssemblyHall members={unOrganization.memberStates} requiredMajorityVotes={requiredMajorityVotes} />

          <section className="panel-card unv2-workboard">
            <header className="unv2-workboard-head">
              <h2>UN Operations Board</h2>
              <p className="muted-text">Izaberi oblast rada i zavrsi akcije bez pretrpavanja jedne stranice.</p>
            </header>

            <div className="unv2-tabbar" role="tablist" aria-label="UN akcioni tabovi">
              {viewTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.key}
                  className={`unv2-tab${activeTab === tab.key ? ' is-active' : ''}`}
                  onClick={() => setActiveTab(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'membership' ? (
              <UnMembershipPanel
                unOrganization={unOrganization}
                membershipError={membershipError}
                membershipMessage={membershipMessage}
                isSubmittingMembershipAction={isSubmittingMembershipAction}
                requiredMajorityVotes={requiredMajorityVotes}
                onCreateMembershipRequest={onCreateMembershipRequest}
                onVoteMembershipRequest={onVoteMembershipRequest}
              />
            ) : null}

            {activeTab === 'resolutions' ? (
              <div className="unv2-resolution-stack">
                <UnResolutionForm
                  draft={resolutionDraft}
                  memberStates={unOrganization.memberStates}
                  requiredMajorityVotes={requiredMajorityVotes}
                  isSubmitting={isSubmittingResolutionAction}
                  errorMessage={resolutionError}
                  onDraftChange={onResolutionDraftChange}
                  onSubmit={onCreateResolution}
                />

                <UnResolutionsPanel
                  resolutions={unOrganization.resolutions}
                  memberStates={unOrganization.memberStates}
                  requiredMajorityVotes={requiredMajorityVotes}
                  isSubmittingResolutionAction={isSubmittingResolutionAction}
                  resolutionError={resolutionError}
                  resolutionMessage={resolutionMessage}
                  onVoteResolution={onVoteResolution}
                />
              </div>
            ) : null}

            {activeTab === 'operations' ? (
              <UnBudgetAndArmyPanel
                simulationId={simulationId}
                unOrganization={unOrganization}
                armies={simulation.armies}
                transferError={transferError}
                transferMessage={transferMessage}
                imfLoanError={imfLoanError}
                imfLoanMessage={imfLoanMessage}
                armyError={armyError}
                armyMessage={armyMessage}
                isSubmittingTransfer={isSubmittingTransfer}
                isSubmittingImfLoan={isSubmittingImfLoan}
                isSubmittingArmy={isSubmittingArmy}
                onCreateTransfer={onCreateTransfer}
                onCreateImfLoan={onCreateImfLoan}
                onCreateArmy={onCreateArmy}
              />
            ) : null}
          </section>
        </section>
      </div>
    </div>
  );
}

export default SimulationUnView;
