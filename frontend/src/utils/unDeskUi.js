import { withReturnPath } from './cityReturnPath.js';

const UN_SNAPSHOT_CHANGED = 'armiskop:un-snapshot-changed';
const UN_DISPATCH_PARAM = 'unDepese';

function resolveUnVoteAccess(resolution, members, ownsState) {
  const voters = members.filter(({ stateId }) => ownsState(Number(stateId)));
  const voted = new Set((resolution.votes ?? []).filter(({ vote }) => vote === 'yes' || vote === 'no').map(({ voterStateId }) => Number(voterStateId)));
  const outstanding = voters.filter(({ stateId }) => !voted.has(Number(stateId)));
  return { voters, outstanding };
}

function unResolutionSection(resolution) {
  if (resolution.status === 'pending') return 'votes';
  return resolution.isEnforced && !resolution.isRevoked ? 'active' : 'archive';
}

function buildUnDispatches(organization, ownsState) {
  const members = organization?.memberStates ?? [];
  return (organization?.resolutions ?? []).filter((resolution) => resolution.status === 'pending'
    && resolveUnVoteAccess(resolution, members, ownsState).outstanding.length > 0);
}

function unResolutionHref(simulationId, resolution, returnTo) {
  return withReturnPath(`/simulations/${simulationId}/un?tab=resolutions&section=${unResolutionSection(resolution)}&resolution=${resolution.id}`, returnTo);
}

function unDispatchOrigin(pathname, search) {
  const params = new URLSearchParams(search);
  params.set(UN_DISPATCH_PARAM, '1');
  return `${pathname}?${params}`;
}

function resolveUnDispatchReturn(params, simulationId) {
  const value = params.get('from');
  const root = `/simulations/${simulationId}`;
  const [path, query] = value?.split('?') ?? [];
  // Povratak pripada ovoj partiji i ne dopušta odredište izvan njenih ruta.
  if (!path || !new URLSearchParams(query).has(UN_DISPATCH_PARAM)) return null;
  const sameParty = path === root || (path.startsWith(`${root}/`) && /^\/[\w/-]+$/.test(path.slice(root.length)));
  return sameParty ? value : null;
}

export {
  buildUnDispatches, resolveUnDispatchReturn, resolveUnVoteAccess, UN_DISPATCH_PARAM,
  UN_SNAPSHOT_CHANGED, unDispatchOrigin, unResolutionHref, unResolutionSection
};
