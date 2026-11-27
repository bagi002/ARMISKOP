import { memberRightsRows } from '../../../utils/memberRightsUi';

// Prava clanice u KF kao lista sa jasnim da/ne (REQ-SW-646 / REQ-SW-673).
function MemberRightsList({ membership }) {
  return (
    <dl className="conf-rights">
      {memberRightsRows(membership).map((row) => (
        <div key={row.key} className="conf-rights-row">
          <dt>{row.label}</dt>
          <dd className={`tone-text-${row.tone}`}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default MemberRightsList;
