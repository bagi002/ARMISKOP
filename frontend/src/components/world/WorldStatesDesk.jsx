import { useMultiplayer } from '../../context/MultiplayerContext';
import useStatesRegistry from '../../hooks/useStatesRegistry';
import { readDirectoryOrder, updateDirectoryOrder } from '../../utils/atlasDirectoryUi';
import { formatRoundedCurrency, formatRoundedNumber } from '../../utils/displayNumber';
import { withParam } from '../../utils/educationDirectoryUi';
import { initialStatesSortConfig } from '../../utils/simulationStatesUi';
import { buildStateRows } from '../../utils/statesRegistry/statesTree';
import { selectedDirectoryEntry } from '../../utils/worldDirectoryUi';
import { GameButton, ScopeSwitch } from '../ui';
import { ResetWorldFilters, WorldDirectoryDesk, WorldDirectoryPreview } from './WorldDirectoryDesk';
import WorldStatesTable, { buildStateColumns } from './WorldStatesTable';

function StatePreview({ state, detailPath }) {
  const { usesSeats, ownsState, isMemberOfConfederation } = useMultiplayer();
  if (!state) return <WorldDirectoryPreview />;
  const canManage = !usesSeats || ownsState(state.id);
  const isMember = Boolean(isMemberOfConfederation?.(state.id));
  const facts = [
    { label: 'Stanovnici', value: formatRoundedNumber(state.population) },
    { label: 'Teritorija', value: `${formatRoundedNumber(state.territoryKm2)} km²` },
    { label: 'Borbeni poeni', value: formatRoundedNumber(state.points) },
    ...(canManage || isMember ? [{ label: 'Budžet', value: formatRoundedCurrency(state.startingBudgetEur) }] : [])
  ];
  const access = canManage ? { label: usesSeats ? 'Tvoja država' : 'Upravljanje', tone: 'green' }
    : { label: isMember ? 'Samo pregled' : 'Diplomatski pregled' };
  return (
    <WorldDirectoryPreview title={state.name} subtitle={state.isConfederation ? 'Konfederacija' : state.confederationName} access={access} facts={facts}>
      <GameButton size="small" variant="primary" to={detailPath(state)}>{canManage ? 'Otvori državu' : 'Otvori pregled'}</GameButton>
    </WorldDirectoryPreview>
  );
}

// Registar država (REQ-SW-1442, Issue #897): šest kolona, republike pod svojom konfederacijom, budžet i vojska po želji.
function WorldStatesDesk({ simulationId, states, visibleStates, query, params, setParams, detailPath, actions, ledger }) {
  const { usesSeats, ownsState } = useMultiplayer();
  const registry = useStatesRegistry(simulationId, states, params.get('entry'));
  const mine = params.get('mine') === '1' && usesSeats;
  const ownCount = states.filter(({ id }) => ownsState(id)).length;
  const matches = mine ? visibleStates.filter(({ id }) => ownsState(id)) : visibleStates;
  const columns = buildStateColumns({
    allStates: states, detailPath, onToggle: registry.toggleGroup, standings: registry.standings, isMine: ownsState,
    showsDetails: registry.showsDetails, isGm: registry.isGm
  });
  const sort = readDirectoryOrder(params, columns, initialStatesSortConfig);
  const rows = buildStateRows({ rows: matches, all: states, columns, sort, openIds: registry.openIds, isSearching: Boolean(query.trim()) });
  const selected = rows.find(({ id }) => String(id) === params.get('entry')) ?? selectedDirectoryEntry(rows.filter(({ isContext }) => !isContext), null);
  const update = (key, value) => setParams((current) => withParam(current, key, value), { replace: true });
  const clear = () => setParams((current) => withParam(withParam(current, 'q', ''), 'mine', ''), { replace: true });

  return (
    <WorldDirectoryDesk className="is-states" title={mine ? 'Moje države' : 'Države'} scope={mine ? 'Tvoje države u partiji' : 'Države i konfederacije u partiji'}
      actions={actions} restoreKey={params.get('entry')} toolbar={(
        <div className="ks-world-directory-filters">
          <input type="search" aria-label="Pretraga država" value={query} placeholder="Država ili konfederacija"
            onChange={(event) => update('q', event.target.value)} />
          {usesSeats ? <ScopeSwitch label="Opseg država" mineOnly={mine} onChange={(onlyMine) => update('mine', onlyMine ? '1' : '')}
            mineLabel="Moje" allLabel="Sve" mineCount={ownCount} allCount={states.length} /> : null}
          {registry.isGm ? null : <GameButton size="small" aria-pressed={registry.showsDetails} onClick={registry.toggleDetails}>
            {registry.showsDetails ? 'Sakrij budžet i vojsku' : 'Prikaži budžet i vojsku'}</GameButton>}
          <span role="status">{matches.length} od {mine ? ownCount : states.length} država</span>
          {registry.error ? <span className="ks-tone-warn" role="alert">Odnosi nisu učitani. <GameButton size="small" onClick={registry.reload}>Pokušaj ponovo</GameButton></span> : null}
        </div>
      )} list={(
        <WorldStatesTable rows={rows} columns={columns} sort={sort} selectedId={selected?.id} onSelect={(state) => update('entry', state.id)}
          onSortChange={(key) => setParams((current) => updateDirectoryOrder(current, sort, key), { replace: true })}
          emptyMessage={states.length ? 'Nijedna država ne odgovara pretrazi.' : 'Partija još nema država.'}
          emptyAction={query || mine ? <ResetWorldFilters onClick={clear} /> : null} />
      )} detail={<StatePreview state={selected} detailPath={detailPath} />}
      footer={<details className="ks-world-directory-extra"><summary>Budžetski transferi</summary>{ledger}</details>} />
  );
}

export default WorldStatesDesk;
