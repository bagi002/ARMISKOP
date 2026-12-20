import { useState } from 'react';
import { resolveTreatyCancelState } from '../../../utils/diplomacyAccessUi';
import { describeTreaty, TREATY_KINDS } from '../../../utils/diplomacyUi';
import { treatySymbol } from '../../../utils/komandaSymbols';
import { Dossier, KomandaSymbol, Registry } from '../../komanda';
import { GameButton } from '../../ui';

function RelationsTreatyDesk({ treaties, names, access, canAct, stateId, busy, onCancelAlliance }) {
  const [selectedId, setSelectedId] = useState(null);
  const active = treaties.filter((treaty) => treaty.status === 'active');
  const selected = active.find((treaty) => treaty.id === selectedId) ?? active[0];
  const name = (id) => names.get(id) ?? id;
  const title = (treaty) => TREATY_KINDS[treaty.kind]?.label ?? treaty.kind;
  const other = (treaty) => name(treaty.stateAId === stateId ? treaty.stateBId : treaty.stateAId);
  const cancelBy = canAct ? resolveTreatyCancelState(selected, access, stateId) : null;
  const columns = [
    { key: 'kind', label: 'Sporazum', rowHeader: true, render: title },
    { key: 'counterpart', label: 'Druga strana', render: other },
    { key: 'endTurn', label: 'Važi', render: (treaty) => treaty.noticeTurn != null ? 'Najavljen raskid' : treaty.endTurn == null ? 'Bez roka' : `do poteza ${treaty.endTurn}` }
  ];

  return (
    <div className="ks-split">
      <Registry title="Važeći sporazumi" columns={columns} rows={active} selectedKey={selected?.id}
        onSelect={(treaty) => setSelectedId(treaty.id)} isEmpty={!active.length} empty={{ title: 'Nema važećih sporazuma' }} />
      <Dossier title={selected ? title(selected) : null} subtitle={selected ? `${name(selected.stateAId)} i ${name(selected.stateBId)}` : null}
        actions={cancelBy != null ? <GameButton variant="danger" disabled={busy} onClick={() => onCancelAlliance(selected, cancelBy)}>Najavi raskid</GameButton> : null}>
        {selected ? (
          <div className="ks-kin-detail">
            <KomandaSymbol name={treatySymbol(selected.kind)} />
            <h3>{selected.noticeTurn == null ? 'Sporazum je na snazi' : 'Raskid je najavljen'}</h3>
            <p>{describeTreaty(selected, names)}</p>
            <p>Početak primjene · potez {selected.startTurn}</p>
          </div>
        ) : null}
      </Dossier>
    </div>
  );
}

export default RelationsTreatyDesk;
