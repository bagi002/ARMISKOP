import WarRegistryDesk from './war/WarRegistryDesk';
import WarEditorModal from './WarEditorModal';
import WarDeclarationModal from './war/declaration/WarDeclarationModal';
import { describeEmptyWarList, resolveWarListHeading } from '../utils/warScreenUi';
import { GameButton, LockedAction } from './ui';

// Spisak ratova (REQ-SW-590, REQ-SW-610, REQ-SW-958): naslov bez imena partije (ono je u HUD-u),
// sažetak, filter statusa Aktivni / Mir u toku / Istorija sa brojem (?tab=, i /wars?tab=peace sa Središta),
// u SP/MP i Svi / Moji, pretraga i redoslijed, kartice ratova u glavnom panelu i pravila bitaka ispod.
function SimulationWarsView({ snapshot, visibleWars, scopedWars = snapshot.wars, playerId = null, declaring = null, threatsStateId = null, controls, modal, actions }) {
  const { simulation, participantOptions } = snapshot;
  const mine = controls.mineOnly;
  const canCreateWar = participantOptions.length >= 2;
  const heading = resolveWarListHeading({ mineOnly: mine });
  const empty = describeEmptyWarList({ activeTab: controls.activeTab, searchTerm: controls.searchTerm, mineOnly: mine, canCreateWar, createLabel: declaring ? 'Objavi rat' : undefined });
  const createAction = declaring?.blocker ? <LockedAction size="medium" reason={declaring.blocker}>Objavi rat</LockedAction> : (
    <GameButton variant="primary" onClick={actions.openCreate} disabled={!canCreateWar}>{declaring ? 'Objavi rat' : 'Kreiraj rat'}</GameButton>
  );

  // Igrač objavljuje rat iz ugla svoje države (REQ-SW-1392); GM zadržava obrazac sa dvije strane.
  const editor = declaring ? (modal.isOpen ? (
    <WarDeclarationModal simulationId={simulation.id} ownId={declaring.stateId} participantOptions={participantOptions} onClose={actions.closeCreate} />
  ) : null) : (
      <WarEditorModal
        isOpen={modal.isOpen}
        participantOptions={participantOptions}
        isSaving={modal.isSaving}
        errorMessage={modal.error}
        onClose={actions.closeCreate}
        onSubmit={actions.createWar}
      />
  );
  return (
    <>
      <WarRegistryDesk snapshot={snapshot} scopedWars={scopedWars} visibleWars={visibleWars} controls={controls} actions={actions}
        playerId={playerId} title={heading.title} empty={empty} threatsStateId={threatsStateId} createAction={createAction} />
      {editor}
    </>
  );
}

export default SimulationWarsView;
