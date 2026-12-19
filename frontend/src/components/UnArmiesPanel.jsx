import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { GameButton } from './ui';


// UN vojske (REQ-SW-208): kartice vojski sa poenima i brzim ulazom u detalj; forma nove vojske na zahtev.
function UnArmiesPanel({ simulationId, unArmies, treasuryBudget, isBusy, onCreateArmy, peacekeeping = null }) {
  const [armyName, setArmyName] = useState('');
  const [isCreateFormOpen, setIsCreateFormOpen] = useState(false);
  const totalPoints = unArmies.reduce((total, army) => total + Number(army.points ?? 0), 0);
  const contingents = peacekeeping?.contingents ?? [];
  const missions = peacekeeping?.authorizations ?? [];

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
          <p className="ui-muted">
            Naoružanje se plaća iz trezora ({formatRoundedCurrency(treasuryBudget ?? 0)}) · ukupno {Math.round(totalPoints).toLocaleString('sr-RS')} poena
          </p>
        </div>
        <GameButton variant="primary" aria-expanded={isCreateFormOpen} onClick={() => setIsCreateFormOpen((isOpen) => !isOpen)}>
          {isCreateFormOpen ? 'Zatvori formu' : 'Nova UN vojska'}
        </GameButton>
      </header>

      {isCreateFormOpen ? (
        <div className="un-action-form-panel">
          <div className="un-inline-form">
            <label>
              Naziv vojske
              <input type="text" value={armyName} placeholder="UN Rapid Response" onChange={(event) => setArmyName(event.target.value)} />
            </label>
            <GameButton variant="primary" disabled={isBusy || !armyName.trim()} onClick={handleSubmit}>
              Kreiraj vojsku
            </GameButton>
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
              <GameButton variant="ghost" to={`/simulations/${simulationId}/armies/${army.id}`}>Otvori</GameButton>
            </article>
          ))}
        </div>
      ) : (
        <div className="un-empty-state">
          <strong>UN još nema sopstvenih vojski</strong>
          <p className="ui-muted">Kreiraj vojsku, pa joj kupi naoružanje iz trezora na stranici vojske.</p>
        </div>
      )}

      {missions.length || contingents.length ? (
        <div className="un-peacekeeping-block">
          <h4>Mirovne misije</h4>
          {missions.length ? (
            <ul className="un-peacekeeping-list">
              {missions.map((mission) => (
                <li key={mission.resolutionId}>
                  {mission.warName ?? 'Opšta misija'} · rezolucija #{mission.resolutionNumber} · {mission.durationTurns} poteza
                </li>
              ))}
            </ul>
          ) : null}
          {contingents.length ? (
            <ul className="un-peacekeeping-list">
              {contingents.map((row) => (
                <li key={row.id}>
                  {row.contributorStateName}: {row.groupName ?? `grupa ${row.groupId}`} → {row.unArmyName}
                  {' '}(rezolucija #{row.resolutionNumber} · povratak u potezu {row.returnTurn})
                </li>
              ))}
            </ul>
          ) : (
            <p className="ui-muted">Nema aktivnih kontingenata. Članice šalju bataljon sa stranice države.</p>
          )}
        </div>
      ) : null}
    </section>
  );
}

export default UnArmiesPanel;
