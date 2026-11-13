import { useMemo } from 'react';
import SidebarIcon from '../SidebarIcon';
import ArmyFillRing from './ArmyFillRing';
import { ARMY_ROOT_NODE_ID } from '../../utils/armyCommandCenterUi';
import { buildNodeFormation, formatFillPercent } from '../../utils/armyNodeFormationUi';
import { ALL_CATEGORIES, buildCategorySummary } from '../../utils/armyPageViewsUi';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { describeTurnCosts, resolveArmyTurnCosts } from '../../utils/armyTurnCostsUi';

function Vital({ icon, label, value, hint, hintTone = '', tone = '', gauge = null, title, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} className={`state-vital ${onClick ? 'clickable' : ''} ${tone}`} title={title} onClick={onClick}>
      <span className="state-vital-icon"><SidebarIcon name={icon} /></span>
      <span className="state-vital-body">
        <span className="state-vital-label">{label}</span>
        <strong className="state-vital-value">{value}</strong>
        <span className={`state-vital-hint ${hintTone}`}>{hint}</span>
      </span>
      {gauge}
    </Tag>
  );
}

function resolveFillHint(formation) {
  if (!formation) return 'nema jedinica sa formacijom';
  if (formation.missing <= 0) return 'jedinice su popunjene';
  return `fali ${formatRoundedNumber(formation.missing)} kom u ${formatRoundedNumber(formation.unitsShort)} jedinica`;
}

// Pet glavnih pokazatelja vojske na Pregledu; klik otvara Naoruzanje ili Raspored cele vojske (REQ-SW-482).
function ArmyVitals({ army, commandCenter, incoming, onOpenView }) {
  const categories = useMemo(() => buildCategorySummary(army, incoming), [army, incoming]);
  const formation = useMemo(() => buildNodeFormation(commandCenter.index, commandCenter.rootNode), [commandCenter.index, commandCenter.rootNode]);
  const strongest = [...categories].filter((category) => category.points > 0).sort((left, right) => right.points - left.points)[0];
  const typeCount = new Set((army.weaponStacks ?? []).map((stack) => stack.name)).size;
  const incomingTotal = categories.reduce((sum, category) => sum + category.incoming, 0);
  const costs = resolveArmyTurnCosts(army);
  const openRoot = (view) => onOpenView(view, { node: ARMY_ROOT_NODE_ID });

  return (
    <section className="state-vitals army-vitals" aria-label="Glavni pokazatelji vojske">
      <Vital icon="armies" label="Borbeni poeni" value={formatRoundedNumber(army.points ?? 0)}
        hint={strongest ? `najvise ${strongest.label.toLowerCase()} (${formatRoundedNumber(strongest.share)}%)` : 'bez naoruzanja u jedinicama'}
        title="Otvori naoruzanje cele vojske, sve kategorije" onClick={() => onOpenView('weapons', { node: ARMY_ROOT_NODE_ID, cat: ALL_CATEGORIES })} />
      <Vital icon="list" label="Naoruzanje" value={`${formatRoundedNumber(army.totalWeaponCount ?? 0)} kom`}
        hint={`${formatRoundedNumber(typeCount)} tipova${incomingTotal > 0 ? ` · +${formatRoundedNumber(incomingTotal)} na putu` : ''}`}
        hintTone={incomingTotal > 0 ? 'positive' : ''}
        title="Otvori naoruzanje cele vojske" onClick={() => openRoot('weapons')} />
      <Vital icon="statistics" label="Popunjenost jedinica" value={formatFillPercent(formation?.fillRatio ?? null)}
        hint={resolveFillHint(formation)} hintTone={formation && formation.missing > 0 ? 'negative' : ''}
        tone={formation && formation.fillRatio !== null && formation.fillRatio < 0.6 ? 'warn' : ''}
        gauge={formation && formation.fillRatio !== null ? <ArmyFillRing fillRatio={formation.fillRatio} /> : null}
        title="Otvori formaciju cele vojske" onClick={() => openRoot('weapons')} />
      <Vital icon="people" label="Ljudstvo" value={formatRoundedNumber(army.personnel ?? 0)}
        hint={`${formatRoundedNumber(army.soldiers ?? 0)} sa puskom`}
        title="Otvori raspored" onClick={() => openRoot('structure')} />
      <Vital icon="coins" label="Troskovi / potez" value={`${formatRoundedNumber(costs.total)} EUR`}
        hint={describeTurnCosts(costs)}
        title="Plate, odrzavanje i rate; detalji su u kartici Troskovi po potezu ispod" />
    </section>
  );
}

export default ArmyVitals;
