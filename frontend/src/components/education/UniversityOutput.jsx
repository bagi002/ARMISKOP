import { formatEur, formatXp } from '../../utils/cityEconomyUi';
import { describeGraduateRate, formatLevelRange } from '../../utils/educationUi';

// "Sta daje" (REQ-SW-1581): sadašnje vrijednosti, svaka jednom; sljedeći nivo je u ishodu ulaganja.
function UniversityOutput({ university }) {
  return (
    <dl className="university-output">
      <div>
        <dt>Diplomci po potezu</dt>
        <dd title={`Očekivano ${university.expectedGraduates.toFixed(2)} po potezu (0,2 x nivo^0,8)`}>
          {describeGraduateRate(university.expectedGraduates)}
        </dd>
        <small className="ui-muted">~{Math.round(university.expectedYearly * 10) / 10} godišnje</small>
      </div>
      <div>
        <dt>Početni nivo inženjera</dt>
        <dd title="1 + floor(nivo univerziteta x (0,3 + 0,4 x slučajno))">{formatLevelRange(university.startLevelRange)}</dd>
      </div>
      <div>
        <dt>Održavanje po potezu</dt>
        <dd className="negative" title="2.500 + 1.500 x nivo, plaća se i kad je budžet prazan">−{formatEur(university.upkeep)}</dd>
        {university.upkeepConfederationName ? <small className="ui-muted">plaća {university.upkeepConfederationName}</small> : null}
      </div>
      <div>
        <dt>Aktivni diplomci</dt>
        <dd>{university.activeGraduates}</dd>
      </div>
      <div>
        <dt>Pad XP / potez</dt>
        <dd>−{formatXp(university.xpDecay)}</dd>
      </div>
    </dl>
  );
}

export { UniversityOutput };
