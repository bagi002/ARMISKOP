import { resolveUnitTypeLabel } from '../../../../shared/weapons/unitFormationPolicy.js';
import { describeHiddenUnits } from '../../utils/mapBranchFilterUi';
import { describeSymbol } from '../../utils/unitSymbolUi';
import { describeUnitOrder } from '../../utils/mapUnitOrdersUi';
import { describeResponsibilityZone } from '../../utils/mapResponsibilityZoneUi';
import UnitSymbol from '../units/UnitSymbol';
import MapDetailLink from './MapDetailLink';
import MapDetailPanel from './MapDetailPanel';
import MapUnitDeployment from './MapUnitDeployment';
import MapUnitOrderButtons from './MapUnitOrderButtons';
import MapUnitOrganization from './MapUnitOrganization';

// Raspored vojske sa izabranim cvorom (REQ-SW-493); tudja vojska se ne otvara, ni za jedinicu kod saveznika (REQ-SW-937).
function resolveStructurePath(simulationId, node, commandable) {
  if (!simulationId || !node.armyId || node.deployment || !commandable.some((entry) => entry.id === node.id)) return null;
  return `/simulations/${simulationId}/armies/${node.armyId}?view=structure&node=${node.id}`;
}

// Sastav se mijenja samo unutar jedne svoje vojske; jedinica kod saveznika i vid vojske se ne premještaju (REQ-SW-1363).
function resolveOrganizationArmy(simulationId, selectedNodes, commandable) {
  const armyIds = new Set(selectedNodes.map((node) => node.armyId));
  const isOwn = commandable.length === selectedNodes.length && selectedNodes.every((node) => node.armyId && !node.deployment);
  return simulationId && isOwn && armyIds.size === 1 ? selectedNodes[0].armyId : null;
}

// Panel izabrane jedinice ili formacije na mapi (REQ-SW-351): oznaka, naziv, tip, ljudi, popunjenost,
// naredjenje sa brojem poteza do cilja i dugmad naredjenja.
function MapUnitPanel({ units, zone = null, simulationId = null, onClose, resolveReturnTo, onStartOrder, onCancelPending }) {
  const { selectedNodes, commandable } = units;
  if (!selectedNodes.length) return null;
  const node = selectedNodes[0];
  const isGroup = selectedNodes.length > 1;
  const structurePath = isGroup ? null : resolveStructurePath(simulationId, node, commandable);
  const airborneOnly = Boolean(units.isAirOnly);
  const isMixed = !airborneOnly && Boolean(units.hasAir);
  const canCommand = commandable.length > 0;
  const organizationArmyId = resolveOrganizationArmy(simulationId, selectedNodes, commandable);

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
          <div><dt>Naređenje</dt><dd>{node.type === 'unit' ? describeUnitOrder(node) : 'Formacija'}</dd></div>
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
      {canCommand && units.hiddenCount ? <p className="form-message warning" role="status">{describeHiddenUnits(units.hiddenCount)}</p> : null}
      {canCommand ? (
        <MapUnitOrderButtons units={units} onStartOrder={onStartOrder} onCancelPending={onCancelPending} />
      ) : commandable.length === 0 && !node.deployment ? <p className="muted-text">Tuđa jedinica: naređenja daje njen vlasnik.</p> : null}
      {organizationArmyId ? <MapUnitOrganization key={`sastav-${organizationArmyId}`} simulationId={simulationId} armyId={organizationArmyId} units={units} /> : null}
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
