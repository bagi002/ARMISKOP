import UnBallot from './UnBallot';
import UnResolutionArchive from './UnResolutionArchive';
import UnResolutionComposer from './UnResolutionComposer';
import UnResolutionSummary from './UnResolutionSummary';
import UnVoteProgress from './UnVoteProgress';
import { formatUnInGameDate } from '../utils/simulationUnUi';

function UnResolutionsTab({ unOrganization, isBusy, actions }) {
  const memberStates = unOrganization.memberStates;
  const pendingResolutions = unOrganization.resolutions.filter((resolution) => resolution.status === 'pending');
  const decidedResolutions = unOrganization.resolutions.filter((resolution) => resolution.status !== 'pending');

  return (
    <div className="un-tab-panel">
      <UnResolutionComposer
        memberStates={memberStates}
        majorityThreshold={unOrganization.majorityThreshold}
        isBusy={isBusy}
        onCreateResolution={actions.createResolution}
      />

      <section className="un-block">
        <header className="un-block-head">
          <h3>Glasanja u toku</h3>
          <p className="muted-text">Glas svake clanice se moze promeniti dok je glasanje otvoreno.</p>
        </header>

        {pendingResolutions.length > 0 ? (
          <div className="un-vote-list">
            {pendingResolutions.map((resolution) => (
              <article key={resolution.id} className="un-vote-card">
                <header className="un-vote-card-head">
                  <strong>
                    #{resolution.resolutionNumber} · {resolution.title}
                  </strong>
                  <span className="muted-text">
                    Predlagac: {resolution.proposerStateName} · {formatUnInGameDate(resolution.createdYear, resolution.createdMonth)}
                  </span>
                </header>

                <UnResolutionSummary resolution={resolution} />

                <UnVoteProgress
                  yesVotes={resolution.yesVotes}
                  noVotes={resolution.noVotes}
                  memberCount={memberStates.length}
                  majorityThreshold={unOrganization.majorityThreshold}
                />

                <UnBallot
                  members={memberStates}
                  votes={resolution.votes}
                  isBusy={isBusy}
                  onVote={(voterStateId, vote) => actions.voteResolution(resolution.id, voterStateId, vote)}
                />

                <div className="un-card-actions">
                  <button
                    type="button"
                    className="button secondary"
                    disabled={isBusy}
                    onClick={() => actions.closeResolutionVote(resolution.id)}
                  >
                    Zatvori glasanje
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted-text">Nema rezolucija na glasanju.</p>
        )}
      </section>

      <UnResolutionArchive
        resolutions={decidedResolutions}
        isBusy={isBusy}
        onRevokeResolution={actions.revokeResolution}
      />
    </div>
  );
}

export default UnResolutionsTab;
