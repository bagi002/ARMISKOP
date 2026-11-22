import useEmbassy from '../../hooks/useEmbassy';
import { formatRelation } from '../../utils/diplomacyUi';
import { ErrorState, LoadingState } from '../ui';
import EmbassyBuilding from './EmbassyBuilding';
import EmbassyDiplomats from './EmbassyDiplomats';
import RelationForecast from './RelationForecast';

function EmbassyPanel({ simulationId, senderId, hostId, onChanged }) {
  const { record, error, busy, act } = useEmbassy(simulationId, senderId, hostId);
  if (!record) return error ? <ErrorState message={error} /> : <LoadingState message="Ucitavanje ambasade..." />;

  const run = async (...args) => {
    await act(...args);
    await onChanged?.();
  };
  const invest = () => run('invest', { expectedLevel: record.level },
    record.level ? `Ambasada je sada nivoa ${record.level + 1}.` : 'Ambasada je izgradjena.');
  const send = (person) => run('diplomats', { engineerId: person.engineerId }, `${person.name} je diplomata u drzavi ${record.host.name}.`);
  const recall = (person) => run('diplomats/recall', { engineerId: person.engineerId }, `${person.name} se vratio iz ambasade.`);

  return (
    <div className="embassy-panel">
      <p className="embassy-relation">
        Odnos {record.sender.name} – {record.host.name}: <strong>{formatRelation(record.relation)}</strong>
      </p>
      <RelationForecast forecast={record.forecast} />
      {record.blocker ? <p className="embassy-shortage">{record.blocker}</p> : null}
      <div className="embassy-columns">
        <EmbassyBuilding record={record} busy={busy} onInvest={invest} />
        {record.level ? <EmbassyDiplomats record={record} busy={busy} onSend={send} onRecall={recall} /> : (
          <div className="embassy-section">
            <h4>Diplomate</h4>
            <p className="ui-muted">Kada izgradis ambasadu, saljes inzenjere kao diplomate da svakog poteza popravljaju odnos.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default EmbassyPanel;
