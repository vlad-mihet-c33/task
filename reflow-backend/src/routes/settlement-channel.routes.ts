import { Router } from 'express';
import { getAllChannels, getChannelById } from '../services/settlement-channel.service';
import { successResponse } from '../utils/response.utils';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const data = await getAllChannels();
    res.json(successResponse(data));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const data = await getChannelById(req.params.id);
    res.json(successResponse(data));
  } catch (err) {
    next(err);
  }
});

export default router;
