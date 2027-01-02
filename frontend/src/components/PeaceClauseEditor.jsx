import { SECESSION_BORDER_CLAUSES } from '../../../shared/confederation/index.js';
import { useState } from 'react';
import {
  clauseTypeOptions,
  createEmptyClauseDraft,
  normalizePeaceClausePayload,
  validatePeaceClauseDraft
} from '../utils/peaceClauseDraftUi';
import { describeRestorationError, describeSelectionError, localsToCells } from '../utils/peaceTerritorySelectionUi';
import PeaceClauseFields from './PeaceClauseFields';
import PeaceClauseList from './PeaceClauseList';
import { GameButton } from './ui';


const CLAUSE_GROUPS = [...new Set(clauseTypeOptions.map((option) => option.group))];

// territoryMap (opciono): mapa forme, drzaoci posle poravnanja zona i nosioci odredbe (REQ-SW-135/136).
function PeaceClauseEditor({ clauses, participants, sides, confederationMembers, territoryMap = null, isBusy, onChange, secession = false, simulationId = null }) {
  const options = clauseTypeOptions.filter((option) => !secession || !SECESSION_BORDER_CLAUSES.has(option.value));
  const [draft, setDraft] = useState(() => createEmptyClauseDraft(secession ? options[0].value : undefined));
  const [message, setMessage] = useState('');
  const update = (field, value) => setDraft((current) => ({ ...current, [field]: value }));
  const selectedOption = clauseTypeOptions.find((option) => option.value === draft.type);

  const addClause = () => {
    const context = territoryMap?.map.context;
    const usesCells = draft.type === 'territory_transfer' && draft.selectionMode === 'cells' && context;
    const selection = {
      holders: territoryMap?.holders,
      reserved: territoryMap?.reserved,
      fromStateId: territoryMap?.carrierOf(draft, 'from'),
      toStateId: territoryMap?.carrierOf(draft, 'to'),
      locals: draft.mapLocals
    };
    const selectionMessage = usesCells ? describeSelectionError(context, selection)
      : draft.type === 'state_restoration' && context ? describeRestorationError(context, selection) : '';
    const validationMessage = validatePeaceClauseDraft(draft, participants, clauses) || selectionMessage;
    if (validationMessage) {
      setMessage(validationMessage);
      return;
    }

    onChange([...clauses, normalizePeaceClausePayload(draft, { toCells: context ? (locals) => localsToCells(context, locals) : null })]);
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
          {CLAUSE_GROUPS.filter((group) => options.some((option) => option.group === group)).map((group) => (
            <optgroup key={group} label={group}>
              {options.filter((option) => option.group === group).map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {selectedOption ? <p className="peace-clause-effect"><strong>Posljedica:</strong> {selectedOption.effect}</p> : null}

      <PeaceClauseFields
        draft={draft}
        update={update}
        participants={participants}
        sides={sides}
        confederationMembers={confederationMembers}
        territoryMap={territoryMap}
        simulationId={simulationId}
        isBusy={isBusy}
      />
      {message ? <p className="so-note is-error" role="alert">{message}</p> : null}
      <div className="peace-clause-add-row">
        <GameButton variant="secondary" onClick={addClause} disabled={isBusy || clauses.length >= 20}>
          Dodaj odredbu
        </GameButton>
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
