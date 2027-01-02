import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { engineerPath, profileIcon, profileLabel } from '../../utils/educationUi';
import FactoryNameEditor from '../FactoryNameEditor';
import FactoryXpMeter from '../FactoryXpMeter';
import UniversityInvestSlider from '../invest/UniversityInvestSlider';
import { LevelBadge, SkillChip } from './EducationBadges';
import FocusKindTabs from './FocusKindTabs';
import UniversityFocusEditor from './UniversityFocusEditor';
import UniversityProfessionEditor from './UniversityProfessionEditor';
import { UniversityOutput } from './UniversityOutput';
import CityAssetDetail from '../city/CityAssetDetail';
import { UNIVERSITY_EXPLANATIONS } from '../city/CityRules';
import { EmptyState } from '../ui';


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

// Detalj univerziteta na kartici "Nauka" stranice grada, istog oblika kao detalj fabrike (REQ-SW-1581).
// managedByConfederation: grad članice otvoren kao grad konfederacije koju igrač vodi (REQ-SW-1322).
function UniversityCard({ simulationId, university, otherNames, costs, fund, busyAction, onInvest, onUpdate, stateId, focusLocked = false, guidance = null, guidanceReference = null, managedByConfederation = false, centerBuild = null }) {
  const { ownsState } = useMultiplayer();
  const [focusKind, setFocusKind] = useState('skills');
  const canEdit = managedByConfederation || (ownsState ? ownsState(Number(stateId ?? university.stateId)) : true);
  const isInvesting = busyAction === `invest-university-${university.id}`;
  const isUpdating = busyAction === `update-university-${university.id}`;

  return (
    <CityAssetDetail
      label={university.name}
      className={`university-detail${university.isClosed ? ' closed' : ''}`}
      header={(
        <>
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
        </>
      )}
      notes={university.isClosed ? (
        <p className="university-closed-note">Zatvoren: grad je okupiran. Nema održavanja ni diplomaca, a XP i dalje opada.</p>
      ) : null}
      investment={<UniversityInvestSlider university={university} costs={costs} fund={fund} isBusy={isInvesting} onInvest={onInvest} outcomeOnly />}
      extra={(
        <>
          <FocusKindTabs kind={focusKind} onChange={setFocusKind} />
          {focusKind === 'skills' ? (
            <UniversityFocusEditor
              key={`${university.id}-${JSON.stringify([university.skillWeights, guidanceReference])}`}
              university={university}
              isBusy={isUpdating}
              canEdit={canEdit && !focusLocked}
              guidance={guidance}
              reference={guidanceReference}
              onSave={(skillWeights) => onUpdate(university.id, { skillWeights }, guidanceReference ? 'Smjernica za univerzitet je sačuvana.' : 'Usmjerenje univerziteta je sačuvano.')}
            />
          ) : (
            <UniversityProfessionEditor
              key={`${university.id}-${JSON.stringify(university.professionWeights)}`}
              university={university}
              isBusy={isUpdating}
              canEdit={canEdit && !focusLocked}
              onSave={(professionWeights) => onUpdate(university.id, { professionWeights }, 'Struke univerziteta su sačuvane.')}
            />
          )}
          {centerBuild}
        </>
      )}
      state={(
        <>
          <FactoryXpMeter factory={university} />
          <UniversityOutput university={university} />
        </>
      )}
      staff={(
        <section aria-label="Inženjeri">
          <h3>Posljednji diplomci</h3>
          <RecentGraduates simulationId={simulationId} graduates={university.recentGraduates} />
        </section>
      )}
      explanations={UNIVERSITY_EXPLANATIONS}
    />
  );
}

export default UniversityCard;
