import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import ArmyCommandBar from './ArmyCommandBar';
import ArmyProcurementPanel from './ArmyProcurementPanel';
import SimulationArmyModals from './SimulationArmyModals';
import SimulationSidebar from './SimulationSidebar';
import ArmyOverviewView from './army/ArmyOverviewView';
import ArmyStructureView from './army/ArmyStructureView';
import ArmyViewNav from './army/ArmyViewNav';
import ArmyWeaponsView from './army/ArmyWeaponsView';
import ArmyGeneralView from './army/general/ArmyGeneralView';
import useArmyCommandCenter from '../hooks/useArmyCommandCenter';
import useArmyContracts from '../hooks/useArmyContracts';
import { ARMY_ROOT_NODE_ID } from '../utils/armyCommandCenterUi';
import { resolveGroupConversionContext } from '../utils/armyGroupConversionUi';
import { resolveArmyView } from '../utils/armyPageViewsUi';
import { buildIncomingByNode } from '../utils/armyPlannedWeaponsUi';
import { summarizeArmyContracts } from '../utils/armyProcurementUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { timelineFromSimulation } from '../utils/procurementUi';

// Stranica vojske: zaglavlje i pod-kartice Pregled / Raspored / Naoruzanje / Nabavke / General (?view=, ?cat=) (REQ-SW-271, REQ-SW-401).
function SimulationArmyDetailsView(props) {
  const { army, simulation, simulationId, actionError, groupNameById, conversionGroup, isSaving } = props;
  const [searchParams, setSearchParams] = useSearchParams();
  const view = resolveArmyView(searchParams.get('view'));
  const requestedCategory = searchParams.get('cat');
  const commandCenter = useArmyCommandCenter(army);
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
  const purchaseTargetGroupId = commandCenter.selectedNode.isArmyRoot ? army.defaultGroupId : commandCenter.selectedNode.id;

  const openView = (key, extra = {}) => {
    const next = new URLSearchParams(searchParams);
    if (key === 'overview') next.delete('view'); else next.set('view', key);
    if ('cat' in extra) next.set('cat', extra.cat); else if (key !== 'weapons') next.delete('cat');
    setSearchParams(next, { replace: true });
  };
  const changeCategory = (cat) => openView('weapons', { cat });

  const nodeActions = {
    onBuyWeapon: props.onOpenAddWeapon,
    onEditGroup: props.onOpenEditGroup,
    onCreateChild: props.onOpenCreateChild,
    onConvertGroup: props.onOpenConvertGroup,
    onDeleteGroup: props.onDeleteGroup,
    onGroupArmyTransfer: props.onOpenGroupArmyTransfer,
    onSetGroupFormation: props.onSetGroupFormation,
    onRefillGroup: props.onRefillGroup,
    onUpgradeGroup: props.onUpgradeGroup,
    onSetGroupPersonnel: props.onSetGroupPersonnel
  };
  const stackActions = {
    onTransfer: props.onOpenTransfer,
    onArmyTransfer: props.onOpenArmyTransfer,
    onModernize: props.onOpenModernize,
    onRetire: props.onOpenRetire
  };
  const badges = {
    weapons: { text: formatRoundedNumber(army.totalWeaponCount ?? 0) },
    procurement: contractSummary.openCount > 0
      ? { text: String(contractSummary.openCount), tone: contractSummary.overdue > 0 ? 'is-danger' : '', title: contractSummary.overdue > 0 ? 'Ima dospelih neplacenih rata' : 'Aktivni ugovori' }
      : null
  };

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="armies" />

      <div className="simulation-main-content armyv3-page">
        <ArmyCommandBar army={army} simulationId={simulationId} holdingCount={holdingCount} unitCount={army.groups.length - holdingCount} onOpenAddWeapon={props.onOpenAddWeapon} />
        <ArmyViewNav view={view} badges={badges} onChange={openView} />
        {actionError ? <p className="form-message error">{actionError}</p> : null}

        {view === 'overview' ? (
          <ArmyOverviewView army={army} simulation={simulation} commandCenter={commandCenter} armyContracts={armyContracts} incomingByNode={incomingByNode} onOpenView={openView} />
        ) : null}
        {view === 'structure' ? (
          <ArmyStructureView commandCenter={commandCenter} incomingByNode={incomingByNode} isSaving={isSaving} nodeActions={nodeActions}
            onCreateRootGroup={props.onOpenCreateGroup} onMoveGroup={props.onMoveGroup} onOpenWeapons={() => openView('weapons')} />
        ) : null}
        {view === 'weapons' ? (
          <ArmyWeaponsView commandCenter={commandCenter} groupNameById={groupNameById} requestedCategory={requestedCategory}
            onCategoryChange={changeCategory} nodeActions={nodeActions} stackActions={stackActions} />
        ) : null}
        {view === 'procurement' ? (
          <ArmyProcurementPanel simulationId={simulationId} simulation={simulation} army={army} armyContracts={armyContracts} groupNameById={groupNameById} groups={army.groups} />
        ) : null}
        {view === 'general' ? <ArmyGeneralView simulationId={simulationId} armyId={army.id} /> : null}
      </div>

      <SimulationArmyModals {...props} conversionContext={conversionContext} purchaseTargetGroupId={purchaseTargetGroupId} />
    </div>
  );
}

export default SimulationArmyDetailsView;
