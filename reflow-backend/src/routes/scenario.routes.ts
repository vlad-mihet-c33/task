import { Router } from 'express';
import { getAllScenarios } from '../services/scenario.service';
import { successResponse } from '../utils/response.utils';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const data = await getAllScenarios();
    res.json(successResponse(data));
  } catch (err) {
    next(err);
  }
});

export default router;
