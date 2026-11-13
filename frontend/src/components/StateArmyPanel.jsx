import { Link, useNavigate } from 'react-router-dom';
import { formatRoundedNumber } from '../utils/displayNumber.js';
import { statePath } from '../utils/cityEconomyUi';
import ArmyBudgetsPanel from './state/armyBudget/ArmyBudgetsPanel';
import { FORMATION_POINTS_WEIGHT } from '../../../shared/weapons/weaponPoints.js';

const FORMATION_POINTS_PERCENT = Math.round(FORMATION_POINTS_WEIGHT * 100);

// Zbir naoruzanja drzave po kategorijama i spisak njenih vojski (za konfederaciju i vojske clanica).
// Puske se ne prikazuju: vojnik je covjek sa puskom, pa se vidi samo broj vojnika (REQ-SW-345).
// Ispod spiska su budzeti vojski drzave (REQ-SW-388); UN vojske ih nemaju.
function StateArmyPanel({ simulationId, stateId, armies, armyCategories: allCategories, armyPoints, armySoldiers = 0, armyFormationSoldiers = 0, showState, showBudgets = false }) {
  const navigate = useNavigate();
  const armyCategories = allCategories.filter((category) => category.key !== 'small_arms');
  const armyPath = (armyId) => `/simulations/${simulationId}/armies/${armyId}`;

  return (
    <>
      <section className="panel-card economy-card stats-card">
        <div className="economy-toolbar">
          <h2>Naoruzanje po kategorijama</h2>
          <span className="muted-text">Ukupno {formatRoundedNumber(armyPoints)} poena u {armies.length} vojski (naoruzanje u jedinicama, bez Rezerve; rezervni sastav {FORMATION_POINTS_PERCENT}%)</span>
        </div>
        <div className="economy-summary-grid city-stats-grid">
          <div className="economy-summary-tile">
            <span className="muted-text">Aktivni vojnici</span>
            <strong>{formatRoundedNumber(armySoldiers - armyFormationSoldiers)}</strong>
            <span className="muted-text">ljudi sa puskom</span>
          </div>
          <div className="economy-summary-tile">
            <span className="muted-text">Rezervni sastav</span>
            <strong>{formatRoundedNumber(armyFormationSoldiers)}</strong>
            <span className="muted-text">vojnika van borbe</span>
          </div>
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
                <th className="numeric">Aktivni vojnici</th>
                <th className="numeric">Rez. sastav</th>
                {armyCategories.map((category) => <th key={category.key} className="numeric">{category.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {armies.length === 0 ? (
                <tr><td colSpan={armyCategories.length + (showState ? 5 : 4)} className="muted-text">Drzava jos nema vojski.</td></tr>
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
                  <td className="numeric">{formatRoundedNumber(army.activeSoldiers ?? 0)}</td>
                  <td className="numeric">{formatRoundedNumber(army.formationSoldiers ?? 0)}</td>
                  {armyCategories.map((category) => (
                    <td key={category.key} className="numeric">{formatRoundedNumber(army.categories[category.key]?.quantity ?? 0)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {showBudgets ? (
        <section className="panel-card economy-card army-budgets-section">
          <div className="economy-toolbar">
            <h2>Budzeti vojski</h2>
            <span className="muted-text">dio kase Vojska po vojskama</span>
          </div>
          <ArmyBudgetsPanel simulationId={simulationId} stateId={stateId} />
        </section>
      ) : null}
    </>
  );
}

export default StateArmyPanel;
