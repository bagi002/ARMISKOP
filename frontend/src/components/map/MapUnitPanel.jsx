import { Link } from 'react-router-dom';
import { ORDER_LABELS } from '../../../../shared/movement/index.js';
import { resolveUnitTypeLabel } from '../../../../shared/weapons/unitFormationPolicy.js';
import { describeSymbol } from '../../utils/unitSymbolUi';
import UnitSymbol from '../units/UnitSymbol';
import { GameButton } from '../ui';
import MapUnitDeployment from './MapUnitDeployment';

// Panel izabrane jedinice ili formacije na mapi (REQ-SW-351): oznaka, naziv, tip, ljudi, popunjenost,
// naredjenje sa brojem poteza do cilja i dugmad naredjenja.
const GROUND_ORDERS = ['move', 'attack', 'hold', 'join_battle', 'retreat', 'garrison', 'patrol'];
// Avijacija (REQ-SW-357): premjestanje u bazu i ukljucenje u bitku u dometu baze.
const AIR_ORDERS = ['rebase', 'join_battle'];

// Opis naredjenja na prelazu misem preko dugmeta.
const ORDER_HINTS = Object.freeze({
  move: 'Kreni: klikni celiju na mapi. Jedinica ide najkracim putem po dozvoljenoj teritoriji, a kad stigne drzi poziciju. Formacija salje sve aktivne jedinice na istu celiju, a rezervni sastav u svoj grad najblizi cilju.',
  attack: 'Napadni: klikni neprijateljsku jedinicu (jedinica je prati), grad ili celiju. Na oko 30 km od neprijatelja nastaje bitka.',
  hold: 'Drzi poziciju: jedinica odmah staje i ostaje gdje jeste. Cilj se ne bira.',
  join_battle: 'Pridruzi se bici: klikni ikonu bitke. Jedinica ide do bitke; u krugu bitke ulazi automatski.',
  retreat: 'Povlacenje: klikni celiju. Jedinica u bici je odmah napusta i ide do te tacke; u povlacenju ne zauzima teritoriju.',
  garrison: 'Garnizon: klikni svoj grad. Jedinica ide u grad i ostaje u njemu; u bici u gradu ima vecu odbranu.',
  patrol: 'Patrola: klikni prvu, pa drugu tacku. Jedinica ide naizmjenicno izmedju njih (P1 i P2 na mapi).',
  rebase: 'Premjesti u bazu: klikni svoj grad ili vazduhoplovnu bazu. Avijacija se premjesta na kraju poteza.'
});

const AIR_ORDER_HINTS = Object.freeze({
  join_battle: 'Ukljuci u bitku: klikni bitku u dometu baze (plavi krug). Ulazi odmah; inace automatski u potezu ako je bitka u dometu.'
});

const AIR_ORDER_LABELS = Object.freeze({ join_battle: 'Ukljuci u bitku' });

// Rezervni sastav (REQ-SW-501): samo premjestanje u svoj grad, duplo sporije; na mapi ostaje u polazistu do dolaska.
const RESERVE_ORDER_LABEL = 'Premjesti u grad';
const RESERVE_ORDER_HINT = 'Premjesti u grad: klikni svoj grad ili mjesto blizu njega (ide u najblizi svoj grad). Rezervni sastav ide duplo sporije; dok putuje prikazuje se u gradu/celiji polaska, a na cilju kad stigne.';

function describeOrder(node) {
  const { order } = node;
  if (!order) return 'Bez naredjenja';
  const label = ORDER_LABELS[order.type] ?? order.type;
  const steps = Math.max(0, (order.path?.length ?? 1) - 1);
  if (!steps || !node.speed) return label;
  return `${label} · cilj za ~${Math.ceil((steps - (node.progress ?? 0)) / node.speed)} pot.`;
}

// Raspored vojske sa izabranim cvorom (REQ-SW-493); tudja vojska se ne otvara, ni za jedinicu kod saveznika (REQ-SW-937).
function resolveStructurePath(simulationId, node, commandable) {
  if (!simulationId || !node.armyId || node.deployment || !commandable.some((entry) => entry.id === node.id)) return null;
  return `/simulations/${simulationId}/armies/${node.armyId}?view=structure&node=${node.id}`;
}

