import { formatParameterValue } from '../../utils/companyAgentUi';
import { formatTurn } from '../../utils/procurementUi';
import { EmptyState, GamePanel } from '../ui';

// Stanje ucenja firme (REQ-SW-170): da li parametri smeju da se pomeraju, sta se sada ispituje i poslednji koraci.
function CompanyLearningStatus({ detail }) {
  const { policy, experiments, parameterChanges, parameters, timeline } = detail;
  const labelOf = (key) => parameters.find((parameter) => parameter.key === key)?.label ?? key;
  const running = experiments.find((experiment) => experiment.status === 'running');
  const recent = parameterChanges.filter((change) => ['learning', 'experiment'].includes(change.source)).slice(0, 4);
  const enabled = Boolean(policy?.learningEnabled);

  return (
    <GamePanel eyebrow="Učenje agenta" title={enabled ? 'Parametri se pomjeraju prema tržištu' : 'Učenje je isključeno'} chamfered={false} className="companies-learning-status">
      <p className="so-note">
        {enabled
          ? 'Svaki potez pravila porede ishod posljednja 4 poteza (prihvatanje ponuda, rasprodata i nepokretna zaliha, udio, plaćanja) i pomjeraju parametar za jedan korak gore ili dole. Poslije koraka parametar miruje 2 poteza da se vidi efekat; granice su samo logičke.'
          : 'Globalna politika tržišta (kartica Industrija) isključuje učenje: parametri miruju, a započeti eksperimenti samo dobijaju presudu.'}
      </p>
      <dl className="companies-mission-facts">
        <div>
          <dt>Eksperiment u toku</dt>
          <dd>
            {running
              ? `${labelOf(running.paramKey)} ${formatParameterValue(running.oldValue)} → ${formatParameterValue(running.newValue)}, presuda ${formatTurn(running.endTurn, timeline)}`
              : enabled ? 'nijedan; novi počinje na sljedećoj sjednici uprave' : 'nijedan'}
          </dd>
        </div>
      </dl>
      {recent.length > 0 ? (
        <ul className="companies-tilt-list">
          {recent.map((change) => (
            <li key={change.id}>
              {formatTurn(change.turn, timeline)} · <strong>{labelOf(change.key)}</strong> {formatParameterValue(change.oldValue)} → {formatParameterValue(change.newValue)}
              <span className="ui-muted"> · {change.reason}</span>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="Agent još nije pomjerio nijedan parametar" />}
    </GamePanel>
  );
}

export default CompanyLearningStatus;
