import { formatKm } from '../../../utils/armyFormationPositionsUi';

const list = (names) => names.join(', ');

// Gradovi koje dijeli više jedinica (REQ-SW-1433), sa ukupnim brojem jedinica u gradu.
const describeShared = (units) => list([...new Map(units.filter((unit) => unit.isShared).map((unit) => [unit.place, `${unit.place} (jedinica: ${unit.cityLoad})`])).values()]);
const describePlace = (unit) => `${unit.isStaying ? unit.place : `${unit.fromPlace || 'sa terena'} → ${unit.place}`}${unit.isShared ? ' · dijeli grad' : ''}`;

// Prijedlog rasporeda po prostoru (REQ-SW-1377): svaka brigada sa svojim dijelom i mjestom svake jedinice.
function AreaTaskPlan({ plan, row }) {
  const { engaged, fixed = [], groups, hasTerritory, moves, stayCount, stranded } = plan;
  const units = groups.flatMap((group) => group.units);
  const shared = describeShared(units);
  const outside = units.filter((unit) => unit.isOutside);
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
                  <small>{describePlace(unit)}</small>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {shared ? <p>U prostoru nema dovoljno slobodnih gradova, pa isti grad dijele: {shared}.</p> : null}
      {outside.length ? <p className="is-warn">U tom prostoru nema grada, pa {outside.length === 1 ? 'ide' : 'idu'} u najbliži: {list(outside.map((unit) => `${unit.name} → ${unit.place}`))}.</p> : null}
      {engaged.length ? <p className="is-warn">U bici, ostaje gdje jeste: {list(engaged)}.</p> : null}
      {fixed.length ? <p className="is-warn">Ostaje van svog prostora: {list(fixed.map(({ name, reason }) => `${name} (${reason})`))}.</p> : null}
      {stranded.length ? <p className="is-warn">Može samo u grad, a u prostoru ga nema: {list(stranded)}.</p> : null}
    </>
  );
}

export default AreaTaskPlan;
