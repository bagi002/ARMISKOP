import { clauseTypeOptions } from '../utils/peaceClauseDraftUi';
import { resolveClauseText } from '../utils/peaceClauseTextUi';
import { GameButton } from './ui';


function PeaceClauseList({ clauses, participants = [], confederationMembers = {}, onRemove = null }) {
  if (clauses.length === 0) return <p className="ui-muted">Nema dodatnih odredbi.</p>;

  return (
    <ol className="peace-clause-list">
      {clauses.map((clause, index) => {
        const option = clauseTypeOptions.find((item) => item.value === clause.type);
        return (
          <li key={clause.id ?? `${clause.type}-${index}`}>
            <div>
              <strong>
                {option?.group ? <span className="peace-clause-group">{option.group}</span> : null}
                {clause.typeLabel ?? option?.label ?? `Odredba ${index + 1}`}
              </strong>
              <span>{resolveClauseText(clause, participants, confederationMembers)}</span>
            </div>
            {onRemove ? (
              <GameButton variant="ghost" onClick={() => onRemove(index)}>Ukloni</GameButton>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

export default PeaceClauseList;
