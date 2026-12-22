import {
  KNOWLEDGE_ENGINEER_BASE,
  KNOWLEDGE_ENGINEER_PER_LEVEL,
  KNOWLEDGE_PULL_MAX_RATIO,
  KNOWLEDGE_UNIVERSITY_BASE,
  KNOWLEDGE_UNIVERSITY_PER_LEVEL,
  resolveKnowledgePull
} from '../../../../shared/education/index.js';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { SegmentFillBar } from '../ui';

const SCALE_MAX = KNOWLEDGE_PULL_MAX_RATIO * 100;
const formatRule = (value) => value.toLocaleString('sr-RS', { maximumFractionDigits: 2 });
const KNOWLEDGE_RULE = `Bodovi: univerzitet ${KNOWLEDGE_UNIVERSITY_BASE} + ${KNOWLEDGE_UNIVERSITY_PER_LEVEL} × nivo; `
  + `inženjer ${KNOWLEDGE_ENGINEER_BASE ? `${formatRule(KNOWLEDGE_ENGINEER_BASE)} + ` : ''}${formatRule(KNOWLEDGE_ENGINEER_PER_LEVEL)} × nivo `
  + '(viši nivo vrijedi više: inženjer nivoa 10 donosi 5 puta više od inženjera nivoa 2).';

const scaleX = (percent) => (Math.min(SCALE_MAX, Math.max(0, percent)) / SCALE_MAX) * 100;
const average = (total, count) => (count > 0 ? (total / count).toLocaleString('sr-RS', { maximumFractionDigits: 1 }) : '—');

// Indeks znanja na Komandnom stolu bez dupliranih KPI kartica (REQ-SW-1333).
function StateKnowledgeDeskBlock({ knowledge }) {
  if (!knowledge) return null;
  const percent = knowledge.ratio === null ? null : knowledge.ratio * 100;
  const tone = percent === null ? '' : percent < 50 ? 'bad' : percent >= 100 ? 'good' : 'warn';
  const pinX = percent === null ? null : scaleX(percent);
  const universityPoints = KNOWLEDGE_UNIVERSITY_BASE * knowledge.universityCount + KNOWLEDGE_UNIVERSITY_PER_LEVEL * knowledge.universityLevels;
  const engineerPoints = KNOWLEDGE_ENGINEER_BASE * knowledge.engineerCount + KNOWLEDGE_ENGINEER_PER_LEVEL * knowledge.engineerLevels;
  const universityShare = knowledge.index > 0 ? (universityPoints / knowledge.index) * 100 : 0;
  const pull = resolveKnowledgePull(knowledge.index, knowledge.worldAverage);

  return (
    <section id="state-knowledge" className={`ks-people-knowledge${tone ? ` is-${tone}` : ''}`} aria-label="Indeks znanja">
      <div className="ks-people-subhead">
        <h4>Indeks znanja</h4>
        <span>
          <strong>{formatRoundedNumber(knowledge.index)}</strong>
          {percent !== null ? ` (${Math.round(percent)}% prosjeka)` : ''}
          {knowledge.rank ? ` · #${knowledge.rank}/${knowledge.rankedCount}` : ''}
        </span>
      </div>
      <div className="ks-people-kscale" aria-hidden="true">
        <div className="ks-people-ktrack-wrap">
          <svg viewBox="0 0 100 10" preserveAspectRatio="none">
            <rect className="ks-people-ktrack" width="100" height="8" y="1" />
            <rect className="ks-people-kdrain" width={scaleX(50)} height="8" y="1" />
          </svg>
          {pinX !== null ? (
            <span className="ks-people-kpin" style={{ left: `clamp(5px, ${pinX}%, calc(100% - 5px))` }} />
          ) : null}
        </div>
        <div className="ks-people-kticks">
          <span>0</span><span>prag 50%</span><span>prosjek 100%</span><span>{SCALE_MAX}%+</span>
        </div>
      </div>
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
          <ul className="ks-people-ksources">
            <li>
              <i className="is-uni" aria-hidden="true" />
              <span>Univerziteti <strong>{knowledge.universityCount}</strong> (pr. niv. {average(knowledge.universityLevels, knowledge.universityCount)})</span>
              <b>{formatRoundedNumber(universityPoints)} ({Math.round(universityShare)}%)</b>
            </li>
            <li>
              <i className="is-eng" aria-hidden="true" />
              <span>Inženjeri <strong>{knowledge.engineerCount}</strong> (pr. niv. {average(knowledge.engineerLevels, knowledge.engineerCount)})</span>
              <b>{formatRoundedNumber(engineerPoints)} ({Math.round(100 - universityShare)}%)</b>
            </li>
          </ul>
          <details className="ks-people-rule">
            <summary>Pravilo bodova</summary>
            <p>{KNOWLEDGE_RULE}</p>
          </details>
        </>
      ) : <p className="ks-tone-quiet ks-people-note">Država nema univerzitete koji rade ni inženjere.</p>}
      <p className={`ks-people-effect${tone === 'bad' ? ' is-bad' : ''}`}>
        {tone === 'bad'
          ? 'Ispod praga od 50% prosjeka: inženjeri traže obrazovanije države.'
          : `Ponude poslova u ovoj državi vrijede ×${pull.toLocaleString('sr-RS', { maximumFractionDigits: 2 })} za inženjere iz drugih zemalja.`}
      </p>
    </section>
  );
}

export default StateKnowledgeDeskBlock;
