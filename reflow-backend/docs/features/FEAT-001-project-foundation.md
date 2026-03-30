# FEAT-001 — Project Foundation

| Field | Value |
|---|---|
| Feature ID | `FEAT-001` |
| Feature Name | Project Foundation |
| Status | `done` |
| Priority | `critical` |
| Dependencies | none |

## Description
Setup the full project structure: Express backend, SQLite + Prisma, shared types folder, error handling infrastructure, standard response utilities, and TypeScript config for all layers. This is the "mini framework" everything else is built on top of.

---

## User Flows
N/A — infrastructure only.

---

## Created Areas

```
reflow-backend/
├── prisma/
│   └── schema.prisma          ← empty schema, SQLite provider
├── shared/
│   └── types/
│       └── api.types.ts       ← ApiResponse<T>
├── src/
│   ├── errors/
│   │   ├── app-error.ts       ← AppError class
│   │   └── error-codes.ts     ← ErrorCode enum + ErrorMessages map
│   ├── middlewares/
│   │   └── error.middleware.ts ← Express error handler
│   ├── utils/
│   │   ├── handle-error.ts    ← maps any error → { statusCode, message }
│   │   └── response.utils.ts  ← successResponse / errorResponse builders
│   ├── routes/
│   │   └── health.routes.ts
│   ├── app.ts                 ← Express app setup
│   └── index.ts               ← server entry point
├── tsconfig.json
├── vitest.config.ts
└── package.json

reflow/src/
└── api/
    └── api-client.ts          ← apiFetch, apiGet, apiPost, apiPut, apiDelete
```

---

## Data Structures

```typescript
// shared/types/api.types.ts
export interface ApiResponse<T = null> {
  data: T | null;
  success: boolean;
  error: string | null;
}
```

---

## Definition of Done
- [ ] Express server starts on port 3001 with `npm run dev`
- [ ] Prisma initialized with SQLite, `npx prisma generate` runs clean
- [ ] `GET /api/health` returns `{ data: "ok", success: true, error: null }`
- [ ] Throwing `AppError` from a route returns proper JSON + correct HTTP status
- [ ] Unhandled/unknown errors return 500 with standard error response
- [ ] TypeScript compiles with no errors (`tsc --noEmit`)
- [ ] All tests pass (`npm run test`)

---

## Acceptance Criteria
- [ ] CORS configured to accept requests from `http://localhost:3000`
- [ ] Error middleware is the last middleware registered
- [ ] `successResponse` and `errorResponse` utilities used consistently — no ad-hoc `res.json()`
- [ ] `AppError` is the only way to throw known errors — no raw `new Error()` in business code

---

## Out of Scope
- Authentication
- Any business logic
- Database models (FEAT-002)
- Any API endpoints except `/api/health`

---

## Testing Plan

### 13.1 Test Types Used

| Type | Tool | What is tested |
|---|---|---|
| `unit` | Vitest | `handleError`, `successResponse`, `errorResponse`, `AppError` construction |
| `integration` | Vitest + Supertest | Express app: health endpoint, error middleware behaviour |

### 13.2 How to Run Tests

```bash
cd reflow-backend
npm run test          # run all tests once
npm run test:watch    # watch mode
npm run test:coverage # with coverage
```

### 13.3 Test File Locations

```
reflow-backend/
  utils/
    __tests__/
      handle-error.test.ts
      response.utils.test.ts
  errors/
    __tests__/
      app-error.test.ts
  __tests__/
    integration/
      health.test.ts
      error-middleware.test.ts
```

### 13.4 Test Scenarios

| # | Name | Type | Input | Action | Expected |
|---|---|---|---|---|---|
| T01 | successResponse shape | `unit` | any data | `successResponse({ id: '1' })` | `{ data: { id:'1' }, success: true, error: null }` |
| T02 | errorResponse shape | `unit` | error string | `errorResponse('oops')` | `{ data: null, success: false, error: 'oops' }` |
| T03 | handleError with AppError | `unit` | `new AppError(ErrorCode.TASK_NOT_FOUND, 404)` | `handleError(err)` | `{ statusCode: 404, message: 'Settlement task not found.' }` |
| T04 | handleError with unknown error | `unit` | `new Error('boom')` | `handleError(err)` | `{ statusCode: 500, message: 'An unexpected error occurred.' }` |
| T05 | AppError preserves code | `unit` | `ErrorCode.CIRCULAR_DEPENDENCY` | `new AppError(...)` | `err.code === ErrorCode.CIRCULAR_DEPENDENCY` |
| T06 | Health endpoint 200 | `integration` | — | `GET /api/health` | `200 { data: 'ok', success: true, error: null }` |
| T07 | AppError from route → JSON | `integration` | route throws `AppError(TASK_NOT_FOUND, 404)` | `GET /api/test-error` | `404 { success: false, error: 'Settlement task not found.' }` |
| T08 | Unhandled error → 500 | `integration` | route throws `new Error('boom')` | `GET /api/test-crash` | `500 { success: false, error: 'An unexpected error occurred.' }` |

### 13.5 Mocking Strategy
- No mocks needed for this feature — all tested against real utilities and a real Express app instance (no DB involved)
- Integration tests use `supertest` to spin up the Express app without calling `listen()`

### 13.6 Coverage Requirements

| File | Target |
|---|---|
| `errors/app-error.ts` | 100% |
| `errors/error-codes.ts` | 100% |
| `utils/handle-error.ts` | 100% |
| `utils/response.utils.ts` | 100% |
| `middlewares/error.middleware.ts` | 100% |
