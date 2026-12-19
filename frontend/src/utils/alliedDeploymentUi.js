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
    ? `Poslata iz: ${deployment.senderName} · ratuje za: ${deployment.recipientName}. Naređenja daješ ti, a na mapi i u bitkama vodi se kao jedinica države ${deployment.recipientName}.`
    : `Pomoć saveznika: jedinicu je poslala država ${deployment.senderName}; naređenja daje pošiljalac i može je povući u svakom trenutku.`;
}

function buildSendConfirmation(unitName, recipientName) {
  return {
    title: 'Slanje jedinice savezniku',
    confirmLabel: 'Pošalji',
    message: [
      `${unitName} odlazi u glavni grad države ${recipientName} i od sada se svuda vodi kao njena jedinica: ratuje na njenoj strani i za nju zauzima teritoriju.`,
      'Komanda ostaje kod tebe, a tvoja država ne ulazi u rat. Plate i održavanje naoružanja i dalje plaća vojska iz koje je poslata.',
      'Možeš je vratiti u svakom trenutku; vraća se i sama ako savez prestane.'
    ].join('\n\n')
  };
}

// deployment: { unitName, recipientName, sourceArmyName, engagedBattleId }.
function buildReturnConfirmation(deployment) {
  return {
    title: 'Povratak jedinice',
    confirmLabel: 'Vrati jedinicu',
    message: [
      `${deployment.unitName} se vraća u glavni grad svoje države sa preživjelim ljudima i naoružanjem${deployment.sourceArmyName ? `, u vojsku ${deployment.sourceArmyName}` : ''}.`,
      deployment.engagedBattleId
        ? `Jedinica je u bici: odmah se povlači iz nje. Ako je posljednja jedinica te strane, ${deployment.recipientName} gubi bitku.`
        : null
    ].filter(Boolean).join('\n\n')
  };
}

export { buildReturnConfirmation, buildSendConfirmation, describeDeployment, resolveCommandStateId, resolveSendBlocker };
