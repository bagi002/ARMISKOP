import { all } from '../config/database.js';

// Jedinica poslata savezniku (REQ-SW-938): vojska primaoca koja je drzi prima samo naredjenja posiljaoca. Ostale
// izmjene (popuna, rasformiranje, prodaja, spajanje, premjestanje, nabavka, general) su zabranjene u svim modovima.
const ARMY_PATH = /^\/armies\/(\d+)(\/|$)/;
const ORDER_PATH = /^\/armies\/\d+\/groups\/\d+\/order\/?$/;
const ARMY_KEYS = ['armyId', 'targetArmyId', 'fromArmyId', 'toArmyId'];

function collectArmyIds(request) {
  const path = request.path;
  const ids = ARMY_KEYS.map((key) => request.body?.[key]);
  if (!ORDER_PATH.test(path)) ids.push(ARMY_PATH.exec(path)?.[1], /\/mandates\/general:(\d+)/.exec(decodeURIComponent(path))?.[1]);
  return [...new Set(ids.map(Number))].filter((id) => Number.isInteger(id) && id > 0);
}

async function alliedDeploymentGuard(request, response, next) {
  try {
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return next();
    const ids = collectArmyIds(request);
    if (!ids.length) return next();
    const [row] = await all(
      `SELECT id FROM simulation_armies WHERE simulation_id = ? AND is_allied_deployment = 1 AND id IN (${ids.map(() => '?').join(', ')}) LIMIT 1;`,
      [Number(request.params.simulationId), ...ids]
    );
    if (!row) return next();
    return response.status(409).json({
      message: 'Ove jedinice je poslao saveznik: on im daje naredjenja i vraca ih, a ostale izmjene nisu moguce.',
      code: 'allied_deployment_locked'
    });
  } catch (error) {
    return next(error);
  }
}

export { alliedDeploymentGuard };
