import { useRef, useState } from 'react';
import { useUiStyle } from '../../context/UiStyleContext';
import { buildJoinAddress } from '../../utils/partyEntryUi';
import { GameButton, GamePanel } from '../ui';

function LobbyJoinPanel({ simulationName, simulationId }) {
  const desk = useUiStyle() === 'komanda';
  const address = buildJoinAddress();
  const [feedback, setFeedback] = useState('');
  const inputRef = useRef(null);
  const clipboard = globalThis.navigator?.clipboard;
  const directAddress = address ? `${address.url}/simulations/${Number(simulationId)}` : '';

  const copyAddress = async () => {
    try {
      if (!clipboard?.writeText) {
        inputRef.current?.focus();
        setFeedback('Adresa je označena. Kopiraj je sa Ctrl+C.');
        return;
      }
      await clipboard.writeText(directAddress);
      setFeedback('Adresa je kopirana.');
    } catch {
      inputRef.current?.focus();
      setFeedback('Adresa je označena. Kopiraj je sa Ctrl+C.');
    }
  };

  return (
    <GamePanel className="pe-help" title={desk ? 'Ulaz sa drugog računara' : 'Kako ulaze ostali'}>
      {desk ? (
        <div className="ks-lobby-join">
          <p>Na drugom računaru iste mreže otvori adresu i izaberi svoje mjesto u partiji.</p>
          {directAddress ? (
            <label>
              <span>Adresa partije</span>
              <input ref={inputRef} type="text" readOnly value={directAddress} onFocus={(event) => event.target.select?.()} />
            </label>
          ) : null}
          {address?.isLocal ? <p>Zamijeni „&lt;IP adresa ovog računara&gt;“ LAN adresom računara koji je pokrenuo igru.</p> : null}
          {address && !address.isLocal ? <GameButton size="small" onClick={copyAddress}>{clipboard?.writeText ? 'Kopiraj adresu' : 'Označi adresu'}</GameButton> : null}
          <span role="status">{feedback}</span>
          <p>Iz Biblioteke možeš otvoriti „{simulationName}“ i izabrati igrača.</p>
        </div>
      ) : (
        <ol>
          <li>Na svom računaru, na istoj mreži, otvore {address ? <code>{address.url}</code> : 'adresu ove igre'}.</li>
          <li>U „Učitaj partiju“ izaberu „{simulationName}“.</li>
          <li>Izaberu svog igrača.</li>
        </ol>
      )}
      <p>Spremnost za potez potvrđuje se u partiji.</p>
    </GamePanel>
  );
}

export default LobbyJoinPanel;
