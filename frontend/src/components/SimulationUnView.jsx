import PageHero from './PageHero';
import SimulationSidebar from './SimulationSidebar';
import UnAssemblyHall from './UnAssemblyHall';
import UnBudgetAndArmyPanel from './UnBudgetAndArmyPanel';
import UnMembershipPanel from './UnMembershipPanel';
import UnResolutionForm from './UnResolutionForm';
import UnResolutionsPanel from './UnResolutionsPanel';
import { formatRoundedCurrency } from '../utils/displayNumber';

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
  armyError,
  armyMessage,
  isSubmittingMembershipAction,
  isSubmittingResolutionAction,
  isSubmittingTransfer,
  isSubmittingArmy,
  onResolutionDraftChange,
  onCreateMembershipRequest,
  onVoteMembershipRequest,
  onCreateResolution,
  onVoteResolution,
  onCreateTransfer,
  onCreateArmy
}) {
  const unOrganization = simulation.unOrganization;
  const pendingMembershipRequests = unOrganization.membershipRequests.filter((request) => request.status === 'pending').length;
  const pendingResolutions = unOrganization.resolutions.filter((resolution) => resolution.status === 'pending').length;
  const confederationMembers = unOrganization.memberStates.filter((member) => member.isConfederation).length;

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="un" />

      <div className="simulation-main-content un-page-content">
        <PageHero
          title={`${simulation.name} - UN`}
          description="Centralni modul Ujedinjenih Nacija: clanstvo, rezolucije, budzet i UN vojske."
          actions={
            <div className="un-hero-metrics">
              <span>Clanice: {unOrganization.memberStates.length}</span>
              <span>Aktivni zahtevi: {pendingMembershipRequests}</span>
              <span>Sledeci broj rezolucije: #{unOrganization.nextResolutionNumber}</span>
            </div>
          }
        />

        <section className="un-summary-strip" aria-label="UN sazetak">
          <article className="un-summary-card">
            <span>Ukupno clanica</span>
            <strong>{unOrganization.memberStates.length}</strong>
          </article>
          <article className="un-summary-card">
            <span>Konfederacije u UN</span>
            <strong>{confederationMembers}</strong>
          </article>
          <article className="un-summary-card">
            <span>Aktivne rezolucije</span>
            <strong>{pendingResolutions}</strong>
          </article>
          <article className="un-summary-card">
            <span>Trezor UN</span>
            <strong>{formatRoundedCurrency(unOrganization.treasuryBudget ?? 0)}</strong>
          </article>
        </section>

        <UnAssemblyHall members={unOrganization.memberStates} />

        <section className="un-main-grid">
          <UnMembershipPanel
            unOrganization={unOrganization}
            membershipError={membershipError}
            membershipMessage={membershipMessage}
            isSubmittingMembershipAction={isSubmittingMembershipAction}
            onCreateMembershipRequest={onCreateMembershipRequest}
            onVoteMembershipRequest={onVoteMembershipRequest}
          />

          <UnBudgetAndArmyPanel
            unOrganization={unOrganization}
            armies={simulation.armies}
            transferError={transferError}
            transferMessage={transferMessage}
            armyError={armyError}
            armyMessage={armyMessage}
            isSubmittingTransfer={isSubmittingTransfer}
            isSubmittingArmy={isSubmittingArmy}
            onCreateTransfer={onCreateTransfer}
            onCreateArmy={onCreateArmy}
          />
        </section>

        <section className="un-main-grid">
          <UnResolutionForm
            draft={resolutionDraft}
            memberStates={unOrganization.memberStates}
            isSubmitting={isSubmittingResolutionAction}
            errorMessage={resolutionError}
            onDraftChange={onResolutionDraftChange}
            onSubmit={onCreateResolution}
          />

          <UnResolutionsPanel
            resolutions={unOrganization.resolutions}
            memberStates={unOrganization.memberStates}
            isSubmittingResolutionAction={isSubmittingResolutionAction}
            resolutionError={resolutionError}
            resolutionMessage={resolutionMessage}
            onVoteResolution={onVoteResolution}
          />
        </section>
      </div>
    </div>
  );
}

export default SimulationUnView;
