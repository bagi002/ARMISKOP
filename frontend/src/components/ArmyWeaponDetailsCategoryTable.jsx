function resolveLocationLabel(stack, groupNameById) {
  if (stack.isHoldingAggregated) {
    const sourceGroupCount = Number(stack.sourceGroupCount ?? 0);
    return `Holding podstablo (${sourceGroupCount.toLocaleString('sr-RS')} jedinica)`;
  }

  return groupNameById.get(stack.groupId) ?? `Grupa #${stack.groupId}`;
}

function ArmyWeaponDetailsCategoryTable({
  categoryStacks,
  groupNameById,
  onTransfer,
  onModernize,
  onRetire,
  resolvePurchaseYearLabel
}) {
  return (
    <div className="armies-table-wrap">
      <table className="armies-table army-stack-details-table">
        <thead>
          <tr>
            <th scope="col">Naoruzanje</th>
            <th scope="col">Lokacija</th>
            <th scope="col">Kolicina</th>
            <th scope="col">ATK / DEF / HELTH</th>
            <th scope="col">Godina kupovine</th>
            <th scope="col">Akcije</th>
          </tr>
        </thead>
        <tbody>
          {categoryStacks.map((stack) => {
            const actionStack = stack.actionStack ?? stack;
            const isActionable = Boolean(actionStack);
            const isModernizeDisabled = isActionable ? Number(actionStack.modernizationLevel ?? 0) >= 3 : true;

            return (
              <tr key={stack.id}>
                <td>
                  <strong>{stack.name}</strong>
                  <div className="muted-text">Modernizacija: {Number(stack.modernizationLevel ?? 0)}/3</div>
                  {stack.isHoldingAggregated ? <div className="muted-text">Spojeno iz vise stackova u holding podstablu.</div> : null}
                </td>
                <td>{resolveLocationLabel(stack, groupNameById)}</td>
                <td>{(stack.quantity ?? 0).toLocaleString('sr-RS')}</td>
                <td>
                  {Math.round(stack.attack ?? 0)} / {Math.round(stack.defense ?? 0)} / {Math.round(stack.health ?? 0)}
                </td>
                <td>{resolvePurchaseYearLabel(stack.purchaseYear)}</td>
                <td>
                  {isActionable ? (
                    <div className="army-table-actions">
                      <button
                        type="button"
                        className="button ghost"
                        onClick={(event) => {
                          event.stopPropagation();
                          onTransfer(actionStack);
                        }}
                      >
                        Prebaci
                      </button>
                      <button
                        type="button"
                        className="button primary"
                        disabled={isModernizeDisabled}
                        title={isModernizeDisabled ? 'Maksimalni nivo modernizacije je dostignut.' : ''}
                        onClick={(event) => {
                          event.stopPropagation();
                          onModernize(actionStack);
                        }}
                      >
                        Modernizuj
                      </button>
                      <button
                        type="button"
                        className="button secondary"
                        onClick={(event) => {
                          event.stopPropagation();
                          onRetire(actionStack);
                        }}
                      >
                        Povuci
                      </button>
                    </div>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default ArmyWeaponDetailsCategoryTable;
