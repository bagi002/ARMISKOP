import { Fragment } from 'react';
import { resolveBatchFormationActions, resolveBatchFormationMessage } from '../../../utils/armyBatchFormationUi';
import { describeSelection } from '../../../utils/armyFormationBoardUi';
import { listBatchTaskActions, listTaskActions } from '../../../utils/armyNodeActionsUi';
import ArmyActionList from '../../ArmyActionList';
import { useConfirm } from '../../ui';
import ArmyNodeReserveTransfer from '../node/ArmyNodeReserveTransfer';
import TaskPanel from './TaskPanel';

// Ostale radnje nad izborom (REQ-SW-1417), složene po poslu i sa razlogom kada nisu moguće. Tri glavne radnje su u ploči izbora.
function MoreTask({ work, commandCenter, nodeActions, isSaving, onBatch, onOpenWeapons, onOpenProcurement }) {
  const confirm = useConfirm();
  const { index, mapUnits, summary } = work.formations;
  const { roots, units } = summary;
  const node = roots.length === 1 && Number(commandCenter.selectedNodeId) === roots[0] ? commandCenter.selectedNode : null;
  const isBusy = isSaving || mapUnits.isBusy;
  const counts = resolveBatchFormationActions(units);
  const onUpgrade = () => onBatch({ action: 'upgrade', groupIds: roots });
  const setFormation = async (formationAction) => {
    if (await confirm({ title: 'Promjena sastava', message: resolveBatchFormationMessage(formationAction, counts[formationAction]) })) {
      onBatch({ action: 'formation', groupIds: roots, formationAction });
    }
  };
  const renderSections = (transfer = null) => (node ? listTaskActions({
    node, childCount: commandCenter.childGroups.length, groups: index.groups, simulationId: commandCenter.simulationId, isSaving: isBusy, handlers: nodeActions, transfer, onUpgrade, onOpenWeapons, onOpenProcurement
  }) : listBatchTaskActions({ counts, isSaving: isBusy, onUpgrade, onSetFormation: setFormation, onOpenProcurement })).map(({ key, label, items }) => (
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
