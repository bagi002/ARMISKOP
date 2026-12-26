import { resolveGeneration, resolveProjectGeneration } from '../../companies/modelGenerationPolicy.js';
import { resolveRoleLabel } from '../../companies/weaponRoles.js';

// Sta firma razvija i kojoj generaciji pripada svaki model (REQ-SW-1496).
function describeModels(products, allProducts) {
  return products.map((product) => ({
    ...product, roleLabel: resolveRoleLabel(product.category, product.role), generation: resolveGeneration(allProducts, product)
  }));
}

// Model za tender je upisan uz ugovor, ostali projekti nose naziv u svojim podacima, a gotovi pokazuju na proizvod.
function findProjectModel(project, products) {
  const byId = (id) => products.find((product) => product.id === id) ?? null;
  if (project.projectType === 'process') return byId(project.baseProductId);
  if (project.resultProductId) return byId(project.resultProductId);
  if (project.details?.naming) return project.details.naming;
  return products.find((product) => product.phase === 'development' && product.category === project.category && product.launchedTurn === project.readyTurn) ?? null;
}

function describeProjects(projects, products) {
  return projects.map((project) => {
    const model = findProjectModel(project, products);
    const isForTender = Boolean(project.details?.tenderBidId);
    const finished = products.find((product) => product.id === project.resultProductId);
    return {
      ...project, isForTender, modelName: model?.name ?? null, modelYear: model?.modelYear ?? null, roleLabel: resolveRoleLabel(project.category, model?.role ?? null),
      generation: finished ? resolveGeneration(products, finished) : resolveProjectGeneration(products, project)
    };
  });
}

export { describeModels, describeProjects };