function MapUnitPanel({ units, simulationId = null, onClose }) {
  const { selectedNodes, commandable, pending } = units;
  if (!selectedNodes.length) return null;
  const node = selectedNodes[0];
  const isGroup = selectedNodes.length > 1;
  const structurePath = isGroup ? null : resolveStructurePath(simulationId, node, commandable);
  const airborneOnly = commandable.length > 0 && commandable.every((entry) => entry.isBaseBound);
  const reserveOnly = units.isReserveOnly;
  const orders = reserveOnly ? [airborneOnly ? 'rebase' : 'garrison'] : airborneOnly ? AIR_ORDERS : GROUND_ORDERS;
  const hintOf = (type) => (reserveOnly && RESERVE_ORDER_HINT) || (airborneOnly && AIR_ORDER_HINTS[type]) || ORDER_HINTS[type];
  const labelOf = (type) => (reserveOnly && RESERVE_ORDER_LABEL) || (airborneOnly && AIR_ORDER_LABELS[type]) || ORDER_LABELS[type];
  const canCommand = commandable.length > 0;

  return (
    <aside className="map-unit-panel map-float-panel ui-panel is-chamfered" aria-label="Izabrana jedinica">
      <header>
        <UnitSymbol spec={node.symbolSpec} size="lg" title={describeSymbol(node.symbolSpec)} />
        <div>
          <strong>{isGroup ? `${selectedNodes.length} izabrane grupe` : node.name}</strong>
          <span className="muted-text">{node.armyName}</span>
        </div>
        <GameButton variant="ghost" onClick={onClose} aria-label="Zatvori">✕</GameButton>
      </header>
      {isGroup ? null : (
        <dl className="map-unit-stats">
          <div><dt>Tip</dt><dd>{resolveUnitTypeLabel(node.unitType) ?? 'Bez tipa'}{node.isGuerrilla ? ' · Gerila' : ''}</dd></div>
          <div><dt>Vojnika</dt><dd>{node.soldiers.toLocaleString('sr-RS')} / {node.personnel.toLocaleString('sr-RS')} ljudi</dd></div>
          <div><dt>Popunjenost</dt><dd>{node.fill === null ? '-' : `${Math.round(node.fill * 100)}%`}</dd></div>
          <div><dt>Naredjenje</dt><dd>{node.type === 'unit' ? describeOrder(node) : 'Formacija'}</dd></div>
        </dl>
      )}
      {structurePath ? (
        <GameButton className="map-unit-structure-link" to={structurePath} title="Otvori ovu jedinicu na stranici vojske, kartica Raspored">
          Otvori u rasporedu vojske
        </GameButton>
      ) : null}
      {node.zone === 'formation' ? (
        <p className="muted-text">
          {node.order?.formationMarch
            ? 'Rezervni sastav: ide ka najblizem gradu svoje drzave i tamo ostaje; dok putuje vidi se u polazistu, moze se preusmjeriti u drugi svoj grad.'
            : 'Rezervni sastav: moze se samo premjestiti u svoj grad, duplo sporije; dok putuje prikazuje se u gradu polaska.'}
        </p>
      ) : null}
      {node.order?.issuedBy === 'general' ? (
        <p className="muted-text"><span className="map-unit-general-badge">Naredjenje generala (AI)</span> Rucno naredjenje ga zamjenjuje i general ga ne dira.</p>
      ) : null}
      {node.order?.forced ? <p className="form-message warning">Prinudno povlacenje posle poraza: naredjenje se ne moze mijenjati dok jedinica ne stigne.</p> : null}
      {airborneOnly ? <p className="muted-text">Avijacija ne ulazi sama u bitke; domet baze je oznacen plavim krugom.</p> : null}
      {canCommand ? (
        <div className="map-unit-orders">
          {orders.map((type) => (
            <button key={type} type="button" className={pending?.type === type ? 'active' : ''}
              disabled={units.isBusy} onClick={() => units.startOrder(type)} title={hintOf(type)}>
              {labelOf(type)}
            </button>
          ))}
          {reserveOnly ? null : (
            <button type="button" disabled={units.isBusy} onClick={units.cancelOrders}
              title="Otkazi naredjenje: jedinica staje i ostaje bez naredjenja.">Otkazi naredjenje</button>
          )}
          {pending ? <button type="button" onClick={units.cancelPending} title="Prekini izbor cilja; naredjenje se ne daje.">Odustani od cilja</button> : null}
        </div>
      ) : commandable.length === 0 && !node.deployment ? <p className="muted-text">Tudja jedinica: naredjenja daje njen vlasnik.</p> : null}
      {isGroup || !simulationId ? null : (
        <MapUnitDeployment key={`${node.id}-${node.deployment?.id ?? 0}`} simulationId={simulationId} node={node} canCommand={canCommand}
          isBusy={units.isBusy} onRun={units.runTask} />
      )}
      {units.notice ? <p className="form-message warning" role="status">{units.notice}</p> : null}
      {units.message ? <p className="form-message error">{units.message}</p> : null}
      <p className="muted-text map-unit-help">
        {airborneOnly
          ? 'Desni klik na svoj grad ili bazu: "Rebaziraj ovdje"; na bitku: "Ukljuci u bitku".'
          : 'Shift + prevlacenje bira vise jedinica; desni klik: "Kreni ovdje" ili "Napadni".'}
      </p>
    </aside>
  );
}

export default MapUnitPanel;
