import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatRoundedCurrency } from '../utils/displayNumber';

function UnArmiesPanel({ simulationId, unArmies, treasuryBudget, isBusy, onCreateArmy }) {
  const [armyName, setArmyName] = useState('');

  const handleSubmit = async () => {
    const isSuccess = await onCreateArmy({ name: armyName });

    if (isSuccess) {
      setArmyName('');
    }
  };

  return (
    <section className="un-block">
      <header className="un-block-head">
        <h3>UN vojske</h3>
        <p className="muted-text">
          Naoruzanje UN vojski se placa iz trezora, koji trenutno iznosi {formatRoundedCurrency(treasuryBudget ?? 0)}.
        </p>
      </header>

      <div className="un-inline-form">
        <label>
          Naziv vojske
          <input
            type="text"
            value={armyName}
            onChange={(event) => setArmyName(event.target.value)}
            placeholder="UN Rapid Response"
          />
        </label>
        <button type="button" className="button primary" disabled={isBusy || !armyName.trim()} onClick={handleSubmit}>
          Kreiraj vojsku
        </button>
      </div>

      {unArmies.length > 0 ? (
        <ul className="un-simple-list">
          {unArmies.map((army) => (
            <li key={army.id}>
              <div>
                <strong>{army.name}</strong>
                <span className="muted-text">Poeni: {Math.round(Number(army.points ?? 0)).toLocaleString('sr-RS')}</span>
              </div>
              <Link to={`/simulations/${simulationId}/armies/${army.id}`} className="button ghost">
                Otvori
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted-text">UN jos nema sopstvenih vojski.</p>
      )}
    </section>
  );
}

export default UnArmiesPanel;
