# Coding Conventions

> This document defines the standards for the Settlement Reflow project.
> All contributors must follow these conventions.

---

## 1. Project Architecture

### Layer Structure

```
Desktop/task/
├── reflow/                    # React frontend (CRA)
│   └── src/
│       ├── api/               # Fetch helpers — one file per resource
│       ├── components/        # React components
│       ├── hooks/             # Custom hooks
│       ├── pages/             # Page-level components
│       └── utils/             # Frontend-only utils
└── reflow-backend/            # Express backend (Node.js)
    ├── prisma/
    │   ├── schema.prisma
    │   ├── migrations/
    │   └── seed.ts
    ├── shared/                # DTOs, enums, interfaces — NO Prisma imports here
    │   ├── types/
    │   └── constants/
    ├── repositories/          # DB access only — no business logic
    ├── services/              # Business logic only — no HTTP, no Prisma directly
    ├── routes/                # HTTP handling only — calls services, handles params
    ├── middlewares/           # Error handler, etc.
    ├── errors/                # Error codes, error classes
    ├── utils/                 # Pure helpers (date utils, etc.)
    ├── docs/                  # Documentation
    └── src/
        └── index.ts           # Express app entry
```

### Layer Rules (strict)

| Layer | Can import | Cannot import |
|---|---|---|
| `reflow-backend/repositories/` | Prisma client, shared types | services, routes |
| `reflow-backend/services/` | repositories, shared types, utils | Prisma directly, routes |
| `reflow-backend/routes/` | services, shared types, middlewares | repositories, Prisma |
| `reflow-backend/shared/` | nothing from reflow-backend or reflow | Prisma, React |
| `reflow/src/api/` | shared types | anything from reflow-backend/ |
| `reflow/src/components/` | src/api, shared types, hooks | reflow-backend/ |

---

## 2. File & Folder Naming

| Type | Convention | Example |
|---|---|---|
| Files | `kebab-case` | `reflow.service.ts` |
| Folders | `kebab-case` | `settlement-tasks/` |
| React components | `PascalCase` folder + file | `GanttChart/GanttChart.tsx` |
| Types / Interfaces | `PascalCase` with suffix | `SettlementTaskDto` |
| Enums | `PascalCase` | `TaskType`, `TaskStatus` |
| Constants | `UPPER_SNAKE_CASE` | `MAX_DURATION_MINUTES` |
| Functions | `camelCase` | `calculateEndDate()` |
| Classes | `PascalCase` | `ReflowService` |

---

## 3. TypeScript Conventions

### Always use enums, never magic strings

```typescript
// BAD
if (task.taskType === 'fundTransfer') { ... }

// GOOD
import { TaskType } from '@shared/types';
if (task.taskType === TaskType.FUND_TRANSFER) { ... }
```

### DTOs live in shared/, never in server/ or src/

```typescript
// shared/types/settlement-task.types.ts
export interface SettlementTaskDto {
  docId: string;
  docType: 'settlementTask';
  data: {
    taskReference: string;
    tradeOrderId: string;
    settlementChannelId: string;
    startDate: string;       // ISO 8601 UTC
    endDate: string;         // ISO 8601 UTC
    durationMinutes: number;
    isRegulatoryHold: boolean;
    dependsOnTaskIds: string[];
    taskType: TaskType;
  };
}
```

### Strict TypeScript — no escape hatches

The following are **banned** in this codebase:

| Banned | Why | Alternative |
|---|---|---|
| `any` | Defeats the purpose of TypeScript | Use the correct type or a generic |
| `unknown` without a type guard | Unsafe narrowing | Write a proper type guard function |
| `as SomeType` (type assertion) | Bypasses the compiler | Fix the types upstream |
| `// @ts-ignore` / `// @ts-expect-error` | Hides bugs | Fix the root cause |
| Non-null assertion `!` | Lies to the compiler | Check for null explicitly |

```typescript
// BAD — using any
function process(data: any) { return data.id; }

// BAD — casting without validation
const task = response as SettlementTaskDto;

// BAD — non-null assertion
const id = task.data!.id;

// GOOD — proper type, or a type guard
function isSettlementTaskDto(value: Record<string, unknown>): value is SettlementTaskDto {
  return value.docType === 'settlementTask';
}
```

When you genuinely receive untyped external data (e.g., from JSON.parse or third-party libs), define a type guard and validate at the boundary — never propagate `unknown` through the app.

---

## 4. Standard API Response

Every API endpoint returns this shape:

```typescript
// shared/types/api.types.ts
export interface ApiResponse<T = null> {
  data: T | null;
  success: boolean;
  error: string | null;
}
```

**Success:**
```json
{ "data": { ... }, "success": true, "error": null }
```

**Error:**
```json
{ "data": null, "success": false, "error": "Task not found" }
```

Utility to build responses:

