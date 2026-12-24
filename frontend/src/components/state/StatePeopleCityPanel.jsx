import { Link } from 'react-router-dom';
import { formatEur, formatPercent, formatPopulation } from '../../utils/cityEconomyUi';
import { GameButton } from '../ui';

function Fact({ label, value, detail, tone }) {
  return <div><dt>{label}</dt><dd className={tone}>{value}{detail ? <small>{detail}</small> : null}</dd></div>;
}

// Izabrani grad na ekranu Narod (REQ-SW-1457): osnovni podaci, univerziteti i gradnja sa cijenom na jednom mjestu.
function StatePeopleCityPanel({ city, path, university, unemploymentTone, delta }) {
  const { count, cost, fund, listPath, reason, buildPath } = university;
  return (
    <section className="ks-people-city" aria-labelledby="ks-people-city-heading">
      <div className="ks-people-subhead">
        <h4 id="ks-people-city-heading">{path ? <Link to={path}>{city.name}</Link> : city.name}</h4>
        {city.isCapital ? <span className="ks-people-mini-badge">Glavni grad</span> : null}
        {city.isOccupied ? <span className="ks-people-mini-badge is-bad">Okupiran</span> : null}
      </div>
      <dl>
        <Fact label="Stanovnici" value={formatPopulation(city.population)} detail={delta ? `${delta.text} za potez` : null} />
        <Fact label="Nezaposlenost" value={formatPercent(Number(city.unemploymentPercent) || 0, 1)} tone={unemploymentTone} />
        <Fact label="Univerziteti" value={count} detail={count ? `ukupno nivoa ${city.universityLevelTotal ?? 0}` : 'nema'} />
        {fund ? <Fact label={fund.label} value={formatEur(fund.amount)} /> : null}
      </dl>
      <div className="ks-people-city-actions">
        {buildPath
          ? <GameButton variant="primary" to={buildPath}>Izgradi univerzitet · {formatEur(cost)}</GameButton>
          : <GameButton variant="primary" disabled aria-describedby="ks-people-city-reason">Izgradi univerzitet · {formatEur(cost)}</GameButton>}
        {listPath && count ? <GameButton to={listPath}>Univerziteti grada ({count})</GameButton> : null}
        {reason ? <p id="ks-people-city-reason">{reason}</p> : null}
      </div>
    </section>
  );
}

export default StatePeopleCityPanel;
