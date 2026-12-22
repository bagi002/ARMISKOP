import { formatKm } from '../../../utils/armyFormationPositionsUi';
import { GameButton } from '../../ui';

const list = (names) => names.join(', ');

// Prijedlog rasporeda po prostoru (REQ-SW-1377): svaka brigada sa svojim dijelom i mjestom svake jedinice, pa jedna potvrda.
function ArmyMapAreaPlan({ area, isBusy }) {
  const { apply, cancel, draw, plan, row } = area;
  const { engaged, groups, hasTerritory, moves, stayCount, stranded, usesSaved } = plan;
  const label = moves.length ? `Rasporedi jedinice (${moves.length})` : 'Zadaj prostor';
  return (
    <section className="ks-panel ks-army-map-plan is-area" aria-label="Raspored po prostoru">
      <header>
        <h2>{row.name}</h2>
        <GameButton size="small" variant="ghost" onClick={cancel}>Odustani</GameButton>
      </header>
      {hasTerritory ? (
        <>
          <p>{moves.length ? `Kreće jedinica: ${moves.length}${stayCount ? `, na mjestu ostaje: ${stayCount}` : ''}.` : 'Sve jedinice su već na svom mjestu.'}</p>
          <div className="ks-army-map-moves" role="region" tabIndex={0} aria-label="Mjesta jedinica">
            {groups.map((group) => (
              <section key={group.id}>
                {groups.length === 1 && group.id === row.id ? null : <h3><span className="ks-army-map-color" style={{ background: group.color }} aria-hidden="true" />{group.name}</h3>}
                <ul>
                  {group.units.map((unit) => (
                    <li key={unit.memberId}>
                      <strong>{unit.name}</strong>
                      <span>{unit.isStaying ? 'ostaje' : formatKm(unit.km)}</span>
                      <small>{unit.isStaying ? unit.place : `${unit.fromPlace || 'sa terena'} → ${unit.place}`}</small>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          {engaged.length ? <p className="is-warn">U bici, ostaje gdje jeste: {list(engaged)}.</p> : null}
          {stranded.length ? <p className="is-warn">Može samo u grad, a u prostoru ga nema: {list(stranded)}.</p> : null}
        </>
      ) : <p className="is-warn">U tom prostoru nema tvoje teritorije.</p>}
      <footer>
        <GameButton size="small" onClick={draw}>Nacrtaj ponovo</GameButton>
        <small>{moves.length ? 'Jedinice kreću na kraju poteza. General može kasnije da ih pomjeri.' : ''}</small>
        {hasTerritory && (moves.length || !usesSaved) ? <GameButton variant="primary" disabled={isBusy} onClick={apply}>{label}</GameButton> : null}
      </footer>
    </section>
  );
}

export default ArmyMapAreaPlan;
