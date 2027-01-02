import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import useEngineerDirectoryLinks from '../../hooks/useEngineerDirectoryLinks';
import OwnedLink from '../multiplayer/OwnedLink';
import { formatEur } from '../../utils/cityEconomyUi';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { formatSkillEffect, skillMeta, turnsToYears } from '../../utils/educationUi';
import { workplaceKindOf } from '../../utils/engineerPlaceUi';
import { EngineerAvatar, SkillChip } from './EducationBadges';
import EngineerWorkPerks from './EngineerWorkPerks';
import { CareerMeter, EngineerLevelCell } from './EngineerCells';
import EngineerPerkChip from '../government/EngineerPerkChip';
import DossierHeader from '../dossier/DossierHeader';
import { ErrorState, GameButton, LoadingState } from '../ui';

const CAREER_ICONS = Object.freeze({
  graduated: '🎓', hired: '➜', switched: '⇄', lost_job: '✕', migrated: '✈', promoted: '▲',
  government: '🏛', government_left: '↩', diplomat: '✉', diplomat_left: '↩', perk: '★', repatriated: '⌂'
});

function EngineerFacts({ simulationId, engineer }) {
  const { stateHref, canOpenFactory, factoryHref } = useEngineerDirectoryLinks(simulationId, engineer);
  return (
    <dl className="engineer-detail-facts">
      <div><dt>Univerzitet</dt><dd>{engineer.universityName || '-'} <small className="ui-muted">(potez {engineer.graduatedTurn})</small></dd></div>
      <div><dt>Struka</dt><dd>{engineer.professionLabel ?? '—'}</dd></div>
      <div><dt>Sklonost</dt><dd>{engineer.preferenceLabel ?? '—'}</dd></div>
      <div><dt>Nacionalnost</dt><dd>{engineer.nationalityName}</dd></div>
      <div><dt>Državljanstvo</dt><dd><Link to={stateHref(engineer.homeStateId)}>{engineer.homeStateName}</Link></dd></div>
      <div><dt>Radi u državi</dt><dd><Link to={stateHref(engineer.workStateId)}>{engineer.workStateName}</Link></dd></div>
      {engineer.confederationId ? (
        <div><dt>Konfederacija</dt><dd><Link to={stateHref(engineer.confederationId)}>{engineer.confederationName}</Link></dd></div>
      ) : null}
      <div>
        <dt>Posao</dt>
        <dd>
          {engineer.status === 'government' ? (
            <Link to={stateHref(engineer.governmentStateId ?? engineer.workStateId, 'government')}>
              {engineer.governmentPostLabel} (vlada {engineer.governmentStateName ?? engineer.workStateName})
            </Link>
          ) : null}
          {engineer.status === 'diplomat' ? (
            <Link to={stateHref(engineer.embassyHostStateId)}>Diplomata (ambasada u državi {engineer.embassyHostStateName})</Link>
          ) : null}
          {engineer.status === 'employed' && !engineer.centerId
            ? <OwnedLink owned={canOpenFactory} to={factoryHref}>{engineer.factoryName} ({engineer.cityName})</OwnedLink>
            : null}
          {engineer.centerId ? (
            <Link to={`/simulations/${simulationId}/cities/${engineer.cityId}?tab=science&university=centar-${engineer.centerId}`}>
              {engineer.centerName} ({engineer.cityName})
            </Link>
          ) : null}
          {engineer.status === 'unemployed' ? (
            <>
              Nezaposlen, traži posao svakog poteza. Mjesta otvaraju fabrika, naučni centar i razvojna kompanija u{' '}
              <Link to={`/simulations/${simulationId}/states/${engineer.workStateId}?tab=cities`}>gradovima države</Link>.
            </>
          ) : null}
        </dd>
      </div>
      <div>
        <dt>Vladin perk</dt>
        <dd>
          <EngineerPerkChip engineer={engineer} showMinistry />
          <small className="ui-muted"> {engineer.perkDescription} (na punoj snazi)</small>
        </dd>
      </div>
      <div><dt>Selidbe</dt><dd>{engineer.migrations}</dd></div>
    </dl>
  );
}

const PLACE_LABELS = Object.freeze({
  factory: 'Fabrika', science: 'Naučni centar', development: 'Razvojna kompanija', government: 'Vlada', diplomat: 'Ambasada'
});
const CURRENT_PLACE = Object.freeze({
  factory: 'u sadašnjoj fabrici', science: 'u sadašnjem centru', development: 'u sadašnjoj kompaniji'
});

