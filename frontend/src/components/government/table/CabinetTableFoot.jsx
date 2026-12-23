import { groupBonusTexts, ministryColor } from '../../../utils/governmentUi';
import CabinetReshuffle from '../cabinet/CabinetReshuffle';

function describeGoal(goal) {
  const { formedStateName, targetStateId, hostStateId, cityIds } = goal.params ?? {};
  return [
    goal.label ?? goal.kind,
    goal.status === 'completed' ? ' · ispunjen' : '',
    formedStateName ? ` → ${formedStateName}` : targetStateId ? ` → #${targetStateId}` : hostStateId ? ` (host #${hostStateId})` : '',
    cityIds?.length ? ` · gradovi: ${cityIds.join(', ')}` : ''
  ].join('');
}

// Ispod stola (REQ-SW-1421): šta vlada daje državi, zamjena ministara i, samo u GM partiji, ciljevi države.
function CabinetTableFoot({ record, government, reshuffle, canReshuffle, canUseGmTools }) {
  const bonuses = groupBonusTexts(record.bonusTexts ?? []).flatMap(({ key: ministry, items }) => items.map((item) => ({ ...item, ministry })));
  const goals = canUseGmTools ? record.nationalGoals ?? [] : [];
  return (
    <div className="ks-table-foot">
      <section className="ks-plate ks-scroll ks-cabinet-notes" aria-label="Vlada daje državi">
        <h4>Vlada daje državi</h4>
        {bonuses.length ? (
          <ul>{bonuses.map(({ key, text, ministry }) => <li key={key} style={{ '--gov-color': ministryColor(ministry) }}>{text}</li>)}</ul>
        ) : <p className="ks-tone-quiet">Još ništa: imenuj ministre.</p>}
      </section>
      {goals.length ? (
        <section className="ks-plate ks-scroll ks-cabinet-goals" aria-label="Ciljevi države">
          <h4>Ciljevi države</h4>
          <ul>{goals.map((goal) => <li key={goal.id}><strong>P{goal.priority}</strong> {describeGoal(goal)}</li>)}</ul>
        </section>
      ) : null}
      {canReshuffle ? (
        <section className="ks-plate ks-scroll ks-cabinet-reshuffle" aria-label="Zamjena ministara">
          <h4>Zamjena ministara</h4>
          {reshuffle.active ? null : <p className="ks-tone-quiet">Mijenjaju se najmanje {record.reshuffle.minimum} ministra odjednom, najviše jednom u osam poteza.</p>}
          <CabinetReshuffle record={record} government={government} reshuffle={reshuffle} startLabel="Zamijeni ministre" />
        </section>
      ) : null}
    </div>
  );
}

export default CabinetTableFoot;
