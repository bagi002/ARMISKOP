import { SIGNAL_LABELS, formatMoney, formatPercent, formatSignedPercent } from '../../utils/procurementUi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import CompanyMetrics from './CompanyMetrics';
import IndustryCompanyCard from './IndustryCompanyCard';
import MarketPolicyEditor from './MarketPolicyEditor';

// Kartica „Industrija“: sve firme na jednom mestu, trzisni signali i globalna politika (REQ-SW-172, REQ-SW-175).
function IndustryOverview({ simulationId, industry, onPolicyChanged }) {
  const signals = industry.signals ?? {};
  const { isMultiplayer } = useMultiplayer();
  const total = (read) => industry.companies.reduce((sum, company) => sum + Number(read(company) || 0), 0);
  const profit = total((company) => company.finance.operatingProfit4);

  return (
    <>
      <section className="panel-card" aria-label="Pregled industrije">
        <CompanyMetrics items={[
          { label: 'Kompanije', value: industry.companies.length },
          { label: 'Ukupan novac', value: formatMoney(total((company) => company.cash)) },
          { label: 'Dobit · 4 poteza', value: formatMoney(profit), negative: profit < 0 },
          { label: 'Prihod · 4 poteza', value: formatMoney(total((company) => company.finance.revenue4)) }
        ]} />
      </section>
      <section className="panel-card companies-signals">
        <p>
          Potez {industry.timeline.turn} ({String(industry.timeline.month).padStart(2, '0')}/{industry.timeline.year})
          {industry.timeline.isAnnualReview ? ' · godisnja revizija planova' : ''}
          {` · ${industry.companies.filter((company) => ['caution', 'crisis'].includes(company.status)).length} kompanija za pracenje`}
        </p>
        <p className="muted-text">
          {SIGNAL_LABELS.war}: {formatPercent(signals.war, 0)} drzava u ratu · {SIGNAL_LABELS.budget}: {formatSignedPercent(signals.budget)} ·
          ucenje agenata {industry.policy?.learningEnabled ? 'ukljuceno' : 'iskljuceno'}
        </p>
      </section>
      <div className="companies-grid">
        {industry.companies.map((company) => <IndustryCompanyCard key={company.id} simulationId={simulationId} company={company} />)}
      </div>
      {isMultiplayer ? null : (
        <details className="panel-card companies-disclosure">
          <summary>GM podesavanja trzista <span>Globalna pravila cijena i ucenja</span></summary>
          <MarketPolicyEditor simulationId={simulationId} onSaved={onPolicyChanged} />
        </details>
      )}
    </>
  );
}

export default IndustryOverview;
