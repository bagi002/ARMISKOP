// Prava clanice u KF kao lista sa jasnim da/ne (REQ-SW-646 / REQ-SW-673).
function rightsRows(membership) {
  const army = !membership.armyAllowed
    ? { value: 'Zabranjena', tone: 'red' }
    : membership.armyLimit == null
      ? { value: 'Bez ogranicenja', tone: 'green' }
      : { value: `Najvise ${Number(membership.armyLimit).toLocaleString('sr-RS')} vojnika`, tone: 'gold' };
  const un = !membership.unAllowed
    ? { value: 'Zabranjeno od KF', tone: 'red' }
    : membership.isUnMember
      ? { value: 'Clanica UN', tone: 'green' }
      : { value: 'Smije traziti clanstvo', tone: 'green' };
  return [
    { key: 'contribution', label: 'Doprinos KF', value: `${membership.contributionPercent}% budzeta po potezu`, tone: 'neutral' },
    { key: 'un', label: 'Clanstvo u UN', ...un },
    { key: 'army', label: 'Sopstvena vojska', ...army }
  ];
}

function MemberRightsList({ membership }) {
  return (
    <dl className="conf-rights">
      {rightsRows(membership).map((row) => (
        <div key={row.key} className="conf-rights-row">
          <dt>{row.label}</dt>
          <dd className={`tone-text-${row.tone}`}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default MemberRightsList;
