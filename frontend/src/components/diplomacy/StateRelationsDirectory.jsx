import { useMultiplayer } from '../../context/MultiplayerContext';
import useRelationsParams from '../../hooks/useRelationsParams';
import { stateNameMap } from '../../utils/diplomacyUi';
import { buildFilterOptions, buildRelationRows, resolveSelectedRow, selectRelationRows } from '../../utils/relationsUi';
import { EmptyState, GameButton } from '../ui';
import RelationActions from './relations/RelationActions';
import RelationDetail from './relations/RelationDetail';
import RelationRow from './relations/RelationRow';
import RelationsToolbar from './relations/RelationsToolbar';

const ARROW_STEPS = Object.freeze({ ArrowDown: 1, ArrowUp: -1 });

// Lista drzava + detalj izabrane (REQ-SW-680). Strelice gore/dolje mijenjaju izbor.
function StateRelationsDirectory({
  simulationId, stateId, canAct, busy, onAction, onCancelAlliance, unificationOptions = [], names = null, ...data
}) {
  const access = useMultiplayer();
  const { query, filter, sort, selectedId, update } = useRelationsParams();
  const relations = data.relations ?? [];
  if (!relations.length) {
    return <EmptyState title="Nema drugih država" message="Odnosi će se prikazati kada postoje druge države." />;
  }
  const rows = buildRelationRows(stateId, data);
  const visible = selectRelationRows(rows, { query, filter, sort });
  const selected = resolveSelectedRow(visible, selectedId);
  const labels = names ?? stateNameMap(relations.map((entry) => ({ id: entry.stateId, name: entry.name })));
  const select = (id) => update({ with: id });

  const onListKey = (event) => {
    const step = ARROW_STEPS[event.key];
    if (!step || !selected) return;
    event.preventDefault();
    event.stopPropagation();
    const next = visible[Math.max(0, Math.min(visible.length - 1, visible.indexOf(selected) + step))];
    select(next.stateId);
    event.currentTarget.querySelector(`[data-state-id="${next.stateId}"]`)?.focus();
  };

  return (
    <div className="rel-directory">
      <div className="rel-list-pane">
        <RelationsToolbar query={query} filter={filter} sort={sort} options={buildFilterOptions(rows, filter)} onChange={update} />
        {visible.length ? (
          <ul className="rel-list" aria-label="Države" onKeyDown={onListKey}>
            {visible.map((row) => <RelationRow key={row.stateId} row={row} selected={row === selected} onSelect={select} />)}
          </ul>
        ) : (
          <EmptyState title="Nema država za ovaj izbor" message="Promijeni pretragu ili filter."
            action={<GameButton size="small" onClick={() => update({ q: null, filter: null })}>Prikaži sve</GameButton>} />
        )}
      </div>
      {selected ? (
        <RelationDetail simulationId={simulationId} stateId={stateId} row={selected} data={data} names={labels}
          access={canAct ? access : null} busy={busy} onCancelAlliance={onCancelAlliance}
          actions={(
            <RelationActions simulationId={simulationId} stateId={stateId} row={selected} canAct={canAct} busy={busy}
              access={access} onAction={onAction} unification={unificationOptions.find((option) => option.stateId === selected.stateId)} />
          )} />
      ) : null}
    </div>
  );
}

export default StateRelationsDirectory;
