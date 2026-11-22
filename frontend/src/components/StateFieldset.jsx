import ConfederationGeneratedMembersEditor from './ConfederationGeneratedMembersEditor';
import { GameButton } from './ui';


function StateFieldset({ index, stateDraft, onChange, onDelete, canDelete }) {
  const updateField = (field, value) => {
    onChange(index, field, value);
  };

  const isConfederation = stateDraft.type === 'confederation';

  return (
    <fieldset className="state-fieldset">
      <legend>Drzava #{index + 1}</legend>
      <div className="form-grid">
        <label>
          Naziv drzave
          <input
            type="text"
            value={stateDraft.name}
            onChange={(event) => updateField('name', event.target.value)}
            placeholder="npr. Federacija Sever"
          />
        </label>

        <label>
          Tip drzave
          <select value={stateDraft.type ?? 'standard'} onChange={(event) => updateField('type', event.target.value)}>
            <option value="standard">Obicna drzava</option>
            <option value="confederation">Konfederacija</option>
          </select>
        </label>

        <label>
          {isConfederation ? 'Pocetni budzet konfederacije (EUR)' : 'Pocetni budzet (EUR)'}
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
            Teritorija (km^2)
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
          title="Clanice nove konfederacije"
          description="Konfederacija je holding: njena teritorija se racuna kao zbir teritorija clanica."
          onChange={(memberStates) => updateField('memberStates', memberStates)}
        />
      ) : null}

      <div className="fieldset-actions">
        <GameButton variant="ghost" onClick={() => onDelete(index)} disabled={!canDelete}>
          Obrisi drzavu
        </GameButton>
      </div>
    </fieldset>
  );
}

export default StateFieldset;
