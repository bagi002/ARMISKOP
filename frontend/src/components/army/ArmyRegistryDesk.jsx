import { useEffect, useRef } from 'react';
import { restoreRegistryRow } from '../../utils/restoreRegistryRow';
import { useSearchParams } from 'react-router-dom';
import { buildArmyFilterTabs, resolveArmyListHeading } from '../../utils/armyScreenUi';
import { describeArmyRegisterStatus, resolveArmyRegisterSort, searchArmyRows, sortArmyRows } from '../../utils/armyRegistryDeskUi';
import { selectedDirectoryEntry } from '../../utils/worldDirectoryUi';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { nextSortState } from '../../utils/uiKit';
import SimulationArmiesTable from '../SimulationArmiesTable';
import { ModuleBar } from '../komanda';
import { GameButton, ScopeSwitch } from '../ui';

function RegisterSelection({ army, allowed, onOpen, emptyMessage, query }) {
  if (!army) {
    return <p className="ks-tone-quiet">{query ? 'Nijedna vojska ne odgovara pretrazi.' : emptyMessage || 'Izaberi vojsku iz registra.'}</p>;
  }
  return (
    <>
      <h4>{army.name}</h4>
      <p>{army.stateName} · {army.armyStatus}</p>
      <dl>
        <div><dt>Borbeni poeni</dt><dd>{formatRoundedNumber(army.points)}</dd></div>
        <div><dt>Aktivni vojnici</dt><dd>{formatRoundedNumber(army.activeSoldiers)}</dd></div>
        <div><dt>Rezervni sastav</dt><dd>{formatRoundedNumber(army.formationSoldiers)}</dd></div>
      </dl>
      {allowed ? <GameButton size="small" variant="primary" onClick={() => onOpen(army)}>Otvori vojsku</GameButton>
        : <p className="ks-tone-quiet">Samo pregled. Detalj vojske otvara njen vlasnik.</p>}
    </>
  );
}

function ArmyRegistryDesk({ simulation, armies, visibleArmies, summary, mineOnly, usesSeats, ownsState, setMineFilter, createAction, onArmyOpen, empty }) {
  const [params, setParams] = useSearchParams();
  const registry = useRef(null);
  const query = params.get('q') ?? '';
  const selectedId = Number(params.get('army'));
  const sort = resolveArmyRegisterSort(params);
  const states = new Map(simulation.states.map((state) => [Number(state.id), state]));
  const rows = sortArmyRows(
    searchArmyRows(visibleArmies, query).map((army) => ({ ...army, armyStatus: describeArmyRegisterStatus(army, states.get(Number(army.stateId))) })),
    sort
  );
  const selected = selectedDirectoryEntry(rows, params.get('army'));
  const [mine, all] = buildArmyFilterTabs(armies, ownsState);
  const title = resolveArmyListHeading({ mineOnly, usesSeats }).title;
  const update = (updates) => setParams((current) => {
    const next = new URLSearchParams(current);
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    return next;
  }, { replace: true });

  useEffect(() => {
    if (!selectedId) return;
    const row = registry.current?.querySelector(`[data-army-row="${selectedId}"]`);
    restoreRegistryRow(row);
  }, [selectedId]);

  return (
    <div className="ks-army-registry-page" data-tour="page-armies">
      <ModuleBar title={title} note={`${summary.count} vojski · ${formatRoundedNumber(summary.points)} BP · ${formatRoundedNumber(summary.soldiers)} aktivnih · ${formatRoundedNumber(summary.reserve)} u rezervi`}>
        {usesSeats ? <ScopeSwitch label="Opseg vojski" mineOnly={mineOnly} onChange={setMineFilter} mineCount={mine.badge} allCount={all.badge} mineLabel={mine.label} allLabel={all.label} /> : null}
        {createAction}
      </ModuleBar>
      <div className="ks-army-registry-work">
        <section className="ks-plate ks-army-register" ref={registry} aria-label="Registar vojski">
          <label className="ks-army-register-search">Pronađi vojsku
            <input type="search" value={query} placeholder="Naziv vojske ili države" onChange={(event) => update({ q: event.target.value })} />
          </label>
          <div className="ks-scroll ks-army-register-scroll">
            <SimulationArmiesTable armies={rows} canOpen={(army) => ownsState(army.stateId)} onArmyOpen={onArmyOpen}
              selection={{ id: selected?.id, onChange: (id) => update({ army: id }) }} showStatus
              sort={sort} onSortChange={(key) => {
                const next = nextSortState(sort, key);
                update({ sort: next.key, dir: next.direction });
              }}
              emptyTitle={query ? 'Nema rezultata' : empty.title} emptyMessage={query ? 'Nijedna vojska ne odgovara pretrazi.' : empty.message}
              emptyAction={query ? <GameButton size="small" onClick={() => update({ q: null })}>Očisti pretragu</GameButton> : createAction} />
          </div>
        </section>
        <aside className="ks-plate ks-scroll ks-army-register-selection" aria-label="Izabrana vojska">
          <h3>Izabrana vojska</h3>
          <RegisterSelection army={selected} allowed={Boolean(selected && ownsState(selected.stateId))} onOpen={onArmyOpen} emptyMessage={empty.message} query={query} />
        </aside>
      </div>
    </div>
  );
}

export default ArmyRegistryDesk;
