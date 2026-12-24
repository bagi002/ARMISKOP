import { Link } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { formatRoundedCurrency, formatRoundedNumber } from '../../utils/displayNumber';
import { statusRank } from '../../utils/statesRegistry/statesStanding';
import { countConfederationMembers, describeStateMeta } from '../../utils/stateNameMetaUi';
import { Chip, DataTable } from '../ui';

const MINE = { key: 'mine', label: 'Moja država', tone: 'green' };
const MILITARY = [
  ['activeSoldierCount', 'Aktivni vojnici'], ['formationSoldierCount', 'Rezervni sastav'], ['tankCount', 'Tenkovi'], ['armoredVehicleCount', 'Oklopna'],
  ['artilleryCount', 'Artiljerija'], ['pvoCount', 'PVO'], ['helicopterCount', 'Helikopteri'], ['airplaneCount', 'Avioni']
];

// Nula je prigušena crtica, da se popunjena polja vide pogledom; čitač ekrana i dalje čuje nulu.
function Amount({ value, format = formatRoundedNumber }) {
  return Number(value) ? format(value) : <span className="ks-tone-quiet"><span aria-hidden="true">–</span><span className="visually-hidden">0</span></span>;
}
const amountColumn = (key, label, format) => ({ key, label, numeric: true, sortable: true, sortValue: (state) => Number(state[key] ?? 0), render: (state) => <Amount value={state[key]} format={format} /> });

function StateName({ state, memberCount, href, onToggle }) {
  const { usesSeats, canUseGmTools, isAiState, stateOwner, player } = useMultiplayer();
  const owner = usesSeats ? stateOwner?.(state.id) ?? null : null;
  const isMine = Boolean(owner && player && owner.id === player.id);
  const isAi = canUseGmTools && (Boolean(state.aiGoverned) || Boolean(usesSeats && isAiState?.(state.id)));
  const meta = describeStateMeta(state.isGroupMember ? { ...state, confederationId: null } : state, { memberCount, isMine, owner: isMine ? null : owner, isAi });
  return (
    <div className={`ks-state-name${state.isGroupMember ? ' is-member' : ''}`}>
      {state.groupSize ? (
        <button type="button" className="ks-state-toggle" aria-expanded={state.isGroupOpen} aria-label={`${state.isGroupOpen ? 'Sklopi' : 'Otvori'} članice: ${state.name}`}
          onClick={(event) => { event.stopPropagation(); onToggle(state.id); }}><span aria-hidden="true">{state.isGroupOpen ? '▾' : '▸'}</span></button>
      ) : null}
      <span>
        <Link to={href} onClick={(event) => event.stopPropagation()}>{state.name}</Link>
        {meta ? <small>{meta}</small> : null}
      </span>
    </div>
  );
}

function standingColumns(standings, isMine) {
  const of = (state) => standings.get(String(state.id));
  const statusOf = (state) => (isMine(state.id) ? MINE : of(state)?.status);
  return [
    {
      key: 'relation', label: 'Odnos prema meni', numeric: true, sortable: true, sortValue: (state) => (isMine(state.id) ? null : of(state)?.value ?? null),
      render: (state) => {
        const standing = isMine(state.id) ? null : of(state);
        return standing ? <span className={`ks-state-relation tone-${standing.tone}`}>{standing.text}<small>{standing.level}</small></span> : <span className="ks-tone-quiet">–</span>;
      }
    },
    {
      key: 'status', label: 'Status', sortable: true, sortValue: (state) => (statusOf(state) ? statusRank(statusOf(state)) : null),
      render: (state) => {
        const status = statusOf(state);
        if (!status) return <span className="ks-tone-quiet">–</span>;
        return status.tone ? <Chip tone={status.tone}>{status.label}</Chip> : <span className="ks-tone-quiet">{status.label}</span>;
      }
    }
  ];
}

// Igrač ima šest kolona, a budžet i vojsku po želji; GM uvijek vidi sve.
function buildStateColumns({ allStates = [], detailPath, onToggle, standings = null, isMine = () => false, showsDetails = false, isGm = false }) {
  const memberCounts = countConfederationMembers(allStates);
  return [
    {
      key: 'name', label: 'Država', sortable: true, longText: true, rowHeader: true,
      render: (state) => <StateName state={state} href={detailPath(state)} onToggle={onToggle} memberCount={memberCounts.get(String(state.id)) ?? 0} />
    },
    amountColumn('population', 'Stanovništvo'),
    amountColumn('territoryKm2', 'Teritorija', (value) => `${formatRoundedNumber(value)} km²`),
    amountColumn('points', 'Vojna snaga'),
    ...(standings ? standingColumns(standings, isMine) : []),
    ...(isGm || showsDetails ? [amountColumn('startingBudgetEur', 'Budžet', formatRoundedCurrency), ...MILITARY.map(([key, label]) => amountColumn(key, label))] : [])
  ];
}

function WorldStatesTable({ rows, columns, sort, onSortChange, selectedId, onSelect, emptyMessage, emptyAction }) {
  return (
    <DataTable className="states-table" wrapClassName="states-table-wrap" label="Države u simulaciji" columns={columns} rows={rows} sort={sort} onSortChange={onSortChange}
      onSelect={onSelect} rowClassName={(state) => (state.isGroupMember ? 'is-group-member' : state.isContext ? 'is-context' : undefined)}
      rowProps={(state) => ({ 'data-world-entry': state.id })} stickyHeader selectedKey={selectedId} emptyAction={emptyAction}
      emptyTitle="Nema država" emptyMessage={emptyMessage} />
  );
}

export { buildStateColumns };
export default WorldStatesTable;
