import { Router } from 'express';
import healthRouter from './health.routes';
import settlementChannelRouter from './settlement-channel.routes';
import settlementTaskRouter from './settlement-task.routes';
import tradeOrderRouter from './trade-order.routes';
import scenarioRouter from './scenario.routes';
import reflowRouter from './reflow.routes';

const router = Router();

router.use('/health', healthRouter);
router.use('/settlement-channels', settlementChannelRouter);
router.use('/settlement-tasks', settlementTaskRouter);
router.use('/trade-orders', tradeOrderRouter);
router.use('/scenarios', scenarioRouter);
router.use('/reflow', reflowRouter);

export default router;
