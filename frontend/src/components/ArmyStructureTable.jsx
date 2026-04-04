import { useEffect, useMemo, useState } from 'react';
import { buildChildrenByParent } from '../utils/armyWeaponTreeUi';

function resolveDeleteError(group, childCount) {
  if (group.isDefault) {
    return 'Default grupa se ne brise';
  }

  if (group.type === 'holding' && childCount > 0) {
    return 'Holding ima podgrupe/jedinice';
  }

  if (group.type === 'unit' && Number(group.directTotalWeaponCount ?? 0) > 0) {
    return 'Jedinica ima naoruzanje';
  }

  if (group.type === 'holding' && Number(group.directTotalWeaponCount ?? 0) > 0) {
    return 'Holding ima direktno naoruzanje';
  }

  return '';
}

function resolveRootGroups(groups, groupsById) {
  return groups.filter((group) => {
    if (group.parentGroupId === null) {
      return true;
    }

    return !groupsById.has(Number(group.parentGroupId));
  });
}

function ArmyStructureTable({ groups, onEdit, onCreateChild, onDelete }) {
  const [expandedGroupIds, setExpandedGroupIds] = useState(new Set());
  const childrenByParent = useMemo(() => buildChildrenByParent(groups), [groups]);
  const groupsById = useMemo(() => new Map(groups.map((group) => [Number(group.id), group])), [groups]);
  const rootGroups = useMemo(() => resolveRootGroups(groups, groupsById), [groups, groupsById]);

  useEffect(() => {
    setExpandedGroupIds(new Set(rootGroups.map((group) => Number(group.id))));
  }, [rootGroups]);

  const toggleGroup = (groupId) => {
    setExpandedGroupIds((previous) => {
      const next = new Set(previous);

      if (next.has(Number(groupId))) {
        next.delete(Number(groupId));
      } else {
        next.add(Number(groupId));
      }

      return next;
    });
  };

  const renderNode = (group) => {
    const childGroups = childrenByParent.get(Number(group.id)) ?? [];
    const canExpand = childGroups.length > 0;
    const isExpanded = expandedGroupIds.has(Number(group.id));
    const deleteError = resolveDeleteError(group, childGroups.length);

    return (
      <li key={group.id}>
        <article className="army-structure-node">
          <div className="army-structure-node-main">
            {canExpand ? (
              <button
                type="button"
                className="army-tree-toggle"
                aria-label={isExpanded ? 'Sakrij podgrupe' : 'Prikazi podgrupe'}
                onClick={() => toggleGroup(group.id)}
              >
                {isExpanded ? '−' : '+'}
              </button>
            ) : (
              <span className="army-tree-leaf" aria-hidden="true">
                •
              </span>
            )}

            <div className="army-group-name">
              <strong>{group.name}</strong>
              <span className={`state-badge ${group.type === 'holding' ? 'confederation' : 'member'}`}>
                {group.type === 'holding' ? 'Holding' : 'Jedinica'}
              </span>
              {group.isDefault ? <span className="state-badge member">Default</span> : null}
            </div>
          </div>

          <div className="army-structure-node-stats">
            <span>
              Direktno: <strong>{(group.directTotalWeaponCount ?? 0).toLocaleString('sr-RS')}</strong>
            </span>
            <span>
              Ukupno: <strong>{(group.totalWeaponCount ?? 0).toLocaleString('sr-RS')}</strong>
            </span>
            <span>
              Poeni: <strong>{Math.round(group.points ?? 0).toLocaleString('sr-RS')}</strong>
            </span>
          </div>

          <div className="army-table-actions">
            <button type="button" className="button ghost" onClick={() => onEdit(group)}>
              Izmeni
            </button>
            {group.type === 'holding' ? (
              <button type="button" className="button ghost" onClick={() => onCreateChild(group)}>
                Dodaj podgrupu
              </button>
            ) : null}
            <button
              type="button"
              className="button secondary"
              onClick={() => onDelete(group)}
              disabled={Boolean(deleteError)}
              title={deleteError}
            >
              Obrisi
            </button>
          </div>
        </article>

        {canExpand && isExpanded ? <ul>{childGroups.map(renderNode)}</ul> : null}
      </li>
    );
  };

  if (rootGroups.length === 0) {
    return <p className="muted-text">Vojska trenutno nema grupa.</p>;
  }

  return (
    <div className="army-structure-tree-wrap">
      <ul className="army-structure-tree">{rootGroups.map(renderNode)}</ul>
    </div>
  );
}

export default ArmyStructureTable;
