import { formatTerritory } from '../utils/simulationWarsUi';
import { setZoneShare } from '../utils/peaceTerritoryUi';
import PeaceCityChanges from './PeaceCityChanges';
import PeaceTerritoryMapEditor from './PeaceTerritoryMapEditor';
import PeaceZoneList from './PeaceZoneList';
import PeaceTerritoryMap from './map/PeaceTerritoryMap';

const principleOptions = [
  {
    key: 'exchange',
    title: 'Razgraničenje razmjenom',
    detail: 'Obje strane vraćaju isti broj km² okupirane zemlje (npr. Carstvo vraća Lakoniji koliko Konkordija vraća Carstvu); strana sa većim zauzećem zadržava razliku.'
  },
  {
    key: 'uti_possidetis',
    title: 'Zadržavanje osvojenog',
    detail: 'Uti possidetis: svaka strana zadržava teritoriju koju drži i ona postaje zvanična.'
  },
  {
    key: 'status_quo_ante',
    title: 'Povratak okupiranog',
    detail: 'Status quo ante: okupirane zone se vraćaju zvaničnoj državi zajedno sa km² i gradovima.'
  },
  {
    key: 'manual',
    title: 'Ručno razgraničenje',
    detail: 'Sve sporne zone kreću šrafirane; rasporedi ih klizačem ili četkom na mapi. Potpis je moguć kad ništa nije šrafirano.'
  }
];

function ExchangeSummary({ exchange }) {
  if (!exchange) return null;
  const { sideNames } = exchange;
  return (
    <p className="so-note">
      {sideNames.A} drži {formatTerritory(exchange.heldA)} zemlje protivnika, {sideNames.B} drži {formatTerritory(exchange.heldB)}.
      {' '}Razmjenjuje se po {formatTerritory(exchange.exchanged)}; ostaje {sideNames.A} {formatTerritory(exchange.keptA)}, {sideNames.B} {formatTerritory(exchange.keptB)}.
    </p>
  );
}

function AutomaticReturns({ projection, nameOf, cellKm2 }) {
  const rows = new Map();
  const add = (holder, official, cells) => {
    if (!cells) return;
    const key = `${holder}>${official}`;
    rows.set(key, { holder, official, cells: (rows.get(key)?.cells ?? 0) + cells });
  };
  projection.battleGains.forEach((gain) => gain.allyReturns.forEach((entry) => add(gain.gainer, entry.stateId, 1)));
  projection.allyReturns.forEach((zone) => add(zone.holderStateId, zone.officialStateId, zone.returnLocals.length));
  const fronts = projection.battleGains.filter((gain) => gain.locals.length > 0);
  if (rows.size === 0 && fronts.length === 0) return null;
  return (
    <ul className="peace-zone-history">
      {fronts.map((gain) => (
        <li key={`front-${gain.battleId}`} className="peace-zone-item front">
          Bitka {gain.name}: {nameOf(gain.gainer)} dobija {formatTerritory(gain.km2)} od {nameOf(gain.loser)} na trenutnoj liniji fronta.
        </li>
      ))}
      {[...rows.values()].map((row) => (
        <li key={`${row.holder}>${row.official}`} className="peace-zone-item ally">
          {nameOf(row.holder)} automatski vraća savezniku {nameOf(row.official)} {formatTerritory(row.cells * cellKm2)}.
        </li>
      ))}
    </ul>
  );
}

function PeaceTerritoryStep({ form, nameOf, isBusy }) {
  const { consequences, draft, updateDraft, projection, map, occupationDecisions, setOccupationDecisions, exchange } = form;
  const cellKm2 = map.context?.map.cellKm2 ?? 0;

  if (consequences.isCeasefire) {
    return (
      <section className="peace-step-body">
        <p className="so-note">
          Prekid vatre ne mijenja granice: okupirane zone ostaju šrafirane kao linija razgraničenja, a frontovi aktivnih
          bitaka se zamrzavaju do isteka prekida.
        </p>
        {map.status === 'ready' ? <PeaceTerritoryMap record={map.record} overlay={{}} /> : null}
      </section>
    );
  }

  const changeShare = (zone, share) => setOccupationDecisions(setZoneShare(occupationDecisions, zone, share));

  return (
    <section className="peace-step-body">
      {form.crisis ? <p className="so-note">Okupirane zone se vraćaju zvaničnim vlasnicima.</p> : (
      <div className="peace-scope-options" role="radiogroup" aria-label="Teritorijalni princip">
        {principleOptions.map((option) => (
          <button key={option.key} type="button" role="radio" aria-checked={draft.territorialPrinciple === option.key}
            className={`peace-scope-option ${draft.territorialPrinciple === option.key ? 'active' : ''}`}
            onClick={() => {
              updateDraft('territorialPrinciple', option.key);
              setOccupationDecisions([]);
            }}
            disabled={isBusy}>
            <strong>{option.title}</strong>
            <span>{option.detail}</span>
          </button>
        ))}
      </div>
      )}
      {!form.crisis && draft.territorialPrinciple === 'exchange' ? <ExchangeSummary exchange={exchange} /> : null}

      <h5 className="peace-step-subtitle">Automatski: bitke koje se zatvaraju i povratak saveznicima</h5>
      <AutomaticReturns projection={projection} nameOf={nameOf} cellKm2={cellKm2} />
      <h5 className="peace-step-subtitle">Okupacione zone (linija razgraničenja ide od granice zvanične države)</h5>
      <PeaceZoneList zones={projection.results} nameOf={nameOf} cellKm2={cellKm2} onShareChange={changeShare} isBusy={isBusy || Boolean(form.crisis)} />
      {form.unassignedCells > 0 ? (
        <p className="so-note is-error" role="alert">
          Neraspoređeno: {formatTerritory(form.unassignedCells * cellKm2)}. Šrafirane ćelije rasporedi prije potpisivanja.
        </p>
      ) : null}
      {map.status === 'ready' ? (
        <>
          {form.crisis ? <PeaceTerritoryMap record={map.record} overlay={{}} /> : <PeaceTerritoryMapEditor form={form} isBusy={isBusy} />}
          <h5 className="peace-step-subtitle">Gradovi koji mijenjaju državu</h5>
          <PeaceCityChanges map={map} finalHolders={form.territoryMap.holders} nameOf={nameOf} />
        </>
      ) : null}
      {map.status === 'none' ? <p className="ui-muted">Simulacija nema mapu; mijenja se samo zvanični status km².</p> : null}
    </section>
  );
}

export default PeaceTerritoryStep;