```typescript
// server/utils/response.utils.ts
export const successResponse = <T>(data: T): ApiResponse<T> => ({
  data,
  success: true,
  error: null,
});

export const errorResponse = (error: string): ApiResponse<null> => ({
  data: null,
  success: false,
  error,
});
```

---

## 5. Error Handling

### Error Codes — centralized in one file

```typescript
// server/errors/error-codes.ts
export enum ErrorCode {
  TASK_NOT_FOUND = 'TASK_NOT_FOUND',
  CHANNEL_NOT_FOUND = 'CHANNEL_NOT_FOUND',
  CIRCULAR_DEPENDENCY = 'CIRCULAR_DEPENDENCY',
  REGULATORY_HOLD_VIOLATION = 'REGULATORY_HOLD_VIOLATION',
  NO_VALID_SCHEDULE = 'NO_VALID_SCHEDULE',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
}

export const ErrorMessages: Record<ErrorCode, string> = {
  [ErrorCode.TASK_NOT_FOUND]: 'Settlement task not found.',
  [ErrorCode.CHANNEL_NOT_FOUND]: 'Settlement channel not found.',
  [ErrorCode.CIRCULAR_DEPENDENCY]: 'Circular dependency detected in task graph.',
  [ErrorCode.REGULATORY_HOLD_VIOLATION]: 'Cannot reschedule a regulatory hold task.',
  [ErrorCode.NO_VALID_SCHEDULE]: 'No valid schedule can be produced given current constraints.',
  [ErrorCode.VALIDATION_ERROR]: 'Request validation failed.',
  [ErrorCode.INTERNAL_ERROR]: 'An unexpected error occurred.',
};
```

### AppError class

```typescript
// server/errors/app-error.ts
export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly statusCode: number = 400,
    message?: string,
  ) {
    super(message ?? ErrorMessages[code]);
    this.name = 'AppError';
  }
}
```

### handleError utility

```typescript
// server/utils/handle-error.ts
export function handleError(error: unknown): { statusCode: number; message: string } {
  if (error instanceof AppError) {
    return { statusCode: error.statusCode, message: error.message };
  }
  console.error('[Unhandled error]', error);
  return { statusCode: 500, message: ErrorMessages[ErrorCode.INTERNAL_ERROR] };
}
```

### Error middleware

```typescript
// server/middlewares/error.middleware.ts
export const errorMiddleware: ErrorRequestHandler = (err, _req, res, _next) => {
  const { statusCode, message } = handleError(err);
  res.status(statusCode).json(errorResponse(message));
};
```

### Route controllers — always try/catch + next(err)

```typescript
// server/routes/settlement-task.routes.ts
router.get('/:id', async (req, res, next) => {
  try {
    const task = await settlementTaskService.getById(req.params.id);
    res.json(successResponse(task));
  } catch (err) {
    next(err);
  }
});
```

---

## 6. Repository Pattern

```typescript
// server/repositories/settlement-task.repository.ts
export class SettlementTaskRepository {
  async findById(id: string): Promise<SettlementTask | null> {
    return prisma.settlementTask.findUnique({ where: { id } });
  }

  async findAll(): Promise<SettlementTask[]> {
    return prisma.settlementTask.findMany();
  }

  async create(data: CreateSettlementTaskDto): Promise<SettlementTask> {
    return prisma.settlementTask.create({ data });
  }
  // ...
}
```

Rules:
- Only Prisma calls here — no business logic
- Return Prisma model types (not DTOs)
- Transformation to DTOs happens in the service layer

---

## 7. Service Pattern

```typescript
// server/services/settlement-task.service.ts
export class SettlementTaskService {
  constructor(private readonly repo: SettlementTaskRepository) {}

  async getById(id: string): Promise<SettlementTaskDto> {
    const task = await this.repo.findById(id);
    if (!task) throw new AppError(ErrorCode.TASK_NOT_FOUND, 404);
    return toSettlementTaskDto(task); // mapper function
  }
}
```

Rules:
- All business logic here
- Throw `AppError` for known errors
- Map Prisma models → DTOs via mapper functions
- No `req`/`res` here

---

## 8. Frontend Fetch Helper

```typescript
// src/api/api-client.ts
const BASE_URL = process.env.REACT_APP_API_URL ?? 'http://localhost:3001';

async function apiFetch<T>(
  path: string,
  options?: RequestInit,
): Promise<ApiResponse<T>> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  return res.json() as Promise<ApiResponse<T>>;
}

export const apiGet = <T>(path: string) =>
  apiFetch<T>(path, { method: 'GET' });

export const apiPost = <T>(path: string, body: unknown) =>
  apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) });

export const apiPut = <T>(path: string, body: unknown) =>
  apiFetch<T>(path, { method: 'PUT', body: JSON.stringify(body) });

export const apiDelete = <T>(path: string) =>
  apiFetch<T>(path, { method: 'DELETE' });
```

