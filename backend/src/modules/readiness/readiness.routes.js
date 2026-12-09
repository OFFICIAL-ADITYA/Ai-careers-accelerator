import { Router } from 'express';

export function createReadinessRouter({ controller, authenticate, standardLimiter }) {
  const router = Router();
  router.use(authenticate, standardLimiter);

  router.get('/', controller.getCurrent);
  router.get('/history', controller.getHistory);
  router.post('/recalculate', controller.recalculate);

  return router;
}
