import { useId, useMemo } from 'react';
import UnAdmissionPanel from './UnAdmissionPanel';
import UnMembersGrid from './UnMembersGrid';
import UnTimeline from './UnTimeline';
import UnWorkspaceHead from './UnWorkspaceHead';
import UnWorkspaceNav from './UnWorkspaceNav';
import { GameTabPanels } from './ui';
import { buildUnTimeline } from '../utils/unTimelineUi';

// Skupstina (REQ-SW-208): clanice, prijem i hronologija kao odvojene radne celine.
function UnAssemblyTab({ unOrganization, complianceByStateId, isBusy, actions, activeSection, onSectionChange }) {
  const groupId = useId();
  const memberStates = unOrganization.memberStates;
  const pendingRequests = unOrganization.membershipRequests.filter((request) => request.status === 'pending');
  const eventCount = useMemo(() => buildUnTimeline(unOrganization).length, [unOrganization]);
  const navigationItems = [
    { key: 'members', label: 'Clanice', hint: 'Stanje, takse, ogranicenja i clanstvo', count: memberStates.length },
    { key: 'admission', label: 'Prijem', hint: 'Zahtevi i glasanje o prijemu', count: pendingRequests.length, isAttention: pendingRequests.length > 0 },
    { key: 'timeline', label: 'Hronologija', hint: 'Svi dogadjaji organizacije', count: eventCount }
  ];

  return (
    <div className="un-tab-panel un-workspace">
      <UnWorkspaceHead
        eyebrow="Skupstina"
        title="Clanice i prijem"
        description={`${memberStates.length} clanica · svaka odluka trazi najmanje ${unOrganization.majorityThreshold} glasova ZA`}
      >
        <UnWorkspaceNav label="Radne celine skupstine" items={navigationItems} activeItem={activeSection} groupId={groupId} onSelect={onSectionChange} />
      </UnWorkspaceHead>

      <GameTabPanels tabs={navigationItems} groupId={groupId} activeKey={activeSection} className="un-workspace-panel">
        {activeSection === 'members' ? (
          <UnMembersGrid members={memberStates} complianceByStateId={complianceByStateId} isBusy={isBusy}
            onEndMembership={(member, mode) => actions.endMembership(member.stateId, mode)} />
        ) : null}
        {activeSection === 'admission' ? (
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
        ) : null}
        {activeSection === 'timeline' ? <UnTimeline unOrganization={unOrganization} /> : null}
      </GameTabPanels>
    </div>
  );
}

export default UnAssemblyTab;
