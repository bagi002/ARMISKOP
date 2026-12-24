import { useSearchParams } from 'react-router-dom';
import { withParam } from '../../utils/engineerFilters';
import { COMPANY_STATUS_LABELS } from '../../utils/companyUi';
import { SIGNAL_LABELS, formatMoney, formatPercent, formatSignedPercent } from '../../utils/procurementUi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { EmptyState, GamePanel } from '../ui';
import CompanyMetrics from './CompanyMetrics';
import IndustryCompanyCard from './IndustryCompanyCard';
import IndustryRankingTable from './IndustryRankingTable';
import MarketPolicyEditor from './MarketPolicyEditor';
import { matchesSearch } from '../../utils/searchText';

// Kartica „Industrija“: sve firme na jednom mestu, trzisni signali i globalna politika (REQ-SW-172, REQ-SW-175).
function IndustryOverview({ simulationId, industry, companyPath, onPolicyChanged }) {
  const signals = industry.signals ?? {};
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const visible = industry.companies.filter((company) => (
    (!status || company.status === status)
    && matchesSearch(query, company.name)
  ));
  const setFilter = (key, value) => setParams((current) => withParam(current, key, value), { replace: true });
  const { canUseGmTools } = useMultiplayer();
  const total = (read) => industry.companies.reduce((sum, company) => sum + Number(read(company) || 0), 0);
  const profit = total((company) => company.finance.operatingProfit4);

  return (
    <>
      <GamePanel eyebrow="Industrija" title="Pregled" aria-label="Pregled industrije">
        <CompanyMetrics items={[
          { label: 'Kompanije', value: industry.companies.length },
          { label: 'Ukupan novac', value: formatMoney(total((company) => company.cash)) },
          { label: 'Dobit · 4 poteza', value: formatMoney(profit), negative: profit < 0 },
          { label: 'Prihod · 4 poteza', value: formatMoney(total((company) => company.finance.revenue4)) }
        ]} />
      </GamePanel>
      <GamePanel className="companies-signals" chamfered={false}>
        <p>
          Potez {industry.timeline.turn} ({String(industry.timeline.month).padStart(2, '0')}/{industry.timeline.year})
          {industry.timeline.isAnnualReview ? ' · godišnja revizija planova' : ''}
          {` · ${industry.companies.filter((company) => ['caution', 'crisis'].includes(company.status)).length} kompanija za praćenje`}
        </p>
        <p className="ui-muted">
          {SIGNAL_LABELS.war}: {formatPercent(signals.war, 0)} država u ratu · {SIGNAL_LABELS.budget}: {formatSignedPercent(signals.budget)} ·
          učenje agenata {industry.policy?.learningEnabled ? 'uključeno' : 'isključeno'}
        </p>
      </GamePanel>
      <GamePanel title="Registar kompanija" chamfered={false}>
        <div className="dossier-toolbar">
          <input type="search" className="dossier-search" value={query} aria-label="Pretraga kompanija" placeholder="Traži po nazivu"
            onChange={(event) => setFilter('q', event.target.value)} />
          <select className="dossier-select" value={status} aria-label="Status kompanije" onChange={(event) => setFilter('status', event.target.value)}>
            <option value="">Svi statusi</option>
            {Object.entries(COMPANY_STATUS_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <span className="dossier-count" role="status">{visible.length} od {industry.companies.length} kompanija</span>
        </div>
        {visible.length ? (
          <div className="companies-grid">
            {visible.map((company) => <IndustryCompanyCard key={company.id} detailPath={companyPath(company.id)} company={company} />)}
          </div>
        ) : <EmptyState title="Nema rezultata" message="Nijedna kompanija ne odgovara filterima." />}
      </GamePanel>
      {visible.length ? <IndustryRankingTable companyPath={companyPath} companies={visible} /> : null}
      {canUseGmTools ? (
        <GamePanel as="details" className="companies-disclosure" chamfered={false}>
          <summary>GM podešavanja tržišta <span>Globalna pravila cijena i učenja</span></summary>
          <MarketPolicyEditor simulationId={simulationId} onSaved={onPolicyChanged} />
        </GamePanel>
      ) : null}
    </>
  );
}

export default IndustryOverview;
