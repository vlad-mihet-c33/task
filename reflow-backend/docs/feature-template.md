# Feature ANA Document Template

> Copy this file to `docs/features/FEAT-XXX-feature-name.md` for each new feature.

---

## 1. Overview

| Field | Value |
|---|---|
| Feature ID | `FEAT-XXX` |
| Feature Name | — |
| Author | — |
| Status | `draft` \| `in-review` \| `approved` \| `in-progress` \| `done` |
| Priority | `critical` \| `high` \| `medium` \| `low` |
| Estimated Effort | — |

### Description
> What is this feature? Why does it exist? What problem does it solve?

---

## 2. User Flows

> Describe every flow from every actor's perspective. Be explicit about the sequence of steps.

### 2.1 [Actor A] Flow
1. ...
2. ...
3. ...

### 2.2 [Actor B] Flow
1. ...
2. ...

### 2.3 Error / Edge Case Flows
- What happens when X fails?
- What happens when the user does Y unexpectedly?

---

## 3. Data Structures & DTOs

> List all DTOs, enums, and types introduced or modified by this feature.
> These live in `reflow-backend/shared/types/` and must NOT import Prisma.

```typescript
// Example DTO
export interface ExampleDto {
  id: string;
  // ...
}

// Example Enum
export enum ExampleStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

// Standard API response wrapper (always used)
export interface ApiResponse<T> {
  data: T | null;
  success: boolean;
  error: string | null;
}
```

---

## 4. API Endpoints

> List every new or modified endpoint.

| Method | Path | Request Body | Response DTO | Description |
|---|---|---|---|---|
| `POST` | `/api/...` | `ExampleDto` | `ApiResponse<ExampleDto>` | — |

---

## 5. Database Changes

> Prisma schema additions/modifications. Must not be placed in shared/.

```prisma
// Example model addition
model Example {
  id        String   @id @default(cuid())
  createdAt DateTime @default(now())
}
```

### Migration notes
- Any breaking changes?
- Seed data required?

---

## 6. Impacted Areas

> What existing code/modules will be touched?

- [ ] `reflow-backend/prisma/schema.prisma`
- [ ] `reflow-backend/repositories/`
- [ ] `reflow-backend/services/`
- [ ] `reflow-backend/routes/`
- [ ] `reflow-backend/shared/types/`
- [ ] `reflow/src/` (frontend)
- [ ] `reflow/src/api/` (fetch helpers)

---

## 7. Created Areas

> What new files/folders will be created?

```
reflow-backend/
  repositories/example.repository.ts
  services/example.service.ts
  routes/example.routes.ts
shared/
  types/example.types.ts
reflow/src/
  components/Example/
  api/example.api.ts
```

---

## 8. Definition of Done

- [ ] All acceptance criteria below are met
- [ ] Unit tests written and passing (`npm run test` exits 0)
- [ ] Integration tests written and passing
- [ ] No TypeScript errors (`tsc --noEmit`)
- [ ] Error handling follows the standard pattern (middleware + handleError)
- [ ] All enums used — no magic strings
- [ ] DTOs are in `reflow-backend/shared/`, no Prisma imports in shared
- [ ] Code reviewed
- [ ] Feature tested end-to-end manually

---

## 9. Acceptance Criteria

> Specific, testable conditions. Use "Given / When / Then" where helpful.

- [ ] Given ... When ... Then ...
- [ ] Given ... When ... Then ...

---

## 10. Out of Scope

> Explicitly state what this feature does NOT cover to avoid scope creep.

- ...
- ...

---

## 11. Dependencies

> Other features or external things this feature depends on.

- `FEAT-XXX` must be completed first
- External: ...

---

## 12. Risks & Open Questions

| # | Risk / Question | Owner | Status |
|---|---|---|---|
| 1 | — | — | `open` \| `resolved` |

---

## 13. Testing Plan

> Full testing specification for this feature. Covers what to test, how, and how to run it.

### 13.1 Test Types Used

| Type | Tool | Scope | When to Write |
|---|---|---|---|
| `unit` | Vitest | Single function/class in isolation, dependencies mocked | For every service method, util function, and error handler |
| `integration` | Vitest + Supertest | Full HTTP request → route → service → DB (real SQLite in-memory) | For every API endpoint |
| `scenario` | Vitest | End-to-end algorithm run with real seed data | For every business scenario described in FEAT-002 |

### 13.2 How to Run Tests

```bash
# Run all tests once
npm run test

# Run in watch mode during development
npm run test:watch

# Run with coverage report
npm run test:coverage

# Run only unit tests
npm run test -- --reporter=verbose unit

# Run a specific file
npm run test -- src/services/reflow.service.test.ts
```

### 13.3 Test File Location Convention

```
reflow-backend/
  repositories/
    __tests__/
      example.repository.test.ts    ← unit (mock prisma)
  services/
    __tests__/
      example.service.test.ts       ← unit (mock repository)
  routes/
    __tests__/
      example.routes.test.ts        ← integration (supertest)
  utils/
    __tests__/
      example.utils.test.ts         ← unit
  __tests__/
    scenarios/
      scenario-1-xxx.test.ts        ← scenario (full algorithm)
```

### 13.4 Test Scenarios for This Feature

> List every test case. Be specific: input, action, expected output.

| # | Name | Type | Layer | Setup / Input | Action | Expected Output |
|---|---|---|---|---|---|---|
| T01 | Happy path | `unit` | service | valid input | call method | correct DTO returned |
| T02 | Not found | `unit` | service | missing id | call getById | throws `AppError(TASK_NOT_FOUND, 404)` |
| T03 | GET /api/example — 200 | `integration` | route | seeded DB | `GET /api/example` | `{ success: true, data: [...] }` |
| T04 | GET /api/example/:id — 404 | `integration` | route | empty DB | `GET /api/example/bad-id` | `{ success: false, error: "..." }` |

### 13.5 Mocking Strategy

- **Repositories** are mocked in service unit tests using `vi.fn()`
- **Prisma** is mocked at the client level using `vitest-mock-extended` or manual mocks
- **Integration tests** use a real in-memory SQLite DB (`:memory:`) — no mocks at DB level
- **Date/time** is mocked using `vi.setSystemTime()` for deterministic date tests

### 13.6 Test Data Setup & Teardown

```typescript
// Integration test setup pattern
beforeEach(async () => {
  // Reset DB to clean state
  await prisma.$executeRaw`DELETE FROM SettlementTask`;
  await prisma.$executeRaw`DELETE FROM SettlementChannel`;
  // Seed minimal data needed for this test
  await seedMinimalFixture();
});

afterAll(async () => {
  await prisma.$disconnect();
});
```

### 13.7 Coverage Requirements

| Layer | Minimum Coverage |
|---|---|
| `services/` | 90% |
| `utils/` | 95% |
| `repositories/` | 70% (mostly delegation to Prisma) |
| `routes/` | 80% (covered by integration tests) |
| `errors/` | 100% |

---

## 14. Notes / Additional Context

> Anything else relevant — links, diagrams, references.
