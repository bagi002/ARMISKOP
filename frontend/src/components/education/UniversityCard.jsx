import { Link } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { formatXp } from '../../utils/cityEconomyUi';
import { engineerPath, profileIcon, profileLabel } from '../../utils/educationUi';
import FactoryNameEditor from '../FactoryNameEditor';
import FactoryXpMeter from '../FactoryXpMeter';
import UniversityInvestSlider from '../invest/UniversityInvestSlider';
import { LevelBadge, SkillChip } from './EducationBadges';
import UniversityFocusEditor from './UniversityFocusEditor';
import { UniversityOutput } from './UniversityOutput';
import { EmptyState, GamePanel } from '../ui';


function RecentGraduates({ simulationId, graduates }) {
  if (graduates.length === 0) {
    return <EmptyState title="Još nema diplomaca" message="Prvi stižu već sljedećeg poteza (uz malo sreće)." />;
  }
  return (
    <ul className="university-graduates">
      {graduates.map((engineer) => (
        <li key={engineer.id}>
          <LevelBadge level={engineer.level} />
          <Link to={engineerPath(simulationId, engineer.id)}>{engineer.fullName}</Link>
          <SkillChip skill={engineer.skill} compact />
          <small className="ui-muted">potez {engineer.graduatedTurn}</small>
        </li>
      ))}
    </ul>
  );
}

// Detalj univerziteta na kartici "Univerziteti" stranice grada.
// managedByConfederation: grad članice otvoren kao grad konfederacije koju igrač vodi (REQ-SW-1322).
function UniversityCard({ simulationId, university, otherNames, costs, fund, busyAction, onInvest, onUpdate, stateId, focusLocked = false, guidance = null, guidanceReference = null, managedByConfederation = false }) {
  const { ownsState } = useMultiplayer();
  const canEdit = managedByConfederation || (ownsState ? ownsState(Number(stateId ?? university.stateId)) : true);
  const isInvesting = busyAction === `invest-university-${university.id}`;
  const isUpdating = busyAction === `update-university-${university.id}`;

  return (
    <GamePanel as="article" chamfered={false} className={`asset-detail university-detail ${university.isClosed ? 'closed' : ''}`} aria-label={university.name}>
      <header className="asset-detail-head">
        <FactoryNameEditor
          key={university.name}
          name={university.name}
          otherNames={otherNames}
          isBusy={isUpdating}
          entityLabel="univerzitet"
          takenMessage="Univerzitet sa ovim imenom već postoji u gradu."
          maxLength={80}
          onRename={(name) => onUpdate(university.id, { name }, `Univerzitet je preimenovan u "${name}".`)}
        />
        <span className={`university-card-profile skill-${university.profile}`} title="Profil prema najvećoj težini usmjerenja">
          {profileIcon(university.profile)} {profileLabel(university.profile)}
        </span>
      </header>

      {university.isClosed ? (
        <p className="university-closed-note">Zatvoren: grad je okupiran. Nema održavanja ni diplomaca, a XP i dalje opada.</p>
      ) : null}

      <section className="asset-detail-primary">
        <FactoryXpMeter factory={university} />
        <UniversityInvestSlider university={university} costs={costs} fund={fund} isBusy={isInvesting} onInvest={onInvest} />
        <small className="ui-muted">pad −{formatXp(university.xpDecay)} po potezu</small>
      </section>

      <UniversityOutput university={university} />
      <UniversityFocusEditor
        key={`${university.id}-${JSON.stringify([university.skillWeights, guidanceReference])}`}
        university={university}
        isBusy={isUpdating}
        canEdit={canEdit && !focusLocked}
        guidance={guidance}
        reference={guidanceReference}
        onSave={(skillWeights) => onUpdate(university.id, { skillWeights }, guidanceReference ? 'Smjernica za univerzitet je sačuvana.' : 'Usmjerenje univerziteta je sačuvano.')}
      />

      <section className="asset-detail-section">
        <h3>Posljednji diplomci</h3>
        <RecentGraduates simulationId={simulationId} graduates={university.recentGraduates} />
      </section>
    </GamePanel>
  );
}

export default UniversityCard;
