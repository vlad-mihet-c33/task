# FEAT-007 — Scenario Integration Tests & Coverage Configuration

| Field | Value |
|---|---|
| Feature ID | `FEAT-007` |
| Feature Name | Scenario Integration Tests & Coverage Configuration |
| Status | `draft` |
| Priority | `high` |
| Dependencies | `FEAT-004`, `FEAT-005` |

## Description
FEAT-007 does NOT duplicate tests that are owned by other features. Tests for each layer are written in their respective feature:
- FEAT-002 writes mapper unit tests and seed idempotency tests
- FEAT-003 writes route integration tests for CRUD endpoints
- FEAT-004 writes algorithm unit tests (DAG, date-utils, constraint-checker) and per-scenario algorithm tests

FEAT-007 adds only:
1. **Scenario integration tests** that span multiple layers — they load scenario data from the real database, run the full reflow pipeline, and assert the final updated schedule
2. **Coverage report configuration** (vitest `coverage` config)

---

## What FEAT-007 Adds

### Scenario Integration Tests
Four full end-to-end tests, one per seed scenario. Each test:
1. Loads the scenario from the real test database (no mocks)
2. Calls the full reflow pipeline (repository → service → algorithm)
3. Asserts the resulting schedule satisfies all constraints
4. Uses `constraint-checker.ts` to validate the output

### Coverage Configuration
Configures vitest to generate a coverage report. Coverage is collected across all test runs so that per-feature tests contribute to the total.

---

## Test Structure

```
reflow-backend/src/__tests__/
  scenarios/
    scenario-1-delay-cascade.test.ts
    scenario-2-blackout-window.test.ts
    scenario-3-market-hours.test.ts
    scenario-4-channel-conflict.test.ts
```

> Unit tests (`unit/`) and route integration tests (`integration/`) are created by their respective features (FEAT-002, FEAT-003, FEAT-004, FEAT-005). The `scenarios/` folder here is the only thing FEAT-007 creates.

---

## Created Areas

```
reflow-backend/src/__tests__/scenarios/
  scenario-1-delay-cascade.test.ts
  scenario-2-blackout-window.test.ts
  scenario-3-market-hours.test.ts
  scenario-4-channel-conflict.test.ts
```

---

## Impacted Areas
- [ ] `reflow-backend/vitest.config.ts` — add coverage configuration

---

## Definition of Done
- [ ] All 4 scenario integration tests pass
- [ ] Coverage report generated: `reflow-backend/src/services/` ≥ 90%
- [ ] Coverage report generated: `reflow-backend/src/utils/` ≥ 90%
- [ ] `npm run test` runs all tests (unit + integration + scenarios) and exits 0
- [ ] `tsc --noEmit passes`
- [ ] `npm run test passes`

---

## Acceptance Criteria

**Given** the database is seeded with all 4 scenarios,
**When** `npm run test` is executed,
**Then** all scenario integration tests pass and no constraint violations are reported.

**Given** the test suite runs completely,
**When** the coverage report is generated,
**Then** `src/services/` has ≥ 90% line coverage and `src/utils/` has ≥ 90% line coverage.

**Given** a scenario integration test runs for any of the 4 scenarios,
**When** the reflow pipeline completes,
**Then** `constraint-checker.ts` validates the output without throwing, confirming the schedule is valid.

---

## Risks & Open Questions

| # | Risk | Mitigation |
|---|---|---|
| R1 | Scenario integration tests are slow because they use a real database — they may slow down the overall test run | Run scenario tests separately from unit tests via vitest `--project` config. Document: `npm run test:unit` for fast feedback, `npm run test:scenarios` for full validation. |
| R2 | Scenario tests depend on seed data being present — if seed is not run, tests fail with confusing errors | Add a `beforeAll` block in each scenario test that seeds the required data (or calls the seed function), then tears down after |

---

## Testing Plan

### 13.1 Test Types Used
- **Integration** — full pipeline tests using real SQLite test database, no HTTP layer

### 13.2 How to Run Tests
```bash
# All tests (unit + integration + scenarios)
npm run test

# Scenario tests only
npm run test -- --project scenarios

# With coverage
npm run test -- --coverage
```

### 13.3 Test File Locations
```
reflow-backend/src/__tests__/scenarios/scenario-1-delay-cascade.test.ts
reflow-backend/src/__tests__/scenarios/scenario-2-blackout-window.test.ts
reflow-backend/src/__tests__/scenarios/scenario-3-market-hours.test.ts
reflow-backend/src/__tests__/scenarios/scenario-4-channel-conflict.test.ts
```

### 13.4 Test Scenarios

| # | Name | Type | Input | Action | Expected |
|---|---|---|---|---|---|
| T01 | Scenario 1 — Delay Cascade | Integration | Load Scenario 1 from DB | Full pipeline: load from DB → run reflow → assert | All downstream tasks pushed ≥ 4h; no channel overlap; constraint-checker passes |
| T02 | Scenario 2 — Blackout Window Conflict | Integration | Load Scenario 2 from DB | Full pipeline: load from DB → run reflow → assert | FundTransfer starts after blackout ends; constraint-checker passes |
| T03 | Scenario 3 — Market Hours Boundary | Integration | Load Scenario 3 from DB | Full pipeline: load from DB → run reflow → assert | MarginCheck end date is next morning (Tue 09:00 UTC); constraint-checker passes |
| T04 | Scenario 4 — Channel Conflict | Integration | Load Scenario 4 from DB | Full pipeline: load from DB → run reflow → assert | No two tasks overlap on the same channel; constraint-checker passes |

### 13.5 Mocking Strategy
- No mocks — these are full integration tests using the real database and real service implementations
- Each test uses a dedicated SQLite test database that is seeded in `beforeAll` and cleaned up in `afterAll`

### 13.6 Coverage Requirements
- `reflow-backend/src/services/`: ≥ 90% line coverage (includes reflow, DAG, constraint-checker)
- `reflow-backend/src/utils/`: ≥ 90% line coverage (includes date-utils)
- `reflow-backend/src/repositories/`: ≥ 80% line coverage
- `reflow-backend/src/routes/`: ≥ 80% line coverage

---

## Out of Scope
- Frontend component testing (React Testing Library)
- E2E tests (Playwright/Cypress)
- Load/performance testing
