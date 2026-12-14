import { Link } from 'react-router-dom';
import { buildWeaponLimitOverview } from '../../../utils/memberWeaponLimitsUi';
import DashCard from '../../state/DashCard';

// Limiti KF po tipu naoruzanja za ovu drzavu i ostale clanice sa vojskom (REQ-SW-757).
function MemberWeaponLimitsCard({ simulationId, stateId, members }) {
  const overview = buildWeaponLimitOverview(members, stateId);
  if (!overview.rows.length && !overview.withoutArmy.length) return null;
  return (
    <DashCard title="Limiti po tipu naoruzanja" meta="dozvoljeno / trenutno" className="conf-card">
      {overview.rows.length ? (
        <table className="conf-weapon-limits">
          <thead>
            <tr>
              <th scope="col">Clanica</th>
              {overview.columns.map((column) => <th key={column.category} scope="col">{column.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {overview.rows.map((row) => (
              <tr key={row.stateId} className={row.isCurrent ? 'is-current' : undefined}>
                <th scope="row">
                  <Link to={`/simulations/${simulationId}/states/${row.stateId}?tab=relations&panel=confederation`}>{row.name}</Link>
                  {row.isCurrent ? <small>Ova drzava</small> : null}
                </th>
                {row.cells.map((cell) => (
                  <td key={cell.category} title={`${cell.label}: ${cell.hint}`}>
                    <span className={`tone-text-${cell.tone}`}>{cell.text}</span>
                    <small>ima {cell.held.toLocaleString('sr-RS')}</small>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {overview.withoutArmy.length ? (
        <p className="conf-hint">Bez prava na vojsku i tesko naoruzanje: {overview.withoutArmy.join(', ')}.</p>
      ) : null}
    </DashCard>
  );
}

export default MemberWeaponLimitsCard;
