import UnConfirmAction from './UnConfirmAction';
import UnResolutionSummary from './UnResolutionSummary';
import {
  formatUnInGameDate,
  resolveUnResolutionStatusLabel,
  resolveUnResolutionStatusTone
} from '../utils/simulationUnUi';

function resolveDecisionDate(resolution) {
  if (resolution.isRevoked) {
    return `Van snage od: ${formatUnInGameDate(resolution.revokedYear, resolution.revokedMonth)}`;
  }

  return `Odluceno: ${formatUnInGameDate(resolution.decidedYear, resolution.decidedMonth)}`;
}

function UnResolutionArchive({ resolutions, isBusy, onRevokeResolution }) {
  return (
    <section className="un-block">
      <header className="un-block-head">
        <h3>Arhiva rezolucija</h3>
        <p className="muted-text">Usvojene rezolucije se sprovode dok se ne stave van snage.</p>
      </header>

      {resolutions.length > 0 ? (
        <div className="un-vote-list">
          {resolutions.map((resolution) => (
            <article key={resolution.id} className={`un-vote-card is-${resolveUnResolutionStatusTone(resolution)}`}>
              <header className="un-vote-card-head">
                <strong>
                  #{resolution.resolutionNumber} · {resolution.title}
                </strong>
                <span className={`un-status ${resolveUnResolutionStatusTone(resolution)}`}>
                  {resolveUnResolutionStatusLabel(resolution)}
                </span>
              </header>

              <p className="muted-text">
                {resolveDecisionDate(resolution)} · Rezultat: ZA {resolution.yesVotes} / PROTIV {resolution.noVotes}
              </p>

              <UnResolutionSummary resolution={resolution} />

              {resolution.isEnforced ? (
                <div className="un-card-actions">
                  <UnConfirmAction
                    label="Stavi van snage"
                    confirmLabel="Potvrdi"
                    question={`Rezolucija #${resolution.resolutionNumber} prestaje da se sprovodi.`}
                    isBusy={isBusy}
                    onConfirm={() => onRevokeResolution(resolution.id)}
                  />
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <p className="muted-text">Jos nema zavrsenih rezolucija.</p>
      )}
    </section>
  );
}

export default UnResolutionArchive;
