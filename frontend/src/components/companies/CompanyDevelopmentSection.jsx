import { PROJECT_STATUS_LABELS, PROJECT_TYPE_LABELS } from '../../utils/companyUi';
import { categoryLabel, formatMoney, formatTurn } from '../../utils/procurementUi';
import { Chip, DataTable, EmptyState, FillBar, GamePanel } from '../ui';

const ANNOUNCEMENT_LABELS = { expansion: 'Prosirenje kapaciteta', family: 'Nova porodica', category: 'Ulazak u kategoriju' };

// Razvoj: tehnoloski nivo po kategorijama, razvojni projekti i javne najave (REQ-SW-166, REQ-SW-167, REQ-SW-633).
function CompanyDevelopmentSection({ detail }) {
  const { competencies, projects, announcements, products, timeline } = detail;
  const productName = (productId) => products.find((product) => product.id === productId)?.name ?? '-';

  const techColumns = [
    { key: 'category', label: 'Kategorija', render: (entry) => categoryLabel(entry.category) },
    {
      key: 'techLevel', label: 'Tehnoloski nivo',
      render: (entry) => (
        <span className="co-bar-cell"><FillBar ratio={entry.techLevel} label={`Tehnoloski nivo: ${categoryLabel(entry.category)}`} />{Math.round(entry.techLevel * 100)}</span>
      )
    },
    { key: 'hasLines', label: 'Linije', render: (entry) => (entry.hasLines ? 'Da' : 'Ne') }
  ];
  const projectColumns = [
    { key: 'type', label: 'Projekat', render: (project) => PROJECT_TYPE_LABELS[project.projectType] ?? project.projectType },
    { key: 'category', label: 'Kategorija', render: (project) => categoryLabel(project.category) },
    { key: 'base', label: 'Osnova', render: (project) => (project.baseProductId ? productName(project.baseProductId) : '-') },
    { key: 'cost', label: 'Trosak', render: (project) => formatMoney(project.cost) },
    { key: 'startTurn', label: 'Pocetak', render: (project) => formatTurn(project.startTurn, timeline) },
    { key: 'readyTurn', label: 'Gotovo', render: (project) => formatTurn(project.readyTurn, timeline) },
    { key: 'status', label: 'Status', sortable: true,
      render: (project) => <Chip tone={{ active: 'gold', done: 'green', cancelled: 'red' }[project.status]}>
        {PROJECT_STATUS_LABELS[project.status] ?? project.status}
      </Chip> },
    { key: 'result', label: 'Rezultat', longText: true, render: (project) => (project.resultProductId ? productName(project.resultProductId) : '-') }
  ];

  return (
    <div className="companies-section-grid">
      <GamePanel eyebrow="Razvoj" title="Tehnologija po kategorijama" chamfered={false}>
        <DataTable columns={techColumns} rows={competencies} rowKey="category" label="Tehnologija po kategorijama" emptyTitle="Nema kategorija" />
      </GamePanel>

      <GamePanel eyebrow="Razvoj" title="Najave" chamfered={false}>
        {announcements.length === 0 ? <EmptyState title="Nema najava" /> : (
          <ul className="procurement-feed">
            {announcements.map((entry) => (
              <li key={entry.id}>
                {ANNOUNCEMENT_LABELS[entry.kind] ?? entry.kind} · {categoryLabel(entry.category)}
                <span className="ui-muted"> · {formatTurn(entry.expectedTurn, timeline)}{entry.status !== 'announced' ? ' · ostvareno' : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </GamePanel>

      <GamePanel eyebrow="Razvoj" title="Razvojni projekti" chamfered={false} className="companies-wide">
        <DataTable columns={projectColumns} rows={projects} label="Razvojni projekti" emptyTitle="Nema razvojnih projekata" />
      </GamePanel>
    </div>
  );
}

export default CompanyDevelopmentSection;
