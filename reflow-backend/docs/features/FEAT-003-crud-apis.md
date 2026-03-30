# FEAT-003 — CRUD APIs

| Field | Value |
|---|---|
| Feature ID | `FEAT-003` |
| Feature Name | CRUD APIs |
| Status | `draft` |
| Priority | `high` |
| Dependencies | `FEAT-001`, `FEAT-002` |

## Description
Expose REST endpoints for reading settlement channels, settlement tasks, and trade orders. Frontend uses these to populate the Gantt visualization. Write endpoints are needed for seeding/testing; reads are the priority.

---

## User Flows

### Frontend loads the main page
1. Page mounts → calls `GET /api/settlement-channels`
2. Page mounts → calls `GET /api/settlement-tasks`
3. Page mounts → calls `GET /api/trade-orders`
4. All data returned → Gantt renders

---

## API Endpoints

| Method | Path | Response | Description |
|---|---|---|---|
| `GET` | `/api/settlement-channels` | `ApiResponse<SettlementChannelDto[]>` | List all channels |
| `GET` | `/api/settlement-channels/:id` | `ApiResponse<SettlementChannelDto>` | Get one channel |
| `GET` | `/api/settlement-tasks` | `ApiResponse<SettlementTaskDto[]>` | List all tasks |
| `GET` | `/api/settlement-tasks/:id` | `ApiResponse<SettlementTaskDto>` | Get one task |
| `GET` | `/api/trade-orders` | `ApiResponse<TradeOrderDto[]>` | List all trade orders |
| `GET` | `/api/trade-orders/:id` | `ApiResponse<TradeOrderDto>` | Get one trade order |
| `GET` | `/api/scenarios` | `ApiResponse<ScenarioDto[]>` | List available seed scenarios |

> POST/PUT/DELETE endpoints are out of scope for MVP — seed data covers all scenarios.

---

## Data Structures

```typescript
// @shared/types/scenario.types.ts
export interface ScenarioDto {
  id: string;
  name: string;
  description: string;
  tradeOrderIds: string[];
}
```

---

## Mapper Architecture

Mappers live in their own folder — one file per entity — to keep concerns separated and each file independently testable:

```
reflow-backend/src/mappers/
  settlement-task.mapper.ts
  settlement-channel.mapper.ts
  trade-order.mapper.ts
  scenario.mapper.ts
```

Each mapper exports a pure function that converts a Prisma model (with relations included) into its corresponding DTO. No Prisma types are allowed to leak past the mapper boundary.

---

## Frontend TypeScript Setup

The `reflow` frontend needs to import shared types from `reflow-backend/shared/` without copying files. This is achieved with a `tsconfig.json` path alias:

```json
// reflow/tsconfig.json (paths section)
{
  "compilerOptions": {
    "paths": {
      "@shared/*": ["../reflow-backend/shared/*"]
    }
  }
}
```

> **Note**: Create React App (react-scripts) does not support `tsconfig` `paths` out of the box. See Risks section for the resolution.

The `api-client.ts` base file (`reflow/src/api/api-client.ts`) was already created in FEAT-001. FEAT-003 adds only the resource-specific API files listed below.

---

## Created Areas

```
reflow-backend/src/repositories/
  settlement-channel.repository.ts
  settlement-task.repository.ts
  trade-order.repository.ts
reflow-backend/src/services/
  settlement-channel.service.ts
  settlement-task.service.ts
  trade-order.service.ts
reflow-backend/src/routes/
  settlement-channel.routes.ts
  settlement-task.routes.ts
  trade-order.routes.ts
  index.ts   ← mounts all routes on /api
reflow-backend/src/mappers/
  settlement-task.mapper.ts
  settlement-channel.mapper.ts
  trade-order.mapper.ts
  scenario.mapper.ts
reflow/src/api/
  settlement-channel.api.ts
  settlement-task.api.ts
  trade-order.api.ts
  scenario.api.ts
```

---

## Impacted Areas
- [ ] `reflow-backend/src/routes/index.ts` — mount all new resource routers
- [ ] `reflow/tsconfig.json` — add `@shared` path alias

---

## Definition of Done
- [ ] All GET endpoints return correct DTOs
- [ ] 404 thrown as `AppError(ErrorCode.X_NOT_FOUND, 404)` when not found
- [ ] Mappers convert Prisma models to DTOs (no Prisma types leaking to frontend)
- [ ] Frontend API helpers call correct paths
- [ ] Manual test: all endpoints return valid JSON
- [ ] `tsc --noEmit passes`
- [ ] `npm run test passes`

---

## Acceptance Criteria

**Given** the database is seeded with 4 scenarios,
**When** `GET /api/scenarios` is called,
**Then** the response contains exactly 4 `ScenarioDto` objects with correct names and `tradeOrderIds`.

**Given** a valid channel ID,
**When** `GET /api/settlement-channels/:id` is called,
**Then** the response contains a well-formed `SettlementChannelDto` with `operatingHours` and `blackoutWindows` arrays.

