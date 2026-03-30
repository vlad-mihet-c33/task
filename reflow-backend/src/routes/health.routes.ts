import { Router } from 'express';
import { successResponse } from '../utils/response.utils';

const router = Router();

router.get('/', (_req, res) => {
  res.json(successResponse('ok'));
});

export default router;
