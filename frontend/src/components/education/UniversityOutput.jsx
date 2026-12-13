import { formatEur } from '../../utils/cityEconomyUi';
import { describeGraduateRate, formatLevelRange } from '../../utils/educationUi';

// "Sta daje": diplomci, pocetni nivo, odrzavanje i poredjenje sa sledecim nivoom.
function UniversityOutput({ university }) {
  const next = university.nextLevelPreview;
  return (
    <dl className="university-output">
      <div>
        <dt>Diplomci</dt>
        <dd title={`Ocekivano ${university.expectedGraduates.toFixed(2)} po potezu (0,2 x nivo^0,8)`}>
          {describeGraduateRate(university.expectedGraduates)}
        </dd>
        <small className="ui-muted">nivo {next.level}: {describeGraduateRate(next.expectedGraduates)}</small>
      </div>
      <div>
        <dt>Pocetni nivo inzenjera</dt>
        <dd title="1 + floor(nivo univerziteta x (0,3 + 0,4 x slucajno))">{formatLevelRange(university.startLevelRange)}</dd>
        <small className="ui-muted">nivo {next.level}: {formatLevelRange(next.startLevelRange)}</small>
      </div>
      <div>
        <dt>Odrzavanje / potez</dt>
        <dd className="negative" title="2.500 + 1.500 x nivo, placa se i kad je budzet prazan">−{formatEur(university.upkeep)}</dd>
        <small className="ui-muted">nivo {next.level}: −{formatEur(next.upkeep)}</small>
        {university.upkeepConfederationName ? <small className="ui-muted">placa {university.upkeepConfederationName}</small> : null}
      </div>
      <div>
        <dt>Aktivni diplomci</dt>
        <dd>{university.activeGraduates}</dd>
        <small className="ui-muted">~{Math.round(university.expectedYearly * 10) / 10} godisnje</small>
      </div>
    </dl>
  );
}

export { UniversityOutput };
