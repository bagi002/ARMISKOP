import { resolveCommandStateId, resolveDeploymentUnitBlocker } from '../../../shared/diplomacy/index.js';

// Prikaz slanja jedinice savezniku (REQ-SW-936, REQ-SW-937, REQ-SW-939).
function resolveSendBlocker(node) {
  return resolveDeploymentUnitBlocker({
    type: node.type, isDefault: node.isDefault, isActive: node.zone !== 'formation', isDeployed: Boolean(node.deployment),
    isGuerrilla: node.isGuerrilla, personnel: node.personnel, isEngaged: (node.engagedBattleId ?? null) !== null
  });
}

function describeDeployment(deployment, isCommander) {
  return isCommander
    ? `Poslata iz: ${deployment.senderName} · ratuje za: ${deployment.recipientName}. Naredjenja dajes ti, a na mapi i u bitkama vodi se kao jedinica drzave ${deployment.recipientName}.`
    : `Pomoc saveznika: jedinicu je poslala drzava ${deployment.senderName}; naredjenja daje posiljalac i moze je povuci u svakom trenutku.`;
}

function buildSendConfirmation(unitName, recipientName) {
  return {
    title: 'Slanje jedinice savezniku',
    confirmLabel: 'Posalji',
    message: [
      `${unitName} odlazi u glavni grad drzave ${recipientName} i od sada se svuda vodi kao njena jedinica: ratuje na njenoj strani i za nju zauzima teritoriju.`,
      'Komanda ostaje kod tebe, a tvoja drzava ne ulazi u rat. Plate i odrzavanje naoruzanja i dalje placa vojska iz koje je poslata.',
      'Mozes je vratiti u svakom trenutku; vraca se i sama ako savez prestane.'
    ].join('\n\n')
  };
}

// deployment: { unitName, recipientName, sourceArmyName, engagedBattleId }.
function buildReturnConfirmation(deployment) {
  return {
    title: 'Povratak jedinice',
    confirmLabel: 'Vrati jedinicu',
    message: [
      `${deployment.unitName} se vraca u glavni grad svoje drzave sa prezivjelim ljudima i naoruzanjem${deployment.sourceArmyName ? `, u vojsku ${deployment.sourceArmyName}` : ''}.`,
      deployment.engagedBattleId
        ? `Jedinica je u bici: odmah se povlaci iz nje. Ako je posljednja jedinica te strane, ${deployment.recipientName} gubi bitku.`
        : null
    ].filter(Boolean).join('\n\n')
  };
}

export { buildReturnConfirmation, buildSendConfirmation, describeDeployment, resolveCommandStateId, resolveSendBlocker };
