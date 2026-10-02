import { Router } from 'express';
import {
  addCompanyProduct,
  adjustCompanyStock,
  getCompany,
  getIndustry,
  interveneCompanyCash,
  updateCompanyGoals,
  updateCompanyIdentity,
  updateCompanyParameter
} from '../controllers/simulationCompanyController.js';

// /api/simulations/:simulationId/companies (REQ-SW-172, REQ-SW-173).
const companyRoutes = Router({ mergeParams: true });

companyRoutes.get('/', getIndustry);
companyRoutes.get('/:companyId', getCompany);
companyRoutes.patch('/:companyId', updateCompanyIdentity);
companyRoutes.put('/:companyId/goals', updateCompanyGoals);
companyRoutes.post('/:companyId/cash', interveneCompanyCash);
companyRoutes.post('/:companyId/stock', adjustCompanyStock);
companyRoutes.put('/:companyId/parameters/:paramKey', updateCompanyParameter);
companyRoutes.post('/:companyId/products', addCompanyProduct);

export default companyRoutes;
