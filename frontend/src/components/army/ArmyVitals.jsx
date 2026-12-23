import { useMemo } from 'react';
import { StatTile } from '../ui';
import ArmyFillRing from './ArmyFillRing';
import { ARMY_ROOT_NODE_ID } from '../../utils/armyCommandCenterUi';
import { buildNodeFormation, formatFillWithShortage } from '../../utils/armyNodeFormationUi';
import { ALL_CATEGORIES } from '../../utils/armyPageViewsUi';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { describeTurnCosts, resolveArmyTurnCosts } from '../../utils/armyTurnCostsUi';

function Vital({ icon, label, value, hint, hintTone = '', tone = '', gauge = null, title, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} className="army-vital" title={title} onClick={onClick}>
      <StatTile label={label} value={value} hint={hint} tone={tone === 'warn' ? 'gold' : 'neutral'} />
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
function ArmyVitals({ army, commandCenter, categories, onOpenView, desk }) {
  const formation = useMemo(() => buildNodeFormation(commandCenter.index, commandCenter.rootNode), [commandCenter.index, commandCenter.rootNode]);
  const strongest = [...categories].filter((category) => category.points > 0).sort((left, right) => right.points - left.points)[0];
  const typeCount = new Set((army.weaponStacks ?? []).map((stack) => stack.name)).size;
  const incomingTotal = categories.reduce((sum, category) => sum + category.incoming, 0);
  const costs = resolveArmyTurnCosts(army);
  const openRoot = (view) => onOpenView(view, { node: ARMY_ROOT_NODE_ID });

  const points = Number(army.points ?? 0);
  const rawPoints = Number(army.rawPoints ?? points);
  const hasReserveDiff = Math.abs(rawPoints - points) >= 0.5;
  const pointsHint = strongest
    ? `najviše ${strongest.label.toLowerCase()} (${formatRoundedNumber(strongest.share)}%)${hasReserveDiff ? ` · sa Rezervom ${formatRoundedNumber(rawPoints)}` : ''}`
    : 'bez naoružanja u jedinicama';

  return (
    <section className="army-vitals" aria-label="Glavni pokazatelji vojske">
      <Vital icon="armies" label="Borbeni poeni" value={formatRoundedNumber(points)}
        hint={pointsHint}
        title="Snaga aktivnih jedinica (rezervni sastav 60%, Rezerva bez ljudstva 0% — isti račun kao Pregled, Države i UN). Klik otvara naoružanje cijele vojske."
        onClick={() => onOpenView('weapons', { node: ARMY_ROOT_NODE_ID, cat: ALL_CATEGORIES })} />
      <Vital icon="list" label="Naoružanje" value={`${formatRoundedNumber(army.totalWeaponCount ?? 0)} kom`}
        hint={`${formatRoundedNumber(typeCount)} tipova${incomingTotal > 0 ? ` · +${formatRoundedNumber(incomingTotal)} na putu` : ''}`}
        hintTone={incomingTotal > 0 ? 'positive' : ''}
        title="Otvori naoružanje cijele vojske" onClick={() => openRoot('weapons')} />
      <Vital icon="statistics" label="Popunjenost jedinica" value={formatFillWithShortage(formation?.fillRatio ?? null, formation?.missing)}
        hint={resolveFillHint(formation)} hintTone={formation && formation.missing > 0 ? 'negative' : ''}
        tone={formation && formation.fillRatio !== null && formation.fillRatio < 0.6 ? 'warn' : ''}
        gauge={formation && formation.fillRatio !== null ? <ArmyFillRing fillRatio={formation.fillRatio} /> : null}
        title="Otvori formaciju cijele vojske" onClick={() => onOpenView('weapons', { node: ARMY_ROOT_NODE_ID, formation: desk })} />
      <Vital icon="people" label="Ljudstvo" value={formatRoundedNumber(army.personnel ?? 0)}
        hint={`${formatRoundedNumber(army.soldiers ?? 0)} sa puškom`}
        title="Otvori raspored" onClick={() => openRoot('structure')} />
      <Vital icon="coins" label="Troškovi / potez" value={`${formatRoundedNumber(costs.total)} EUR`}
        hint={describeTurnCosts(costs)}
        title="Plate, održavanje i rate; detalji su u kartici Troškovi po potezu ispod" />
    </section>
  );
}

export default ArmyVitals;
