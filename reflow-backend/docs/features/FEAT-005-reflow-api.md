# FEAT-005 — Reflow API Endpoint

| Field | Value |
|---|---|
| Feature ID | `FEAT-005` |
| Feature Name | Reflow API Endpoint |
| Status | `draft` |
| Priority | `critical` |
| Dependencies | `FEAT-003`, `FEAT-004` |

## Description
Expose the reflow algorithm as HTTP endpoints. Two endpoints are provided with distinct use cases: a direct-payload endpoint used in tests, and a scenario-based endpoint that is the primary frontend flow.

---

## User Flows

### User triggers reflow from the UI
1. User selects a scenario from the dropdown
2. Frontend calls `POST /api/reflow/scenario/:scenarioId`
3. Backend fetches all tasks, channels, trade orders for that scenario from DB
4. Backend runs ReflowService
5. Returns `ReflowResultDto` with updated schedule and changelog
6. Frontend renders before/after Gantt + changes panel

### Developer / test flow
1. Test constructs a full `ReflowRequestDto` payload
2. Test calls `POST /api/reflow` directly with the payload
3. Backend runs ReflowService against the provided data (no DB lookup)
4. Returns `ReflowResultDto`

### Error cases
- Circular dependency → `400 CIRCULAR_DEPENDENCY`
- No valid schedule → `422 NO_VALID_SCHEDULE`
- Invalid scenario ID → `404 SCENARIO_NOT_FOUND`
- Regulatory hold violation → `422 REGULATORY_HOLD_VIOLATION`
- Internal error → `500 INTERNAL_ERROR`

---

## API Endpoints

| Method | Path | Request | Response | Use Case |
|---|---|---|---|---|
| `POST` | `/api/reflow` | `ReflowRequestDto` | `ApiResponse<ReflowResultDto>` | Direct payload — used in integration tests and ad-hoc testing |
| `POST` | `/api/reflow/scenario/:scenarioId` | none | `ApiResponse<ReflowResultDto>` | Primary frontend flow — loads scenario data from DB then runs reflow |

> Both endpoints return the same `ReflowResultDto` shape. The difference is only in how the input data is sourced.

---

## Created Areas

```
reflow-backend/src/routes/
  reflow.routes.ts
```

---

## Impacted Areas
- [ ] `reflow-backend/src/routes/index.ts` — mount reflow router at `/api/reflow`

---

## Definition of Done
- [ ] `POST /api/reflow` accepts full payload and returns valid result
- [ ] `POST /api/reflow/scenario/:id` loads from DB and runs reflow
- [ ] Errors returned with correct HTTP status codes and `ApiResponse` shape
- [ ] Vitest integration test covering happy path + error paths
- [ ] `tsc --noEmit passes`
- [ ] `npm run test passes`

---

## Acceptance Criteria

**Given** a valid `ReflowRequestDto` payload,
**When** `POST /api/reflow` is called,
**Then** the response is `200` with a well-formed `ReflowResultDto` containing `updatedTasks`, `changes`, `metrics`, and `explanationLines`.

**Given** a valid scenario ID that exists in the database,
**When** `POST /api/reflow/scenario/:scenarioId` is called,
**Then** the response is `200` with a well-formed `ReflowResultDto`.

**Given** a scenario ID that does not exist,
**When** `POST /api/reflow/scenario/:scenarioId` is called,
**Then** the response is `404` with error code `SCENARIO_NOT_FOUND`.

**Given** a `ReflowRequestDto` with a circular dependency in the task graph,
**When** `POST /api/reflow` is called,
**Then** the response is `400` with error code `CIRCULAR_DEPENDENCY`.

**Given** a `ReflowRequestDto` where a regulatory hold task cannot be satisfied,
**When** `POST /api/reflow` is called,
**Then** the response is `422` with error code `REGULATORY_HOLD_VIOLATION`.

---

## Risks & Open Questions

| # | Risk | Mitigation |
|---|---|---|
| R1 | Large payloads on `POST /api/reflow` — if many tasks and channels are passed directly, request body size could grow significantly | For MVP scenarios (4 scenarios, ~10 tasks each), payload size is well within Express defaults. Document the limit; add body-size guard if scenarios grow beyond MVP. No pagination needed for MVP. |
| R2 | `POST /api/reflow/scenario/:id` and `POST /api/reflow` having divergent behaviour for the same logical operation | Both routes call the same `ReflowService` after data is assembled; the route handler is the only difference. Unit test the service independently of the route. |

---

## Testing Plan

### 13.1 Test Types Used
- **Integration** — route handlers via supertest; service called with real or in-memory data

### 13.2 How to Run Tests
```bash
npm run test -- --project integration
```

### 13.3 Test File Locations
```
reflow-backend/src/__tests__/integration/routes/reflow.routes.test.ts
```

### 13.4 Test Scenarios

| # | Name | Type | Input | Action | Expected |
|---|---|---|---|---|---|
| T01 | POST /api/reflow — valid payload | Integration | Valid `ReflowRequestDto` | `POST /api/reflow` | 200 + valid `ReflowResultDto` with `updatedTasks`, `changes`, `metrics`, `explanationLines` |
| T02 | POST /api/reflow/scenario/:id — valid scenario | Integration | Seeded DB, valid scenario ID | `POST /api/reflow/scenario/:id` | 200 + valid `ReflowResultDto` |
| T03 | POST /api/reflow/scenario/:id — invalid ID | Integration | Non-existent scenario ID | `POST /api/reflow/scenario/bad-id` | 404 + error code `SCENARIO_NOT_FOUND` |
| T04 | POST /api/reflow — circular dependency | Integration | Payload with circular task graph | `POST /api/reflow` | 400 + error code `CIRCULAR_DEPENDENCY` |
| T05 | POST /api/reflow — regulatory hold violation | Integration | Payload with unsatisfiable regulatory hold | `POST /api/reflow` | 422 + error code `REGULATORY_HOLD_VIOLATION` |

### 13.5 Mocking Strategy
- Route integration tests: real Express app with supertest; real `ReflowService`
- Database: seeded SQLite test database for scenario-based tests
- For direct-payload tests (`POST /api/reflow`): construct payload in-memory, no DB interaction

### 13.6 Coverage Requirements
- `reflow.routes.ts`: ≥ 90% line coverage
- Error path branches (404, 400, 422): all must be covered

---

## Out of Scope
- Persisting reflow results to DB (stateless for MVP)
- Webhooks / async processing
