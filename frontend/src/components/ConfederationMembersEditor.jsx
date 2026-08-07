import { createEmptyMemberBudgetDraft } from '../utils/simulationStatesUi';

function ConfederationMembersEditor({ memberBudgets, availableMemberStates, isBusy, onChange }) {
  const handleMemberChange = (index, field, value) => {
    onChange(memberBudgets.map((entry, currentIndex) => (currentIndex !== index ? entry : { ...entry, [field]: value })));
  };

  const handleAddMember = () => {
    onChange([...memberBudgets, createEmptyMemberBudgetDraft()]);
  };

  const handleDeleteMember = (index) => {
    onChange(memberBudgets.filter((_, currentIndex) => currentIndex !== index));
  };

  return (
    <div className="members-editor-section">
      <div className="members-editor-header">
        <h3>Clanice konfederacije i procenat budzeta po potezu</h3>
        <button type="button" className="button secondary" onClick={handleAddMember} disabled={isBusy}>
          Dodaj clanicu
        </button>
      </div>

      {memberBudgets.length === 0 ? <p className="muted-text">Konfederacija trenutno nema clanice.</p> : null}

      {memberBudgets.map((memberDraft, index) => (
        <div className="member-budget-row" key={`member-${index}`}>
          <label>
            Drzava clanica
            <select
              value={memberDraft.stateId}
              onChange={(event) => handleMemberChange(index, 'stateId', event.target.value)}
            >
              <option value="">Izaberi drzavu</option>
              {availableMemberStates.map((state) => (
                <option key={state.id} value={state.id}>
                  {state.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Budzet ka konfederaciji po potezu (%)
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={memberDraft.contributionPercent}
              onChange={(event) => handleMemberChange(index, 'contributionPercent', event.target.value)}
              required
            />
          </label>

          <button
            type="button"
            className="button ghost member-delete-button"
            onClick={() => handleDeleteMember(index)}
            disabled={isBusy}
          >
            Ukloni
          </button>
        </div>
      ))}
    </div>
  );
}

export default ConfederationMembersEditor;
