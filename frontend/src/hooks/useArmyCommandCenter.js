import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ARMY_ROOT_NODE_ID,
  buildArmyStructureIndex,
  resolveArmyRootNode,
  resolveExpandableGroupIds,
  resolveNodeBreadcrumb,
  resolveNodeChildGroups,
  resolveNodeStackScope,
  resolveStructureSearchResult
} from '../utils/armyCommandCenterUi';
import { resolveAncestorGroupIds } from '../utils/armyWeaponTreeUi';
import { resolveAggregatedDetailStacks } from '../utils/holdingWeaponDetailsUi';

function toggleIdInSet(previousIds, nodeId) {
  const nextIds = new Set(previousIds);
  const normalizedId = Number(nodeId);

  if (nextIds.has(normalizedId)) {
    nextIds.delete(normalizedId);
  } else {
    nextIds.add(normalizedId);
  }

  return nextIds;
}

// requestedNodeId dolazi iz URL-a (?node=); nepostojeci cvor je cijela vojska (REQ-SW-485).
function useArmyCommandCenter(army, requestedNodeId = null, onSelectNode = () => {}) {
  const [expandedGroupIds, setExpandedGroupIds] = useState(new Set());
  const [structureSearchTerm, setStructureSearchTerm] = useState('');

  const groups = army?.groups ?? [];
  const stacks = army?.weaponStacks ?? [];
  const index = useMemo(() => buildArmyStructureIndex(groups), [groups]);
  const rootNode = useMemo(() => resolveArmyRootNode(army), [army]);
  const initializedArmyIdRef = useRef(null);
  const armyId = army?.id ?? null;

  useEffect(() => {
    setExpandedGroupIds((previousIds) => {
      const nextIds = new Set([...previousIds].filter((groupId) => index.groupsById.has(groupId)));

      if (initializedArmyIdRef.current !== armyId) {
        for (const group of index.rootGroups) {
          nextIds.add(Number(group.id));
        }
      }

      return nextIds;
    });

    initializedArmyIdRef.current = armyId;
  }, [armyId, index]);

  const requestedGroupId = requestedNodeId === null || requestedNodeId === '' ? NaN : Number(requestedNodeId);
  const selectedNodeId = index.groupsById.has(requestedGroupId) ? requestedGroupId : ARMY_ROOT_NODE_ID;

  // Izabrani čvor mora biti vidljiv u stablu i dijagramu.
  const revealNode = useCallback((nodeId) => {
    if (nodeId === ARMY_ROOT_NODE_ID) return;
    const ancestorIds = resolveAncestorGroupIds(index.groupsById, nodeId);
    if (ancestorIds.length === 0) return;
    setExpandedGroupIds((previousIds) => {
      if (ancestorIds.every((ancestorId) => previousIds.has(ancestorId))) return previousIds;
      return new Set([...previousIds, ...ancestorIds]);
    });
  }, [index]);

  useEffect(() => revealNode(selectedNodeId), [revealNode, selectedNodeId]);

  const searchResult = useMemo(() => resolveStructureSearchResult(index, structureSearchTerm), [index, structureSearchTerm]);

  useEffect(() => {
    if (!searchResult) {
      return;
    }

    setExpandedGroupIds((previousIds) => {
      const nextIds = new Set(previousIds);

      for (const ancestorId of searchResult.ancestorIds) {
        nextIds.add(ancestorId);
      }

      return nextIds;
    });
  }, [searchResult]);

  const selectedNode = useMemo(() => {
    if (selectedNodeId === ARMY_ROOT_NODE_ID) {
      return rootNode;
    }

    return index.groupsById.get(Number(selectedNodeId)) ?? rootNode;
  }, [index, rootNode, selectedNodeId]);

  const breadcrumb = useMemo(() => resolveNodeBreadcrumb(index, rootNode, selectedNode.id), [index, rootNode, selectedNode.id]);
  const childGroups = useMemo(() => resolveNodeChildGroups(index, selectedNode), [index, selectedNode]);
  const nodeStacks = useMemo(() => resolveNodeStackScope(index, stacks, selectedNode), [index, selectedNode, stacks]);

  // Naoruzanje u default Rezervi: izvor za prebacivanje u jedinicu (#366).
  const reserveStacks = useMemo(
    () => stacks.filter((stack) => army?.defaultGroupId != null && Number(stack.groupId) === Number(army.defaultGroupId) && Number(stack.quantity) > 0),
    [army?.defaultGroupId, stacks]
  );

  const detailStacks = useMemo(() => resolveAggregatedDetailStacks(nodeStacks), [nodeStacks]);

  const selectNode = (nodeId) => onSelectNode(nodeId === ARMY_ROOT_NODE_ID ? ARMY_ROOT_NODE_ID : Number(nodeId));

  const toggleGroup = (groupId) => setExpandedGroupIds((previousIds) => toggleIdInSet(previousIds, groupId));
  const expandAll = () => setExpandedGroupIds(resolveExpandableGroupIds(index));
  const collapseAll = () => setExpandedGroupIds(new Set());

  return {
    breadcrumb,
    childGroups,
    collapseAll,
    detailStacks,
    expandAll,
    expandedGroupIds,
    index,
    matchedGroupIds: searchResult ? searchResult.matchedIds : null,
    nodeStacks,
    reserveStacks,
    revealNode,
    rootNode,
    selectNode,
    selectedNode,
    selectedNodeId: selectedNode.id,
    setStructureSearchTerm,
    categoryRestrictions: army?.categoryRestrictions ?? [],
    stateColor: army?.stateColor ?? null,
    simulationId: army?.simulationId ?? null,
    structureSearchTerm,
    toggleGroup
  };
}

export default useArmyCommandCenter;
