import { formatTerritory } from '../utils/simulationWarsUi';

function PeaceConsequencePreview({
  war,
  exitingCount,
  remainingBySide,
  affectedBattles,
  willEndWar,
  scope,
  ceasefireDurationMonths,
  clauseCount,
  restoresTerritory
}) {
  const isCeasefire = scope === 'ceasefire';

  return (
    <section className="peace-preview">
      <h4>Posledice sporazuma</h4>
      <ul>
        <li>{isCeasefire ? 'Nijedan ucesnik ne izlazi iz rata.' : <>Iz rata izlazi <strong>{exitingCount}</strong> ucesnika.</>}</li>
        <li>
          Preostaje aktivnih: {war.sideAName} <strong>{remainingBySide.A}</strong>, {war.sideBName}{' '}
          <strong>{remainingBySide.B}</strong>.
        </li>
        <li className={willEndWar ? 'peace-preview-critical' : ''}>
          {willEndWar ? 'Rat ce biti zavrsen mirom.' : 'Rat ostaje aktivan.'}
        </li>
        <li>
          {isCeasefire ? 'Bitaka koje se zamrzavaju' : 'Bitaka koje se zavrsavaju na trenutnoj liniji fronta'}:{' '}
          <strong>{affectedBattles.length}</strong>
        </li>
        {isCeasefire ? <li>Prekid traje <strong>{ceasefireDurationMonths} meseci</strong>; nove bitke nisu dozvoljene.</li> : null}
        <li>Dodatnih odredbi koje se izvrsavaju: <strong>{clauseCount}</strong></li>
        {restoresTerritory ? (
          <li className="peace-preview-critical">
            Neto teritorijalne promene iz ovog rata do potpisivanja bice ponistene.
          </li>
        ) : null}
      </ul>

      {affectedBattles.length > 0 ? (
        <ul className="peace-preview-battles">
          {affectedBattles.map((battle) => (
            <li key={battle.id}>
              {battle.name}: front {formatTerritory(battle.frontPosition)} se {isCeasefire ? 'zamrzava' : 'trajno poravnava'}
            </li>
          ))}
        </ul>
      ) : null}

      <p className="muted-text">
        Dodatna teritorija se prenosi samo ako postoji posebna odredba o korekciji teritorije.
      </p>
    </section>
  );
}

export default PeaceConsequencePreview;
