import ConfederationGeneratedMembersEditor from './ConfederationGeneratedMembersEditor';
import { GameButton } from './ui';


function StateFieldset({ index, stateDraft, onChange, onDelete, canDelete }) {
  const updateField = (field, value) => {
    onChange(index, field, value);
  };

  const isConfederation = stateDraft.type === 'confederation';

  return (
    <fieldset className="state-fieldset">
      <legend>Država #{index + 1}</legend>
      <div className="form-grid">
        <label>
          Naziv države
          <input
            type="text"
            value={stateDraft.name}
            onChange={(event) => updateField('name', event.target.value)}
            placeholder="npr. Federacija Sjever"
          />
        </label>

        <label>
          Tip države
          <select value={stateDraft.type ?? 'standard'} onChange={(event) => updateField('type', event.target.value)}>
            <option value="standard">Obična država</option>
            <option value="confederation">Konfederacija</option>
          </select>
        </label>

        <label>
          {isConfederation ? 'Početni budžet konfederacije (EUR)' : 'Početni budžet (EUR)'}
          <input
            type="number"
            min="0"
            step="0.01"
            value={stateDraft.startingBudgetEur}
            onChange={(event) => updateField('startingBudgetEur', event.target.value)}
            placeholder="npr. 150000.00"
          />
        </label>

        {!isConfederation ? (
          <label>
            Teritorija (km²)
            <input
              type="number"
              min="0"
              step="1"
              value={stateDraft.territoryKm2}
              onChange={(event) => updateField('territoryKm2', event.target.value)}
              placeholder="npr. 25000"
            />
          </label>
        ) : null}
      </div>

      {isConfederation ? (
        <ConfederationGeneratedMembersEditor
          memberDrafts={stateDraft.memberStates ?? []}
          title="Članice nove konfederacije"
          description="Konfederacija je holding: njena teritorija se računa kao zbir teritorija članica."
          onChange={(memberStates) => updateField('memberStates', memberStates)}
        />
      ) : null}

      <div className="fieldset-actions">
        <GameButton variant="ghost" onClick={() => onDelete(index)} disabled={!canDelete}>
          Obriši državu
        </GameButton>
      </div>
    </fieldset>
  );
}

export default StateFieldset;
