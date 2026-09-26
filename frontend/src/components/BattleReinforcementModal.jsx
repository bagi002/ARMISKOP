import { useState } from 'react';
import BattleForceSelectionTree from './BattleForceSelectionTree';
import WarModalShell from './WarModalShell';
import { summarizeSelection } from '../utils/battleForceSelectionUi';
import { formatPoints } from '../utils/simulationWarsUi';

function BattleReinforcementModal({ battle, side, forces, isSaving, errorMessage, onClose, onSubmit }) {
  const [selectedGroupIds, setSelectedGroupIds] = useState([]);
  const [localError, setLocalError] = useState('');
  const summary = summarizeSelection(selectedGroupIds, forces);
  const sideLabel = side === 'attacker' ? 'napadaca' : 'odbrane';

  const handleSubmit = (event) => {
    event.preventDefault();

    if (summary.unitCount === 0) {
      setLocalError('Izaberi najmanje jednu jedinicu za pojacanje.');
      return;
    }

    if (summary.quantity === 0) {
      setLocalError('Izabrane jedinice nemaju nijedno sredstvo naoruzanja.');
      return;
    }

    setLocalError('');
    onSubmit({ side, groupIds: selectedGroupIds });
  };

  return (
    <WarModalShell
      kicker={`Bitka: ${battle.name}`}
      title={`Pojacanje ${sideLabel}`}
      titleId="battle-reinforcement-title"
      isBusy={isSaving}
      onClose={onClose}
      className="battle-reinforcement-modal"
    >
      <form className="simulation-form" onSubmit={handleSubmit}>
        <p className="war-modal-note">
          Vec angazovane jedinice nisu dostupne za drugu bitku. Pojacanje se angazuje celom trenutnom kolicinom i
          ostaje rezervisano za ovu bitku, ali se njegovo naoruzanje i struktura mogu menjati tokom borbe.
        </p>

        <BattleForceSelectionTree
          forces={forces}
          selectedGroupIds={selectedGroupIds}
          onChange={(nextIds) => {
            setSelectedGroupIds(nextIds);
            setLocalError('');
          }}
          isBusy={isSaving}
          emptyLabel="Na ovoj strani nema dostupnih vojski."
        />

        <div className="battle-reinforcement-summary">
          <span>
            Izabrano: <strong>{summary.unitCount}</strong> jedinica
          </span>
          <span>
            Naoruzanje: <strong>{summary.quantity}</strong> kom.
          </span>
          <span>
            Poena: <strong>{formatPoints(summary.points)}</strong>
          </span>
          <span className={summary.groundOccupationQuantity > 0 ? 'positive' : 'muted-text'}>
            Kopnena sredstva: <strong>{summary.groundOccupationQuantity}</strong> kom.
          </span>
        </div>

        {localError ? <p className="form-message error">{localError}</p> : null}
        {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

        <div className="form-actions">
          <button type="submit" className="button primary" disabled={isSaving || summary.unitCount === 0}>
            {isSaving ? 'Slanje...' : 'Posalji pojacanje'}
          </button>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Odustani
          </button>
        </div>
      </form>
    </WarModalShell>
  );
}

export default BattleReinforcementModal;
