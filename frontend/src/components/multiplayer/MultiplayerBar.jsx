import { useEffect, useState } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { PROPOSAL_EVENT } from '../../utils/multiplayerSeat';
import { splitProposals } from '../../utils/multiplayerOwnershipUi';
import MultiplayerProposalsPanel from './MultiplayerProposalsPanel';
import MultiplayerReadyButton from './MultiplayerReadyButton';

function useProposalNotice() {
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let timer = null;
    const onProposal = (event) => {
      setNotice(`Predlog "${event.detail?.summary ?? ''}" je poslat i ceka pristanak drugog igraca.`);
      clearTimeout(timer);
      timer = setTimeout(() => setNotice(''), 8000);
    };
    globalThis.addEventListener(PROPOSAL_EVENT, onProposal);
    return () => {
      clearTimeout(timer);
      globalThis.removeEventListener(PROPOSAL_EVENT, onProposal);
    };
  }, []);
  return notice;
}

const AUTO_RELOAD_DELAY_MS = 1500;

// Kada su svi igraci potvrdili i potez je izvrsen, stranica se sama ponovo ucitava sa novim podacima (REQ-SW-232).
function useAutoReloadOnTurn(turnChanged, acknowledgeTurn) {
  useEffect(() => {
    if (!turnChanged) return undefined;
    const timer = setTimeout(() => {
      acknowledgeTurn();
      globalThis.location.reload();
    }, AUTO_RELOAD_DELAY_MS);
    return () => clearTimeout(timer);
  }, [turnChanged]); // eslint-disable-line react-hooks/exhaustive-deps
}

function MultiplayerBar() {
  const { player, status, leaveSeat, turnChanged, acknowledgeTurn } = useMultiplayer();
  useAutoReloadOnTurn(turnChanged, acknowledgeTurn);
  const [isInboxOpen, setIsInboxOpen] = useState(false);
  const notice = useProposalNotice();
  const awaitingCount = splitProposals(status?.proposals ?? [], player?.id).awaitingMe.length;

  return (
    <div className="multiplayer-bar-wrapper">
      <div className="panel-card multiplayer-bar">
        <span className="multiplayer-identity">
          <span className="multiplayer-player-dot" style={{ background: player.color ?? '#888' }} aria-hidden="true" />
          Igras kao <strong>{player.name}</strong>
          <button type="button" className="button ghost" onClick={leaveSeat}>Promeni</button>
        </span>
        <span className="multiplayer-readiness" aria-label="Spremnost igraca">
          {(status?.players ?? []).map((entry) => (
            <span key={entry.id} className={`multiplayer-pill ${entry.ready ? 'ready' : ''}`} title={entry.ready ? 'Spreman' : 'Jos igra'}>
              {entry.name} {entry.ready ? '✓' : '…'}
            </span>
          ))}
        </span>
        <button type="button" className={`button ${awaitingCount > 0 ? 'primary' : 'secondary'}`} onClick={() => setIsInboxOpen((open) => !open)}>
          Predlozi{awaitingCount > 0 ? ` (${awaitingCount})` : ''}
        </button>
        <MultiplayerReadyButton className="button primary" />
      </div>
      {notice ? <p className="form-message success multiplayer-notice">{notice}</p> : null}
      {turnChanged ? (
        <div className="panel-card multiplayer-turn-banner">
          <span>Novi potez je izvrsen. Ucitavam nove podatke...</span>
          <button type="button" className="button ghost" onClick={() => { acknowledgeTurn(); globalThis.location.reload(); }}>Osvezi odmah</button>
        </div>
      ) : null}
      {isInboxOpen ? <div className="panel-card multiplayer-inbox"><MultiplayerProposalsPanel /></div> : null}
    </div>
  );
}

export default MultiplayerBar;
