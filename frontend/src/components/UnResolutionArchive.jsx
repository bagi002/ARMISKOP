import UnResolutionSummary from './UnResolutionSummary';
import {
  formatUnInGameDate,
  resolveUnResolutionStatusLabel,
  resolveUnResolutionStatusTone
} from '../utils/simulationUnUi';

function resolveDecisionDate(resolution) {
  if (resolution.isRevoked) {
    const label = resolution.revokedByResolutionType === 'replacement' ? 'Zamenjena od' : 'Van snage od';
    return `${label}: ${formatUnInGameDate(resolution.revokedYear, resolution.revokedMonth)}`;
  }

  return `Odluceno: ${formatUnInGameDate(resolution.decidedYear, resolution.decidedMonth)}`;
}

function UnResolutionArchive({ resolutions }) {
  return (
    <section className="un-block">
      <header className="un-block-head">
        <h3>Arhiva rezolucija</h3>
        <p className="muted-text">
          Trajne rezolucije su na snazi dok ih druga rezolucija ne zameni ili ukine. Zamena postaje nova aktivna
          rezolucija, dok jednokratno ukidanje ostaje usvojeno ali nije aktivno.
        </p>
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
