// Moduli igre iz izabranog stanja koda (REQ-SW-1577), da isti mjerač mjeri dva worktree-a.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Poziva se tek kad je ARMISKOP_DB_PATH postavljen: uvoz baze je odmah otvara.
async function ucitajIgru(kod) {
  const uvoz = (dio) => import(pathToFileURL(path.join(kod, dio)).href);
  const src = (dio) => uvoz(path.join('backend/src', dio));
  return {
    baza: await src('config/database.js'),
    nova: await src('services/maps/templateCreationService.js'),
    ai: await src('services/multiplayer/aiStateBootstrap.js'),
    potez: await src('services/simulationNextTurnService.js'),
    ministri: await src('services/government/ministryPlannerInput.js'),
    ponude: await uvoz('shared/government/offers/index.js'),
    vlada: await uvoz('shared/government/index.js')
  };
}

export { ucitajIgru };
