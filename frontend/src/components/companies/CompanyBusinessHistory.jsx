import useIndustryStatistics from '../../hooks/useIndustryStatistics';
import CompanyBusinessPanel from './CompanyBusinessPanel';

// Poslovanje kroz vreme u sekciji "Finansije" jedne firme (REQ-SW-184).
function CompanyBusinessHistory({ simulationId, companyId }) {
  const { record, error, isLoading } = useIndustryStatistics(simulationId);
  const company = record?.companies.find((entry) => entry.id === Number(companyId));

  if (error) return <section className="panel-card"><p className="form-message error">{error}</p></section>;
  if (isLoading) return <section className="panel-card"><p className="muted-text">Ucitavanje poslovanja kroz vreme...</p></section>;
  if (!company || record.turns.length === 0) {
    return <section className="panel-card"><p className="muted-text">Poslovanje kroz vreme se prikazuje posle prvog zavrsenog poteza.</p></section>;
  }
  return <CompanyBusinessPanel company={company} turns={record.turns} title="Poslovanje kroz vreme" />;
}

export default CompanyBusinessHistory;
