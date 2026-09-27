import { filterAvailableForces, resolveGroupAvailability, toggleGroupSelection } from '../utils/battleForceSelectionUi';

function GroupRow({ group, groups, selectedGroupIds, onToggle, isBusy }) {
  const availability = resolveGroupAvailability(group, groups);
  const isSelected = selectedGroupIds.includes(group.id);

  return (
    <li
      className={`force-tree-row depth-${Math.min(group.depth, 5)} ${isSelected ? 'selected' : ''} ${
        availability.selectable ? '' : 'blocked'
      }`}
    >
      <label>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggle(toggleGroupSelection(selectedGroupIds, group, groups))}
          disabled={isBusy || !availability.selectable}
        />
        <span className="force-tree-identity">
          <span className={`force-tree-type ${group.type}`}>{group.type === 'unit' ? 'Jedinica' : 'Holding'}</span>
          <strong>{group.name}</strong>
        </span>
      </label>

      <span className="force-tree-metrics">
        <span>{group.totalQuantity} kom.</span>
        <span>{Math.round(group.totalPoints).toLocaleString('sr-RS')} p.</span>
        {group.groundOccupationQuantity === 0 ? <span className="force-tree-warning">bez kopna</span> : null}
      </span>

      {availability.selectable ? null : <span className="force-tree-blocked-reason">Izaberi dostupne jedinice ispod</span>}
    </li>
  );
}

function resolveForceOwnerLabel(force) {
  if (force.isUnContingent) {
    return 'UN kontingent';
  }

  return force.participantType === 'confederation' ? 'Konfederacija' : 'Drzava';
}

function BattleForceSelectionTree({ forces, selectedGroupIds, onChange, isBusy, emptyLabel }) {
  if (forces.length === 0) {
    return <p className="muted-text">{emptyLabel}</p>;
  }

  const availableForces = filterAvailableForces(forces);
  if (availableForces.length === 0) {
    return <p className="muted-text">Nema dostupnih jedinica: sve su vec angazovane ili bez naoruzanja.</p>;
  }

  return (
    <div className="force-tree">
      {availableForces.map((force) => (
        <section
          key={force.isUnContingent ? 'un-contingent' : force.participantId}
          className={`force-tree-participant ${force.isUnContingent ? 'un-contingent' : ''}`}
        >
          <header>
            <strong>{force.stateName}</strong>
            <span className="force-tree-participant-type">{resolveForceOwnerLabel(force)}</span>
          </header>
          {force.isUnContingent ? (
            <p className="force-tree-un-note">
              UN nije ucesnik rata; njegove jedinice podrzavaju ovu stranu na osnovu vazeceg mandata UN rezolucije.
            </p>
          ) : null}

          {force.armies.map((army) => (
            <div key={army.id} className="force-tree-army">
              <h5>{army.name}</h5>
              <ul>
                {army.groups.map((group) => (
                  <GroupRow
                    key={group.id}
                    group={group}
                    groups={army.groups}
                    selectedGroupIds={selectedGroupIds}
                    onToggle={onChange}
                    isBusy={isBusy}
                  />
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

export default BattleForceSelectionTree;
