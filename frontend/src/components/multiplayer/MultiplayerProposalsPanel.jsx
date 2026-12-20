import { useState } from 'react';
import { answerProposal } from '../../api/simulationMultiplayerApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { announceOpenItemsChanged } from '../../utils/dispatchUi';
import { PROPOSAL_STATUS_LABELS, describeProposalWaiting, playerName, splitProposals } from '../../utils/multiplayerOwnershipUi';
import { GameButton } from '../ui';

function ProposalRow({ proposal, players, actions, showAiLabels, current }) {
  return (
    <li className={`multiplayer-proposal status-${proposal.status}`} aria-current={current || undefined}>
      <div>
        <strong>{proposal.summary}</strong>
        <span className="muted-text">
          Predlaže {playerName(players, proposal.proposerPlayerId)}
          {proposal.status === 'pending'
            ? ` · čeka: ${describeProposalWaiting(proposal, players, { showAiLabels })}`
            : ` · ${PROPOSAL_STATUS_LABELS[proposal.status]}`}
          {proposal.resultMessage ? ` (${proposal.resultMessage})` : ''}
        </span>
      </div>
      {actions}
    </li>
  );
}

function MultiplayerProposalsPanel() {
  const { simulationId, player, players, status, refresh, canUseGmTools, inboxProposalId } = useMultiplayer();
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const { awaitingMe, mine, recent } = splitProposals(status?.proposals ?? [], player?.id);
  const showAiLabels = Boolean(canUseGmTools);
  const ordered = [...awaitingMe].sort((a, b) => Number(b.id === inboxProposalId) - Number(a.id === inboxProposalId));

  const answer = async (proposalId, decision) => {
    setBusyId(proposalId);
    setError('');
    try {
      const proposal = await answerProposal(simulationId, proposalId, decision);
      if (proposal.status === 'failed') setError(`Predlog nije izvršen: ${proposal.resultMessage}`);
      await refresh();
      announceOpenItemsChanged(simulationId);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyId(null);
    }
  };

  const button = (proposalId, decision, label, tone) => (
    <GameButton disabled={busyId === proposalId} onClick={() => answer(proposalId, decision)} variant={tone}>{label}</GameButton>
  );

  return (
    <div className="multiplayer-proposals">
      {error ? <p className="form-message error">{error}</p> : null}
      <h3>Čeka tvoj odgovor</h3>
      {awaitingMe.length === 0 ? <p className="muted-text">Nema predloga za tebe.</p> : (
        <ul>
          {ordered.map((proposal) => (
            <ProposalRow key={proposal.id} proposal={proposal} players={players} showAiLabels={showAiLabels} current={proposal.id === inboxProposalId}
              actions={<span className="multiplayer-proposal-actions">{button(proposal.id, 'accept', 'Prihvati', 'primary')}{button(proposal.id, 'reject', 'Odbij', 'secondary')}</span>} />
          ))}
        </ul>
      )}
      {mine.length > 0 ? (
        <>
          <h3>Tvoji predlozi</h3>
          <ul>
            {mine.map((proposal) => (
              <ProposalRow key={proposal.id} proposal={proposal} players={players} showAiLabels={showAiLabels}
                actions={button(proposal.id, 'reject', 'Povuci', 'ghost')} />
            ))}
          </ul>
        </>
      ) : null}
      {recent.length > 0 ? (
        <>
          <h3>Nedavno zatvoreni</h3>
          <ul>{recent.map((proposal) => <ProposalRow key={proposal.id} proposal={proposal} players={players} showAiLabels={showAiLabels} />)}</ul>
        </>
      ) : null}
    </div>
  );
}

export default MultiplayerProposalsPanel;
