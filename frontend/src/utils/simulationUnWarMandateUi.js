import { describeWarMandateMissionMode } from '../../../shared/un/warMandateMissionPolicy.js';

function describeWarMandateDraft(mandate, mandateWarOptions) {
  const war = (mandateWarOptions ?? []).find((option) => Number(option.warId) === Number(mandate.warId));

  if (!war || !mandate.side) {
    return 'Mandat UN vojske: izaberi rat i stranu.';
  }

  const sideName = mandate.side === 'A' ? war.sideAName : war.sideBName;
  const mission = describeWarMandateMissionMode(mandate.missionMode || 'full_support');
  const replaced = war.activeMandate
    ? ` Dosadasnji mandat (rezolucija #${war.activeMandate.resolutionNumber}) prestaje da vazi.`
    : '';

  return `Mandat UN vojskama: rat "${war.warName}", strana ${mandate.side} (${sideName}), misija "${mission}", dok je rat aktivan.${replaced}`;
}

function describeWarMandate(warMandate) {
  if (!warMandate) {
    return '';
  }

  const warState = warMandate.warStatus === 'active' ? '' : ' (rat je zavrsen)';
  const mission = describeWarMandateMissionMode(warMandate.missionMode || 'full_support');
  return `Mandat UN vojskama: rat "${warMandate.warName}", strana ${warMandate.side} (${warMandate.sideName}), misija "${mission}"${warState}`;
}

export { describeWarMandate, describeWarMandateDraft };
