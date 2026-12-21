import { useMultiplayer } from '../../context/MultiplayerContext';
import { formatRoundedCurrency, formatRoundedNumber } from '../../utils/displayNumber';
import { selectedDirectoryEntry } from '../../utils/worldDirectoryUi';
import { withParam } from '../../utils/educationDirectoryUi';
import SimulationStatesTable, { sortStateDirectoryRows } from '../SimulationStatesTable';
import { GameButton, ScopeSwitch } from '../ui';
import { ResetWorldFilters, WorldDirectoryDesk, WorldDirectoryPreview } from './WorldDirectoryDesk';

function WorldStatesDesk({ states, visibleStates, query, params, setParams, detailPath, actions, ledger }) {
  const { usesSeats, ownsState, isMemberOfConfederation } = useMultiplayer();
  const mine = params.get('mine') === '1' && usesSeats;
  const ownCount = states.filter(({ id }) => ownsState(id)).length;
  const rows = mine ? visibleStates.filter(({ id }) => ownsState(id)) : visibleStates;
  const selected = selectedDirectoryEntry(sortStateDirectoryRows(rows, params), params.get('entry'));
  const canManage = selected && (!usesSeats || ownsState(selected.id));
  const isMember = Boolean(selected && isMemberOfConfederation?.(selected.id));
  const update = (key, value) => setParams((current) => withParam(current, key, value), { replace: true });
  const clear = () => setParams((current) => withParam(withParam(current, 'q', ''), 'mine', ''), { replace: true });
  const facts = selected ? [
    { label: 'Stanovnici', value: formatRoundedNumber(selected.population) },
    { label: 'Teritorija', value: `${formatRoundedNumber(selected.territoryKm2)} km²` },
    { label: 'Borbeni poeni', value: formatRoundedNumber(selected.points) },
    ...(canManage || isMember ? [{ label: 'Budžet', value: formatRoundedCurrency(selected.startingBudgetEur) }] : [])
  ] : [];
  const access = canManage ? { label: usesSeats ? 'Tvoja država' : 'Upravljanje', tone: 'green' }
    : { label: isMember ? 'Samo pregled' : 'Diplomatski pregled' };

  return (
    <WorldDirectoryDesk className="is-states" title={mine ? 'Moje države' : 'Države'} scope={mine ? 'Tvoje države u partiji' : 'Države i konfederacije u partiji'}
      actions={actions} restoreKey={params.get('entry')} toolbar={(
        <div className="ks-world-directory-filters">
          <input type="search" aria-label="Pretraga država" value={query} placeholder="Država ili konfederacija"
            onChange={(event) => update('q', event.target.value)} />
          {usesSeats ? <ScopeSwitch label="Opseg država" mineOnly={mine} onChange={(onlyMine) => update('mine', onlyMine ? '1' : '')}
            mineLabel="Moje" allLabel="Sve" mineCount={ownCount} allCount={states.length} /> : null}
          <span role="status">{rows.length} od {mine ? ownCount : states.length} država</span>
        </div>
      )} list={(
        <SimulationStatesTable states={rows} allStates={states} searchParams={params} setSearchParams={setParams}
          detailPath={detailPath} onStateOpen={(state) => update('entry', state.id)} selectedId={selected?.id} desk
          emptyAction={query || mine ? <ResetWorldFilters onClick={clear} /> : null} />
      )} detail={(
        <WorldDirectoryPreview title={selected?.name} subtitle={selected?.isConfederation ? 'Konfederacija' : selected?.confederationName}
          access={access} facts={facts}>
          {selected ? <GameButton size="small" variant="primary" to={detailPath(selected)}>{canManage ? 'Otvori državu' : 'Otvori pregled'}</GameButton> : null}
        </WorldDirectoryPreview>
      )} footer={<details className="ks-world-directory-extra"><summary>Budžetski transferi</summary>{ledger}</details>} />
  );
}

export default WorldStatesDesk;
