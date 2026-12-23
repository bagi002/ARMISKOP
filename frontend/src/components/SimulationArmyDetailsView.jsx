import { useId, useMemo } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import ArmyProcurementPanel from './ArmyProcurementPanel';
import SimulationArmyModals from './SimulationArmyModals';
import ArmyBanner from './army/ArmyBanner';
import ArmyNoticeToast from './army/ArmyNoticeToast';
import ArmyOverviewView from './army/ArmyOverviewView';
import ArmyStructureView from './army/ArmyStructureView';
import ArmyViewNav from './army/ArmyViewNav';
import ArmyWeaponsView from './army/ArmyWeaponsView';
import ArmyContractsDesk from './army/contracts/ArmyContractsDesk';
import ArmyGeneralView from './army/general/ArmyGeneralView';
import { GameTabPanels } from './ui';
import useArmyCommandCenter from '../hooks/useArmyCommandCenter';
import useArmyMobilizeCityParam from '../hooks/useArmyMobilizeCityParam';
import useArmyContracts from '../hooks/useArmyContracts';
import { ARMY_ROOT_NODE_ID } from '../utils/armyCommandCenterUi';
import { resolveGroupConversionContext } from '../utils/armyGroupConversionUi';
import { ARMY_VIEWS, resolveArmyLayout, resolveArmyView } from '../utils/armyPageViewsUi';
import { buildIncomingByNode } from '../utils/armyPlannedWeaponsUi';
import { summarizeArmyContracts } from '../utils/armyProcurementUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { timelineFromSimulation } from '../utils/procurementUi';
import { armyMarketLink } from '../utils/marketArmyContext';

