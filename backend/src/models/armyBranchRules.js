import { normalizeBranchKind, resolveBranchLabel } from '../../../shared/weapons/armyBranchPolicy.js';

// Pravila vida vojske (REQ-SW-470): samo holding na vrhu vojske, uvijek sa rucnim nazivom.
function parseBranchKindPayload(value) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const kind = normalizeBranchKind(value);
  if (!kind) throw new Error('Vid vojske mora biti ground, air ili navy.');
  return kind;
}

function ensureBranchPlacement(branchKind, groupType, parentGroupId) {
  if (!branchKind) return;
  if (groupType !== 'holding') throw new Error('Vid vojske mora biti holding grupa.');
  if (parentGroupId !== null && parentGroupId !== undefined) throw new Error('Vid vojske je uvijek na vrhu vojske (bez nadredjene grupe).');
}

function resolveBranchName(branchKind, name) {
  return name || resolveBranchLabel(branchKind);
}

function ensureNotBranchConversion(groupRow) {
  if (groupRow.branch_kind) throw new Error('Vid vojske ne moze postati jedinica.');
}

export { ensureBranchPlacement, ensureNotBranchConversion, parseBranchKindPayload, resolveBranchName };
