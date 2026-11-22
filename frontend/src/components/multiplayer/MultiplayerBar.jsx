import { useEffect } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { PROPOSAL_EVENT, requestTurnRefresh } from '../../utils/multiplayerSeat';
import { splitProposals } from '../../utils/multiplayerOwnershipUi';
import MultiplayerProposalsPanel from './MultiplayerProposalsPanel';
import { GameButton, useToast } from '../ui';

// Poslat predlog drugom igracu javlja se kao Toast (REQ-SW-592).
function useProposalToast() {
  const { notify } = useToast();
  useEffect(() => {
    const onProposal = (event) => notify({
      tone: 'gold', title: 'Predlog poslat', message: `"${event.detail?.summary ?? ''}" ceka pristanak drugog igraca.`, duration: 8000
    });
    globalThis.addEventListener(PROPOSAL_EVENT, onProposal);
    return () => globalThis.removeEventListener(PROPOSAL_EVENT, onProposal);
  }, [notify]);
}

// Dugme spremnosti i cipovi spremnosti su u HUD-u ljuske (REQ-SW-572, REQ-SW-577); traka ostaje za identitet i predloge.
// Novi potez se ucitava meko u ljusci (useSeatTurnRefresh), bez ponovnog ucitavanja stranice; inbox stanje je u kontekstu.
function MultiplayerBar() {
  const { player, status, leaveSeat, turnChanged, isInboxOpen, setInboxOpen, autoSeat, ownedStates } = useMultiplayer();
  useProposalToast();
  const awaitingCount = splitProposals(status?.proposals ?? [], player?.id).awaitingMe.length;
  // Single player (REQ-SW-580): "Igras kao <drzava>", bez promjene sjedista; predlozi samo ako postoje (prema AI drzavama).
  const hasProposals = (status?.proposals ?? []).length > 0;
  const identity = autoSeat && ownedStates?.length ? ownedStates.map((state) => state.name).join(', ') : player.name;

  return (
    <div className="multiplayer-bar-wrapper">
      <div className="panel-card multiplayer-bar">
        <span className="multiplayer-identity">
          <span className="multiplayer-player-dot" style={{ background: player.color ?? '#888' }} aria-hidden="true" />
          Igras kao <strong>{identity}</strong>
          {autoSeat ? null : <GameButton variant="ghost" onClick={leaveSeat}>Promeni</GameButton>}
        </span>
        {!autoSeat || hasProposals ? (
          <GameButton onClick={() => setInboxOpen((open) => !open)} variant={awaitingCount > 0 ? 'primary' : 'secondary'}>
            Predlozi{awaitingCount > 0 ? ` (${awaitingCount})` : ''}
          </GameButton>
        ) : null}
      </div>
      {turnChanged ? (
        <div className="panel-card multiplayer-turn-banner">
          <span>Novi potez je izvrsen. Ucitavam nove podatke...</span>
          <GameButton variant="ghost" onClick={requestTurnRefresh}>Osvezi odmah</GameButton>
        </div>
      ) : null}
      {isInboxOpen ? <div className="panel-card multiplayer-inbox"><MultiplayerProposalsPanel /></div> : null}
    </div>
  );
}

export default MultiplayerBar;
