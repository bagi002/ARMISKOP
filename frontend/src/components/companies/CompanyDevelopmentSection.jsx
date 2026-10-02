import { PROJECT_STATUS_LABELS, PROJECT_TYPE_LABELS } from '../../utils/companyUi';
import { categoryLabel, formatMoney, formatTurn } from '../../utils/procurementUi';

const ANNOUNCEMENT_LABELS = { expansion: 'Prosirenje kapaciteta', family: 'Nova porodica', category: 'Ulazak u kategoriju' };

// Razvoj: tehnoloski nivo po kategorijama, razvojni projekti i javne najave (REQ-SW-166, REQ-SW-167).
function CompanyDevelopmentSection({ detail }) {
  const { competencies, projects, announcements, products, timeline } = detail;
  const productName = (productId) => products.find((product) => product.id === productId)?.name ?? '-';

  return (
    <div className="companies-section-grid">
      <section className="panel-card">
        <h3>Tehnologija po kategorijama</h3>
        <table className="procurement-mini-table">
          <thead><tr><th>Kategorija</th><th>Tehnoloski nivo</th><th>Linije</th></tr></thead>
          <tbody>
            {competencies.map((entry) => (
              <tr key={entry.category}>
                <td>{categoryLabel(entry.category)}</td>
                <td>
                  <div className="companies-kpi-bar"><span style={{ width: `${Math.round(entry.techLevel * 100)}%` }} /></div>
                  {Math.round(entry.techLevel * 100)}
                </td>
                <td>{entry.hasLines ? 'Da' : 'Ne'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="panel-card">
        <h3>Najave</h3>
        {announcements.length === 0 ? <p className="muted-text">Nema najava.</p> : (
          <ul className="procurement-feed">
            {announcements.map((entry) => (
              <li key={entry.id}>
                {ANNOUNCEMENT_LABELS[entry.kind] ?? entry.kind} · {categoryLabel(entry.category)}
                <span className="muted-text"> · {formatTurn(entry.expectedTurn, timeline)}{entry.status !== 'announced' ? ' · ostvareno' : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel-card companies-wide">
        <h3>Razvojni projekti</h3>
        {projects.length === 0 ? <p className="muted-text">Nema razvojnih projekata.</p> : (
          <table className="procurement-mini-table">
            <thead><tr><th>Projekat</th><th>Kategorija</th><th>Osnova</th><th>Trosak</th><th>Pocetak</th><th>Gotovo</th><th>Status</th><th>Rezultat</th></tr></thead>
            <tbody>
              {projects.map((project) => (
                <tr key={project.id}>
                  <td>{PROJECT_TYPE_LABELS[project.projectType] ?? project.projectType}</td>
                  <td>{categoryLabel(project.category)}</td>
                  <td>{project.baseProductId ? productName(project.baseProductId) : '-'}</td>
                  <td>{formatMoney(project.cost)}</td>
                  <td>{formatTurn(project.startTurn, timeline)}</td>
                  <td>{formatTurn(project.readyTurn, timeline)}</td>
                  <td>{PROJECT_STATUS_LABELS[project.status] ?? project.status}</td>
                  <td>{project.resultProductId ? productName(project.resultProductId) : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

export default CompanyDevelopmentSection;
