import { GOAL_KEYS, GOAL_LABELS } from '../../utils/companyUi';
import { formatMoney, formatPercent, formatTurn } from '../../utils/procurementUi';
import { Chip, DataTable, EmptyState, FillBar, GamePanel } from '../ui';

const BUYER_CLASS_HINTS = { A: 'pouzdan platisa', B: 'uglavnom plaća', C: 'rizican', D: 'samo uz visok avans' };

function buildGoalColumns(company) {
  return [
    {
      key: 'goal', label: 'Cilj',
      render: (key) => <>{GOAL_LABELS[key]}{key === company.weakestGoal ? <> <Chip tone="gold">najslabiji</Chip></> : null}</>
    },
    { key: 'weight', label: 'Težina', render: (key) => formatPercent(company.goals?.[key] ?? 0, 0) },
    {
      key: 'kpi', label: 'Ostvarenje',
      render: (key) => (
        <span className="co-bar-cell"><FillBar motionKey={`cilj:${key}`} ratio={company.kpis?.[key] ?? 0} label={`Ostvarenje: ${GOAL_LABELS[key]}`} />{formatPercent(company.kpis?.[key] ?? 0, 0)}</span>
      )
    },
    { key: 'share', label: 'Doprinos skoru', render: (key) => formatPercent(Number(company.goals?.[key] ?? 0) * Number(company.kpis?.[key] ?? 0), 1) }
  ];
}

const BUYER_COLUMNS = [
  { key: 'name', label: 'Država', render: (buyer) => `${buyer.name}${buyer.marketBan ? ' (UN zabrana)' : ''}` },
  { key: 'budget', label: 'Budžet', render: (buyer) => formatMoney(buyer.budget) },
  { key: 'income', label: 'Prihod/pot.', render: (buyer) => formatMoney(buyer.income) },
  { key: 'atWar', label: 'U ratu', render: (buyer) => (buyer.atWar ? 'Da' : 'Ne') },
  { key: 'paymentProbability', label: 'Vjerovatnoća plaćanja', render: (buyer) => (buyer.paymentProbability === null ? 'nema istorije' : formatPercent(buyer.paymentProbability, 0)) },
  { key: 'buyerClass', label: 'Klasa', render: (buyer) => (buyer.buyerClass ? `${buyer.buyerClass} · ${BUYER_CLASS_HINTS[buyer.buyerClass] ?? ''}` : '-') }
];

// Pregled: KPI po ciljevima, poslednja odluka uprave i procena platezne sposobnosti kupaca (REQ-SW-165, REQ-SW-170, REQ-SW-633).
function CompanyOverviewSection({ detail }) {
  const { company, decisions, buyers, timeline } = detail;
  const summary = decisions.find((decision) => decision.actionType === 'BOARD_SUMMARY');

  return (
    <div className="companies-section-grid">
      <GamePanel as="details" className="companies-disclosure" chamfered={false}>
        <summary>Ciljevi i ostvarenje <span>Skor {formatPercent(company.goalScore, 0)}</span></summary>
        <DataTable columns={buildGoalColumns(company)} rows={GOAL_KEYS} rowKey={(key) => key} label="Ciljevi i ostvarenje"
          rowClassName={(key) => (key === company.weakestGoal ? 'companies-row-highlight' : undefined)} />
        <p className="so-note">Težine mijenja GM u sekciji „Agent“; najslabiji cilj određuje polugu sljedećeg eksperimenta.</p>
      </GamePanel>

      <GamePanel eyebrow="Uprava" title="Posljednja sjednica uprave" chamfered={false}>
        {summary ? (
          <>
            <p>{summary.reason}</p>
            <p className="so-note">{formatTurn(summary.turn, timeline)} · odluke po pravilima i parametrima firme</p>
          </>
        ) : <EmptyState title="Uprava još nije zasjedala" message="Sjednica je poslije svakog poteza." />}
        <dl className="procurement-variant-facts">
          <div><dt>Prihod (4 pot.)</dt><dd>{formatMoney(company.finance.revenue4)}</dd></div>
          <div><dt>Dobit (4 pot.)</dt><dd>{formatMoney(company.finance.operatingProfit4)}</dd></div>
          <div><dt>Kapacitet</dt><dd>{Math.round(company.capacityPoints)} bod./pot.</dd></div>
          <div><dt>Isporuke na vrijeme</dt><dd>{formatPercent(company.onTimeRate, 0)}</dd></div>
        </dl>
      </GamePanel>

      <GamePanel eyebrow="Kupci" title="Kupci: procjena plaćanja" chamfered={false} className="companies-wide">
        <DataTable columns={BUYER_COLUMNS} rows={buyers} rowKey="stateId" label="Procjena plaćanja kupaca"
          emptyTitle="Nema kupaca" emptyMessage="Još nema država kupaca u ovoj simulaciji." />
      </GamePanel>
    </div>
  );
}

export { BUYER_COLUMNS, buildGoalColumns };
export default CompanyOverviewSection;