Per-resource API files:

```typescript
// src/api/settlement-task.api.ts
import { apiGet, apiPost } from './api-client';
import { SettlementTaskDto, ReflowResultDto } from '@shared/types';

export const settlementTaskApi = {
  getAll: () => apiGet<SettlementTaskDto[]>('/api/settlement-tasks'),
  reflow: (payload: ReflowRequestDto) =>
    apiPost<ReflowResultDto>('/api/reflow', payload),
};
```

---

## 9. Testing Conventions (Vitest)

### Test file location
```
reflow-backend/src/
  errors/__tests__/app-error.test.ts
  utils/__tests__/handle-error.test.ts
  utils/__tests__/response.utils.test.ts
  repositories/__tests__/settlement-task.repository.test.ts
  services/__tests__/settlement-task.service.test.ts
  __tests__/integration/health.test.ts
  __tests__/integration/settlement-task.routes.test.ts
  __tests__/scenarios/scenario-1-delay-cascade.test.ts
```

### Test structure — always Arrange / Act / Assert

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('SettlementTaskService', () => {
  describe('getById()', () => {
    it('returns the DTO when the task exists', async () => {
      // Arrange
      const mockRepo = { findById: vi.fn().mockResolvedValue(mockPrismaTask) };
      const service = new SettlementTaskService(mockRepo);

      // Act
      const result = await service.getById('task-1');

      // Assert
      expect(result.docId).toBe('task-1');
    });

    it('throws AppError TASK_NOT_FOUND when the task does not exist', async () => {
      // Arrange
      const mockRepo = { findById: vi.fn().mockResolvedValue(null) };
      const service = new SettlementTaskService(mockRepo);

      // Act & Assert
      await expect(service.getById('missing')).rejects.toThrow(AppError);
      await expect(service.getById('missing')).rejects.toMatchObject({
        code: ErrorCode.TASK_NOT_FOUND,
        statusCode: 404,
      });
    });
  });
});
```

### Reusable test helpers — keep tests DRY

Create factory functions for test data in `src/__tests__/helpers/`:

```typescript
// src/__tests__/helpers/factories.ts
// Generic, reusable builders — override only what each test needs

export function buildSettlementTask(
  overrides: Partial<SettlementTaskDto['data']> = {},
): SettlementTaskDto {
  return {
    docId: overrides.taskReference ?? 'task-1',
    docType: 'settlementTask',
    data: {
      taskReference: 'STL-001',
      tradeOrderId: 'order-1',
      settlementChannelId: 'channel-1',
      startDate: '2024-01-15T09:00:00.000Z',
      endDate: '2024-01-15T11:00:00.000Z',
      durationMinutes: 120,
      isRegulatoryHold: false,
      dependsOnTaskIds: [],
      taskType: TaskType.FUND_TRANSFER,
      ...overrides,
    },
  };
}

export function buildSettlementChannel(
  overrides: Partial<SettlementChannelDto['data']> = {},
): SettlementChannelDto { ... }
```

### Mocking strategy

| Layer | Mock strategy |
|---|---|
| Repository in service tests | `vi.fn()` — mock each method individually |
| Prisma in repository tests | `vi.mock('../../../prisma/client')` |
| Integration tests | Real SQLite `:memory:` — no mocks at DB level |
| Date/time | `vi.setSystemTime(new Date('...'))` for deterministic tests |
| External APIs | `vi.mock()` at module level |

### Integration test setup pattern

```typescript
// src/__tests__/helpers/test-app.ts
// Shared Express app instance for all integration tests — avoids port conflicts
import app from '../../app';
export { app };
```

```typescript
// In integration test files
import { beforeEach, afterAll } from 'vitest';
import { prisma } from '../../prisma/client';

beforeEach(async () => {
  // Clean slate before each test — order matters (FK constraints)
  await prisma.settlementTask.deleteMany();
  await prisma.blackoutWindow.deleteMany();
  await prisma.operatingHours.deleteMany();
  await prisma.settlementChannel.deleteMany();
  await prisma.tradeOrder.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});
```

### TypeScript in tests — same strict rules apply

- No `any`, no `as`, no `!`
- Use factory helpers instead of raw object literals
- Type mock return values explicitly: `vi.fn<ReturnType>().mockResolvedValue(...)`

---

## 10. General Rules

- **No `console.log` in production code** — use a logger utility
- **All dates in UTC** — use Luxon for all date math
- **No magic numbers** — extract to named constants
- **Prefer `const` over `let`** — only use `let` when reassignment is needed
- **Async/await** — no raw `.then()` chains
- **Explicit return types** on all service and repository methods
- **Barrel exports** (`index.ts`) per folder to keep imports clean
- **`tsc --noEmit` must pass** at the end of every feature — no TypeScript errors allowed to accumulate
- **`npm run test` must pass** at the end of every feature — no failing tests allowed to persist
