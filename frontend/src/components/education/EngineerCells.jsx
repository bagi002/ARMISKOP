import { Link } from 'react-router-dom';
import { ENGINEER_CAREER_TURNS } from '../../../../shared/education/index.js';
import EngineerPerkChip from '../government/EngineerPerkChip';
import useEngineerDirectoryLinks from '../../hooks/useEngineerDirectoryLinks';
import OwnedLink from '../multiplayer/OwnedLink';
import { RETIRING_TURNS } from '../../utils/engineerFilters';
import { turnsToYears } from '../../utils/educationUi';
import { workplaceKindOf } from '../../utils/engineerPlaceUi';
import { FillBar } from '../ui';

function EngineerWorkplace({ simulationId, engineer }) {
  const { stateHref, canOpenFactory, factoryHref } = useEngineerDirectoryLinks(simulationId, engineer);
  if (engineer.status === 'government') {
    return (
      <span className="engineer-workplace">
        <Link to={stateHref(engineer.governmentStateId ?? engineer.workStateId, 'government')} onClick={(event) => event.stopPropagation()}>
          {engineer.governmentPostLabel}
        </Link>
        <small className="ui-muted">Vlada države {engineer.governmentStateName ?? engineer.workStateName}</small>
      </span>
    );
  }
  if (engineer.status === 'diplomat') {
    return (
      <span className="engineer-workplace">
        <Link to={stateHref(engineer.embassyHostStateId)} onClick={(event) => event.stopPropagation()}>Diplomata</Link>
        <small className="ui-muted">Ambasada u državi {engineer.embassyHostStateName}</small>
      </span>
    );
  }
  if (engineer.status !== 'employed') {
    return <span className="engineer-unemployed">Traži posao{engineer.unemployedSince !== null ? ` od poteza ${engineer.unemployedSince}` : ''}</span>;
  }
  if (engineer.centerId) {
    return (
      <span className="engineer-workplace">
        <Link to={`/simulations/${simulationId}/cities/${engineer.cityId}?tab=science&university=centar-${engineer.centerId}`}
          onClick={(event) => event.stopPropagation()}>{engineer.centerName}</Link>
        <small className="ui-muted">{engineer.cityName} · naučni centar nv. {engineer.centerLevel}</small>
      </span>
    );
  }
  return (
    <span className="engineer-workplace">
      <OwnedLink owned={canOpenFactory} to={factoryHref} onClick={(event) => event.stopPropagation()}>{engineer.factoryName}</OwnedLink>
      <small className="ui-muted">
        {engineer.cityName} · {workplaceKindOf(engineer) === 'development' ? 'razvojna kompanija' : 'fabrika'} nv. {engineer.factoryLevel}
      </small>
    </span>
  );
}

function EngineerProfessionCell({ engineer }) {
  return (
    <span className="engineer-profession-cell">
      <span>{engineer.professionLabel ?? '—'}</span>
      <small className="ui-muted">{engineer.preferenceLabel ? `sklonost: ${engineer.preferenceLabel.toLowerCase()}` : 'bez sklonosti'}</small>
    </span>
  );
}

// Perkovi sa posla koje je sam izabrao (diplomski je njegova vještina) i vladin perk; „miruje“ piše riječima.
function EngineerPerkCell({ engineer }) {
  const chosen = (engineer.perkDossier?.entries ?? []).filter((perk) => !perk.diploma);
  return (
    <span className="engineer-perk-cell">
      {chosen.map((perk) => (
        <span key={perk.key} className={perk.active ? 'engineer-work-perk' : 'engineer-work-perk is-dormant'} title={`${perk.effect} · ${perk.reason}`}>
          {perk.label}{perk.active ? '' : ' (miruje)'}
        </span>
      ))}
      {engineer.perkLabel ? <EngineerPerkChip engineer={engineer} /> : null}
      {!chosen.length && !engineer.perkLabel ? <span className="ui-muted">-</span> : null}
    </span>
  );
}

function EngineerStateCell({ engineer }) {
  return (
    <span className="engineer-state-cell">
      <span className="state-color-dot" style={{ background: engineer.workStateColor ?? 'var(--ui-forest)' }} aria-hidden="true" />
      {engineer.workStateName}
      {engineer.confederationId !== null && engineer.confederationId !== undefined ? (
        <small className="engineer-confederation" title={`Konfederacija: ${engineer.confederationName}`}>
          <span className="state-color-dot" style={{ background: engineer.confederationColor ?? 'var(--ui-forest)' }} aria-hidden="true" />
          {engineer.confederationName}
        </small>
      ) : null}
      {engineer.isEmigrant ? <small className="engineer-emigrant" title={`Nacionalnost: ${engineer.nationalityName}`}>iz: {engineer.homeStateName}</small> : null}
    </span>
  );
}

// Preostala karijera: traka od 40 poteza, upozorenje u poslednjoj godini.
function CareerMeter({ remainingTurns }) {
  const ratio = Math.max(0, Math.min(1, remainingTurns / ENGINEER_CAREER_TURNS));
  const isRetiring = remainingTurns <= RETIRING_TURNS;
  return (
    <span className={`engineer-career-meter ${isRetiring ? 'retiring' : ''}`} title={`${remainingTurns} poteza do penzije`}>
      <FillBar ratio={ratio} label="Karijera" tone={isRetiring ? 'warn' : ''} className="engineer-career-track" />
      <small>{isRetiring ? `penzija za ${remainingTurns} ${remainingTurns === 1 ? 'potez' : 'poteza'}` : turnsToYears(remainingTurns)}</small>
    </span>
  );
}

function EngineerLevelCell({ engineer }) {
  return (
    <span className="engineer-level-cell" title={`${Math.round(engineer.xpIntoLevel)} / ${engineer.xpForNextLevel} XP do nivoa ${engineer.level + 1}`}>
      <span className="engineer-level-number">Nv. {engineer.level}</span>
      <FillBar ratio={Math.max(0, Math.min(1, engineer.progressPercent / 100))} label="XP" className="engineer-xp-track" />
    </span>
  );
}

export { CareerMeter, EngineerLevelCell, EngineerPerkCell, EngineerProfessionCell, EngineerStateCell, EngineerWorkplace };
