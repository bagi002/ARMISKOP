import { useId } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { buildUnDispatches, unResolutionSection } from '../../utils/unDeskUi';
import UnResolutionComposer from '../UnResolutionComposer';
import { GameTabPanels, GameTabs } from '../ui';
import UnResolutionDesk from './UnResolutionDesk';

function UnDeskResolutionsTab({ unOrganization, isBusy, actions, activeSection, onSectionChange, requestedId }) {
  const groupId = useId();
  const { ownsState, isLoading } = useMultiplayer();
  const members = unOrganization.memberStates;
  const owns = (stateId) => !isLoading && ownsState(stateId);
  const canPropose = members.some(({ stateId }) => owns(stateId));
  const waiting = buildUnDispatches(unOrganization, owns).length;
  const groups = { votes: [], active: [], archive: [] };
  for (const resolution of unOrganization.resolutions) groups[unResolutionSection(resolution)].push(resolution);
  const tabs = [
    { key: 'votes', label: 'Glasanja', badge: groups.votes.length, alert: waiting ? `${waiting} čeka tvoj glas` : null },
    { key: 'active', label: 'Na snazi', badge: groups.active.length },
    { key: 'archive', label: 'Arhiva', badge: groups.archive.length },
    { key: 'composer', label: 'Novi predlog' }
  ];

  return (
    <div className="ks-un-resolutions">
      <GameTabs label="Radne cjeline rezolucija" tabs={tabs} activeKey={activeSection} groupId={groupId} onChange={onSectionChange} />
      <GameTabPanels tabs={tabs} groupId={groupId} activeKey={activeSection} className="ks-un-resolution-panel" renderPanel={(key) => {
        if (key === 'composer') return (
          <div className="ks-un-composer">
            <UnResolutionComposer memberStates={members} resolutions={unOrganization.resolutions}
              mandateWarOptions={unOrganization.mandateWarOptions ?? []}
              imfLoanProposals={(unOrganization.imfLoans ?? []).filter((loan) => loan.status === 'proposed' && loan.resolutionId === null)}
              majorityThreshold={unOrganization.majorityThreshold} isBusy={isBusy} onCreateResolution={actions.createResolution}
              onCreated={() => onSectionChange('votes')} />
          </div>
        );
        return key === activeSection ? (
          <UnResolutionDesk scope={key} resolutions={groups[key]} memberStates={members} majorityThreshold={unOrganization.majorityThreshold}
            requestedId={requestedId} isBusy={isBusy} actions={actions} onCompose={canPropose && key === 'votes' ? () => onSectionChange('composer') : null} />
        ) : null;
      }} />
    </div>
  );
}

export default UnDeskResolutionsTab;
