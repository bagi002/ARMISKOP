import UnResolutionArchive from './UnResolutionArchive';
import UnResolutionComposer from './UnResolutionComposer';
import UnResolutionVotesPanel from './UnResolutionVotesPanel';
import UnWorkspaceHead from './UnWorkspaceHead';
import UnWorkspaceNav from './UnWorkspaceNav';

// Rezolucije (REQ-SW-208): skrivene celine ostaju montirane da se nacrt predloga ne izgubi.
function UnResolutionsTab({ unOrganization, isBusy, actions, activeSection, onSectionChange }) {
  const memberStates = unOrganization.memberStates;
  const pendingResolutions = unOrganization.resolutions.filter((resolution) => resolution.status === 'pending');
  const decidedResolutions = unOrganization.resolutions.filter((resolution) => resolution.status !== 'pending');
  const navigationItems = [
    { key: 'votes', label: 'Glasanja', hint: 'Otvoreni predlozi i glasacki listici', count: pendingResolutions.length,
      isAttention: pendingResolutions.length > 0 },
    { key: 'composer', label: 'Novi predlog', hint: 'Nova rezolucija, izmena ili ukidanje' },
    { key: 'archive', label: 'Arhiva', hint: 'Usvojene, odbijene, izmenjene i ukinute odluke', count: decidedResolutions.length }
  ];

  return (
    <div className="un-tab-panel un-workspace">
      <UnWorkspaceHead
        eyebrow="Rezolucije"
        title="Odluke skupstine"
        description="Glasaj o otvorenim predlozima, pripremi novi predlog ili pregledaj istoriju odluka."
      >
        <UnWorkspaceNav label="Radne celine rezolucija" items={navigationItems} activeItem={activeSection} onSelect={onSectionChange} />
      </UnWorkspaceHead>

      <div className="un-workspace-panel" role="region" aria-live="polite">
        <div className="un-workspace-view" hidden={activeSection !== 'votes'}>
          <UnResolutionVotesPanel
            resolutions={pendingResolutions}
            memberStates={memberStates}
            majorityThreshold={unOrganization.majorityThreshold}
            isBusy={isBusy}
            actions={actions}
            onCompose={() => onSectionChange('composer')}
          />
        </div>

        <div className="un-workspace-view" hidden={activeSection !== 'composer'}>
          <UnResolutionComposer
            memberStates={memberStates}
            resolutions={unOrganization.resolutions}
            mandateWarOptions={unOrganization.mandateWarOptions ?? []}
            imfLoanProposals={(unOrganization.imfLoans ?? []).filter((loan) => loan.status === 'proposed' && loan.resolutionId === null)}
            majorityThreshold={unOrganization.majorityThreshold}
            isBusy={isBusy}
            onCreateResolution={actions.createResolution}
            onCreated={() => onSectionChange('votes')}
          />
        </div>

        <div className="un-workspace-view" hidden={activeSection !== 'archive'}>
          <UnResolutionArchive resolutions={decidedResolutions} />
        </div>
      </div>
    </div>
  );
}

export default UnResolutionsTab;
