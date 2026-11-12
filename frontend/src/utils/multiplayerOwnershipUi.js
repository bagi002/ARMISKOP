function buildOwnership(simulation) {
  return {
    mode: simulation.mode ?? 'single',
    players: simulation.players ?? [],
    stateOwners: new Map((simulation.states ?? []).map((state) => [Number(state.id), state.playerId ?? null])),
    armyStates: new Map((simulation.armies ?? []).map((army) => [Number(army.id), Number(army.stateId)]))
  };
}

function playerName(players, playerId) {
  return players.find((player) => player.id === playerId)?.name ?? 'Nepoznat igrac';
}

const PROPOSAL_STATUS_LABELS = {
  pending: 'Ceka odgovor',
  accepted: 'Prihvacen',
  rejected: 'Odbijen',
  failed: 'Nije izvrsen',
  cancelled: 'Povucen'
};

function describeProposalWaiting(proposal, players) {
  const waiting = proposal.requiredPlayerIds.filter((id) => !proposal.approvedPlayerIds.includes(id));
  return waiting.map((id) => playerName(players, id)).join(', ');
}

function splitProposals(proposals, playerId) {
  const pending = proposals.filter((proposal) => proposal.status === 'pending');
  return {
    awaitingMe: pending.filter((proposal) => proposal.requiredPlayerIds.includes(playerId) && !proposal.approvedPlayerIds.includes(playerId)),
    mine: pending.filter((proposal) => proposal.proposerPlayerId === playerId),
    recent: proposals.filter((proposal) => proposal.status !== 'pending').slice(0, 5)
  };
}

export { PROPOSAL_STATUS_LABELS, buildOwnership, describeProposalWaiting, playerName, splitProposals };
