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
        <div className="un-disclosure-list">
          {resolutions.map((resolution) => (
            <details
              key={resolution.id}
              className={`un-disclosure-card is-${resolveUnResolutionStatusTone(resolution)}`}
            >
              <summary>
                <span className="un-disclosure-title">
                  <strong>
                    #{resolution.resolutionNumber} · {resolution.title}
                  </strong>
                  <small>{resolveDecisionDate(resolution)}</small>
                </span>
                <span className="un-disclosure-meta">
                  <span className={`un-status ${resolveUnResolutionStatusTone(resolution)}`}>
                    {resolveUnResolutionStatusLabel(resolution)}
                  </span>
                  <small>
                    ZA {resolution.yesVotes} · PROTIV {resolution.noVotes}
                  </small>
                </span>
              </summary>

              <div className="un-disclosure-body">
                <UnResolutionSummary resolution={resolution} />
              </div>
            </details>
          ))}
        </div>
      ) : (
        <div className="un-empty-state">
          <strong>Arhiva je prazna</strong>
          <p className="muted-text">Zavrsene rezolucije ce se pojaviti ovde.</p>
        </div>
      )}
    </section>
  );
}

export default UnResolutionArchive;
