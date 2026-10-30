import { Router } from 'express';
import { requireAdmin } from '../middleware/adminAuth.js';
import { createCategory, toggleCategory } from './categories.js';
import { toggleCity } from './cities.js';
import { verifyCaptain } from './captains.js';

export function createAdminRouter(authenticate = requireAdmin) {
  const router = Router();
  router.use(authenticate);
  router.get('/me', (req, res) => res.json(req.admin));
  router.post('/categories', createCategory);
  router.patch('/categories/:id/toggle', toggleCategory);
  router.patch('/cities/:id/toggle', toggleCity);
  router.patch('/captains/:id/verification', verifyCaptain);
  return router;
}
export const adminRouter = createAdminRouter();
