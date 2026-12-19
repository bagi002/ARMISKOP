import { useState } from 'react';
import useRelationsParams from '../../../hooks/useRelationsParams';
import { describeRelationStatus, nextColumnSort, resolveColumnSort, signedEffect, signedRelation, splitFilters } from '../../../utils/relationsDeskUi';
import { buildFilterOptions, buildRelationRows, resolveSelectedRow, selectRelationRows } from '../../../utils/relationsUi';
import { Dossier, Registry } from '../../komanda';
import RelationDossier from './RelationDossier';
import RelationMeter from './RelationMeter';
import RelationsMore from './RelationsMore';

const columnsFor = (canAct) => [
  {
    key: 'name', label: 'Država', rowHeader: true, sortable: true, title: 'Poredaj po imenu',
    render: (row) => <span className="ks-name"><i className="ks-swatch" aria-hidden="true" style={row.color ? { '--ks-drzava': row.color } : undefined} /><span title={row.name}>{row.name}</span></span>
  },
  {
    key: 'status', label: 'Stanje', sortable: true, title: 'Važno prvo: rat, rokovi, pa sporazumi',
    render: (row) => (
      <span className="rel-desk-status">
        {describeRelationStatus(row, canAct).map((part) => <span key={part.text} className={`ks-tone-${part.tone}`}>{part.text}</span>)}
      </span>
    )
  },
  {
    key: 'value', label: 'Odnos', sortable: true, title: 'Najbolji ili najgori odnos prvo',
    render: (row) => <span className="rel-desk-value"><RelationMeter value={row.value} /><b>{signedRelation(row.value)}</b></span>
  },
  {
    key: 'change', label: 'Po potezu', numeric: true, sortable: true, title: 'Najveća promjena prvo',
    render: (row) => <span className="ks-tone-quiet">{signedEffect(row.change)}</span>
  }
];

// Registar država sa dosijeom (REQ-SW-1285). Pretraga, filter, sortiranje i izbor su u istoj adresi kao postojeći prikaz.
function RelationsRegistry({ simulationId, stateId, record, context, canAct, more, onAction, onCancelAlliance }) {
  const { query, filter, sort, selectedId, update } = useRelationsParams();
  const data = { ...record, awaiting: canAct ? record.awaiting : null };
  const rows = buildRelationRows(stateId, data);
  const visible = selectRelationRows(rows, { query, filter, sort });
  const selected = resolveSelectedRow(visible, selectedId);
  const filters = splitFilters(buildFilterOptions(rows, filter), filter);
  const [answered, setAnswered] = useState(null);
  // Izbor se upisuje prije odgovora, pa dosije ostaje na istoj državi i kad ona izgubi prvo mjesto u registru.
  const answerOffer = async (offer, answer) => {
    update({ with: selected.stateId });
    const succeeded = await context.onAnswerOffer(offer, answer);
    if (succeeded) setAnswered({ stateId: selected.stateId, offer, answer, turnNumber: record.turnNumber });
    return succeeded;
  };
  const next = rows.find((row) => row.awaitingCount > 0 && row.stateId !== selected?.stateId);
  const openNext = () => update({ with: next.stateId, ...(visible.includes(next) ? {} : { filter: null, q: null }) });
  const setFilter = (key) => update({ filter: key === 'all' ? null : key });

  return (
    <div className="ks-split">
      <Registry title="Odnosi" label="Države" columns={columnsFor(canAct)} rows={visible} rowKey="stateId" selectedKey={selected?.stateId}
        onSelect={(row) => update({ with: row.stateId })}
        search={{ value: query, label: 'Pronađi državu', onChange: (value) => update({ q: value }) }}
        sort={{ ...resolveColumnSort(sort), onChange: (key) => update({ sort: nextColumnSort(key, sort) }) }}
        filters={{ label: 'Filter država', options: filters.main, activeKey: filter, onChange: setFilter }}
        extra={<RelationsMore {...more} filters={filters.more} onFilter={setFilter} />}
        isEmpty={!rows.length} empty={{ title: 'Nema drugih država', message: 'Odnosi će se prikazati kada postoje druge države.' }}
        noMatch={{ title: 'Nema država za ovaj izbor' }} onReset={() => update({ q: null, filter: null })} />
      {selected ? (
        <RelationDossier key={selected.stateId} simulationId={simulationId} stateId={stateId} row={selected} data={data} context={{ ...context, onAnswerOffer: answerOffer }} canAct={canAct}
          answered={answered?.stateId === selected.stateId ? answered : null} next={next ? { name: next.name, open: openNext } : null} onAction={onAction} onCancelAlliance={onCancelAlliance} />
      ) : <Dossier empty={{ title: 'Nijedna država nije izabrana', message: 'Dosije se otvara izborom države u registru.' }} />}
    </div>
  );
}

// Prvo učitavanje i njegova greška zadržavaju raspored, pa ekran ne skače kad podaci stignu.
function RelationsRegistryPending({ error, onRetry }) {
  return (
    <div className="ks-split">
      <Registry title="Odnosi" columns={[]} rows={[]} hasData={false} isLoading={!error} error={error} onRetry={onRetry} loadingMessage="Učitavanje odnosa…" />
      <Dossier isLoading={!error} empty={{ title: 'Dosije čeka registar', message: 'Otvoriće se kad se države učitaju.' }} />
    </div>
  );
}

export { RelationsRegistryPending };
export default RelationsRegistry;
