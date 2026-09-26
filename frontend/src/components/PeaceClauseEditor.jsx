import { useState } from 'react';
import {
  clauseTypeOptions,
  createEmptyClauseDraft,
  normalizePeaceClausePayload,
  validatePeaceClauseDraft
} from '../utils/peaceAgreementUi';
import PeaceClauseFields from './PeaceClauseFields';
import PeaceClauseList from './PeaceClauseList';

function PeaceClauseEditor({ clauses, participants, sides, confederationMembers, isBusy, onChange }) {
  const [draft, setDraft] = useState(createEmptyClauseDraft());
  const [message, setMessage] = useState('');
  const update = (field, value) => setDraft((current) => ({ ...current, [field]: value }));

  const addClause = () => {
    const validationMessage = validatePeaceClauseDraft(draft, participants, clauses);
    if (validationMessage) {
      setMessage(validationMessage);
      return;
    }

    onChange([...clauses, normalizePeaceClausePayload(draft)]);
    setDraft(createEmptyClauseDraft(draft.type));
    setMessage('');
  };

  return (
    <fieldset className="peace-fieldset peace-clause-editor">
      <legend>Odredbe sporazuma ({clauses.length}/20)</legend>
      <label className="peace-clause-type">
        Vrsta nove odredbe
        <select
          value={draft.type}
          onChange={(event) => {
            setDraft(createEmptyClauseDraft(event.target.value));
            setMessage('');
          }}
          disabled={isBusy}
        >
          {clauseTypeOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>

      <PeaceClauseFields
        draft={draft}
        update={update}
        participants={participants}
        sides={sides}
        confederationMembers={confederationMembers}
        isBusy={isBusy}
      />
      {message ? <p className="form-message error">{message}</p> : null}
      <div className="peace-clause-add-row">
        <button type="button" className="button secondary" onClick={addClause} disabled={isBusy || clauses.length >= 20}>
          Dodaj odredbu
        </button>
      </div>

      <PeaceClauseList
        clauses={clauses}
        participants={participants}
        confederationMembers={confederationMembers}
        onRemove={(index) => onChange(clauses.filter((_, clauseIndex) => clauseIndex !== index))}
      />
    </fieldset>
  );
}

export default PeaceClauseEditor;
