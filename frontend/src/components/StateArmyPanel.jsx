import { formatRoundedNumber } from '../utils/displayNumber.js';
import ArmyBudgetsPanel from './state/armyBudget/ArmyBudgetsPanel';
import StateArmyCards from './state/StateArmyCards';
import { GamePanel, StatTile } from './ui';
import { FORMATION_POINTS_WEIGHT } from '../../../shared/weapons/weaponPoints.js';

// Sekcija Ministarstvo odbrane: metrike + budzeti lijevo, kartice vojski desno (preglednije).
function StateArmyPanel({ simulationId, stateId, armies, armyCategories = [], armyPoints, armySoldiers = 0,
  armyFormationSoldiers = 0, showState, showBudgets = false, children }) {
  const categories = armyCategories.filter((category) => category.key !== 'small_arms' && Number(category.quantity) > 0);

  return (
    <div className="sc-stack">
      <div className="state-section-metrics">
        <StatTile label="Vojske" value={armies.length} />
        <StatTile label="Borbena moc" value={`${formatRoundedNumber(armyPoints)} BP`} hint={`Rezervni sastav ${Math.round(FORMATION_POINTS_WEIGHT * 100)}%; bez Rezerve`} />
        <StatTile label="Aktivni" value={formatRoundedNumber(armySoldiers - armyFormationSoldiers)} />
        <StatTile label="Rezerva" value={formatRoundedNumber(armyFormationSoldiers)} />
      </div>

      <div className="state-section-columns">
        <div className="sc-stack">
          {showBudgets ? (
            <GamePanel chamfered={false} eyebrow="Odluke" title="Budzeti vojski">
              <ArmyBudgetsPanel simulationId={simulationId} stateId={stateId} />
            </GamePanel>
          ) : null}
          {children}
          {categories.length > 0 ? (
            <GamePanel chamfered={false} eyebrow="Pregled" title="Naoruzanje po kategorijama">
              <div className="state-section-metrics state-army-category-strip">
                {categories.map((category) => (
                  <StatTile
                    key={category.key}
                    label={category.label}
                    value={`${formatRoundedNumber(category.quantity)} kom.`}
                    hint={`${formatRoundedNumber(category.points)} BP`}
                  />
                ))}
              </div>
            </GamePanel>
          ) : null}
        </div>

        <GamePanel chamfered={false} eyebrow="Izvjestaj" title="Vojske ministarstva">
          <StateArmyCards simulationId={simulationId} armies={armies} showState={showState} />
        </GamePanel>
      </div>
    </div>
  );
}

export default StateArmyPanel;
