// Trajne mjere UN-a koje pogađaju jednu državu (REQ-SW-1412): zabrane iz važećih rezolucija, uz broj rezolucije.
const TEXT = {
  war_neutrality: (measure) => `Ne smijemo ući u rat „${measure.warName}“`,
  arms_trade_embargo: () => 'Ne smijemo prodavati oružje ni kupovati ga od država',
  financial_sanctions: () => 'Ne smijemo slati ni primati transfere i kredite'
};

function describeLastingMeasures(organization, stateId) {
  return (organization.resolutions ?? []).filter((resolution) => resolution.status === 'adopted' && resolution.isEnforced)
    .flatMap((resolution) => (resolution.measures ?? [])
      .filter((measure) => TEXT[measure.measureType] && measure.states.some((state) => Number(state.stateId) === Number(stateId))
        && (measure.measureType !== 'war_neutrality' || measure.warStatus === 'active'))
      .map((measure) => ({
        key: `m${measure.id}`, text: TEXT[measure.measureType](measure),
        resolutionId: resolution.id, resolutionNumber: resolution.resolutionNumber, resolutionTitle: resolution.title
      })));
}

export { describeLastingMeasures };
