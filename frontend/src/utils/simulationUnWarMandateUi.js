function describeWarMandateDraft(draft, mandateWarOptions) {
  const war = (mandateWarOptions ?? []).find((option) => Number(option.warId) === Number(draft.warMandateWarId));

  if (!war || !draft.warMandateSide) {
    return 'Izaberi rat i stranu koju UN vojske podrzavaju ako predlog bude usvojen.';
  }

  const sideName = draft.warMandateSide === 'A' ? war.sideAName : war.sideBName;
  const replaced = war.activeMandate
    ? ` Dosadasnji mandat (rezolucija #${war.activeMandate.resolutionNumber}) prestaje da vazi.`
    : '';

  return `Usvajanjem UN vojske dobijaju dozvolu da ucestvuju u ratu "${war.warName}" na strani ${draft.warMandateSide} (${sideName}), dok je rat aktivan ili dok mandat ne bude ukinut.${replaced}`;
}

function describeWarMandate(warMandate) {
  if (!warMandate) {
    return '';
  }

  const warState = warMandate.warStatus === 'active' ? '' : ' (rat je zavrsen)';
  return `Mandat UN vojskama: rat "${warMandate.warName}", strana ${warMandate.side} (${warMandate.sideName})${warState}`;
}

export { describeWarMandate, describeWarMandateDraft };
