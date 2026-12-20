import { ORDER_LABELS } from '../../../../shared/movement/index.js';
import { resolveUnitTypeLabel } from '../../../../shared/weapons/unitFormationPolicy.js';
import { describeSymbol } from '../../utils/unitSymbolUi';
import { describeResponsibilityZone } from '../../utils/mapResponsibilityZoneUi';
import UnitSymbol from '../units/UnitSymbol';
import MapDetailLink from './MapDetailLink';
import MapDetailPanel from './MapDetailPanel';
import MapUnitDeployment from './MapUnitDeployment';

// Panel izabrane jedinice ili formacije na mapi (REQ-SW-351): oznaka, naziv, tip, ljudi, popunjenost,
// naredjenje sa brojem poteza do cilja i dugmad naredjenja.
const GROUND_ORDERS = ['move', 'attack', 'hold', 'join_battle', 'retreat', 'garrison', 'patrol'];
// Avijacija (REQ-SW-357): premjestanje u bazu i ukljucenje u bitku u dometu baze.
const AIR_ORDERS = ['rebase', 'join_battle'];

// Natpisi ekrana; ORDER_LABELS dijele i server i sacuvani tekstovi, pa ostaju kakvi jesu.
const SCREEN_LABELS = Object.freeze({ ...ORDER_LABELS, hold: 'Drži poziciju', join_battle: 'Pridruži se bici', retreat: 'Povlačenje' });

// Opis naredjenja na prelazu misem preko dugmeta.
const ORDER_HINTS = Object.freeze({
  move: 'Kreni: klikni ćeliju na mapi. Jedinica ide najkraćim putem po dozvoljenoj teritoriji, a kad stigne drži poziciju. Formacija šalje sve aktivne jedinice na istu ćeliju, a rezervni sastav u svoj grad najbliži cilju.',
  attack: 'Napadni: klikni neprijateljsku jedinicu (jedinica je prati), grad ili ćeliju. Na oko 30 km od neprijatelja nastaje bitka.',
  hold: 'Drži poziciju: jedinica odmah staje i ostaje gdje jeste. Cilj se ne bira.',
  join_battle: 'Pridruži se bici: klikni ikonu bitke. Jedinica ide do bitke; u krugu bitke ulazi automatski.',
  retreat: 'Povlačenje: klikni ćeliju. Jedinica u bici je odmah napušta i ide do te tačke; u povlačenju ne zauzima teritoriju.',
  garrison: 'Garnizon: klikni svoj grad. Jedinica ide u grad i ostaje u njemu; u bici u gradu ima veću odbranu.',
  patrol: 'Patrola: klikni prvu, pa drugu tačku. Jedinica ide naizmjenično između njih (P1 i P2 na mapi).',
  rebase: 'Premjesti u bazu: klikni svoj grad ili vazduhoplovnu bazu. Avijacija se premješta na kraju poteza.'
});

const AIR_ORDER_HINTS = Object.freeze({
  join_battle: 'Uključi u bitku: klikni bitku u dometu baze (plavi krug). Ulazi odmah; inače automatski u potezu ako je bitka u dometu.'
});

const AIR_ORDER_LABELS = Object.freeze({ join_battle: 'Uključi u bitku' });

// Mjesovita formacija (REQ-SW-1001): kopnena naredjenja vaze za kopnene jedinice, a rebaziranje za njenu avijaciju.
const MIXED_REBASE_LABEL = 'Rebaziraj avijaciju';
const MIXED_REBASE_HINT = 'Rebaziraj avijaciju: klikni svoj grad ili vazduhoplovnu bazu. Avijacija formacije se premješta na kraju poteza; kopnene jedinice ostaju na svom naređenju.';

function resolveOrderTypes({ reserveOnly, airborneOnly, hasAir }) {
  if (reserveOnly) return [airborneOnly ? 'rebase' : 'garrison'];
  if (airborneOnly) return AIR_ORDERS;
  return hasAir ? [...GROUND_ORDERS, 'rebase'] : GROUND_ORDERS;
}

// Rezervni sastav (REQ-SW-501): samo premjestanje u svoj grad, duplo sporije; na mapi ostaje u polazištu do dolaska.
const RESERVE_ORDER_LABEL = 'Premjesti u grad';
const RESERVE_ORDER_HINT = 'Premjesti u grad: klikni svoj grad ili mjesto blizu njega (ide u najbliži svoj grad). Rezervni sastav ide duplo sporije; dok putuje prikazuje se u gradu/ćeliji polaska, a na cilju kad stigne.';

function describeOrder(node) {
  const { order } = node;
  if (!order) return 'Bez naređenja';
  const label = SCREEN_LABELS[order.type] ?? order.type;
  const steps = Math.max(0, (order.path?.length ?? 1) - 1);
  if (!steps || !node.speed) return label;
  return `${label} · cilj za ~${Math.ceil((steps - (node.progress ?? 0)) / node.speed)} pot.`;
}

// Raspored vojske sa izabranim cvorom (REQ-SW-493); tudja vojska se ne otvara, ni za jedinicu kod saveznika (REQ-SW-937).
function resolveStructurePath(simulationId, node, commandable) {
  if (!simulationId || !node.armyId || node.deployment || !commandable.some((entry) => entry.id === node.id)) return null;
  return `/simulations/${simulationId}/armies/${node.armyId}?view=structure&node=${node.id}`;
}

