import { useState } from 'react';
import UnResolutionArchive from './UnResolutionArchive';
import UnResolutionComposer from './UnResolutionComposer';
import UnResolutionVotesPanel from './UnResolutionVotesPanel';
import UnWorkspaceNav from './UnWorkspaceNav';

function UnResolutionsTab({ unOrganization, isBusy, actions }) {
  const memberStates = unOrganization.memberStates;
  const pendingResolutions = unOrganization.resolutions.filter((resolution) => resolution.status === 'pending');
  const decidedResolutions = unOrganization.resolutions.filter((resolution) => resolution.status !== 'pending');
  const [activeSection, setActiveSection] = useState(pendingResolutions.length > 0 ? 'votes' : 'composer');
  const navigationItems = [
    {
      key: 'votes',
      label: 'Glasanja',
      hint: 'Otvoreni predlozi i glasacki listici',
      count: pendingResolutions.length
    },
    {
      key: 'composer',
      label: 'Novi predlog',
      hint: 'Nova rezolucija, izmena ili ukidanje'
    },
    {
      key: 'archive',
      label: 'Arhiva',
      hint: 'Usvojene, odbijene, izmenjene i ukinute odluke',
      count: decidedResolutions.length
    }
  ];

  return (
    <div className="un-tab-panel un-workspace">
      <header className="un-workspace-head">
        <div>
          <span className="un-eyebrow">Radni prostor</span>
          <h2>Rezolucije</h2>
        </div>
        <p>Odvoji glasanje, pisanje novog predloga i pregled istorije kako bi u fokusu bio samo trenutni posao.</p>
      </header>

      <UnWorkspaceNav
        label="Radne celine rezolucija"
        items={navigationItems}
        activeItem={activeSection}
        onSelect={setActiveSection}
      />

      <div className="un-workspace-panel" role="region" aria-live="polite">
        <div className="un-workspace-view" hidden={activeSection !== 'votes'}>
          <UnResolutionVotesPanel
            resolutions={pendingResolutions}
            memberStates={memberStates}
            majorityThreshold={unOrganization.majorityThreshold}
            isBusy={isBusy}
            actions={actions}
          />
        </div>

        <div className="un-workspace-view" hidden={activeSection !== 'composer'}>
          <UnResolutionComposer
            memberStates={memberStates}
            resolutions={unOrganization.resolutions}
            mandateWarOptions={unOrganization.mandateWarOptions ?? []}
            majorityThreshold={unOrganization.majorityThreshold}
            isBusy={isBusy}
            onCreateResolution={actions.createResolution}
            onCreated={() => setActiveSection('votes')}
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