**Given** an ID that does not exist,
**When** `GET /api/settlement-channels/:id` is called,
**Then** the response is `404` with an `ApiResponse` error shape containing `ErrorCode.CHANNEL_NOT_FOUND`.

**Given** a `SettlementTask` in the database with `dependsOnTaskIds` as a JSON string,
**When** any endpoint returns that task,
**Then** the DTO field `dependsOnTaskIds` is a parsed `string[]`, not a raw string.

---

## Risks & Open Questions

| # | Risk | Mitigation |
|---|---|---|
| R1 | Frontend importing from `reflow-backend/shared/` across repo boundary — TypeScript may not resolve the alias | Resolved: add `paths` alias `@shared` → `../reflow-backend/shared` in `reflow/tsconfig.json`. If CRA blocks `paths`, use `craco` or switch to relative imports. |
| R2 | Mapper returning raw Prisma types could expose internal DB structure to the frontend | Enforce: mapper return types are explicitly typed as DTOs; CI `tsc --noEmit` catches leaks |

---

## Testing Plan

### 13.1 Test Types Used
- **Unit** — mapper functions (pure, no DB or HTTP)
- **Integration** — route handlers using supertest against a test Express app with seeded DB

### 13.2 How to Run Tests
```bash
# Unit tests only
npm run test -- --project unit

# Integration tests only
npm run test -- --project integration

# All tests
npm run test
```

### 13.3 Test File Locations
```
reflow-backend/src/__tests__/unit/mappers/settlement-task.mapper.test.ts
reflow-backend/src/__tests__/unit/mappers/settlement-channel.mapper.test.ts
reflow-backend/src/__tests__/unit/mappers/trade-order.mapper.test.ts
reflow-backend/src/__tests__/unit/mappers/scenario.mapper.test.ts
reflow-backend/src/__tests__/integration/routes/settlement-channel.routes.test.ts
reflow-backend/src/__tests__/integration/routes/settlement-task.routes.test.ts
reflow-backend/src/__tests__/integration/routes/trade-order.routes.test.ts
reflow-backend/src/__tests__/integration/routes/scenario.routes.test.ts
```

### 13.4 Test Scenarios

| # | Name | Type | Input | Action | Expected |
|---|---|---|---|---|---|
| T01 | Mapper: SettlementTask maps correctly | Unit | Valid Prisma SettlementTask row | Call `mapSettlementTask()` | Returns well-formed `SettlementTaskDto` |
| T02 | Mapper: SettlementChannel maps correctly | Unit | Valid Prisma SettlementChannel with relations | Call `mapSettlementChannel()` | Returns `SettlementChannelDto` with `operatingHours[]` and `blackoutWindows[]` |
| T03 | Mapper: TradeOrder maps correctly | Unit | Valid Prisma TradeOrder | Call `mapTradeOrder()` | Returns well-formed `TradeOrderDto` |
| T04 | Mapper: Scenario maps correctly | Unit | Valid Prisma Scenario with ScenarioOrders | Call `mapScenario()` | Returns `ScenarioDto` with populated `tradeOrderIds[]` |
| T05 | GET /api/settlement-channels — 200 | Integration | Seeded DB | `GET /api/settlement-channels` | 200, body contains array of `SettlementChannelDto` |
| T06 | GET /api/settlement-channels/:id — 404 | Integration | Non-existent ID | `GET /api/settlement-channels/bad-id` | 404, error code `CHANNEL_NOT_FOUND` |
| T07 | GET /api/settlement-tasks — 200 | Integration | Seeded DB | `GET /api/settlement-tasks` | 200, body is array of `SettlementTaskDto` |
| T08 | GET /api/settlement-tasks/:id — 404 | Integration | Non-existent ID | `GET /api/settlement-tasks/bad-id` | 404, error code `TASK_NOT_FOUND` |
| T09 | GET /api/trade-orders — 200 | Integration | Seeded DB | `GET /api/trade-orders` | 200, body is array of `TradeOrderDto` |
| T10 | GET /api/trade-orders/:id — 404 | Integration | Non-existent ID | `GET /api/trade-orders/bad-id` | 404, error code `TRADE_ORDER_NOT_FOUND` |
| T11 | GET /api/scenarios returns all 4 | Integration | Seeded DB | `GET /api/scenarios` | 200, body contains exactly 4 scenarios |

### 13.5 Mocking Strategy
- Mapper unit tests: pure functions — no mocks needed
- Route integration tests: use a real test database (SQLite test file) seeded before each test suite; no HTTP mocks

### 13.6 Coverage Requirements
- Mapper files: 100% line coverage
- Route handlers: ≥ 90% line coverage
- Repository files: ≥ 80% line coverage

---

## Out of Scope
- Create/update/delete endpoints
- Pagination / filtering
- Reflow endpoint (FEAT-005)
