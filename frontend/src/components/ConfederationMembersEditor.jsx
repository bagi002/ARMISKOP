import { CONTRIBUTION_BASIS_LABEL } from '../utils/memberRightsUi';
import { createEmptyMemberBudgetDraft } from '../utils/simulationStatesUi';
import { GameButton } from './ui';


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
        <h3>Članice konfederacije</h3>
        <GameButton onClick={handleAddMember} disabled={isBusy}>
          Dodaj clanicu
        </GameButton>
      </div>

      {memberBudgets.length === 0 ? <p className="ui-muted">Konfederacija trenutno nema clanice.</p> : null}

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
            Doprinos ({CONTRIBUTION_BASIS_LABEL})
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

          <GameButton variant="ghost" className="member-delete-button" onClick={() => handleDeleteMember(index)}
            disabled={isBusy}
          >
            Ukloni
          </GameButton>
        </div>
      ))}
    </div>
  );
}

export default ConfederationMembersEditor;
