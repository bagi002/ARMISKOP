import { useEffect, useState } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useLobby from '../../hooks/useLobby';
import { buildJoinAddress, describeLobby, describePresenceCount, describeStates } from '../../utils/partyEntryUi';
import { Chip, GameButton, GamePanel, ViewState } from '../ui';
import PartyEntryFrame from './PartyEntryFrame';

const START_DELAY_MS = 1500;

function LobbyRow({ seat, states }) {
  return (
    <li className={`pe-row${seat.present ? '' : ' is-missing'}`} style={seat.color ? { '--pe-player': seat.color } : undefined}>
      <span className="pe-player">
        <span className="pe-player-name">{seat.name}{seat.isMe ? <Chip tone="gold">Ti</Chip> : null}</span>
        <span className="pe-player-states">{describeStates(states)}</span>
      </span>
      <span className="pe-presence"><Chip tone={seat.present ? 'green' : 'neutral'}>{seat.present ? 'Na mreži' : 'Čeka se'}</Chip></span>
    </li>
  );
}

// Uputstvo za ostale igrače na istoj mreži i razlika između prisustva i spremnosti za potez.
function JoinHelp({ simulationName }) {
  const address = buildJoinAddress();
  return (
    <GamePanel className="pe-help" title="Kako ulaze ostali">
      <ol>
        <li>Na svom računaru, na istoj mreži, otvore {address ? <code>{address.url}</code> : 'adresu ove igre'}.</li>
        <li>U „Učitaj partiju“ izaberu „{simulationName}“.</li>
        <li>Izaberu svog igrača.</li>
      </ol>
      <p>Ovdje se vidi samo ko je na mreži. Spremnost za potez svako potvrđuje kasnije, u partiji.</p>
    </GamePanel>
  );
}

// Čekaonica (REQ-SW-617, REQ-SW-962): partija kreće sama kad su sva mjesta zauzeta sa posebnih računara.
function MultiplayerLobby({ onStart }) {
  const { simulationId, simulationName, mode, player, statesOfPlayer, leaveSeat } = useMultiplayer();
  const { lobby, error, isRetrying, retry } = useLobby(simulationId);
  const [isLeaving, setLeaving] = useState(false);
  const isComplete = Boolean(lobby?.isComplete);

  useEffect(() => {
    if (!isComplete || isLeaving) return undefined;
    const timer = setTimeout(onStart, START_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isComplete, isLeaving, onStart]);

  return (
    <PartyEntryFrame simulationName={simulationName} mode={mode} title="Čekaonica"
      summary={<>Igraš kao <strong>{player.name}</strong> · {describeStates(statesOfPlayer(player.id))}</>}>
      <div className="pe-columns">
        <GamePanel main className="pe-lobby">
          <div className={`pe-status${isComplete ? ' is-complete' : ''}`}>
            {lobby ? <strong>{describePresenceCount(lobby)}</strong> : null}
            <p role="status" aria-live="polite">{describeLobby(lobby)}</p>
          </div>
          <ViewState isLoading={isRetrying || (!lobby && !error)} error={lobby && error ? `${error} Prisustvo možda nije tačno dok se veza ne vrati.` : error} hasData={Boolean(lobby)}
            loadingMessage="Učitavanje čekaonice…" errorTitle={lobby ? 'Čekaonica nije osvježena' : 'Čekaonica nije učitana'} onRetry={retry}>
            {() => (
              <ul className="pe-list" aria-label="Igrači u čekaonici">
                {lobby.seats.map((seat) => <LobbyRow key={seat.id} seat={seat} states={statesOfPlayer(seat.id)} />)}
              </ul>
            )}
          </ViewState>
        </GamePanel>
        <JoinHelp simulationName={simulationName} />
      </div>
      <div className="pe-actions">
        <GameButton busy={isLeaving} busyLabel="Napuštanje mjesta…" onClick={() => { setLeaving(true); leaveSeat(); }}>Promijeni igrača</GameButton>
        <GameButton to="/simulations" variant="ghost">Učitaj drugu partiju</GameButton>
      </div>
    </PartyEntryFrame>
  );
}

export default MultiplayerLobby;
