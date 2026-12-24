import { CONTRIBUTION_BASIS_LABEL } from '../utils/memberRightsUi';
import { GameButton } from './ui';
import NationalitySelect from './NationalitySelect';
import {
  calculateGeneratedMemberTerritoryTotal,
  ensureTrailingGeneratedMemberDraft
} from '../utils/generatedConfederationMembersUi';

function ConfederationGeneratedMembersEditor({
  memberDrafts,
  title,
  description,
  territoryTarget = null,
  nationalities = null,
  onChange
}) {
  const rows = ensureTrailingGeneratedMemberDraft(memberDrafts ?? []);
  const territoryTotal = calculateGeneratedMemberTerritoryTotal(rows);
  const hasTerritoryTarget = territoryTarget !== null && Number.isFinite(Number(territoryTarget));
  const territoryDifference = hasTerritoryTarget ? Number(territoryTarget) - territoryTotal : null;

  const handleMemberChange = (index, field, value) => {
    const updatedRows = rows.map((memberDraft, currentIndex) =>
      currentIndex === index ? { ...memberDraft, [field]: value } : memberDraft
    );

    onChange(ensureTrailingGeneratedMemberDraft(updatedRows));
  };

  const handleDeleteMember = (index) => {
    const updatedRows = rows.filter((_, currentIndex) => currentIndex !== index);
    onChange(ensureTrailingGeneratedMemberDraft(updatedRows));
  };

  return (
    <div className="generated-members-section">
      <div className="generated-members-header">
        <h3>{title}</h3>
        <p className="ui-muted">{description}</p>
      </div>

      {hasTerritoryTarget ? (
        <div className="territory-split-preview">
          <span>
            Raspoređeno: <strong>{territoryTotal.toLocaleString('sr-RS')} km²</strong>
          </span>
          <span>
            Cilj: <strong>{Number(territoryTarget).toLocaleString('sr-RS')} km²</strong>
          </span>
          <span className={territoryDifference === 0 ? 'territory-balanced' : 'territory-unbalanced'}>
            Razlika: <strong>{territoryDifference.toLocaleString('sr-RS')} km²</strong>
          </span>
        </div>
      ) : (
        <p className="ui-muted">
          Ukupna teritorija članica: <strong>{territoryTotal.toLocaleString('sr-RS')} km²</strong>
        </p>
      )}

      {rows.map((memberDraft, index) => (
        <div className="generated-member-row" key={`generated-member-${index}`}>
          <label>
            Naziv članice
            <input
              type="text"
              value={memberDraft.name}
              onChange={(event) => handleMemberChange(index, 'name', event.target.value)}
              placeholder="npr. Sjeverna oblast"
            />
          </label>

          <label>
            Početni budžet članice (EUR)
            <input
              type="number"
              min="0"
              step="0.01"
              value={memberDraft.startingBudgetEur}
              onChange={(event) => handleMemberChange(index, 'startingBudgetEur', event.target.value)}
              placeholder="npr. 50000"
            />
          </label>

          <label>
            Teritorija članice (km²)
            <input
              type="number"
              min="0"
              step="1"
              value={memberDraft.territoryKm2}
              onChange={(event) => handleMemberChange(index, 'territoryKm2', event.target.value)}
              placeholder="npr. 12000"
            />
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
              placeholder="npr. 15"
            />
          </label>

          {nationalities ? (
            <NationalitySelect nationalities={nationalities} value={memberDraft.nationalityId} label="Nacionalnost članice"
              onChange={(value) => handleMemberChange(index, 'nationalityId', value)} />
          ) : null}

          <GameButton variant="ghost" className="member-delete-button" onClick={() => handleDeleteMember(index)}
            disabled={rows.length === 1}
          >
            Ukloni
          </GameButton>
        </div>
      ))}
    </div>
  );
}

export default ConfederationGeneratedMembersEditor;
