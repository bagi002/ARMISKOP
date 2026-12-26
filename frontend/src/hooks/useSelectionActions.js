import { useConfirm } from '../components/ui';
import { resolveBatchFormationActions, resolveBatchFormationMessage } from '../utils/armyBatchFormationUi';
import { listMainActions } from '../utils/armySelectionActionsUi';

// Brze radnje nad izborom i njihovo pokretanje (REQ-SW-1469), isto za ploču i traku stabla preko cijelog ekrana.
// open(posao) otvara ploču posla, a onArea crtanje prostora; radnje bez ploče se šalju odmah ili poslije potvrde.
function useSelectionActions({ formations, commandCenter, nodeActions, area = {}, isMap = false, onBatch, open, onArea }) {
  const confirm = useConfirm();
  const { index, mapState, rows, summary } = formations;
  const { roots, units } = summary;
  const node = roots.length === 1 && Number(commandCenter.selectedNodeId) === roots[0] ? commandCenter.selectedNode : null;
  const actions = listMainActions({ index, roots, rows, area, hasMap: Boolean(mapState.record.map), isMap, summary, node });
  const setZone = async ({ action, byNode }) => {
    if (byNode) return nodeActions.onSetGroupFormation(node, action);
    const count = resolveBatchFormationActions(units)[action];
    if (!(await confirm({ title: 'Promjena sastava', message: resolveBatchFormationMessage(action, count) }))) return undefined;
    return onBatch({ action: 'formation', groupIds: roots, formationAction: action });
  };
  const run = (entry) => {
    if (entry.action) return setZone(entry);
    if (entry.key === 'area') return onArea();
    if (entry.key === 'edit') return nodeActions.onEditGroup(node);
    return ['refill', 'upgrade'].includes(entry.key) ? onBatch({ action: entry.key, groupIds: roots }) : open(entry.key);
  };
  return { actions, node, run };
}

export default useSelectionActions;
