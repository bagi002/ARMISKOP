import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import StateOwnerChip from '../StateOwnerChip';
import { formatRelation, relationTone } from '../../utils/diplomacyUi';

// Matrica odnosa svih drzava (REQ-SW-371); bez zapisa odnos je 0.
function RelationMatrix({ stateHref, states, relations, selectedStateId }) {
  const values = useMemo(() => {
    const map = new Map();
    (relations ?? []).forEach((row) => {
      map.set(`${row.stateAId}:${row.stateBId}`, row.value);
      map.set(`${row.stateBId}:${row.stateAId}`, row.value);
    });
    return map;
  }, [relations]);

  if (!states?.length) return <p className="ui-muted">Nema drugih država za prikaz.</p>;

  return (
    <div className="diplomacy-matrix-scroll">
      <table className="diplomacy-matrix" aria-label="Matrica javnih odnosa između država">
        <thead>
          <tr>
            <th aria-label="Država" />
            {states.map((state) => (
              <th key={state.id} scope="col" title={state.name}><span className="diplomacy-matrix-head">{state.name}</span></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {states.map((row) => (
            <tr key={row.id} aria-current={String(row.id) === selectedStateId ? 'true' : undefined}>
              <th scope="row">
                <Link to={stateHref(row.id)}>{row.name}</Link> <StateOwnerChip stateId={row.id} />
                <span className="ui-muted"> rep. {Math.round(row.reputation)}</span>
              </th>
              {states.map((column) => {
                if (column.id === row.id) return <td key={column.id} className="diplomacy-cell self">-</td>;
                const value = values.get(`${row.id}:${column.id}`) ?? 0;
                return (
                  <td key={column.id} className={`diplomacy-cell tone-${relationTone(value)}`} title={`${row.name} - ${column.name}: ${formatRelation(value)}`}>
                    {formatRelation(value)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default RelationMatrix;