// Šta donosi tamo gdje radi (REQ-SW-1748).
function describeOutput(engineer) {
  const output = engineer.workOutput;
  const meta = skillMeta(engineer.skill);
  const offNote = output?.isOffProfession ? 'van struke, radi 60 %' : 'u struci, puna snaga';
  if (output?.kind === 'science') {
    return { title: 'Doprinos centru', value: `${formatRoundedNumber(output.points)} poena istraživanja po potezu`, note: offNote, tone: 'positive' };
  }
  if (output?.kind === 'development') {
    return { title: 'Doprinos kompaniji', value: `${formatEur(output.income)} prihoda po potezu`, note: offNote, tone: 'positive' };
  }
  if (engineer.status === 'government') return { title: 'Doprinos vladi', value: engineer.perkLabel ?? 'nema vladin perk', note: engineer.perkDescription };
  if (engineer.status === 'diplomat') return { title: 'Doprinos ambasadi', value: 'diplomata', note: 'ne radi u privredi' };
  return {
    title: 'Doprinos fabrici',
    value: engineer.contribution ? formatSkillEffect(engineer.skill, engineer.contribution) : 'nema (bez posla)',
    note: `${meta.label}: ${meta.effect}`,
    tone: engineer.contribution ? 'positive' : ''
  };
}

function EngineerOutlook({ engineer }) {
  const output = describeOutput(engineer);
  return (
    <div className="engineer-detail-outlook">
      <div>
        <span className="ui-muted">{output.title}</span>
        <strong className={output.tone ?? ''}>{output.value}</strong>
        <small className="ui-muted">{output.note}</small>
      </div>
      <div>
        <span className="ui-muted">Projekcija do penzije</span>
        <strong>Nv. {engineer.projectedFinalLevel}</strong>
        <small className="ui-muted">
          {engineer.status === 'employed'
            ? `za ${turnsToYears(engineer.remainingTurns)} ${CURRENT_PLACE[engineer.workplaceKind] ?? 'na sadašnjem mjestu'}`
            : 'bez posla ne skuplja iskustvo'}
        </small>
      </div>
    </div>
  );
}

function EngineerJobReason({ explanation }) {
  if (!explanation) return null;
  return (
    <section className="engineer-job-reason" aria-label="Zašto radi baš tu">
      <h3>Zašto radi baš tu</h3>
      <p>{explanation.why}</p>
      {explanation.now ? <p className="ui-muted">{explanation.now}</p> : null}
    </section>
  );
}

function buildEngineerTiles(engineer) {
  return [
    { key: 'level', label: 'Nivo', value: `Nv. ${engineer.level}`, hint: `${Math.round(engineer.xpIntoLevel)} / ${engineer.xpForNextLevel} XP` },
    {
      key: 'job',
      label: 'Posao',
      value: PLACE_LABELS[workplaceKindOf(engineer)] ?? 'Nezaposlen',
      tone: engineer.status === 'unemployed' ? 'red' : undefined
    },
    {
      key: 'perk',
      label: 'Vladin perk',
      value: engineer.perkLabel ? `${engineer.perkLabel} · ${engineer.perkLevel}` : '—',
      hint: engineer.perkMinistryLabel || 'bez perka'
    }
  ];
}

function EngineerDetailPanel({ simulationId, engineer, error, isLoading, onClose }) {
  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <aside className="engineer-detail-panel ui-panel" aria-label="Dosije inženjera">
      <GameButton type="button" variant="ghost" className="engineer-detail-close" title="Zatvori (Esc)" aria-label="Zatvori dosije inženjera" onClick={onClose}>✕</GameButton>
      {isLoading ? <LoadingState message="Učitavanje inženjera…" /> : null}
      {error ? <ErrorState title="Dosije inženjera nije učitan" message={error} action={<GameButton variant="ghost" onClick={onClose}>Zatvori dosije</GameButton>} /> : null}
      {engineer ? (
        <>
          <DossierHeader
            color={engineer.workStateColor || 'var(--ui-gold)'}
            emblem={<EngineerAvatar engineer={engineer} size="xl" />}
            eyebrow="Dosije inženjera"
            title={engineer.fullName}
            badges={<SkillChip skill={engineer.skill} />}
            relation={engineer.isEmigrant ? <span className="engineer-emigrant">iseljenik iz: {engineer.homeStateName}</span> : null}
            tiles={buildEngineerTiles(engineer)}
          />
          <EngineerLevelCell engineer={engineer} />
          <CareerMeter remainingTurns={engineer.remainingTurns} />
          <EngineerOutlook engineer={engineer} />
          <EngineerJobReason explanation={engineer.jobExplanation} />
          <EngineerWorkPerks dossier={engineer.perkDossier} />
          <EngineerFacts simulationId={simulationId} engineer={engineer} />
          <h3>Karijera</h3>
          <ol className="engineer-career-log">
            {[...engineer.career].reverse().map((entry, index) => (
              <li key={`${entry.turn}-${index}`} className={`career-${entry.type}`}>
                <span className="engineer-career-icon" aria-hidden="true">{CAREER_ICONS[entry.type] ?? '•'}</span>
                <span>{entry.text}</span>
                <small className="ui-muted">potez {entry.turn}</small>
              </li>
            ))}
          </ol>
        </>
      ) : null}
    </aside>
  );
}

export default EngineerDetailPanel;
