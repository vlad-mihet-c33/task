import { Router } from 'express';
import { getAllTradeOrders, getTradeOrderById } from '../services/trade-order.service';
import { successResponse } from '../utils/response.utils';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const data = await getAllTradeOrders();
    res.json(successResponse(data));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const data = await getTradeOrderById(req.params.id);
    res.json(successResponse(data));
  } catch (err) {
    next(err);
  }
});

export default router;
