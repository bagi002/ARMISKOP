import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { PROPOSAL_EVENT, requestTurnRefresh } from '../../utils/multiplayerSeat';
import { splitProposals } from '../../utils/multiplayerOwnershipUi';
import MultiplayerProposalsPanel from './MultiplayerProposalsPanel';
import { GameButton, GameModal, useToast } from '../ui';

// Poslat predlog drugom igracu javlja se kao Toast (REQ-SW-592).
function useProposalToast() {
  const { notify } = useToast();
  useEffect(() => {
    const onProposal = (event) => notify({
      tone: 'gold', title: 'Predlog poslat', message: `"${event.detail?.summary ?? ''}" čeka pristanak drugog igrača.`, duration: 8000
    });
    globalThis.addEventListener(PROPOSAL_EVENT, onProposal);
    return () => globalThis.removeEventListener(PROPOSAL_EVENT, onProposal);
  }, [notify]);
}

// Predlozi i poruke partije iznad sadrzaja (REQ-SW-577, REQ-SW-954). Ko igra i koju drzavu vodi pise u HUD-u, a
// promjena igraca je u pauzi. Traka se zato vidi samo kada neki predlog ceka ili kada se ucitava nov potez;
// Srediste predloge vec ima u "Za ovaj potez". Spisak je bocni panel dostupan sa svakog ekrana.
function ProposalsBar() {
  const { player, status, turnChanged, turnLoadFailed, isInboxOpen, setInboxOpen } = useMultiplayer();
  const { pathname } = useLocation();
  useProposalToast();
  const { awaitingMe, mine } = splitProposals(status?.proposals ?? [], player?.id);
  const isHome = /^\/simulations\/\d+\/?$/.test(pathname);
  const showProposals = !isHome && awaitingMe.length + mine.length > 0;

  return (
    <>
      {showProposals || turnChanged ? (
        <div className="multiplayer-bar">
          {turnChanged ? (
            <p className="multiplayer-notice" role="status">
              <span>{turnLoadFailed ? 'Novi potez je izvršen, ali podaci nisu učitani.' : 'Novi potez je izvršen. Učitavam nove podatke…'}</span>
              <GameButton size="small" onClick={requestTurnRefresh}>Osvježi odmah</GameButton>
            </p>
          ) : null}
          {showProposals ? (
            <p className="multiplayer-notice">
              <span>{awaitingMe.length ? `Predlozi čekaju tvoj pristanak: ${awaitingMe.length}` : `Tvoji predlozi čekaju odgovor: ${mine.length}`}</span>
              <GameButton size="small" variant={awaitingMe.length ? 'primary' : 'secondary'} onClick={() => setInboxOpen(true)}>Otvori predloge</GameButton>
            </p>
          ) : null}
        </div>
      ) : null}
      <GameModal isOpen={isInboxOpen} size="side" title="Predlozi" onClose={() => setInboxOpen(false)}>
        <MultiplayerProposalsPanel />
      </GameModal>
    </>
  );
}

// GM partija nema predloge ni sjedista, pa nema ni traku.
function MultiplayerBar() {
  return useMultiplayer().usesSeats ? <ProposalsBar /> : null;
}

export default MultiplayerBar;
