import { formatPoints } from '../../utils/simulationWarsUi';
import { describeSymbol, resolveEngagementSymbolSpec } from '../../utils/unitSymbolUi';
import UnitSymbol from '../units/UnitSymbol';
import { Chip, DataTable, GameButton, GamePanel } from '../ui';
import BattleSideSwatch from './BattleSideSwatch';

const CATEGORY_COLUMNS = [
  { key: 'label', label: 'Kategorija', rowHeader: true },
  { key: 'quantity', label: 'Kom.' },
  { key: 'attack', label: 'ATK', render: (entry) => formatPoints(entry.attack) },
  { key: 'defense', label: 'DEF', render: (entry) => formatPoints(entry.defense) },
  { key: 'health', label: 'HELTH', render: (entry) => formatPoints(entry.health) }
];
const RELEASE_LABELS = {
  voluntary_withdrawal: 'Povucena iz borbe',
  peace_agreement: 'Oslobodjena mirovnim sporazumom',
  foreign_withdrawal: 'Oslobodjena povlacenjem trece drzave iz rata',
  converted_to_holding: 'Pretvorena u holding: borbu nastavljaju njene jedinice'
};

function Engagement({ engagement }) {
  const spec = resolveEngagementSymbolSpec(engagement);
  return (
    <li className={`br-engagement${engagement.status === 'released' ? ' is-released' : ''}`}>
      <UnitSymbol spec={spec} size="sm" title={describeSymbol(spec)} />
      <span><strong>{engagement.groupName}</strong><small>{engagement.stateName} / {engagement.armyName}</small></span>
      {engagement.isUnContingent ? <Chip tone="blue">UN kontingent</Chip> : null}
      {engagement.status === 'released' ? <small>{RELEASE_LABELS[engagement.releaseReason] ?? 'Oslobodjena po zavrsetku bitke'}</small> : null}
    </li>
  );
}

// Snage jedne strane (REQ-SW-627): fondovi, naoruzanje po kategoriji (DataTable) i angazovane jedinice.
function BattleForcePanel({ role, side, stateName, participants, color, isActive, onWithdraw, isBusy }) {
  const active = side.engagements.filter((entry) => entry.status === 'active');
  const released = side.engagements.filter((entry) => entry.status !== 'active');
  return (
    <GamePanel className={`br-force is-${role}`} eyebrow={role === 'attacker' ? 'Napad' : 'Odbrana'} title={stateName} chamfered={false}>
      <p className="br-force-meta"><BattleSideSwatch color={color} /> {participants.join(', ')}</p>
      <dl className="br-force-funds">
        <div><dt>Kopneni fond</dt><dd>{formatPoints(side.groundPoints)}</dd></div>
        <div><dt>Vazdusni fond</dt><dd>{formatPoints(side.airPoints)}</dd></div>
        <div><dt>Preostalo</dt><dd>{side.remainingQuantity} kom.</dd></div>
      </dl>
      <p className="so-note">{side.pvoAttackCounted ? 'ATK PVO ulazi u vazdusni fond jer protivnik ima avione ili helikoptere.' : 'ATK PVO je iskljucen iz vazdusnog fonda jer protivnik nema avione ni helikoptere.'}</p>
      <DataTable label={`Naoruzanje po kategorijama: ${stateName}`} columns={CATEGORY_COLUMNS} rows={side.categoryTotals} rowKey="category"
        rowClassName={(entry) => (entry.quantity === 0 ? 'is-empty' : undefined)} emptyTitle="Nema naoruzanja" emptyMessage="Strana nema naoruzanja u ovoj bici." />
      <div className="br-force-head">
        <span className="ui-eyebrow">Angazovane jedinice ({active.length})</span>
        {isActive && onWithdraw && active.length ? <GameButton variant="danger" size="small" disabled={isBusy} onClick={onWithdraw}>Povuci jedinice</GameButton> : null}
      </div>
      <ul className="br-engagements">
        {active.map((engagement) => <Engagement key={engagement.id} engagement={engagement} />)}
        {active.length === 0 ? <li className="so-note">Nema aktivnih angazovanja.</li> : null}
      </ul>
      {released.length ? (
        <details className="br-released">
          <summary>Oslobodjene jedinice ({released.length})</summary>
          <ul className="br-engagements">{released.map((engagement) => <Engagement key={engagement.id} engagement={engagement} />)}</ul>
        </details>
      ) : null}
    </GamePanel>
  );
}

export default BattleForcePanel;
