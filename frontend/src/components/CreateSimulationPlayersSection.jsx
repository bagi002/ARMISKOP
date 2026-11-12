import { MAX_PLAYERS, MIN_PLAYERS } from '../utils/multiplayerCreationUi';

function ModeToggle({ mode, onChange }) {
  return (
    <div className="multiplayer-mode-toggle" role="radiogroup" aria-label="Tip simulacije">
      {[
        ['single', 'Obicna (jedan igrac)'],
        ['multiplayer', 'Multiplayer (vise igraca na mrezi)']
      ].map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={mode === value}
          className={`button ${mode === value ? 'primary' : 'secondary'}`}
          onClick={() => onChange(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function PlayerList({ multiplayer }) {
  const { players, renamePlayer, removePlayer, addPlayer } = multiplayer;
  return (
    <div className="multiplayer-player-list">
      {players.map((player, index) => (
        <div key={index} className="multiplayer-player-row">
          <span className="multiplayer-player-dot" style={{ background: player.color }} aria-hidden="true" />
          <input type="text" value={player.name} onChange={(event) => renamePlayer(index, event.target.value)} aria-label={`Ime igraca ${index + 1}`} />
          <button type="button" className="button ghost" onClick={() => removePlayer(index)} disabled={players.length <= MIN_PLAYERS}>
            Ukloni
          </button>
        </div>
      ))}
      <button type="button" className="button secondary" onClick={addPlayer} disabled={players.length >= MAX_PLAYERS}>
        + Dodaj igraca
      </button>
    </div>
  );
}

function StateAssignments({ states, players, onStateChange }) {
  const assignable = states.map((state, index) => ({ state, index })).filter(({ state }) => state.name?.trim());
  if (assignable.length === 0) return <p className="muted-text">Unesi drzave pa ih dodeli igracima.</p>;
  return (
    <table className="multiplayer-assignment-table">
      <thead>
        <tr><th>Drzava</th><th>Igrac</th></tr>
      </thead>
      <tbody>
        {assignable.map(({ state, index }) => (
          <tr key={index}>
            <td>{state.name}{state.type === 'confederation' ? ' (konfederacija sa clanicama)' : ''}</td>
            <td>
              <select
                value={Number.isInteger(state.playerIndex) ? state.playerIndex : ''}
                onChange={(event) => onStateChange(index, 'playerIndex', event.target.value === '' ? null : Number(event.target.value))}
              >
                <option value="">- izaberi igraca -</option>
                {players.map((player, playerIndex) => (
                  <option key={playerIndex} value={playerIndex}>{player.name || `Igrac ${playerIndex + 1}`}</option>
                ))}
              </select>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CreateSimulationPlayersSection({ multiplayer, states, onStateChange }) {
  return (
    <div className="states-section multiplayer-creation">
      <div className="states-section-header">
        <h3>Tip simulacije</h3>
        <p className="muted-text">Multiplayer igraju dva ili vise igraca na istoj mrezi; svaka drzava mora pripasti jednom igracu.</p>
      </div>
      <ModeToggle mode={multiplayer.mode} onChange={multiplayer.setMode} />
      {multiplayer.mode === 'multiplayer' ? (
        <div className="multiplayer-creation-grid">
          <PlayerList multiplayer={multiplayer} />
          <StateAssignments states={states} players={multiplayer.players} onStateChange={onStateChange} />
        </div>
      ) : null}
    </div>
  );
}

export default CreateSimulationPlayersSection;
