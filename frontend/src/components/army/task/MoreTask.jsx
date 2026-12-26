import { Fragment } from 'react';
import useSelectionActions from '../../../hooks/useSelectionActions';
import { describeSelection } from '../../../utils/armyFormationBoardUi';
import { listBatchTaskActions, listTaskActions } from '../../../utils/armyNodeActionsUi';
import { omitMainActions } from '../../../utils/armySelectionActionsUi';
import ArmyActionList from '../../ArmyActionList';
import ArmyNodeReserveTransfer from '../node/ArmyNodeReserveTransfer';
import TaskPanel from './TaskPanel';

// Ostale radnje nad izborom (REQ-SW-1417), složene po poslu i sa razlogom kada nisu moguće. Radnje koje su već među brzim
// (REQ-SW-1469) ovdje se ne ponavljaju. Na Karti ovdje stoji i ulaz u popunu (REQ-SW-1470).
function MoreTask({ work, commandCenter, nodeActions, isMap, isSaving, onBatch, onOpenWeapons, onOpenProcurement }) {
  const { formations } = work;
  const { index, mapUnits, summary: { roots } } = formations;
  const { actions, node } = useSelectionActions({ formations, commandCenter, nodeActions, isMap, onBatch });
  const isBusy = isSaving || mapUnits.isBusy;
  const onOpenSupply = isMap ? () => work.open('supply') : null;
  const onUpgrade = () => onBatch({ action: 'upgrade', groupIds: roots });
  const renderSections = (transfer = null) => omitMainActions(node ? listTaskActions({
    node, childCount: commandCenter.childGroups.length, groups: index.groups, simulationId: commandCenter.simulationId, isSaving: isBusy, handlers: nodeActions, transfer, onUpgrade, onOpenWeapons, onOpenProcurement, onOpenSupply
  }) : listBatchTaskActions({ isSaving: isBusy, onUpgrade, onOpenProcurement, onOpenSupply }), actions).map(({ key, label, items }) => (
    <Fragment key={key}><h3>{label}</h3><ArmyActionList items={items} label={label} /></Fragment>
  ));
  const canTransfer = node?.type === 'unit' && !node.isDefault && nodeActions.onTransferFromReserve;
  return (
    <TaskPanel ref={work.panelRef} task="more" title="Još radnji" note={describeSelection(index, roots)} backLabel="Izbor" onBack={work.back}>
      {canTransfer ? <ArmyNodeReserveTransfer unit={node} reserveStacks={commandCenter.reserveStacks ?? []} onPick={nodeActions.onTransferFromReserve} renderTrigger={renderSections} /> : renderSections()}
    </TaskPanel>
  );
}

export default MoreTask;
