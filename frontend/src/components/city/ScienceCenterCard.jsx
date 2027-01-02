import { resolveFactoryLevelThreshold } from '../../utils/economyEngine.js';
import { formatEur, formatXp } from '../../utils/cityEconomyUi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { engineerPath } from '../../utils/educationUi';
import { buildLevelMarks, resolveAffordablePoints } from '../../utils/investSliderUi';
import { Link } from 'react-router-dom';
import InvestSlider, { InvestEffect } from '../invest/InvestSlider';
import FactoryXpMeter from '../FactoryXpMeter';
import BranchPicker from '../science/BranchPicker';
import TechnologyBranches from '../science/TechnologyBranches';
import { LevelBadge } from '../education/EducationBadges';
import { EmptyState } from '../ui';
import CityAssetDetail from './CityAssetDetail';
import { SCIENCE_EXPLANATIONS } from './CityRules';

const levelTarget = ({ level, points }) => ({ points, label: `Nivo ${level}` });

function Investment({ center, costs, fund, isBusy, onInvest }) {
  if (center.xpRoom <= 0) return <p className="ui-muted">Centar je na nivou univerziteta. Prvo podigni univerzitet.</p>;
  const costOf = (points) => points * costs.xpPointCost;
  const max = center.xpRoom;
  const marks = buildLevelMarks(center.xp, center.level, resolveAffordablePoints({ max, budget: fund.amount, costOf }));
  const canRaise = center.level < center.universityLevel;
  return (
    <InvestSlider label={`Ulaganje u ${center.name}`} unit="XP" stamp={`${center.id}-${center.xp}`} max={max} fund={fund} costOf={costOf}
      ticks={marks.ticks.filter((tick) => tick.points <= max).map(levelTarget)} jumps={marks.jumps.filter((jump) => jump.points <= max).map(levelTarget)}
      goal={canRaise && center.xpToNextLevel <= max ? { label: `Za nivo ${center.level + 1}`, points: center.xpToNextLevel } : null}
      isBusy={isBusy} onSubmit={(points, cost) => onInvest(center.id, points, cost)} outcomeTitle="Poslije ulaganja"
      renderEffect={(points) => {
        let level = center.level;
        while (level < center.universityLevel && resolveFactoryLevelThreshold(level + 1) <= center.xp + points) level += 1;
        return (
          <>
            <InvestEffect onlyAfter label="Nivo" before={center.level} after={level}
              note={`univerzitet je na nivou ${center.universityLevel}`} />
            <InvestEffect onlyAfter label="Mjesta" before={center.places} after={level * 3} />
          </>
        );
      }} />
  );
}

function Researchers({ simulationId, researchers }) {
  if (researchers.length === 0) {
    return <EmptyState title="Nema istraživača" message="Inženjeri sami biraju posao; prazan centar ne istražuje." />;
  }
  return (
    <ul className="university-graduates">
      {researchers.map((entry) => (
        <li key={entry.id}>
          <LevelBadge level={entry.level} />
          <Link to={engineerPath(simulationId, entry.id)}>{entry.name}</Link>
          <small className="ui-muted">{entry.fit < 1 ? 'van struke, 60 %' : 'u struci'}</small>
        </li>
      ))}
    </ul>
  );
}

// Detalj naučnog centra, istog oblika kao detalj fabrike i univerziteta (REQ-SW-1624).
function ScienceCenterCard({ simulationId, center, science, costs, fund, busyAction, onInvest, onBranch, managedByConfederation = false }) {
  const { ownsState } = useMultiplayer();
  const canEdit = !center.isOccupied && (managedByConfederation || (ownsState ? ownsState(Number(center.stateId)) : true));
  const current = science.branches.find((branch) => branch.key === center.branch);
  return (
    <CityAssetDetail
      label={center.name}
      className={`science-center-detail${center.isOccupied ? ' closed' : ''}`}
      header={(
        <>
          <strong>{center.name}</strong>
          <span className="university-card-profile">{current?.label}</span>
        </>
      )}
      notes={center.isOccupied ? <p className="university-closed-note">Ne radi: grad je okupiran. Nema istraživanja ni opreme, a XP i dalje opada.</p> : null}
      investment={<Investment center={center} costs={costs} fund={fund} isBusy={busyAction === `invest-center-${center.id}`} onInvest={onInvest} />}
      extra={(
        <section aria-label="Grana istraživanja">
          <h3>Grana istraživanja</h3>
          <BranchPicker center={center} branches={science.branches} canEdit={canEdit}
            isBusy={busyAction === `branch-center-${center.id}`} onSelect={(branch) => onBranch(center.id, branch)} />
          <TechnologyBranches branches={current ? [current] : []} />
        </section>
      )}
      state={(
        <>
          <FactoryXpMeter factory={center} />
          <dl className="city-factory-summary">
            <div><dt>Istraživači</dt><dd>{center.researcherCount} / {center.places}</dd></div>
            <div><dt>Oprema po potezu</dt><dd className={center.equipment > 0 ? 'negative' : ''}>−{formatEur(center.equipment)}</dd></div>
            <div><dt>Pad po potezu</dt><dd>−{formatXp(center.xpDecay)}</dd></div>
          </dl>
        </>
      )}
      staff={(
        <section aria-label="Inženjeri">
          <h3>Istraživači</h3>
          <Researchers simulationId={simulationId} researchers={center.researchers} />
        </section>
      )}
      explanations={SCIENCE_EXPLANATIONS}
    />
  );
}

export default ScienceCenterCard;
