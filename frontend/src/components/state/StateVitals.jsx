import { formatRoundedNumber } from '../../utils/displayNumber.js';
import { formatPercent, formatPopulation } from '../../utils/cityEconomyUi';
import { formatShare, formatSignedPopulation, resolveChangeTone, resolveEmploymentShare } from '../../utils/stateEconomyStatsUi';
import SidebarIcon from '../SidebarIcon';

function Ring({ percent, tone }) {
  const value = Math.max(0, Math.min(100, percent));
  return (
    <svg className={`vital-ring ${tone}`} viewBox="0 0 36 36" aria-hidden="true">
      <circle className="vital-ring-track" cx="18" cy="18" r="15.9155" />
      <circle className="vital-ring-arc" cx="18" cy="18" r="15.9155" strokeDasharray={`${value} ${100 - value}`} />
    </svg>
  );
}

function Vital({ icon, label, value, hint, hintTone = '', tone = '', gauge = null, onClick, title }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} className={`state-vital ${tone} ${onClick ? 'clickable' : ''}`} onClick={onClick} title={title}>
      <span className="state-vital-icon"><SidebarIcon name={icon} /></span>
      <span className="state-vital-body">
        <span className="state-vital-label">{label}</span>
        <strong className="state-vital-value">{value}</strong>
        {hint ? <span className={`state-vital-hint ${hintTone}`}>{hint}</span> : null}
      </span>
      {gauge}
    </Tag>
  );
}

function KnowledgeVital({ knowledge, onOpen }) {
  if (!knowledge) return <Vital icon="knowledge" label="Indeks znanja" value="-" hint="nema podataka" onClick={onOpen} />;
  const percent = knowledge.ratio === null ? null : knowledge.ratio * 100;
  const rank = knowledge.rank ? `#${knowledge.rank} od ${knowledge.rankedCount}` : null;
  const share = percent === null ? null : `${formatShare(percent)} proseka`;
  return (
    <Vital icon="knowledge" label="Indeks znanja" value={formatRoundedNumber(knowledge.index)}
      hint={[rank, share].filter(Boolean).join(' · ') || 'nema podataka'}
      hintTone={knowledge.isRisk ? 'negative' : percent !== null && percent >= 100 ? 'positive' : ''}
      tone={knowledge.isRisk ? 'warn' : ''}
      onClick={onOpen}
      title="Otvori obrazovanje" />
  );
}

// Cetiri glavna pokazatelja drzave; svaki otvara svoju karticu (REQ-SW-259, REQ-SW-261).
function StateVitals({ state, knowledge, armies, armyPoints, armyCategories, onOpenTab }) {
  const employedShare = resolveEmploymentShare(state.employed, state.unemployed);
  const topCategory = [...(armyCategories ?? [])].filter((category) => category.points > 0 && category.key !== 'small_arms').sort((left, right) => right.points - left.points)[0];

  return (
    <section className="state-vitals" aria-label="Vitalni znaci drzave">
      <Vital icon="people" label="Stanovnici" value={formatPopulation(state.population)}
        hint={`${formatSignedPopulation(state.lastChange)} prethodni potez`} hintTone={resolveChangeTone(state.lastChange)}
        onClick={() => onOpenTab('people')} title="Otvori stanovnistvo" />
      <Vital icon="engineers" label="Zaposlenost" value={formatPercent(employedShare)}
        hint={`${formatPopulation(state.unemployed)} bez posla`} hintTone={state.unemploymentPercent > 25 ? 'negative' : ''}
        gauge={<Ring percent={employedShare} tone={employedShare >= 75 ? 'good' : employedShare < 50 ? 'bad' : 'warn'} />}
        onClick={() => onOpenTab('people')} title="Otvori stanovnistvo" />
      <KnowledgeVital knowledge={knowledge} onOpen={() => onOpenTab('education')} />
      <Vital icon="armies" label="Vojna moc" value={`${formatRoundedNumber(armyPoints)} BP`}
        hint={`${armies.length} vojski${topCategory ? ` · najvise ${topCategory.label.toLowerCase()}` : ''}`}
        onClick={() => onOpenTab('armies')} title="Otvori vojsku" />
    </section>
  );
}

export default StateVitals;
