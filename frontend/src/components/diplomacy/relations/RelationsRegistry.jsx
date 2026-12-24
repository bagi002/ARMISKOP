import { useState } from 'react';
import useKinSupport from '../../../hooks/useKinSupport';
import { describeFilteredStatus, nextColumnSort, resolveColumnSort, signedEffect, signedRelation } from '../../../utils/relationsDeskUi';
import { groupRelationRows } from '../../../utils/relationGroupsUi';
import { buildFirstSteps, describeEmptyFilter, filterChanges } from '../../../utils/relationsSectionsUi';
import { buildFilterOptions, buildRelationRows, resolveSelectedRow, selectRelationRows } from '../../../utils/relationsUi';
import { Dossier, Registry } from '../../komanda';
import { GameButton } from '../../ui';
import RelationDossier from './RelationDossier';
import RelationMeter from './RelationMeter';

const STATUS_TITLES = Object.freeze({ kin: 'Najviše sunarodnika prvo' });

const columnsFor = (filter, statusOptions) => [
  {
    key: 'name', label: 'Država', rowHeader: true, sortable: true, title: 'Poredaj po imenu',
    render: (row) => <span className="ks-name"><i className="ks-swatch" aria-hidden="true" style={row.color ? { '--ks-drzava': row.color } : undefined} /><span title={row.name}>{row.name}</span></span>
  },
  {
    key: 'status', label: 'Stanje', sortable: true, title: STATUS_TITLES[filter] ?? 'Važno prvo: rat, rokovi, pa sporazumi',
    render: (row) => (
      <span className="rel-desk-status">
        {describeFilteredStatus(row, filter, statusOptions).map((part) => <span key={part.text} className={`ks-tone-${part.tone}`}>{part.text}</span>)}
      </span>
    )
  },
  {
    key: 'value', label: 'Odnos', sortable: true, title: 'Najbolji ili najgori odnos prvo',
    render: (row) => <span className="rel-desk-value"><RelationMeter motionKey={row.name} value={row.value} /><b>{signedRelation(row.value)}</b></span>
  },
  {
    key: 'change', label: 'Po potezu', numeric: true, sortable: true, title: 'Najveća promjena prvo',
    render: (row) => <span className="ks-tone-quiet">{signedEffect(row.change)}</span>
  }
];

// Registar država sa dosijeom (REQ-SW-1285, REQ-SW-1364). Pretraga, filter, sortiranje, izbor i odjeljak dosijea su u adresi, kao i otvoren red republika (REQ-SW-1450).
// Zapis o sunarodnicima se učitava jednom, za filter i za dosije svake države.
function RelationsRegistry({ simulationId, stateId, record, context, canAct, address, onAction, onCancelAlliance, onChanged }) {
  const { query, filter, sort, selectedId, section, hostedSenderId, areRepublicsOpen, update } = address;
  const kin = useKinSupport(simulationId, stateId, { enabled: canAct });
  const data = { ...record, awaiting: canAct ? record.awaiting : null, kin: kin.record };
  const rows = buildRelationRows(stateId, data);
  const { rows: visible, groups } = groupRelationRows(selectRelationRows(rows, { query, filter, sort }), {
    filter, query, selectedId, isOwn: canAct, isOpen: areRepublicsOpen,
    // Otvaranje reda ne mijenja otvoreni dosije.
    onToggle: () => update({ republics: areRepublicsOpen ? null : 'open', with: selected?.stateId })
  });
  const selected = resolveSelectedRow(visible, selectedId);
  const filters = buildFilterOptions(rows, filter);
  const [answered, setAnswered] = useState(null);
  // Izbor se upisuje prije odgovora, pa dosije ostaje na istoj državi i kad ona izgubi prvo mjesto u registru.
  const answerOffer = async (offer, answer) => {
    update({ with: selected.stateId });
    const succeeded = await context.onAnswerOffer(offer, answer);
    if (succeeded) setAnswered({ stateId: selected.stateId, offer, answer, turnNumber: record.turnNumber });
    return succeeded;
  };
  const next = rows.find((row) => row.awaitingCount > 0 && row.stateId !== selected?.stateId);
  const openNext = () => update({ with: next.stateId, ...(visible.some((row) => row.stateId === next.stateId) ? {} : { filter: null, q: null }) });
  const openSection = (key) => update({ section: key === 'relation' ? null : key });
  const takeStep = ({ key, stateId: targetId }) => {
    update({ with: targetId, ...(key === 'treaty' ? {} : { section: key }) });
    if (key === 'treaty') onAction('treaty', targetId);
  };
  const isKinPending = filter === 'kin' && !kin.record;
  const pending = { isLoading: isKinPending && !kin.error, error: isKinPending ? kin.error : null, onRetry: kin.reload };

  return (
    <div className="ks-split">
      <Registry title="Odnosi" label="Države" columns={columnsFor(filter, { turnNumber: record.turnNumber, stateId, isOwn: canAct })} rows={visible} groups={groups} rowKey="stateId" selectedKey={selected?.stateId}
        onSelect={(row) => update({ with: row.stateId })}
        search={{ value: query, label: 'Pronađi državu', onChange: (value) => update({ q: value }) }}
        sort={{ ...resolveColumnSort(sort), onChange: (key) => update({ sort: nextColumnSort(key, sort) }) }}
        filters={{ label: 'Filter država', options: filters, activeKey: filter, onChange: (key) => update(filterChanges(key)) }}
        {...pending} hasData={!isKinPending} loadingMessage="Učitavanje sunarodnika…"
        isEmpty={!rows.length} empty={{
          title: 'Nema drugih država', message: 'Odnosi će se prikazati kada postoje druge države. Do tada možeš urediti svoju privredu.',
          action: <GameButton to={`/simulations/${simulationId}/states/${stateId}?tab=economy`}>Otvori Ekonomiju</GameButton>
        }}
        noMatch={describeEmptyFilter(filter, query)} onReset={() => update({ q: null, filter: null })} />
      {selected ? (
        <RelationDossier key={selected.stateId} simulationId={simulationId} stateId={stateId} row={selected} data={data} context={{ ...context, onAnswerOffer: answerOffer }} canAct={canAct}
          answered={answered?.stateId === selected.stateId ? answered : null} next={next ? { name: next.name, open: openNext } : null}
          section={section} hostedSenderId={hostedSenderId} kin={kin} steps={canAct ? buildFirstSteps(rows) : []}
          onSection={openSection} onStep={takeStep} onAction={onAction} onCancelAlliance={onCancelAlliance} onChanged={onChanged} />
      ) : <Dossier {...pending} empty={{ title: 'Nijedna država nije izabrana', message: 'Dosije se otvara izborom države u registru.' }} />}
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