function MapUnitPanel({ units, zone = null, simulationId = null, onClose, resolveReturnTo, onStartOrder, onCancelPending }) {
  const { selectedNodes, commandable, pending } = units;
  if (!selectedNodes.length) return null;
  const node = selectedNodes[0];
  const isGroup = selectedNodes.length > 1;
  const structurePath = isGroup ? null : resolveStructurePath(simulationId, node, commandable);
  const airborneOnly = Boolean(units.isAirOnly);
  const isMixed = !airborneOnly && Boolean(units.hasAir);
  const reserveOnly = units.isReserveOnly;
  const orders = resolveOrderTypes({ reserveOnly, airborneOnly, hasAir: isMixed });
  const mixedRebase = (type) => isMixed && type === 'rebase';
  const hintOf = (type) => (reserveOnly && RESERVE_ORDER_HINT) || (mixedRebase(type) && MIXED_REBASE_HINT)
    || (airborneOnly && AIR_ORDER_HINTS[type]) || ORDER_HINTS[type];
  const labelOf = (type) => (reserveOnly && RESERVE_ORDER_LABEL) || (mixedRebase(type) && MIXED_REBASE_LABEL)
    || (airborneOnly && AIR_ORDER_LABELS[type]) || SCREEN_LABELS[type];
  const canCommand = commandable.length > 0;

  return (
    <MapDetailPanel
      military className="map-unit-panel" label="Izabrana jedinica" eyebrow={node.armyName}
      title={isGroup ? `${selectedNodes.length} izabrane grupe` : node.name}
      mark={<UnitSymbol spec={node.symbolSpec} size="lg" title={describeSymbol(node.symbolSpec)} />} onClose={onClose}
    >
      {isGroup ? null : (
        <dl className="map-float-facts">
          <div><dt>Tip</dt><dd>{resolveUnitTypeLabel(node.unitType) ?? 'Bez tipa'}{node.isGuerrilla ? ' · Gerila' : ''}</dd></div>
          <div><dt>Vojnika</dt><dd>{node.soldiers.toLocaleString('sr-RS')} / {node.personnel.toLocaleString('sr-RS')} ljudi</dd></div>
          <div><dt>Popunjenost</dt><dd>{node.fill === null ? '-' : `${Math.round(node.fill * 100)}%`}</dd></div>
          <div><dt>Naređenje</dt><dd>{node.type === 'unit' ? describeOrder(node) : 'Formacija'}</dd></div>
        </dl>
      )}
      {zone ? <p className="muted-text map-unit-zone" role="status">{describeResponsibilityZone(zone)}</p> : null}
      {structurePath ? (
        <MapDetailLink className="map-unit-structure-link" to={structurePath} resolveReturnTo={resolveReturnTo} title="Otvori ovu jedinicu na stranici vojske, kartica Raspored">
          Otvori u rasporedu vojske
        </MapDetailLink>
      ) : null}
      {node.zone === 'formation' ? (
        <p className="muted-text">
          {node.order?.formationMarch
            ? 'Rezervni sastav: ide ka najbližem gradu svoje države i tamo ostaje; dok putuje vidi se u polazištu, može se preusmjeriti u drugi svoj grad.'
            : 'Rezervni sastav: može se samo premjestiti u svoj grad, duplo sporije; dok putuje prikazuje se u gradu polaska.'}
        </p>
      ) : null}
      {node.order?.issuedBy === 'general' ? (
        <p className="muted-text"><span className="map-unit-general-badge">Naređenje generala (AI)</span> Ručno naređenje ga zamjenjuje i general ga ne dira.</p>
      ) : null}
      {node.order?.forced ? <p className="form-message warning">Prinudno povlačenje poslije poraza: naređenje se ne može mijenjati dok jedinica ne stigne.</p> : null}
      {airborneOnly ? <p className="muted-text">Avijacija ne ulazi sama u bitke; domet baze je označen plavim krugom.</p> : null}
      {canCommand ? (
        <div className="map-unit-orders">
          {orders.map((type) => (
            <button key={type} type="button" className={pending?.type === type ? 'active' : ''}
              aria-pressed={pending?.type === type} disabled={units.isBusy} onClick={(event) => { onStartOrder?.(event.currentTarget); units.startOrder(type); }} title={hintOf(type)}>
              {labelOf(type)}
            </button>
          ))}
          {reserveOnly ? null : (
            <button type="button" disabled={units.isBusy} onClick={units.cancelOrders}
              title="Otkaži naređenje: jedinica staje i ostaje bez naređenja.">Otkaži naređenje</button>
          )}
          {pending ? <button type="button" onClick={onCancelPending ?? units.cancelPending} title="Prekini izbor cilja; naređenje se ne daje.">Odustani od cilja</button> : null}
        </div>
      ) : commandable.length === 0 && !node.deployment ? <p className="muted-text">Tuđa jedinica: naređenja daje njen vlasnik.</p> : null}
      {isGroup || !simulationId ? null : (
        <MapUnitDeployment key={`${node.id}-${node.deployment?.id ?? 0}`} simulationId={simulationId} node={node} canCommand={canCommand}
          isBusy={units.isBusy} onRun={units.runTask} />
      )}
      {units.notice ? <p className="form-message warning" role="status">{units.notice}</p> : null}
      {units.message ? <p className="form-message error">{units.message}</p> : null}
      <p className="muted-text map-unit-help">
        {airborneOnly
          ? 'Desni klik na svoj grad ili bazu: "Rebaziraj ovdje"; na bitku: "Uključi u bitku".'
          : isMixed
            ? 'Desni klik: "Kreni ovdje" ili "Napadni" za kopnene jedinice; na svom gradu ili bazi "Rebaziraj avijaciju ovdje".'
            : 'Shift + prevlačenje bira više jedinica; desni klik: "Kreni ovdje" ili "Napadni".'}
      </p>
    </MapDetailPanel>
  );
}

export default MapUnitPanel;
