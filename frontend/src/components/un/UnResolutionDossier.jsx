import { useMultiplayer } from '../../context/MultiplayerContext';
import { formatUnInGameDate, resolveUnResolutionStatusLabel } from '../../utils/simulationUnUi';
import { listResolutionTags, resolveResolutionTypeLabel } from '../../utils/unResolutionArchiveUi';
import UnBallot from '../UnBallot';
import UnCloseVoteButton from '../UnCloseVoteButton';
import UnResolutionSummary from '../UnResolutionSummary';
import UnVoteProgress from '../UnVoteProgress';
import { Chip, EmptyState } from '../ui';

function ResolutionVoting({ resolution, members, majorityThreshold, voteAccess, actions, isBusy, canUseGmTools }) {
  const { voters, outstanding } = voteAccess;
  const advice = !voters.length ? 'Posmatraš glasanje. Pravo glasa imaju članice UN-a.'
    : outstanding.length ? `Čeka glas ${outstanding.map(({ stateName }) => stateName).join(', ')}.`
      : 'Glas je upisan. Možeš ga promijeniti dok je glasanje otvoreno.';

  return (
    <section className="ks-un-voting" aria-label="Glasanje">
      <p role="status">{advice}</p>
      {voters.length ? <UnBallot members={voters} votes={resolution.votes} isBusy={isBusy}
        onVote={(id, vote) => actions.voteResolution(resolution.id, id, vote)} /> : null}
      <UnVoteProgress yesVotes={resolution.yesVotes} noVotes={resolution.noVotes} memberCount={members.length}
        majorityThreshold={majorityThreshold} votes={resolution.votes} />
      {canUseGmTools ? <UnCloseVoteButton isBusy={isBusy} onClose={() => actions.closeResolutionVote(resolution.id)} /> : null}
      <p className="ks-tone-quiet">Glasanje traje do odlučenog ishoda ili dok sve članice ne glasaju.</p>
    </section>
  );
}

function UnResolutionDossier({ resolution, members, majorityThreshold, voteAccess, actions, isBusy }) {
  const { canUseGmTools } = useMultiplayer();
  if (!resolution) return <EmptyState title="Nema izabrane rezolucije" />;
  const pending = resolution.status === 'pending';
  const tone = pending ? 'gold' : resolution.isEnforced ? 'green' : resolution.status === 'rejected' ? 'red' : 'neutral';
  const date = pending
    ? formatUnInGameDate(resolution.createdYear, resolution.createdMonth)
    : formatUnInGameDate(resolution.decidedYear, resolution.decidedMonth);
  return (
    <article className="ks-un-dossier" aria-label="Dosije rezolucije">
      <header className="ks-un-dossier-head">
        <div>
          <h3>#{resolution.resolutionNumber} · {resolution.title}</h3>
          <p>{resolution.proposerStateName} · {pending ? 'Otvoreno' : 'Odlučeno'} {date}</p>
        </div>
        <Chip tone={tone}>{resolveUnResolutionStatusLabel(resolution)}</Chip>
      </header>
      {pending ? (
        <ResolutionVoting resolution={resolution} members={members} majorityThreshold={majorityThreshold} voteAccess={voteAccess}
          isBusy={isBusy} actions={actions} canUseGmTools={canUseGmTools} />
      ) : (
        <div className="ks-un-voting">
          <p>ZA {resolution.yesVotes} · PROTIV {resolution.noVotes}</p>
          <p className="ks-tone-quiet">Glasanje je zaključeno.</p>
        </div>
      )}
      <div className="ks-un-dossier-tags">
        {listResolutionTags(resolution).map((tag) => <Chip key={tag}>{resolveResolutionTypeLabel(tag)}</Chip>)}
      </div>
      <UnResolutionSummary resolution={resolution} />
    </article>
  );
}

export default UnResolutionDossier;
