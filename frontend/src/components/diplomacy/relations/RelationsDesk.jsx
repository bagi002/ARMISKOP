import { GameButton } from '../../ui';
import RelationsAttention from './RelationsAttention';
import RelationsBrief from './RelationsBrief';
import RelationsMore from './RelationsMore';
import RelationsPanel from './RelationsPanel';
import RelationsRegistry from './RelationsRegistry';

// Odnosi u Komandnom stolu (REQ-SW-1285): registar i dosije su prvi prikaz, a ostali su iza "Još" na istoj adresi
// (?panel=). "Gdje stojimo" i "Čeka tvoj odgovor" su u Pregovorima; ništa iz postojećeg prikaza nije izostavljeno.
function RelationsDesk({ simulationId, stateId, view, canAct, handlers, dissolution }) {
  const { record, names, context, attention, panel, update } = view;
  const [states, ...others] = view.tabs;
  const panels = [
    { ...states, label: 'Registar država' },
    { key: 'talks', label: 'Pregovori', badge: attention.total || null, hint: 'Šta čeka odgovor i gdje stojimo' },
    ...others,
    dissolution ? { key: 'dissolution', label: 'Raspuštanje KF' } : null
  ].filter(Boolean);
  const active = panels.find((entry) => entry.key === panel) ?? panels[0];
  const openPanel = (key) => update({ panel: key === 'states' ? null : key, from: null });
  const more = { panels, activePanel: active.key, onPanel: openPanel };

  if (active.key === 'states') {
    return (
      <div className="ks-relations-layout">
        <div className="ks-relations-dissolution">{dissolution}</div>
        <RelationsRegistry simulationId={simulationId} stateId={stateId} record={record} context={context} canAct={canAct} more={more}
          onAction={handlers.openForm} onCancelAlliance={handlers.cancelAlliance} />
      </div>
    );
  }
  return (
    <section className="ks-plate ks-sheet" aria-labelledby="ks-sheet-title">
      <header className="ks-registry-head">
        <h2 id="ks-sheet-title">{active.label}</h2>
        <RelationsMore {...more} />
        <GameButton size="small" onClick={() => openPanel('states')}>Nazad na registar</GameButton>
      </header>
      <div className="ks-scroll">
        {active.key === 'talks' ? (
          <div className="rel-overview">
            <RelationsAttention simulationId={simulationId} attention={attention} isOwn={canAct} context={context} />
            <RelationsBrief simulationId={simulationId} stateId={stateId} record={record} names={names}
              onSelectState={(id) => update({ panel: null, with: id, filter: null, q: null })}
              onOpenConfederation={() => openPanel('confederation')} />
          </div>
        ) : null}
        {active.key === 'dissolution' ? dissolution : null}
        <RelationsPanel panel={active.key} simulationId={simulationId} stateId={stateId} record={record} names={names}
          cityNames={context.cityNames} access={context.access} canAct={canAct} onChanged={handlers.reload} />
      </div>
    </section>
  );
}

export default RelationsDesk;
