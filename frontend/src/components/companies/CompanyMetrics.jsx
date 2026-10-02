function CompanyMetrics({ items }) {
  return <dl className="companies-metrics">
    {items.map(({ label, value, negative }) => (
      <div key={label}><dt>{label}</dt><dd className={negative ? 'procurement-negative' : undefined}>{value}</dd></div>
    ))}
  </dl>;
}

export default CompanyMetrics;