// Stranica vojske u varijanti Štab: zaglavlje sa putanjom, lepljiva navigacija i pod-kartice Pregled / Raspored /
// Naoruzanje / Nabavke / General. Pod-kartica, kategorija i izabrani cvor su u URL-u (?view=, ?cat=, ?node=), a ostali
// parametri (npr. ?from= povratak na mapu) ostaju (REQ-SW-271, REQ-SW-401, REQ-SW-482, REQ-SW-485, REQ-SW-957).
function SimulationArmyDetailsView(props) {
  const { army, simulation, simulationId, groupNameById, conversionGroup, isSaving, desk = false } = props;
  const [searchParams, setSearchParams] = useSearchParams();
  const { pathname, search } = useLocation();
  const isUnArmy = Number(simulation?.unOrganization?.armyStateId) === Number(army.stateId);
  const marketLink = desk && !isUnArmy ? armyMarketLink(simulationId, army, pathname + search) : null;
  const resolveOrderLink = marketLink ? (category) => armyMarketLink(simulationId, army, pathname + search, category) : null;
  const groupId = useId();
  const view = resolveArmyView(searchParams.get('view'));
  useArmyMobilizeCityParam({ army, searchParams, setSearchParams, onOpenCreateGroup: props.onOpenCreateGroup });
  const requestedCategory = searchParams.get('cat');

  // Jedna izmjena URL-a za pod-karticu, kategoriju i cvor, da se uzastopne izmjene ne pregaze.
  const openView = (key, extra = {}) => {
    const next = new URLSearchParams(searchParams);
    if (key === 'overview') next.delete('view'); else next.set('view', key);
    if ('cat' in extra) next.set('cat', extra.cat); else if (!desk && key !== 'weapons') next.delete('cat');
    if ('node' in extra) {
      if (extra.node === ARMY_ROOT_NODE_ID) next.delete('node'); else next.set('node', String(extra.node));
    }
    if (extra.layout) {
      if (extra.layout === 'tree') next.delete('layout'); else next.set('layout', extra.layout);
    }
    // Poredak spiska i oprema za obnovu važe samo za otvaranje na koje se odnose (REQ-SW-1431).
    if (extra.sort) next.set('sort', extra.sort); else next.delete('sort');
    if (extra.worn) next.set('worn', '1'); else if (key !== view || 'worn' in extra || 'cat' in extra) next.delete('worn');
    if (desk && extra.formation) next.set('formation', '1');
    else if (desk && (key !== view || 'node' in extra)) next.delete('formation');
    setSearchParams(next, { replace: true });
  };
  const commandCenter = useArmyCommandCenter(army, searchParams.get('node'), (nodeId) => openView(view, { node: nodeId }));
  const missingNode = Boolean(searchParams.get('node')) && commandCenter.selectedNodeId === ARMY_ROOT_NODE_ID;
  const armyContracts = useArmyContracts(simulationId, army.id, army);
  const incomingByNode = useMemo(
    () => buildIncomingByNode(armyContracts.contracts, army.groups, army.defaultGroupId, ARMY_ROOT_NODE_ID),
    [armyContracts.contracts, army.groups, army.defaultGroupId]
  );
  const conversionContext = useMemo(
    () => resolveGroupConversionContext(commandCenter.index, army.weaponStacks, conversionGroup),
    [army.weaponStacks, commandCenter.index, conversionGroup]
  );
  const contractSummary = summarizeArmyContracts(armyContracts.contracts, Number(timelineFromSimulation(simulation)?.turn ?? 0));
  const holdingCount = army.groups.filter((group) => group.type === 'holding').length;
  // Nabavka uvijek defaultuje raspored u Rezervu; odatle se dalje rasporedjuje (REQ-SW-205).
  const purchaseTargetGroupId = army.defaultGroupId;

  const nodeActions = {
    onCreateRootGroup: () => props.onOpenCreateGroup(null),
    onTransferFromReserve: props.onOpenTransfer,
    onEditGroup: props.onOpenEditGroup,
    onCreateChild: props.onOpenCreateGroup,
    onConvertGroup: props.onOpenConvertGroup,
    onDeleteGroup: props.onDeleteGroup,
    onDisbandUnit: props.onDisbandUnit,
    onGroupArmyTransfer: props.onOpenGroupArmyTransfer,
    onSetGroupFormation: props.onSetGroupFormation,
    onRefillNode: props.onRefillNode,
    onUpgradeNode: props.onUpgradeNode,
    onSetGroupPersonnel: props.onSetGroupPersonnel,
    onSetGroupElite: props.onSetGroupElite,
    onPullFromLessElite: props.onPullFromLessElite,
    onConsolidateWeapons: props.onConsolidateWeapons
  };
  const stackActions = {
    onTransfer: props.onOpenTransfer,
    onSendToReserve: props.onSendToReserve,
    onArmyTransfer: props.onOpenArmyTransfer,
    onModernize: props.onOpenModernize,
    onRetire: props.onOpenRetire
  };
  const badges = {
    weapons: { text: formatRoundedNumber(army.totalWeaponCount ?? 0), title: 'Komada naoružanja' },
    procurement: contractSummary.openCount > 0
      ? { text: String(contractSummary.openCount), title: 'Aktivni ugovori', alert: contractSummary.overdue > 0 ? 'Ima dospjelih neplaćenih rata' : '' }
      : null
  };

  const navigation = <ArmyViewNav inBar={desk} groupId={groupId} view={view} badges={badges} onChange={openView} />;

  return (
    <div className={desk ? 'ks-army-detail-page' : 'simulation-home-layout'}>
      <div className={desk ? 'ks-army-detail' : 'simulation-main-content armyv3-page'}>
        <ArmyBanner commandCenter={commandCenter} army={army} simulationId={simulationId} holdingCount={holdingCount} unitCount={army.groups.length - holdingCount} tabs={desk ? navigation : null}
          marketLink={marketLink} onOpenAddWeapon={props.onOpenAddWeapon} />
        {desk ? null : navigation}

        <GameTabPanels tabs={ARMY_VIEWS} groupId={groupId} activeKey={view} className={desk ? `ks-army-panel ks-army-panel-${view}` : undefined}>
          {view === 'overview' ? (
            <ArmyOverviewView desk={desk} army={army} simulation={simulation} commandCenter={commandCenter} armyContracts={armyContracts} incomingByNode={incomingByNode} onOpenView={openView} isSaving={isSaving} onModernize={stackActions.onModernize} onRetire={stackActions.onRetire}
              onRefillNode={props.onRefillNode} resolveOrderLink={resolveOrderLink} />
          ) : null}
          {view === 'structure' ? (
            <ArmyStructureView desk={desk} army={army} layout={resolveArmyLayout(searchParams.get('layout'))} initialSort={searchParams.get('sort')} onLayoutChange={(layout) => openView('structure', { layout })}
              onGroupBatch={props.onGroupBatch} onOpenProcurement={() => openView('procurement')} missingNode={missingNode} commandCenter={commandCenter} incomingByNode={incomingByNode} isSaving={isSaving} nodeActions={nodeActions}
              onMoveGroup={props.onMoveGroup} onOpenWeapons={(extra = {}) => openView('weapons', extra)} />
          ) : null}
          {view === 'weapons' ? (
            <ArmyWeaponsView desk={desk} army={army} simulation={simulation} armyContracts={armyContracts} onlyWorn={searchParams.get('worn') === '1'} onWornChange={(worn) => openView('weapons', { worn })} missingNode={missingNode} openFormation={desk && searchParams.get('formation') === '1'} commandCenter={commandCenter} incomingByNode={incomingByNode} groupNameById={groupNameById} requestedCategory={requestedCategory}
              reserveGroupId={army.defaultGroupId} isSaving={isSaving} onCategoryChange={(cat) => openView('weapons', { cat })}
              onCreateNode={props.onOpenCreateGroup} nodeActions={nodeActions} stackActions={stackActions} resolveOrderLink={resolveOrderLink} />
          ) : null}
          {view === 'procurement' ? (
            desk ? <ArmyContractsDesk simulationId={simulationId} simulation={simulation} army={army} armyContracts={armyContracts} groupNameById={groupNameById} />
              : <ArmyProcurementPanel simulationId={simulationId} simulation={simulation} army={army} armyContracts={armyContracts} groupNameById={groupNameById} groups={army.groups} />
          ) : null}
          {view === 'general' ? <ArmyGeneralView simulationId={simulationId} armyId={army.id} /> : null}
        </GameTabPanels>
      </div>

      <ArmyNoticeToast notice={props.notice} onDismiss={props.onDismissNotice} />
      <SimulationArmyModals {...props} conversionContext={conversionContext} purchaseTargetGroupId={purchaseTargetGroupId} />
    </div>
  );
}

export default SimulationArmyDetailsView;
