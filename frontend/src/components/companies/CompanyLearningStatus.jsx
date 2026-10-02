import { formatParameterValue } from '../../utils/companyAgentUi';
import { formatTurn } from '../../utils/procurementUi';

// Stanje ucenja firme (REQ-SW-170): da li parametri smeju da se pomeraju, sta se sada ispituje i poslednji koraci.
function CompanyLearningStatus({ detail }) {
  const { policy, experiments, parameterChanges, parameters, timeline } = detail;
  const labelOf = (key) => parameters.find((parameter) => parameter.key === key)?.label ?? key;
  const running = experiments.find((experiment) => experiment.status === 'running');
  const recent = parameterChanges.filter((change) => ['learning', 'experiment'].includes(change.source)).slice(0, 4);
  const enabled = Boolean(policy?.learningEnabled);

  return (
    <section className="panel-card companies-learning-status">
      <header>
        <p className="muted-text companies-eyebrow">Ucenje agenta</p>
        <h3>{enabled ? 'Parametri se pomeraju prema trzistu' : 'Ucenje je iskljuceno'}</h3>
      </header>
      <p className="muted-text">
        {enabled
          ? 'Svaki potez pravila porede ishod poslednja 4 poteza (prihvatanje ponuda, rasprodata i nepokretna zaliha, udeo, placanja) i pomeraju parametar za jedan korak gore ili dole. Posle koraka parametar miruje 2 poteza da se vidi efekat; granice su samo logicke.'
          : 'Globalna politika trzista (kartica Industrija) iskljucuje ucenje: parametri miruju, a zapoceti eksperimenti samo dobijaju presudu.'}
      </p>
      <dl className="companies-mission-facts">
        <div>
          <dt>Eksperiment u toku</dt>
          <dd>
            {running
              ? `${labelOf(running.paramKey)} ${formatParameterValue(running.oldValue)} → ${formatParameterValue(running.newValue)}, presuda ${formatTurn(running.endTurn, timeline)}`
              : enabled ? 'nijedan; novi pocinje na sledecoj sjednici uprave' : 'nijedan'}
          </dd>
        </div>
      </dl>
      {recent.length > 0 ? (
        <ul className="companies-tilt-list">
          {recent.map((change) => (
            <li key={change.id}>
              {formatTurn(change.turn, timeline)} · <strong>{labelOf(change.key)}</strong> {formatParameterValue(change.oldValue)} → {formatParameterValue(change.newValue)}
              <span className="muted-text"> · {change.reason}</span>
            </li>
          ))}
        </ul>
      ) : <p className="muted-text">Agent jos nije pomerio nijedan parametar.</p>}
    </section>
  );
}

export default CompanyLearningStatus;
