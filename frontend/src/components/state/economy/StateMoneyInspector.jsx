import { resolvePotMeta } from '../../../utils/stateBudgetPotsUi';
import { formatSettlementAmount, resolveEntryDestination } from '../../../utils/stateSettlementDeskUi';
import { GameButton } from '../../ui';
import ConfederationKeepDetail from './ConfederationKeepDetail';

const percent = (value) => value == null ? '—' : `${value}%`;

function BudgetPotDetail({ pot, canEdit, onTransfer }) {
  if (!pot) return null;
  return (
    <section className="ks-budget-pot-detail">
      <h4>{pot.label}</h4>
      <p className="ks-tone-quiet">{resolvePotMeta(pot.key).pays}</p>
      <dl>
        <div><dt>Trenutno u kasi</dt><dd>{formatSettlementAmount(pot.balance)}</dd></div>
        <div><dt>Dospjele obaveze</dt><dd>{formatSettlementAmount(pot.mandatory)}</dd></div>
        {pot.factoryKeep > 0 ? <div title="Bez ovog ulaganja fabrike gube nivo, radna mjesta i prihod. U konfederaciji dio plaćaju i republike."><dt>Čuvanje nivoa fabrika po potezu</dt><dd>{formatSettlementAmount(pot.factoryKeep)}</dd></div> : null}
        {pot.planned > 0 ? <div><dt>Planirana ulaganja ministra</dt><dd>{formatSettlementAmount(pot.planned)}</dd></div> : null}
        <div><dt>Obavezni minimum</dt><dd>{percent(pot.minimumShare)}</dd></div>
      </dl>
      {pot.confederationKeep ? <ConfederationKeepDetail keep={pot.confederationKeep} /> : null}
      <table className="ui-table ks-budget-pot-preview">
        <thead><tr><th scope="col">Sljedeći obračun</th><th scope="col">Važi sada</th>{canEdit ? <th scope="col">Ako sačuvaš</th> : null}</tr></thead>
        <tbody>
          <tr><th scope="row">Udio u prilivu</th><td>{percent(pot.share)}</td>{canEdit ? <td>{percent(pot.applied)}</td> : null}</tr>
          <tr><th scope="row">Očekivani priliv</th><td>{formatSettlementAmount(pot.currentIncome)}</td>{canEdit ? <td>{formatSettlementAmount(pot.draftIncome)}</td> : null}</tr>
          <tr><th scope="row">Poslije obračuna</th><td>{formatSettlementAmount(pot.currentAfterPlan)}</td>{canEdit ? <td>{formatSettlementAmount(pot.draftIncome === null ? null : pot.after)}</td> : null}</tr>
        </tbody>
      </table>
      <div className="ks-finance-actions">
        {pot.key === 'military' && canEdit ? <GameButton size="small" to={{ search: '?tab=defense&defenseView=budgets' }}>Budžeti vojski</GameButton> : null}
        {canEdit ? <GameButton size="small" onClick={() => onTransfer(pot.key)}>Prenesi između kasa</GameButton> : null}
      </div>
    </section>
  );
}

function SettlementEntryDetail({ entry, views, onOpenView, onOpenLedger }) {
  if (!entry) return <p>Detalj će se prikazati kad postoji stavka obračuna.</p>;
  const destination = resolveEntryDestination(entry, views);
  return (
    <>
      <p className="ks-tone-quiet">{entry.kind === 'income' ? 'Očekivani priliv' : 'Dospjelo plaćanje'}{entry.isEstimate ? ' · procjena' : ''}</p>
      <h5>{entry.label}</h5>
      <strong className="ks-economy-entry-amount">{formatSettlementAmount(entry.amount)}</strong>
      {entry.detail ? <p>{entry.detail}</p> : null}
      <GameButton size="small" onClick={() => destination.kind ? onOpenLedger(destination.kind) : onOpenView(destination.key, entry.key)}>
        {destination.label}
      </GameButton>
    </>
  );
}

export { BudgetPotDetail, SettlementEntryDetail };
