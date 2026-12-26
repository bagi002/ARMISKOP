// Generacija modela (REQ-SW-1496): redni broj osnovnog modela firme u kategoriji, po potezu izlaska na trziste.
// Pocetna ponuda je prva generacija, a ekonomicna i specijalizovana varijanta pripadaju generaciji svog modela.
function listLaunchTurns(products, category) {
  const launched = products.filter((product) => product.category === category && product.variant === 'base' && product.phase !== 'development');
  return [...new Set(launched.map((product) => product.launchedTurn))].sort((left, right) => left - right);
}

function resolveGeneration(products, product) {
  const turns = listLaunchTurns(products, product.category);
  if (product.phase === 'development') return turns.length + 1;
  return Math.max(1, turns.filter((turn) => turn <= product.launchedTurn).length);
}

// Model u razvoju je sljedeca generacija; varijanta i jeftinija izrada ostaju u generaciji osnovnog modela.
function resolveProjectGeneration(products, project) {
  const base = products.find((product) => product.id === project.baseProductId);
  if (base && ['economy', 'specialized', 'process'].includes(project.projectType)) return resolveGeneration(products, base);
  return listLaunchTurns(products, project.category).length + 1;
}

export { resolveGeneration, resolveProjectGeneration };
