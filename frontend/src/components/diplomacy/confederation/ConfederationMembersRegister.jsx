import { DEFAULT_SORT, SORTS, buildMemberFilters, selectMemberRows } from '../../../utils/confederationRegisterUi';
import { signed } from '../../../utils/memberStanceUi';
import { Registry } from '../../komanda';
import RelationMeter from '../relations/RelationMeter';

const columnsFor = (canAct) => [
  {
    key: 'name', label: 'Članica', rowHeader: true, sortable: true, title: 'Poredaj po imenu',
    render: (row) => <span className="ks-name"><i className="ks-swatch" aria-hidden="true" style={row.color ? { '--ks-drzava': row.color } : undefined} /><span title={row.name}>{row.name}</span></span>
  },
  ...(canAct ? [{
    key: 'demand', label: 'Zahtjev', sortable: true, title: 'Rok koji prvi ističe',
    render: (row) => <span className={row.isDue ? 'ks-tone-bad' : row.demands ? 'ks-tone-warn' : 'ks-tone-quiet'}>{row.demandText || 'nema'}</span>
  }] : []),
  {
    key: 'desire', label: 'Nezavisnost', sortable: true, title: 'Najveća želja za nezavisnošću prvo',
    render: (row) => <span className="ks-kf-desire"><span>{row.stance.label}</span><b>{row.desire}%</b></span>
  },
  {
    key: 'relation', label: 'Odnos prema KF', sortable: true, title: 'Najgori odnos prvo',
    render: (row) => <span className="rel-desk-value"><RelationMeter motionKey={`kf:${row.name}`} value={row.relation} /><b>{signed(row.relation)}</b></span>
  },
  { key: 'contribution', label: 'Doprinos', numeric: true, sortable: true, title: 'Najveći doprinos prvo', render: (row) => (row.contribution === null ? '—' : `${row.contribution}%`) }
];

// Lijeva ploča kartice Konfederacija (REQ-SW-1477): isti registar kao kartica Države, sa filterom i sortiranjem u adresi.
function ConfederationMembersRegister({ rows, selectedId, filter, sort, canAct, onSelect, onUpdate }) {
  const visible = selectMemberRows(rows, { filter, sort });
  const activeSort = Object.hasOwn(SORTS, sort) ? sort : DEFAULT_SORT;
  return (
    <Registry title="Članice" label="Članice konfederacije" columns={columnsFor(canAct)} rows={visible} rowKey="stateId" selectedKey={selectedId}
      onSelect={(row) => onSelect(row.stateId)}
      sort={{ key: activeSort, direction: ['name', 'demand', 'relation'].includes(activeSort) ? 'asc' : 'desc', onChange: (key) => onUpdate({ kfSort: key === DEFAULT_SORT ? null : key }) }}
      filters={{ label: 'Filter članica', options: buildMemberFilters(rows, filter, { canAct }), activeKey: filter, onChange: (key) => onUpdate({ kfFilter: key === 'all' ? null : key }) }}
      noMatch={{ title: 'Nijedna članica za ovaj izbor' }} onReset={() => onUpdate({ kfFilter: null })} />
  );
}

export default ConfederationMembersRegister;
