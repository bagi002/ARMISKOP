import UnAdmissionPanel from './UnAdmissionPanel';
import UnMembersTable from './UnMembersTable';
import UnMembershipTimeline from './UnMembershipTimeline';

function UnAssemblyTab({ unOrganization, complianceByStateId, isBusy, actions }) {
  const memberStates = unOrganization.memberStates;
  const pendingRequests = unOrganization.membershipRequests.filter((request) => request.status === 'pending');

  return (
    <div className="un-tab-panel">
      <section className="un-block">
        <header className="un-block-head">
          <h3>Aktivne clanice</h3>
          <p className="muted-text">
            Skupstina broji {memberStates.length} clanica, a za svaku odluku je potrebno {unOrganization.majorityThreshold} glasova ZA.
          </p>
        </header>

        <UnMembersTable
          members={memberStates}
          complianceByStateId={complianceByStateId}
          isBusy={isBusy}
          onEndMembership={(member, mode) => actions.endMembership(member.stateId, mode)}
        />
      </section>

      <UnAdmissionPanel
        candidates={unOrganization.nonMemberStates}
        memberStates={memberStates}
        pendingRequests={pendingRequests}
        majorityThreshold={unOrganization.majorityThreshold}
        isBusy={isBusy}
        onRequestMembership={actions.requestMembership}
        onVoteMembership={actions.voteMembership}
        onCloseMembershipVote={actions.closeMembershipVote}
      />

      <UnMembershipTimeline events={unOrganization.membershipEvents} />
    </div>
  );
}

export default UnAssemblyTab;
