import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

const fromFrontend = (relative) => fileURLToPath(new URL(`../../../frontend/src/${relative}`, import.meta.url));

const ArmyGroupTargetOptions = loadFrontendModule(fromFrontend('components/ArmyGroupTargetOptions.jsx')).default;
const ArmyNodeHeader = loadFrontendModule(fromFrontend('components/army/node/ArmyNodeHeader.jsx')).default;
const {
  buildArmyStructureIndex,
  resolveArmyTreeDropError,
  resolveGroupDeleteError
} = loadFrontendModule(fromFrontend('utils/armyCommandCenterUi.js'));
const { resolveGroupTransferBlockReason } = loadFrontendModule(fromFrontend('utils/armyCrossTransferUi.js'));
const { resolveFormationConfirmMessage } = loadFrontendModule(fromFrontend('utils/armyFormationUi.js'));
const { resolveStackLocationLabel } = loadFrontendModule(fromFrontend('utils/armyWeaponStackPresentationUi.js'));
const { resolveGroupAvailability, validateSelection } = loadFrontendModule(fromFrontend('utils/battleForceSelectionUi.js'));
const { armyGroupTypeOptions } = loadFrontendModule(fromFrontend('utils/simulationArmyDetailsUi.js'));

const NOOP = () => {};

function createCommandCenter(groups, selectedNodeId = 1) {
  const index = buildArmyStructureIndex(groups);
  const selectedNode = groups.find((group) => Number(group.id) === Number(selectedNodeId)) ?? groups[0];
  return {
    expandedGroupIds: new Set(),
    index,
    matchedGroupIds: null,
    selectNode: NOOP,
    selectedNodeId,
    selectedNode,
    rootNode: selectedNode,
    toggleGroup: NOOP,
    breadcrumb: [{ id: 'army-root', name: 'Vojska' }, { id: selectedNode.id, name: selectedNode.name }],
    childGroups: [],
    stateColor: '#557799'
  };
}

test('ArmyGroupTargetOptions koristi Grupe i Jedinice bez velikih slova', () => {
  const groups = [
    { id: 1, type: 'holding', name: '1. korpus', depth: 0 },
    { id: 2, type: 'unit', name: '1. bataljon', depth: 1 }
  ];
  const html = renderInRouter(React.createElement(ArmyGroupTargetOptions, { groups }));
  assert.match(html, /label="Grupe \(1\)"/);
  assert.match(html, /label="Jedinice \(1\)"/);
  assert.doesNotMatch(html, /HOLDING GRUPE|JEDINICE/);
});

test('ArmyNodeHeader koristi istu vojnu terminologiju', () => {
  const groups = [
    { id: 10, parentGroupId: null, type: 'holding', name: '1. brigada', isDefault: false, totalWeaponCount: 15, directTotalWeaponCount: 5, points: 10 }
  ];
  const headerHtml = renderInRouter(React.createElement(ArmyNodeHeader, {
    commandCenter: createCommandCenter(groups, 10),
    nodeActions: {},
    onSelectCategory: NOOP
  }));
  assert.match(headerHtml, />Grupa</);
  assert.match(headerHtml, /bez podređenih 5/);
  assert.doesNotMatch(headerHtml, /\b(holding|default|direktno)\b/i);

  const reserveGroups = [
    { id: 20, parentGroupId: null, type: 'unit', name: 'Rezerva', isDefault: true, totalWeaponCount: 5, directTotalWeaponCount: 5, points: 0 }
  ];
  const reserveHeaderHtml = renderInRouter(React.createElement(ArmyNodeHeader, {
    commandCenter: createCommandCenter(reserveGroups, 20),
    nodeActions: {},
    onSelectCategory: NOOP
  }));
  assert.match(reserveHeaderHtml, />Glavna rezerva</);
  assert.match(reserveHeaderHtml, /Glavni grad \(glavna rezerva\)/);
  assert.doesNotMatch(reserveHeaderHtml, /\b(holding|default|direktno)\b/i);
});

test('util poruke i CSS ne sadrže stare nazive ni velika slova na oznakama čvorova', () => {
  const groups = [
    { id: 1, parentGroupId: null, type: 'holding', name: 'Brigada', isDefault: false, directTotalWeaponCount: 2, totalQuantity: 2 },
    { id: 2, parentGroupId: null, type: 'unit', name: 'Rezerva', isDefault: true, directTotalWeaponCount: 0, totalQuantity: 0 }
  ];
  const index = buildArmyStructureIndex(groups);
  const messages = [
    resolveGroupDeleteError(groups[1], 0),
    resolveGroupDeleteError(groups[0], 1),
    resolveGroupDeleteError(groups[0], 0),
    resolveArmyTreeDropError(index, 1, 2),
    resolveGroupTransferBlockReason(groups[1], groups),
    resolveFormationConfirmMessage(groups[0], 'reserve', 'Brigada'),
    resolveStackLocationLabel({ isHoldingAggregated: true, sourceGroupCount: 3, groupId: 1 }, new Map()),
    resolveGroupAvailability(groups[0], groups).reason,
    validateSelection({ unitCount: 0, quantity: 0, groundOccupationQuantity: 0 }),
    armyGroupTypeOptions.find((option) => option.value === 'holding')?.label ?? ''
  ];
  for (const message of messages) {
    assert.doesNotMatch(message, /\b(holding|default|direktno)\b/i, message);
  }
  assert.equal(resolveGroupDeleteError(groups[1], 0), 'Glavna rezerva se ne briše');
  assert.equal(armyGroupTypeOptions.find((option) => option.value === 'holding')?.label, 'Grupa');

  const nodeCss = fs.readFileSync(fromFrontend('styles/simulation-army-nodes.css'), 'utf8');
  assert.doesNotMatch(nodeCss, /text-transform:\s*uppercase/);
});
