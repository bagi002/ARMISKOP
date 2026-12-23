import { formatUnInGameDate } from '../../utils/simulationUnUi';
import { describeAdmissionImpact, describeResolutionImpact } from '../../utils/unImpactUi';
import { resolveUnVoteAccess } from '../../utils/unDeskUi';
import UnBallot from '../UnBallot';
import UnVoteProgress from '../UnVoteProgress';
import { Chip, GameButton } from '../ui';

const VOTE_LABELS = { yes: 'ZA', no: 'PROTIV' };

function describeMyVotes(voters, votes) {
  const byState = new Map((votes ?? []).map((vote) => [Number(vote.voterStateId), vote.vote]));
  const cast = voters.filter(({ stateId }) => VOTE_LABELS[byState.get(Number(stateId))]);
  if (!voters.length) return { tone: 'neutral', text: 'Samo pregled' };
  if (cast.length < voters.length) return { tone: 'gold', text: voters.length === 1 ? 'Čeka tvoj glas' : `Čeka ${voters.length - cast.length} od ${voters.length} glasova` };
  return { tone: 'neutral', text: voters.length === 1 ? `Tvoj glas: ${VOTE_LABELS[byState.get(Number(voters[0].stateId))]}` : 'Glasovi predati' };
}

function ImpactLines({ lines, stateName }) {
  return (
    <div className="ks-un-impact">
      <strong>{stateName ? `Ako se usvoji · ${stateName}` : 'Ako se usvoji'}</strong>
      <ul>{lines.map((line) => <li key={line.text} className={`ks-tone-${line.tone}`}>{line.text}</li>)}</ul>
    </div>
  );
}

function VoteCard({ title, note, voters, item, members, threshold, excludedStateId, impacts, isBusy, onVote, action }) {
  const mine = describeMyVotes(voters, item.votes);
  return (
    <li className="ks-un-vote">
      <header>
        <div><h4>{title}</h4><small>{note}</small></div>
        <Chip tone={mine.tone}>{mine.text}</Chip>
      </header>
      {impacts}
      {voters.length ? <UnBallot members={voters} votes={item.votes} excludedStateId={excludedStateId} isBusy={isBusy} onVote={onVote} /> : null}
      <UnVoteProgress yesVotes={item.yesVotes} noVotes={item.noVotes} memberCount={members.length} majorityThreshold={threshold} votes={item.votes} />
      {action}
    </li>
  );
}

// Otvorena glasanja (REQ-SW-1412): prvo ona koja čekaju moj glas; glasa se na kartici, a dosije ostaje jedan klik dalje.
function UnOpenVotes({ organization, owns, isBusy, actions, onNavigate }) {
  const { memberStates: members, majorityThreshold: threshold } = organization;
  const own = members.filter(({ stateId }) => owns(stateId));
  const resolutions = organization.resolutions.filter(({ status }) => status === 'pending').map((resolution) => ({ resolution, access: resolveUnVoteAccess(resolution, members, owns) }))
    .sort((a, b) => Number(b.access.outstanding.length > 0) - Number(a.access.outstanding.length > 0) || a.resolution.resolutionNumber - b.resolution.resolutionNumber);
  const requests = (organization.membershipRequests ?? []).filter(({ status }) => status === 'pending');
  return (
    <ul className="ks-un-votes">
      {resolutions.map(({ resolution, access }) => (
        <VoteCard key={`r${resolution.id}`} item={resolution} title={`#${resolution.resolutionNumber} · ${resolution.title}`}
          note={`Predlaže ${resolution.proposerStateName} · otvoreno ${formatUnInGameDate(resolution.createdYear, resolution.createdMonth)}`}
          voters={access.voters} members={members} threshold={threshold} isBusy={isBusy} onVote={(id, vote) => actions.voteResolution(resolution.id, id, vote)}
          impacts={own.map((state) => (
            <ImpactLines key={state.stateId} stateName={own.length > 1 ? state.stateName : ''} lines={describeResolutionImpact(resolution, organization, state.stateId)} />
          ))}
          action={<GameButton size="small" onClick={() => onNavigate('resolutions', 'votes', resolution.id)}>Dosije rezolucije</GameButton>} />
      ))}
      {requests.map((request) => (
        <VoteCard key={`m${request.id}`} item={request} title={`Prijem: ${request.stateName}`}
          note={`Zahtjev od ${formatUnInGameDate(request.requestedYear, request.requestedMonth)}`}
          voters={own.filter(({ stateId }) => Number(stateId) !== Number(request.stateId))} members={members} threshold={threshold}
          excludedStateId={request.stateId} isBusy={isBusy} onVote={(id, vote) => actions.voteMembership(request.id, id, vote)}
          impacts={<ImpactLines lines={describeAdmissionImpact(members.length)} />}
          action={<GameButton size="small" onClick={() => onNavigate('assembly', 'admission')}>Prijem članica</GameButton>} />
      ))}
    </ul>
  );
}

export default UnOpenVotes;
