import UnConfirmAction from './UnConfirmAction';
import UnEntityBadge from './UnEntityBadge';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { categoryLabelByValue, formatUnInGameDate } from '../utils/simulationUnUi';

function resolveRestrictionSummary(complianceRow) {
  if (!complianceRow) {
    return 'Bez ogranicenja';
  }

  if (complianceRow.marketPurchaseBan) {
    return 'Potpuna zabrana kupovine';
  }

  if (complianceRow.blockedCategories.length > 0) {
    return complianceRow.blockedCategories
      .map((categoryValue) => categoryLabelByValue[categoryValue] ?? categoryValue)
      .join(', ');
  }

  return 'Bez ogranicenja';
}

function UnMembersTable({ members, complianceByStateId, isBusy, onEndMembership }) {
  if (members.length === 0) {
    return <p className="muted-text">UN jos nema aktivnih clanica. Prijem prve clanice se usvaja automatski.</p>;
  }

  return (
    <div className="un-table-wrap">
      <table className="un-table">
        <thead>
          <tr>
            <th>Clanica</th>
            <th>Clanica od</th>
            <th>Budzet</th>
            <th>Teritorije</th>
            <th>Poeni vojski</th>
            <th>UN taksa</th>
            <th>Ogranicenja</th>
            <th>Prekrsaji</th>
            <th>Clanstvo</th>
          </tr>
        </thead>
        <tbody>
          {members.map((member) => {
            const complianceRow = complianceByStateId.get(Number(member.stateId));
            const violationCount = complianceRow?.violationCount ?? 0;

            return (
              <tr key={member.stateId}>
                <td>
                  <div className="un-cell-title">
                    <strong>{member.stateName}</strong>
                    <UnEntityBadge isConfederation={member.isConfederation} />
                  </div>
                </td>
                <td>{formatUnInGameDate(member.joinedYear, member.joinedMonth)}</td>
                <td>{formatRoundedCurrency(member.budget)}</td>
                <td>{Number(member.territories ?? 0).toLocaleString('sr-RS')}</td>
                <td>{Number(complianceRow?.armyPoints ?? 0).toLocaleString('sr-RS')}</td>
                <td>{Number(complianceRow?.unTaxPercent ?? 0).toLocaleString('sr-RS')}%</td>
                <td className="un-cell-restrictions">{resolveRestrictionSummary(complianceRow)}</td>
                <td>
                  <span className={`un-status ${violationCount > 0 ? 'violation' : 'compliant'}`}>
                    {violationCount > 0 ? `${violationCount} prekrsaja` : 'Uskladjena'}
                  </span>
                </td>
                <td>
                  <div className="un-row-actions">
                    <UnConfirmAction
                      label="Istupanje"
                      confirmLabel="Potvrdi istupanje"
                      question={`${member.stateName} napusta UN.`}
                      tone="ghost"
                      isBusy={isBusy}
                      onConfirm={() => onEndMembership(member, 'withdrawal')}
                    />
                    <UnConfirmAction
                      label="Iskljucenje"
                      confirmLabel="Potvrdi iskljucenje"
                      question={`${member.stateName} se iskljucuje (potrebna vazeca ciljana rezolucija).`}
                      isBusy={isBusy}
                      onConfirm={() => onEndMembership(member, 'expulsion')}
                    />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default UnMembersTable;
