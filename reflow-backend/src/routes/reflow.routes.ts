import { Router } from 'express';
import { runReflow } from '../services/reflow/reflow.service';
import { getScenarioById } from '../services/scenario.service';
import { getAllTasks } from '../services/settlement-task.service';
import { getAllChannels } from '../services/settlement-channel.service';
import { getAllTradeOrders } from '../services/trade-order.service';
import { successResponse } from '../utils/response.utils';
import { AppError, ErrorCode } from '../errors';
import { ReflowRequestDto } from '@shared/types';

const router = Router();

// ---------------------------------------------------------------------------
// POST /api/reflow
// Accepts a full ReflowRequestDto payload and returns the reflow result.
// Used in integration tests and ad-hoc testing.
// ---------------------------------------------------------------------------

router.post('/', (req, res, next) => {
  try {
    const body = req.body as Partial<ReflowRequestDto>;

    if (
      !Array.isArray(body.settlementTasks) ||
      !Array.isArray(body.settlementChannels) ||
      !Array.isArray(body.tradeOrders)
    ) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        400,
        'Request body must include settlementTasks, settlementChannels, and tradeOrders arrays.',
      );
    }

    const result = runReflow(body as ReflowRequestDto);
    res.json(successResponse(result));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// POST /api/reflow/scenario/:scenarioId
// Loads all data for the given scenario from the database, then runs reflow.
// This is the primary frontend flow.
// ---------------------------------------------------------------------------

router.post('/scenario/:scenarioId', async (req, res, next) => {
  try {
    const { scenarioId } = req.params;

    // Fetch scenario — throws SCENARIO_NOT_FOUND if the ID is unknown
    const scenario = await getScenarioById(scenarioId);

    // Load all data in parallel
    const [allTasks, allChannels, allOrders] = await Promise.all([
      getAllTasks(),
      getAllChannels(),
      getAllTradeOrders(),
    ]);

    // Filter to the trade orders that belong to this scenario
    const tradeOrderIds = new Set(scenario.tradeOrderIds);
    const tradeOrders = allOrders.filter((o) => tradeOrderIds.has(o.docId));
    const tasks = allTasks.filter((t) =>
      tradeOrderIds.has(t.data.tradeOrderId),
    );
    const channelIds = new Set(tasks.map((t) => t.data.settlementChannelId));
    const channels = allChannels.filter((c) => channelIds.has(c.docId));

    const result = runReflow({ settlementTasks: tasks, settlementChannels: channels, tradeOrders });
    res.json(successResponse(result));
  } catch (err) {
    next(err);
  }
});

export default router;
