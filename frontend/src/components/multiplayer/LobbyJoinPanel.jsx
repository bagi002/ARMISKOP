import { useRef, useState } from 'react';
import useLanJoinHosts from '../../hooks/useLanJoinHosts';
import { buildJoinAddress } from '../../utils/partyEntryUi';
import { GameButton, GamePanel } from '../ui';

function LobbyJoinPanel({ simulationId = null }) {
  const local = buildJoinAddress()?.isLocal ?? false;
  const { hosts, loading, retry } = useLanJoinHosts(local);
  const [selected, setSelected] = useState('');
  const [feedback, setFeedback] = useState('');
  const inputRef = useRef(null);
  const clipboard = globalThis.navigator?.clipboard;
  const host = hosts.includes(selected) ? selected : hosts[0];
  const address = buildJoinAddress(globalThis.location, host, simulationId)?.url;

  const selectAddress = () => {
    inputRef.current?.focus();
    inputRef.current?.select?.();
    setFeedback('Adresa je označena. Kopiraj je sa Ctrl+C.');
  };

  const copyAddress = async () => {
    if (!clipboard?.writeText) return selectAddress();
    try {
      await clipboard.writeText(address);
      setFeedback('Adresa je kopirana.');
    } catch {
      selectAddress();
    }
  };

  return (
    <GamePanel className="pe-help pe-join-panel" title="Ulaz sa drugog računara">
      <div className="ks-lobby-join">
        <p>{simulationId ? 'Otvori ovu adresu na drugom računaru iste mreže i izaberi igrača.'
          : 'Otvori ovu adresu na drugom računaru iste mreže. Partija će biti u Biblioteci čim je kreiraš.'}</p>
        {hosts.length > 1 ? (
          <label>
            <span>Mrežna adresa domaćina</span>
            <select value={host} onChange={(event) => { setSelected(event.target.value); setFeedback(''); }}>
              {hosts.map((candidate) => <option key={candidate} value={candidate}>{candidate}</option>)}
            </select>
          </label>
        ) : null}
        {address ? (
          <div className="pe-join-address">
            <label>
              <span>{simulationId ? 'Adresa partije' : 'Adresa biblioteke'}</span>
              <input ref={inputRef} type="text" readOnly value={address} onFocus={(event) => event.target.select?.()} />
            </label>
            <GameButton size="small" onClick={copyAddress}>{clipboard?.writeText ? 'Kopiraj adresu' : 'Označi adresu'}</GameButton>
          </div>
        ) : loading ? <p role="status">Tražimo adresu ovog računara…</p> : (
          <div className="pe-join-unavailable">
            <p>Mrežna adresa nije pronađena. Provjeri da li je računar spojen na lokalnu mrežu.</p>
            {local ? <GameButton size="small" onClick={retry}>Pokušaj ponovo</GameButton> : null}
          </div>
        )}
        <span role="status">{feedback}</span>
      </div>
    </GamePanel>
  );
}

export default LobbyJoinPanel;
