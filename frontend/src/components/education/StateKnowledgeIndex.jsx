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

const SCALE_MAX = KNOWLEDGE_PULL_MAX_RATIO * 100;
const SCALE_TICKS = [
  { percent: 0, label: '0' },
  { percent: 50, label: 'prag 50%' },
  { percent: 100, label: 'prosek' },
  { percent: SCALE_MAX, label: `${SCALE_MAX}%+` }
];

function position(percent) {
  return `${(Math.min(SCALE_MAX, Math.max(0, percent)) / SCALE_MAX) * 100}%`;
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
  return (
    <div className="knowledge-scale" aria-hidden="true">
      <div className="knowledge-scale-track">
        <span className="knowledge-zone drain" style={{ width: position(50) }} />
        {percent === null ? null : <span className="knowledge-pin" style={{ left: position(percent) }} />}
      </div>
      <div className="knowledge-scale-ticks">
        {SCALE_TICKS.map((tick) => <span key={tick.percent} style={{ left: position(tick.percent) }}>{tick.label}</span>)}
      </div>
    </div>
  );
}

function KnowledgeSource({ kind, label, count, levels, points, share }) {
  return (
    <li className={`knowledge-source ${kind}`}>
      <span className="knowledge-source-dot" />
      <span className="knowledge-source-name">{label} <b>{count}</b></span>
      <span className="knowledge-source-meta">prosecan nivo {average(levels, count)}</span>
      <span className="knowledge-source-points">{formatRoundedNumber(points)} ({Math.round(share)}%)</span>
    </li>
  );
}

// Indeks znanja (REQ-SW-261): vrednost, rang, polozaj prema svetskom proseku, izvori i efekat na seljenje inzenjera.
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
      <header className="state-knowledge-head">
        <span className="state-knowledge-icon"><SidebarIcon name="knowledge" /></span>
        <span className="state-knowledge-label">Indeks znanja</span>
        {knowledge.rank ? <span className="state-knowledge-rank">#{knowledge.rank} od {knowledge.rankedCount}</span> : null}
      </header>
      <div className="state-knowledge-main">
        <strong className="state-knowledge-value">{formatRoundedNumber(knowledge.index)}</strong>
        <span className={`state-knowledge-ratio ${tone}`}>
          {percent === null ? 'svetski prosek jos ne postoji' : `${Math.round(percent)}% svetskog proseka (${formatRoundedNumber(knowledge.worldAverage)})`}
        </span>
      </div>
      <KnowledgeScale percent={percent} />
      {knowledge.index > 0 ? (
        <>
          <div className="knowledge-split" aria-hidden="true">
            <span className="university" style={{ width: `${universityShare}%` }} />
            <span className="engineer" style={{ width: `${100 - universityShare}%` }} />
          </div>
          <ul className="knowledge-sources">
            <KnowledgeSource kind="university" label="Univerziteti" count={knowledge.universityCount} levels={knowledge.universityLevels} points={universityPoints} share={universityShare} />
            <KnowledgeSource kind="engineer" label="Inzenjeri" count={knowledge.engineerCount} levels={knowledge.engineerLevels} points={engineerPoints} share={100 - universityShare} />
          </ul>
        </>
      ) : <p className="muted-text state-knowledge-empty">Drzava nema univerzitete koji rade ni inzenjere.</p>}
      <p className={`state-knowledge-effect ${tone}`}>
        {tone === 'bad'
          ? 'Ispod praga od 50% proseka: inzenjeri traze obrazovanije drzave.'
          : `Ponude poslova u ovoj drzavi vrede x${pull.toLocaleString('sr-RS', { maximumFractionDigits: 2 })} za inzenjere iz drugih zemalja.`}
      </p>
    </section>
  );
}

export default StateKnowledgeIndex;
