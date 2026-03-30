import { Router } from 'express';
import { getAllTasks, getTaskById } from '../services/settlement-task.service';
import { successResponse } from '../utils/response.utils';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const data = await getAllTasks();
    res.json(successResponse(data));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const data = await getTaskById(req.params.id);
    res.json(successResponse(data));
  } catch (err) {
    next(err);
  }
});

export default router;
