import { Link, useNavigate } from 'react-router-dom';
import { formatRoundedNumber } from '../utils/displayNumber.js';
import { statePath } from '../utils/cityEconomyUi';

// Zbir naoruzanja drzave po kategorijama i spisak njenih vojski (za konfederaciju i vojske clanica).
function StateArmyPanel({ simulationId, armies, armyCategories, armyPoints, showState }) {
  const navigate = useNavigate();
  const armyPath = (armyId) => `/simulations/${simulationId}/armies/${armyId}`;

  return (
    <>
      <section className="panel-card economy-card stats-card">
        <div className="economy-toolbar">
          <h2>Naoruzanje po kategorijama</h2>
          <span className="muted-text">Ukupno {formatRoundedNumber(armyPoints)} poena u {armies.length} vojski</span>
        </div>
        <div className="economy-summary-grid city-stats-grid">
          {armyCategories.map((category) => (
            <div key={category.key} className="economy-summary-tile">
              <span className="muted-text">{category.label}</span>
              <strong>{formatRoundedNumber(category.quantity)} kom.</strong>
              <span className="muted-text">{formatRoundedNumber(category.points)} poena</span>
            </div>
          ))}
        </div>
      </section>
      <section className="panel-card economy-card">
        <p className="muted-text economy-tab-hint">Klik na vojsku otvara njenu stranicu.</p>
        <div className="states-table-wrap">
          <table className="states-table economy-table">
            <thead>
              <tr>
                <th>Vojska</th>
                {showState ? <th>Drzava</th> : null}
                <th className="numeric">Poeni</th>
                {armyCategories.map((category) => <th key={category.key} className="numeric">{category.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {armies.length === 0 ? (
                <tr><td colSpan={armyCategories.length + (showState ? 3 : 2)} className="muted-text">Drzava jos nema vojski.</td></tr>
              ) : armies.map((army) => (
                <tr key={army.id} className="state-row economy-city-row" onClick={() => navigate(armyPath(army.id))}>
                  <td><Link to={armyPath(army.id)} onClick={(event) => event.stopPropagation()}>{army.name}</Link></td>
                  {showState ? (
                    <td>
                      <Link to={statePath(simulationId, army.stateId)} className="economy-state-name" onClick={(event) => event.stopPropagation()}>
                        <span className="map-legend-swatch" style={{ background: army.stateColor ?? '#6b7a74' }} />
                        {army.stateName}
                      </Link>
                    </td>
                  ) : null}
                  <td className="numeric">{formatRoundedNumber(army.points)}</td>
                  {armyCategories.map((category) => (
                    <td key={category.key} className="numeric">{formatRoundedNumber(army.categories[category.key]?.quantity ?? 0)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export default StateArmyPanel;
