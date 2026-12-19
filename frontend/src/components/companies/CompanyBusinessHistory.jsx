import useIndustryStatistics from '../../hooks/useIndustryStatistics';
import { EmptyState, ErrorState, GamePanel, LoadingState } from '../ui';
import CompanyBusinessPanel from './CompanyBusinessPanel';

// Poslovanje kroz vreme u sekciji "Finansije" jedne firme (REQ-SW-184, REQ-SW-633).
function CompanyBusinessHistory({ simulationId, companyId }) {
  const { record, error, isLoading } = useIndustryStatistics(simulationId);
  const company = record?.companies.find((entry) => entry.id === Number(companyId));

  if (error) return <GamePanel><ErrorState message={error} /></GamePanel>;
  if (isLoading) return <GamePanel><LoadingState message="Učitavanje poslovanja kroz vrijeme…" /></GamePanel>;
  if (!company || record.turns.length === 0) {
    return (
      <GamePanel>
        <EmptyState title="Još nema poslovanja" message="Poslovanje kroz vrijeme se prikazuje poslije prvog završenog poteza." />
      </GamePanel>
    );
  }
  return <CompanyBusinessPanel company={company} turns={record.turns} title="Poslovanje kroz vrijeme" />;
}

export default CompanyBusinessHistory;
