import { Router } from 'express';
import { deleteMap, getMap, getMaps, postDuplicate, postMap, putMap } from '../controllers/mapController.js';

// Katalog mapa (REQ-SW-578) i editor mapa (REQ-SW-585): ugradjene mape se samo citaju i dupliraju.
const mapRoutes = Router();

mapRoutes.get('/', getMaps);
mapRoutes.post('/', postMap);
mapRoutes.get('/:mapId', getMap);
mapRoutes.put('/:mapId', putMap);
mapRoutes.delete('/:mapId', deleteMap);
mapRoutes.post('/:mapId/duplicate', postDuplicate);

export default mapRoutes;
