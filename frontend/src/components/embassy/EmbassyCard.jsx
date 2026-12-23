import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchSimulationById } from '../../api/simulationsApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { resolveEmbassySenders, resolveSelectedSender } from '../../utils/embassyUi';
import { GamePanel } from '../ui';
import EmbassyPanel from './EmbassyPanel';

const NO_STATES = Object.freeze([]);

// Ambasada na stranici drzave-domacina (REQ-SW-652): iz ugla izabrane drzave igraca (GM: bilo koje).
// preferredId: moja drzava iz cijeg ugla se gleda stranica, dok igrac ne izabere drugu.
function EmbassyCard({ simulationId, hostId, preferredId = null, onChanged = null }) {
  const { usesSeats, ownedStates = NO_STATES } = useMultiplayer();
  const [searchParams] = useSearchParams();
  const fromParam = searchParams.get('from');
  const [states, setStates] = useState(NO_STATES);
  const [picked, setPicked] = useState(fromParam ?? preferredId);

  useEffect(() => {
    setPicked(fromParam ?? preferredId);
  }, [fromParam, hostId, preferredId]);

  useEffect(() => {
    if (usesSeats) return undefined;
    let active = true;
    fetchSimulationById(simulationId).then((simulation) => {
      if (active) setStates(simulation.states ?? NO_STATES);
    }).catch(() => null);
    return () => {
      active = false;
    };
  }, [simulationId, usesSeats]);

  const senders = resolveEmbassySenders({ usesSeats, ownedStates, states, hostId });
  const sender = resolveSelectedSender(senders, picked);
  if (!sender) return null;

  return (
    <GamePanel chamfered={false} className="embassy-card" eyebrow="Diplomatija" title="Ambasada u ovoj državi">
      <p className="ui-muted">
        {senders.length > 1
          ? 'Biraj koja tvoja država gradi ili vodi ambasadu ovdje. Ulaganje i diplomate idu iz njene kase Spoljne obaveze.'
          : `Ambasadu vodi ${sender.name}: ulaganje i diplomate iz njene kase Spoljne obaveze.`}
      </p>
      {senders.length > 1 ? (
        <label className="embassy-field embassy-sender">
          <span>Ambasadu ima država</span>
          <select value={String(sender.id)} onChange={(event) => setPicked(event.target.value)}>
            {senders.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
          </select>
        </label>
      ) : null}
      <EmbassyPanel key={`${sender.id}:${hostId}`} simulationId={simulationId} senderId={sender.id} hostId={Number(hostId)} hasRelation={sender.id !== Number(preferredId)} onChanged={onChanged} />
    </GamePanel>
  );
}

export default EmbassyCard;
