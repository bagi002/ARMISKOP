function ArmyHoldingDistributionPreview({ unitGroups, distributionPlan, introMessage, emptyMessage }) {
  return (
    <div className="army-distribution-preview">
      {unitGroups.length > 0 ? (
        <>
          <p>{introMessage}</p>
          <ul>
            {distributionPlan.map((item) => (
              <li key={item.group.id}>
                {item.group.name}: {item.quantity.toLocaleString('sr-RS')}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="form-message error">{emptyMessage}</p>
      )}
    </div>
  );
}

export default ArmyHoldingDistributionPreview;
