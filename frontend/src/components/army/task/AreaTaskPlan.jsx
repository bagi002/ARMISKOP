import { formatKm } from '../../../utils/armyFormationPositionsUi';

const list = (names) => names.join(', ');

// Prijedlog rasporeda po prostoru (REQ-SW-1377): svaka brigada sa svojim dijelom i mjestom svake jedinice.
function AreaTaskPlan({ plan, row }) {
  const { engaged, groups, hasTerritory, moves, stayCount, stranded } = plan;
  if (!hasTerritory) return <p className="is-warn">U tom prostoru nema tvoje teritorije.</p>;
  return (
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
  );
}

export default AreaTaskPlan;
