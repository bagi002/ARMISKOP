import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { cityPath, statePath } from '../../utils/cityEconomyUi';
import { formatSkillEffect, skillMeta, turnsToYears } from '../../utils/educationUi';
import { EngineerAvatar, SkillChip } from './EducationBadges';
import { CareerMeter, EngineerLevelCell } from './EngineerCells';
import EngineerPerkChip from '../government/EngineerPerkChip';

const CAREER_ICONS = Object.freeze({
  graduated: '🎓', hired: '➜', switched: '⇄', lost_job: '✕', migrated: '✈', promoted: '▲',
  government: '🏛', government_left: '↩', perk: '★'
});

function EngineerFacts({ simulationId, engineer }) {
  return (
    <dl className="engineer-detail-facts">
      <div><dt>Univerzitet</dt><dd>{engineer.universityName || '-'} <small className="muted-text">(potez {engineer.graduatedTurn})</small></dd></div>
      <div><dt>Drzavljanstvo</dt><dd><Link to={statePath(simulationId, engineer.nationalityStateId)}>{engineer.nationalityName}</Link></dd></div>
      <div><dt>Radi u drzavi</dt><dd><Link to={statePath(simulationId, engineer.workStateId)}>{engineer.workStateName}</Link></dd></div>
      {engineer.confederationId ? (
        <div><dt>Konfederacija</dt><dd><Link to={statePath(simulationId, engineer.confederationId)}>{engineer.confederationName}</Link></dd></div>
      ) : null}
      <div>
        <dt>Posao</dt>
        <dd>
          {engineer.status === 'government' ? (
            <Link to={`${statePath(simulationId, engineer.governmentStateId ?? engineer.workStateId)}?tab=government`}>
              {engineer.governmentPostLabel} (vlada {engineer.governmentStateName ?? engineer.workStateName})
            </Link>
          ) : null}
          {engineer.status === 'employed'
            ? <Link to={cityPath(simulationId, engineer.cityId)}>{engineer.factoryName} ({engineer.cityName})</Link>
            : null}
          {engineer.status === 'unemployed' ? 'Nezaposlen - trazi posao svakog poteza' : null}
        </dd>
      </div>
      <div>
        <dt>Perk</dt>
        <dd>
          <EngineerPerkChip engineer={engineer} showMinistry />
          <small className="muted-text"> {engineer.perkDescription} (na punoj snazi)</small>
        </dd>
      </div>
      <div><dt>Selidbe</dt><dd>{engineer.migrations}</dd></div>
    </dl>
  );
}

function EngineerOutlook({ engineer }) {
  const meta = skillMeta(engineer.skill);
  return (
    <div className="engineer-detail-outlook">
      <div>
        <span className="muted-text">Doprinos fabrici</span>
        <strong className={engineer.contribution ? 'positive' : ''}>
          {engineer.contribution ? formatSkillEffect(engineer.skill, engineer.contribution) : 'nema (bez posla)'}
        </strong>
        <small className="muted-text">{meta.label}: {meta.effect}</small>
      </div>
      <div>
        <span className="muted-text">Projekcija do penzije</span>
        <strong>Nv. {engineer.projectedFinalLevel}</strong>
        <small className="muted-text">
          {engineer.status === 'employed'
            ? `za ${turnsToYears(engineer.remainingTurns)} u sadasnjoj fabrici`
            : 'bez posla ne skuplja iskustvo'}
        </small>
      </div>
    </div>
  );
}

function EngineerDetailPanel({ simulationId, engineer, error, isLoading, onClose }) {
  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <aside className="engineer-detail-panel" aria-label="Detalj inzenjera">
      <button type="button" className="city-factory-icon-button engineer-detail-close" title="Zatvori (Esc)" onClick={onClose}>✕</button>
      {isLoading ? <p className="muted-text">Ucitavanje inzenjera...</p> : null}
      {error ? <p className="form-message error">{error}</p> : null}
      {engineer ? (
        <>
          <header className="engineer-detail-head">
            <EngineerAvatar engineer={engineer} size="xl" />
            <div>
              <h2>{engineer.fullName}</h2>
              <SkillChip skill={engineer.skill} />
              {engineer.isEmigrant ? <span className="engineer-emigrant">iseljenik iz: {engineer.homeStateName}</span> : null}
            </div>
          </header>
          <EngineerLevelCell engineer={engineer} />
          <CareerMeter remainingTurns={engineer.remainingTurns} />
          <EngineerOutlook engineer={engineer} />
          <EngineerFacts simulationId={simulationId} engineer={engineer} />
          <h3>Karijera</h3>
          <ol className="engineer-career-log">
            {[...engineer.career].reverse().map((entry, index) => (
              <li key={`${entry.turn}-${index}`} className={`career-${entry.type}`}>
                <span className="engineer-career-icon" aria-hidden="true">{CAREER_ICONS[entry.type] ?? '•'}</span>
                <span>{entry.text}</span>
                <small className="muted-text">potez {entry.turn}</small>
              </li>
            ))}
          </ol>
        </>
      ) : null}
    </aside>
  );
}

export default EngineerDetailPanel;
