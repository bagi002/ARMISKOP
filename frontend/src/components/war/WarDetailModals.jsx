import PeaceAgreementModal from '../PeaceAgreementModal';
import WarParticipantsModal from '../WarParticipantsModal';
import WarRenameModal from '../WarRenameModal';

// Modali rata (REQ-SW-590, REQ-SW-609, REQ-SW-958): učesnici, izmjena, ponuda mira i kontra-ponuda.
// Izdvojeni iz SimulationWarDetailView bez promjene ponašanja.
function WarDetailModals({ detail, modal, isSaving, actions, usesSeats }) {
  const { war, sides, activeBattles, availableParticipantOptions, confederationMembers } = detail;

  if (modal.name === 'participants') {
    return (
      <WarParticipantsModal
        war={war}
        availableParticipantOptions={availableParticipantOptions}
        isSaving={isSaving}
        errorMessage={modal.error}
        onClose={actions.closeModal}
        onSubmit={actions.addParticipants}
      />
    );
  }

  if (modal.name === 'edit') {
    return (
      <WarRenameModal
        war={war}
        isSaving={isSaving}
        errorMessage={modal.error}
        onClose={actions.closeModal}
        onSubmit={actions.updateWar}
      />
    );
  }

  // Kontra-ponuda (REQ-SW-609): carobnjak pocinje od uslova tekuce runde.
  if (modal.name === 'counter' && modal.negotiation) {
    const round = modal.negotiation.rounds[modal.negotiation.rounds.length - 1];
    return (
      <PeaceAgreementModal
        simulationId={detail.simulation.id}
        war={war}
        sides={sides}
        activeBattles={activeBattles}
        confederationMembers={confederationMembers}
        isSaving={isSaving}
        errorMessage={modal.error}
        onClose={actions.closeModal}
        onSubmit={(payload) => actions.counterPeace(modal.negotiation.id, payload)}
        purpose="counter"
        initialBody={round?.body ?? null}
      />
    );
  }

  if (modal.name === 'peace') {
    return (
      <PeaceAgreementModal
        purpose={usesSeats ? 'propose' : 'sign'}
        simulationId={detail.simulation.id}
        war={war}
        sides={sides}
        activeBattles={activeBattles}
        confederationMembers={confederationMembers}
        isSaving={isSaving}
        errorMessage={modal.error}
        onClose={actions.closeModal}
        onSubmit={actions.signPeaceAgreement}
      />
    );
  }

  return null;
}

export default WarDetailModals;
