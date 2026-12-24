import {
  KNOWLEDGE_ENGINEER_BASE,
  KNOWLEDGE_ENGINEER_PER_LEVEL,
  KNOWLEDGE_PULL_MAX_RATIO,
  KNOWLEDGE_UNIVERSITY_BASE,
  KNOWLEDGE_UNIVERSITY_PER_LEVEL,
  resolveKnowledgePull
} from '../../../../shared/education/index.js';
import { formatRoundedNumber } from '../../utils/displayNumber';
import SidebarIcon from '../SidebarIcon';
import { SegmentFillBar, StatTile } from '../ui';

const SCALE_MAX = KNOWLEDGE_PULL_MAX_RATIO * 100;
const formatRule = (value) => value.toLocaleString('sr-RS', { maximumFractionDigits: 2 });
// Pravilo bodova (Issue #350): inzenjer vrijedi srazmjerno nivou.
const KNOWLEDGE_RULE = `Bodovi: univerzitet ${KNOWLEDGE_UNIVERSITY_BASE} + ${KNOWLEDGE_UNIVERSITY_PER_LEVEL} x nivo; `
  + `inženjer ${KNOWLEDGE_ENGINEER_BASE ? `${formatRule(KNOWLEDGE_ENGINEER_BASE)} + ` : ''}${formatRule(KNOWLEDGE_ENGINEER_PER_LEVEL)} x nivo `
  + '(viši nivo vrijedi više: inženjer nivoa 10 donosi 5 puta više od inženjera nivoa 2).';
const SCALE_TICKS = [
  { percent: 0, label: '0' },
  { percent: 50, label: 'prag 50%' },
  { percent: 100, label: 'prosjek' },
  { percent: SCALE_MAX, label: `${SCALE_MAX}%+` }
];

function scaleX(percent) {
  return (Math.min(SCALE_MAX, Math.max(0, percent)) / SCALE_MAX) * 100;
}

function average(total, count) {
  return count > 0 ? (total / count).toLocaleString('sr-RS', { maximumFractionDigits: 1 }) : '-';
}

function resolveTone(percent) {
  if (percent === null) return '';
  if (percent < 50) return 'bad';
  return percent >= 100 ? 'good' : 'warn';
}

// Skala prema svetskom proseku: zona odliva (< 50%), oko proseka i zona najvece privlacnosti (do 300%).
function KnowledgeScale({ percent }) {
  const pinX = percent === null ? null : Math.min(96, Math.max(4, scaleX(percent)));
  return (
    <div className="knowledge-scale" aria-hidden="true">
      <svg className="knowledge-scale-svg" viewBox="0 0 100 10" preserveAspectRatio="none">
        <rect className="knowledge-scale-track" width="100" height="8" y="1" />
        <rect className="knowledge-zone drain" width={scaleX(50)} height="8" y="1" />
        {pinX === null ? null : <circle className="knowledge-pin" cx={pinX} cy="5" r="4" />}
      </svg>
      <div className="knowledge-scale-ticks">
        {SCALE_TICKS.map((tick) => (
          <span key={tick.percent} className={`tick-${tick.percent}`}>{tick.label}</span>
        ))}
      </div>
    </div>
  );
}

function KnowledgeSource({ kind, label, count, levels, points, share }) {
  return (
    <li className={`knowledge-source ${kind}`}>
      <span className="knowledge-source-dot" />
      <span className="knowledge-source-name">{label} <b>{count}</b></span>
      <span className="knowledge-source-meta">prosječan nivo {average(levels, count)}</span>
      <span className="knowledge-source-points">{formatRoundedNumber(points)} ({Math.round(share)}%)</span>
    </li>
  );
}

// Indeks znanja (REQ-SW-261, REQ-SW-630): StatTile + SVG skala, izvori, pravilo bodova (#350) i efekat na seljenje.
function StateKnowledgeIndex({ knowledge }) {
  if (!knowledge) return null;
  const percent = knowledge.ratio === null ? null : knowledge.ratio * 100;
  const tone = resolveTone(percent);
  const universityPoints = KNOWLEDGE_UNIVERSITY_BASE * knowledge.universityCount + KNOWLEDGE_UNIVERSITY_PER_LEVEL * knowledge.universityLevels;
  const engineerPoints = KNOWLEDGE_ENGINEER_BASE * knowledge.engineerCount + KNOWLEDGE_ENGINEER_PER_LEVEL * knowledge.engineerLevels;
  const universityShare = knowledge.index > 0 ? (universityPoints / knowledge.index) * 100 : 0;
  const pull = resolveKnowledgePull(knowledge.index, knowledge.worldAverage);

  return (
    <section id="state-knowledge" className={`state-knowledge ${tone}`} aria-label="Indeks znanja">
      <div className="state-knowledge-tiles">
        <StatTile
          label="Indeks znanja"
          value={formatRoundedNumber(knowledge.index)}
          hint={knowledge.rank ? `#${knowledge.rank} od ${knowledge.rankedCount}` : 'bez ranga'}
          tone={tone === 'bad' ? 'red' : tone === 'good' ? 'green' : 'neutral'}
        />
        <StatTile
          label="% svjetskog prosjeka"
          value={percent === null ? '—' : `${Math.round(percent)}%`}
          hint={percent === null ? 'svjetski prosjek još ne postoji' : `prosjek ${formatRoundedNumber(knowledge.worldAverage)}`}
          tone={tone === 'bad' ? 'red' : tone === 'good' ? 'green' : 'neutral'}
        />
      </div>
      <header className="state-knowledge-head">
        <span className="state-knowledge-icon"><SidebarIcon name="knowledge" /></span>
        <span className="state-knowledge-label">Položaj prema svjetskom prosjeku</span>
      </header>
      <KnowledgeScale percent={percent} />
      {knowledge.index > 0 ? (
        <>
          <SegmentFillBar
            className="knowledge-split"
            label="Izvori indeksa znanja"
            segments={[
              { key: 'university', className: 'university', width: universityShare },
              { key: 'engineer', className: 'engineer', width: 100 - universityShare }
            ]}
          />
          <ul className="knowledge-sources">
            <KnowledgeSource kind="university" label="Univerziteti" count={knowledge.universityCount} levels={knowledge.universityLevels} points={universityPoints} share={universityShare} />
            <KnowledgeSource kind="engineer" label="Inženjeri" count={knowledge.engineerCount} levels={knowledge.engineerLevels} points={engineerPoints} share={100 - universityShare} />
          </ul>
          <p className="ui-muted state-knowledge-rule">{KNOWLEDGE_RULE}</p>
        </>
      ) : <p className="ui-muted state-knowledge-empty">Država nema univerzitete koji rade ni inženjere.</p>}
      <p className={`state-knowledge-effect ${tone}`}>
        {tone === 'bad'
          ? 'Ispod praga od 50% prosjeka: inženjeri traže obrazovanije države.'
          : `Ponude poslova u ovoj državi vrijede x${pull.toLocaleString('sr-RS', { maximumFractionDigits: 2 })} za inženjere iz drugih zemalja.`}
      </p>
    </section>
  );
}

export default StateKnowledgeIndex;
