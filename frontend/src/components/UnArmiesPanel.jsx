import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatRoundedCurrency } from '../utils/displayNumber';

// UN vojske (REQ-SW-208): kartice vojski sa poenima i brzim ulazom u detalj; forma nove vojske na zahtev.
function UnArmiesPanel({ simulationId, unArmies, treasuryBudget, isBusy, onCreateArmy, peacekeeping = null }) {
  const [armyName, setArmyName] = useState('');
  const [isCreateFormOpen, setIsCreateFormOpen] = useState(false);
  const totalPoints = unArmies.reduce((total, army) => total + Number(army.points ?? 0), 0);
  const contingents = peacekeeping?.contingents ?? [];
  const auth = peacekeeping?.authorization ?? null;

  const handleSubmit = async () => {
    const isSuccess = await onCreateArmy({ name: armyName });
    if (isSuccess) {
      setArmyName('');
      setIsCreateFormOpen(false);
    }
  };

  return (
    <section className="un-card">
      <header className="un-card-head">
        <div>
          <h3>UN vojske</h3>
          <p className="muted-text">
            Naoruzanje se placa iz trezora ({formatRoundedCurrency(treasuryBudget ?? 0)}) · ukupno {Math.round(totalPoints).toLocaleString('sr-RS')} poena
          </p>
        </div>
        <button type="button" className="button primary" aria-expanded={isCreateFormOpen}
          onClick={() => setIsCreateFormOpen((isOpen) => !isOpen)}>
          {isCreateFormOpen ? 'Zatvori formu' : 'Nova UN vojska'}
        </button>
      </header>

      {isCreateFormOpen ? (
        <div className="un-action-form-panel">
          <div className="un-inline-form">
            <label>
              Naziv vojske
              <input type="text" value={armyName} placeholder="UN Rapid Response" onChange={(event) => setArmyName(event.target.value)} />
            </label>
            <button type="button" className="button primary" disabled={isBusy || !armyName.trim()} onClick={handleSubmit}>
              Kreiraj vojsku
            </button>
          </div>
        </div>
      ) : null}

      {unArmies.length > 0 ? (
        <div className="un-army-grid">
          {unArmies.map((army) => (
            <article key={army.id} className="un-army-card">
              <span className="un-army-emblem" aria-hidden="true">UN</span>
              <div>
                <strong>{army.name}</strong>
                <small>{Math.round(Number(army.points ?? 0)).toLocaleString('sr-RS')} poena</small>
              </div>
              <Link to={`/simulations/${simulationId}/armies/${army.id}`} className="button ghost">Otvori</Link>
            </article>
          ))}
        </div>
      ) : (
        <div className="un-empty-state">
          <strong>UN jos nema sopstvenih vojski</strong>
          <p className="muted-text">Kreiraj vojsku, pa joj kupi naoruzanje iz trezora na stranici vojske.</p>
        </div>
      )}

      {auth || contingents.length ? (
        <div className="un-peacekeeping-block">
          <h4>Mirovna misija</h4>
          {auth ? (
            <p className="muted-text">
              Ovlascenje rezolucije #{auth.resolutionNumber}: clanice salju bataljon na {auth.durationTurns} poteza.
              UN snage se kreću po cijeloj mapi; borba samo uz mandat.
            </p>
          ) : null}
          {contingents.length ? (
            <ul className="un-peacekeeping-list">
              {contingents.map((row) => (
                <li key={row.id}>
                  {row.contributorStateName}: {row.groupName ?? `grupa ${row.groupId}`} → {row.unArmyName}
                  {' '}(povratak potez {row.returnTurn})
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted-text">Nema aktivnih kontingenata. Clanice salju bataljon sa stranice drzave.</p>
          )}
        </div>
      ) : null}
    </section>
  );
}

export default UnArmiesPanel;
