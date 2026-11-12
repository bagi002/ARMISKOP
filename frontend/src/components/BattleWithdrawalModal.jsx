import { useMemo, useState } from 'react';
import WarModalShell from './WarModalShell';
import { formatPoints } from '../utils/simulationWarsUi';
import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';

function summarizeEngagement(engagement) {
  return engagement.remainingStacks.reduce(
    (summary, stack) => {
      summary.quantity += stack.quantity;
      summary.points += resolveWeaponUnitPoints(stack) * stack.quantity;
      return summary;
    },
    { quantity: 0, points: 0 }
  );
}

function BattleWithdrawalModal({ battle, side, engagements, canWithdraw = () => true, isSaving, errorMessage, onClose, onSubmit }) {
  const [selectedGroupIds, setSelectedGroupIds] = useState([]);
  const [localError, setLocalError] = useState('');
  const activeEngagements = useMemo(
    () => engagements.filter((engagement) => engagement.status === 'active' && engagement.groupId !== null),
    [engagements]
  );
  const selectableEngagements = activeEngagements.filter(canWithdraw);
  const selectedIds = new Set(selectedGroupIds);
  const selectedEngagements = activeEngagements.filter((engagement) => selectedIds.has(engagement.groupId));
  const selectedSummary = selectedEngagements.reduce(
    (total, engagement) => {
      const summary = summarizeEngagement(engagement);
      total.quantity += summary.quantity;
      total.points += summary.points;
      return total;
    },
    { quantity: 0, points: 0 }
  );
  const remainingQuantity = activeEngagements
    .filter((engagement) => !selectedIds.has(engagement.groupId))
    .reduce((total, engagement) => total + summarizeEngagement(engagement).quantity, 0);
  const willEndBattle = selectedGroupIds.length > 0 && remainingQuantity === 0;
  const sideLabel = side === 'attacker' ? 'napadaca' : 'odbrane';

  const toggleGroup = (groupId) => {
    setSelectedGroupIds((currentIds) =>
      currentIds.includes(groupId) ? currentIds.filter((id) => id !== groupId) : [...currentIds, groupId]
    );
    setLocalError('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (selectedGroupIds.length === 0) {
      setLocalError('Izaberi najmanje jednu jedinicu za povlacenje.');
      return;
    }

    setLocalError('');
    onSubmit({ side, groupIds: selectedGroupIds });
  };

  return (
    <WarModalShell
      kicker={`Bitka: ${battle.name}`}
      title={`Povlacenje jedinica ${sideLabel}`}
      titleId="battle-withdrawal-title"
      isBusy={isSaving}
      onClose={onClose}
      className="battle-reinforcement-modal"
    >
      <form className="simulation-form" onSubmit={handleSubmit}>
        <p className="war-modal-note">
          Povucene jedinice odmah izlaze iz borbe i vise ne ulaze u sledeci krug. Njihovo naoruzanje i prethodni
          gubici ostaju nepromenjeni, a rezervacija jedinice za ovu bitku se oslobadja.
        </p>

        <div className="battle-withdrawal-toolbar">
          <span>Aktivno angazovano: {selectableEngagements.length}</span>
          <button
            type="button"
            className="button ghost small"
            onClick={() => {
              setSelectedGroupIds(selectableEngagements.map((engagement) => engagement.groupId));
              setLocalError('');
            }}
            disabled={isSaving || selectableEngagements.length === 0}
          >
            Izaberi sve
          </button>
        </div>

        <ul className="battle-withdrawal-list">
          {selectableEngagements.map((engagement) => {
            const summary = summarizeEngagement(engagement);

            return (
              <li key={engagement.id} className={selectedIds.has(engagement.groupId) ? 'selected' : ''}>
                <label>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(engagement.groupId)}
                    onChange={() => toggleGroup(engagement.groupId)}
                    disabled={isSaving}
                  />
                  <span>
                    <strong>{engagement.groupName}</strong>
                    <small>{engagement.stateName} / {engagement.armyName}</small>
                  </span>
                  <span className="battle-withdrawal-metrics">
                    {summary.quantity} kom. / {formatPoints(summary.points)} p.
                  </span>
                </label>
              </li>
            );
          })}
          {selectableEngagements.length === 0 ? <li className="muted-text">Nema jedinica dostupnih za povlacenje.</li> : null}
        </ul>

        <div className="battle-reinforcement-summary">
          <span>Izabrano: <strong>{selectedGroupIds.length}</strong> jedinica</span>
          <span>Naoruzanje: <strong>{selectedSummary.quantity}</strong> kom.</span>
          <span>Poena: <strong>{formatPoints(selectedSummary.points)}</strong></span>
        </div>

        {willEndBattle ? (
          <p className="form-message error">
            Ovim se povlace poslednje operativne snage strane. Bitka ce se odmah zavrsiti.
            Dobitak teritorije ove strane se ponistava; njen eventualni gubitak ostaje.
          </p>
        ) : null}
        {localError ? <p className="form-message error">{localError}</p> : null}
        {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

        <div className="form-actions">
          <button type="submit" className="button danger" disabled={isSaving || selectedGroupIds.length === 0}>
            {isSaving ? 'Povlacenje...' : 'Potvrdi povlacenje'}
          </button>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>Odustani</button>
        </div>
      </form>
    </WarModalShell>
  );
}

export default BattleWithdrawalModal;
