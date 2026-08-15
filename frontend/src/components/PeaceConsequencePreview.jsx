import { formatTerritory } from '../utils/simulationWarsUi';

function PeaceConsequencePreview({ war, exitingCount, remainingBySide, affectedBattles, willEndWar }) {
  return (
    <section className="peace-preview">
      <h4>Posledice sporazuma</h4>
      <ul>
        <li>
          Iz rata izlazi <strong>{exitingCount}</strong> ucesnika.
        </li>
        <li>
          Preostaje aktivnih: {war.sideAName} <strong>{remainingBySide.A}</strong>, {war.sideBName}{' '}
          <strong>{remainingBySide.B}</strong>.
        </li>
        <li className={willEndWar ? 'peace-preview-critical' : ''}>
          {willEndWar ? 'Rat ce biti zavrsen mirom.' : 'Rat ostaje aktivan.'}
        </li>
        <li>
          Bitaka koje se zavrsavaju na trenutnoj liniji fronta: <strong>{affectedBattles.length}</strong>
        </li>
      </ul>

      {affectedBattles.length > 0 ? (
        <ul className="peace-preview-battles">
          {affectedBattles.map((battle) => (
            <li key={battle.id}>
              {battle.name}: front {formatTerritory(battle.frontPosition)} se trajno poravnava
            </li>
          ))}
        </ul>
      ) : null}

      <p className="muted-text">Sporazum ne prenosi dodatnu teritoriju izvan rezultata bitaka.</p>
    </section>
  );
}

export default PeaceConsequencePreview;
