# FEAT-002 — Data Models & Seed Data

| Field | Value |
|---|---|
| Feature ID | `FEAT-002` |
| Feature Name | Data Models & Seed Data |
| Status | `draft` |
| Priority | `critical` |
| Dependencies | `FEAT-001` |

## Description
Define all Prisma models, shared DTOs, enums, and the Prisma client singleton. Seed the database with 8 scenarios covering all required and bonus cases from the PDF spec, including complex edge cases for the reflow algorithm.

---

## User Flows

### Developer setup flow
1. `npm run db:migrate` → Prisma applies all migrations to SQLite
2. `npm run db:seed` → all 8 scenarios seeded (idempotent — safe to re-run)
3. `npm run db:studio` → inspect data visually

---

## Data Structures

### Design Decision — Enum Values Match PDF Spec

TypeScript enum **keys** use `UPPER_SNAKE_CASE` (convention).
Enum **values** use `camelCase` to match the PDF spec exactly — these are the strings stored in the database and sent in API responses.

```typescript
// BAD — enum value doesn't match PDF
MARGIN_CHECK = 'MARGIN_CHECK'

// GOOD — enum key is TS convention, value matches PDF
MARGIN_CHECK = 'marginCheck'
```

---

### Enums — `reflow-backend/shared/types/enums.ts`

```typescript
// taskType values match the PDF spec exactly (camelCase)
export enum TaskType {
  MARGIN_CHECK      = 'marginCheck',
  FUND_TRANSFER     = 'fundTransfer',
  DISBURSEMENT      = 'disbursement',
  COMPLIANCE_SCREEN = 'complianceScreen',
  RECONCILIATION    = 'reconciliation',
  REGULATORY_HOLD   = 'regulatoryHold',
}

// dayOfWeek: 0 = Sunday … 6 = Saturday (matches JS Date.getDay())
export enum DayOfWeek {
  SUNDAY    = 0,
  MONDAY    = 1,
  TUESDAY   = 2,
  WEDNESDAY = 3,
  THURSDAY  = 4,
  FRIDAY    = 5,
  SATURDAY  = 6,
}
```

---

### DTOs — `reflow-backend/shared/types/`

> **Note on `id` fields in sub-entities**: The PDF spec does not include `id` on `OperatingHours` or `BlackoutWindow` — those are internal DB identifiers added for relational integrity. They are included in DTOs because the frontend may need them for keying React lists.

```typescript
// settlement-channel.types.ts

export interface OperatingHoursDto {
  id: string;           // internal DB id — not in PDF spec, added for frontend keying
  dayOfWeek: DayOfWeek; // enum — stored as Int in DB, mapped in mapper
  startHour: number;    // 0–23 UTC
  endHour: number;      // 0–23 UTC
}

export interface BlackoutWindowDto {
  id: string;       // internal DB id — not in PDF spec
  startDate: string; // ISO 8601 UTC
  endDate: string;   // ISO 8601 UTC
  reason?: string;
}

export interface SettlementChannelDto {
  docId: string;
  docType: 'settlementChannel';
  data: {
    name: string;
    operatingHours: OperatingHoursDto[];
    blackoutWindows: BlackoutWindowDto[];
  };
}
```

```typescript
// settlement-task.types.ts

export interface SettlementTaskDto {
  docId: string;
  docType: 'settlementTask';
  data: {
    taskReference: string;       // e.g. "STL-20240115-001"
    tradeOrderId: string;
    settlementChannelId: string;
    startDate: string;           // ISO 8601 UTC
    endDate: string;             // ISO 8601 UTC
    durationMinutes: number;
    prepTimeMinutes: number;     // bonus field — defaults to 0, never undefined
    isRegulatoryHold: boolean;
    dependsOnTaskIds: string[];  // deserialized from JSON string in DB
    taskType: TaskType;          // enum value matches PDF camelCase spec
  };
}
```

```typescript
// trade-order.types.ts

export interface TradeOrderDto {
  docId: string;
  docType: 'tradeOrder';
  data: {
    tradeOrderNumber: string; // e.g. "TRD-20240115-042"
    instrumentId: string;     // e.g. "AAPL", "EUR/USD"
    quantity: number;
    settlementDate: string;   // ISO 8601 UTC — T+1 or T+2 target date
  };
}
```

```typescript
// scenario.types.ts — not in PDF spec, added to support scenario selection UI

export interface ScenarioDto {
  id: string;
  name: string;
  description: string;
  tradeOrderIds: string[];
}
```

---

### Prisma Schema — `reflow-backend/prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model TradeOrder {
  id               String           @id @default(cuid())
  tradeOrderNumber String           @unique
  instrumentId     String
  quantity         Float
  settlementDate   DateTime
  settlementTasks  SettlementTask[]
  scenarioOrders   ScenarioOrder[]
  createdAt        DateTime         @default(now())
  updatedAt        DateTime         @updatedAt
}

model SettlementChannel {
  id              String           @id @default(cuid())
  name            String
  operatingHours  OperatingHours[]
  blackoutWindows BlackoutWindow[]
  settlementTasks SettlementTask[]
  createdAt       DateTime         @default(now())
  updatedAt       DateTime         @updatedAt
}

model OperatingHours {
  id                  String            @id @default(cuid())
  dayOfWeek           Int               // 0–6, mapped to DayOfWeek enum in mapper
  startHour           Int               // 0–23 UTC
  endHour             Int               // 0–23 UTC
  settlementChannel   SettlementChannel @relation(fields: [settlementChannelId], references: [id], onDelete: Cascade)
  settlementChannelId String
}

model BlackoutWindow {
  id                  String            @id @default(cuid())
  startDate           DateTime
  endDate             DateTime
  reason              String?
  settlementChannel   SettlementChannel @relation(fields: [settlementChannelId], references: [id], onDelete: Cascade)
  settlementChannelId String
}

model SettlementTask {
  id                  String            @id @default(cuid())
  taskReference       String            @unique
  taskType            String            // TaskType enum value (camelCase) — SQLite has no native enum
  startDate           DateTime
  endDate             DateTime
  durationMinutes     Int
  prepTimeMinutes     Int               @default(0)
  isRegulatoryHold    Boolean           @default(false)
  dependsOnTaskIds    String            @default("[]") // JSON array — always use JSON.stringify/parse
  tradeOrder          TradeOrder        @relation(fields: [tradeOrderId], references: [id])
  tradeOrderId        String
  settlementChannel   SettlementChannel @relation(fields: [settlementChannelId], references: [id])
  settlementChannelId String
  createdAt           DateTime          @default(now())
  updatedAt           DateTime          @updatedAt
}

model Scenario {
  id             String          @id @default(cuid())
  name           String
  description    String
  scenarioOrders ScenarioOrder[]
  createdAt      DateTime        @default(now())
  updatedAt      DateTime        @updatedAt
}

// Join table: Scenario ↔ TradeOrder (many-to-many)
model ScenarioOrder {
  scenario     Scenario   @relation(fields: [scenarioId], references: [id], onDelete: Cascade)
  scenarioId   String
  tradeOrder   TradeOrder @relation(fields: [tradeOrderId], references: [id], onDelete: Cascade)
  tradeOrderId String

  @@id([scenarioId, tradeOrderId])
}
```

---

### Prisma Client Singleton — `reflow-backend/src/prisma/client.ts`

SQLite allows only one write connection at a time. In Node.js, importing PrismaClient multiple times can create multiple instances, exhausting connections. The singleton pattern ensures a single shared instance.

```typescript
// src/prisma/client.ts
import { PrismaClient } from '@prisma/client';

// Singleton: one PrismaClient instance shared across the entire process.
// In tests, each test file imports this same instance — no leaking connections.
const prisma = new PrismaClient();

export default prisma;
```

> **Why not a class-based singleton?** PrismaClient already manages its own connection pool internally. We only need to prevent multiple instantiations — a module-level `const` is the simplest and most idiomatic Node.js singleton.

---

## Seed Scenarios

> **Idempotency**: All seed operations use `upsert` keyed on unique fields so the script can be re-run safely.
> **Reference date**: All scenarios use `2024-01-15 (Monday)` as the base date for deterministic testing.

### Scenario 1 — Required: Delay Cascade (linear chain)
- **Trade order**: TRD-001, AAPL, T+2 = 2024-01-17
- **Channel**: Domestic Wire Desk — Mon–Fri 08:00–17:00 UTC
- **Tasks** (strict chain A→B→C→D):
  1. `STL-001-A` MarginCheck — 60 min, starts 08:00 Mon
  2. `STL-001-B` FundTransfer — 90 min, depends on A, starts 09:00 Mon — **delayed: startDate set to 13:00 Mon**
  3. `STL-001-C` Disbursement — 60 min, depends on B
  4. `STL-001-D` Reconciliation — 30 min, depends on C
- **Edge cases hit**: chain cascade, mid-day delay pushes 2 tasks

### Scenario 2 — Required: Blackout Window Conflict
- **Trade order**: TRD-002, EUR/USD, T+1 = 2024-01-16
- **Channel**: FX Settlement — Mon–Fri 07:00–16:00 UTC + **Fedwire blackout 11:30–14:00 UTC on 2024-01-15**
- **Tasks**:
  1. `STL-002-A` ComplianceScreen — 60 min, starts 10:00 Mon
  2. `STL-002-B` FundTransfer — 90 min, depends on A, **scheduled at 11:00 Mon (overlaps blackout at 11:30)**
- **Edge cases hit**: task partially overlaps blackout, must be pushed entirely past 14:00

### Scenario 3 — Required: Market Hours Boundary (overnight pause)
- **Trade order**: TRD-003, TSLA, T+2 = 2024-01-17
- **Channel**: Equity Settlement — Mon–Fri 09:00–16:00 UTC
- **Tasks**:
  1. `STL-003-A` MarginCheck — **120 min**, starts **15:00 Mon** (only 60 min left in window)
  2. `STL-003-B` Disbursement — 45 min, depends on A
- **Edge cases hit**: task must pause at 16:00, resume 09:00 Tue, complete 10:00 Tue; downstream also shifted

### Scenario 4 — Required: Channel Conflict (same channel, overlapping tasks)
- **Trade orders**: TRD-004A and TRD-004B, both MSFT, same channel
- **Channel**: Domestic Wire Desk — Mon–Fri 08:00–17:00 UTC
- **Tasks**:
  - TRD-004A: `STL-004-A1` FundTransfer — 60 min, starts 09:00 Mon
  - TRD-004B: `STL-004-B1` FundTransfer — 60 min, **also starts 09:00 Mon (direct conflict)**
- **Edge cases hit**: two independent tasks on same channel at same time, one must yield

### Scenario 5 — Bonus: Weekend Skip
- **Trade order**: TRD-005, GBP/USD, T+2 = 2024-01-22
- **Channel**: FX Settlement — Mon–Fri 07:00–16:00 UTC
- **Tasks**:
  1. `STL-005-A` ComplianceScreen — 60 min, starts **15:30 Friday 2024-01-19** (30 min left before close)
  2. `STL-005-B` FundTransfer — **180 min**, depends on A — will start Mon 07:00, span into afternoon
- **Edge cases hit**: task A spans Friday close, task B must wait until Monday; Saturday and Sunday are not operating days

### Scenario 6 — Bonus: Multi-Dependency Fan-In
- **Trade order**: TRD-006, BTC/USD, T+1 = 2024-01-16
- **Channel A**: Compliance Desk — Mon–Fri 08:00–18:00 UTC
- **Channel B**: Domestic Wire Desk — Mon–Fri 08:00–17:00 UTC
- **Tasks**:
  1. `STL-006-A` ComplianceScreen — 90 min, Channel A, starts 08:00 Mon
  2. `STL-006-B` MarginCheck — 45 min, Channel B, starts 08:00 Mon (parallel)
  3. `STL-006-C` FundTransfer — 60 min, Channel B, **depends on BOTH A and B** — cannot start until the LATER of A and B completes
- **Edge cases hit**: fan-in dependency (C waits for max(end_A, end_B)), channels differ, parallel tasks

### Scenario 7 — Bonus: Regulatory Hold + Downstream Chain
- **Trade order**: TRD-007, ETH/USD, T+2 = 2024-01-17
- **Channel**: Compliance Desk — Mon–Fri 08:00–18:00 UTC
- **Tasks**:
  1. `STL-007-A` RegulatoryHold — 120 min, `isRegulatoryHold: true`, starts 10:00 Mon, **cannot be moved**
  2. `STL-007-B` ComplianceScreen — 60 min, **depends on A**
  3. `STL-007-C` Disbursement — 30 min, depends on B
- **Edge cases hit**: regulatory hold anchors the chain, downstream tasks can move but cannot start before the immovable anchor completes; if channel also has a blackout that conflicts, it triggers NO_VALID_SCHEDULE

### Scenario 8 — Bonus: Cascade into Blackout + prepTimeMinutes
- **Trade order**: TRD-008, JPY/USD, T+2 = 2024-01-17
- **Channel**: FX Settlement — Mon–Fri 07:00–16:00 UTC + **blackout 13:00–15:00 UTC on 2024-01-16 (Tuesday)**
- **Tasks**:
  1. `STL-008-A` MarginCheck — 60 min, starts 08:00 Mon, `prepTimeMinutes: 15`
  2. `STL-008-B` FundTransfer — 90 min, depends on A, starts 09:15 Mon (after A + prepTime)
  3. `STL-008-C` Disbursement — **180 min**, depends on B — starts late Mon, crosses into Tue, **lands in blackout 13:00–15:00 Tue**, must jump to 15:00 Tue
  4. `STL-008-D` Reconciliation — 45 min, depends on C, `prepTimeMinutes: 10`
- **Edge cases hit**: prepTimeMinutes affects start time, cascade pushes task into next-day blackout, further cascade from blackout avoidance

---

## Impacted Areas
- [ ] `reflow-backend/prisma/schema.prisma`
- [ ] `reflow-backend/shared/types/`

## Created Areas
```
reflow-backend/
  prisma/
    schema.prisma     ← all models
    seed.ts           ← 8 scenarios, idempotent
    migrations/       ← generated
  shared/
    types/
      enums.ts                       ← TaskType, DayOfWeek
      settlement-channel.types.ts    ← SettlementChannelDto, OperatingHoursDto, BlackoutWindowDto
      settlement-task.types.ts       ← SettlementTaskDto
      trade-order.types.ts           ← TradeOrderDto
      scenario.types.ts              ← ScenarioDto
      index.ts                       ← re-exports all
  src/
    prisma/
      client.ts       ← Prisma singleton
    mappers/
      settlement-task.mapper.ts
      settlement-channel.mapper.ts
      trade-order.mapper.ts
      scenario.mapper.ts
```

---

## Definition of Done
- [ ] `npm run db:migrate` runs clean with no errors
- [ ] `npm run db:seed` populates all 8 scenarios
- [ ] Seed is idempotent — running twice produces no duplicates
- [ ] All DTO field names match PDF spec exactly
- [ ] `taskType` enum values are camelCase (matching PDF): `'marginCheck'`, `'fundTransfer'` etc.
- [ ] No Prisma imports anywhere in `reflow-backend/shared/`
- [ ] Prisma client is a singleton in `src/prisma/client.ts`
- [ ] `dependsOnTaskIds` always serialized/deserialized via `JSON.stringify/parse` in mappers
- [ ] `tsc --noEmit` passes with zero errors
- [ ] `npm run test` passes

---

## Acceptance Criteria

- [ ] Given seed runs, exactly 8 scenarios exist in the Scenario table
- [ ] Given seed runs, scenario 1 has 4 tasks; scenario 6 has 3 tasks across 2 channels
- [ ] Given seed runs twice, record counts are identical (idempotent)
- [ ] Given a SettlementTask from DB, `dependsOnTaskIds` is `string[]` not a raw JSON string
- [ ] Given a SettlementTask DTO, `taskType` value is a valid `TaskType` enum value in camelCase
- [ ] Given an OperatingHours record with `dayOfWeek: 1`, the DTO has `DayOfWeek.MONDAY`
- [ ] Given an OperatingHours record with `dayOfWeek: 9`, the mapper throws `AppError(VALIDATION_ERROR)`
- [ ] Given `new PrismaClient()` is called in two different modules, both share the same instance

---

## Risks & Open Questions

| # | Risk | Mitigation | Status |
|---|---|---|---|
| R1 | `dependsOnTaskIds` stored as JSON string — raw string bypass | Only read/write via `JSON.parse`/`JSON.stringify` in mappers; never expose raw string field in services | `resolved` |
| R2 | `taskType` as `String` in Prisma — invalid values can be persisted if written directly | Cast to `TaskType` enum in mapper; throw `VALIDATION_ERROR` for unrecognised values; all writes go through service layer | `resolved` |
| R3 | `DayOfWeek` stored as `Int` — out-of-range int breaks mapping | Validate 0–6 in mapper; throw `VALIDATION_ERROR` if outside range | `resolved` |
| R4 | Seed re-run creates duplicates | Use `upsert` for all records keyed on unique fields (`taskReference`, `tradeOrderNumber`) | `resolved` |
| R5 | Multiple `PrismaClient` instances cause connection pool exhaustion or write conflicts in SQLite | Singleton pattern in `src/prisma/client.ts` — one shared instance for all repositories and tests | `resolved` |
| R6 | `id` fields on `OperatingHoursDto` and `BlackoutWindowDto` are not in the PDF spec | Documented as intentional extension for frontend list keying; not sent to algorithm which uses the parent channel DTO | `resolved` |
| R7 | Enum value casing: TypeScript convention (UPPER_SNAKE_CASE key) vs PDF spec (camelCase value) | Enum key = UPPER_SNAKE_CASE, enum value = camelCase matching PDF. Documented explicitly. | `resolved` |

---

## Testing Plan

### 13.1 Test Types Used

| Type | Tool | Scope |
|---|---|---|
| `unit` | Vitest | Mapper functions — pure, no DB |
| `integration` | Vitest | Seed correctness — real SQLite file |

### 13.2 How to Run Tests
```bash
cd reflow-backend
npm run test
```

### 13.3 Test File Locations
```
reflow-backend/src/
  mappers/
    __tests__/
      settlement-task.mapper.test.ts
      settlement-channel.mapper.test.ts
  __tests__/
    integration/
      seed.test.ts
```

### 13.4 Test Scenarios

| # | Name | Type | Input | Action | Expected |
|---|---|---|---|---|---|
| T01 | taskType enum — valid camelCase | `unit` | Prisma row `taskType: 'fundTransfer'` | `mapSettlementTask()` | DTO `taskType === TaskType.FUND_TRANSFER` |
| T02 | taskType enum — invalid string throws | `unit` | Prisma row `taskType: 'INVALID'` | `mapSettlementTask()` | throws `AppError(VALIDATION_ERROR)` |
| T03 | dependsOnTaskIds — valid JSON array | `unit` | `dependsOnTaskIds: '["id-1","id-2"]'` | `mapSettlementTask()` | DTO `dependsOnTaskIds === ['id-1', 'id-2']` |
| T04 | dependsOnTaskIds — empty array | `unit` | `dependsOnTaskIds: '[]'` | `mapSettlementTask()` | DTO `dependsOnTaskIds === []` |
| T05 | dependsOnTaskIds — malformed JSON throws | `unit` | `dependsOnTaskIds: 'not-json'` | `mapSettlementTask()` | throws `AppError(VALIDATION_ERROR)` |
| T06 | dayOfWeek — valid int maps to enum | `unit` | `dayOfWeek: 1` | `mapOperatingHours()` | DTO `dayOfWeek === DayOfWeek.MONDAY` |
| T07 | dayOfWeek — boundary 0 (Sunday) | `unit` | `dayOfWeek: 0` | `mapOperatingHours()` | DTO `dayOfWeek === DayOfWeek.SUNDAY` |
| T08 | dayOfWeek — boundary 6 (Saturday) | `unit` | `dayOfWeek: 6` | `mapOperatingHours()` | DTO `dayOfWeek === DayOfWeek.SATURDAY` |
| T09 | dayOfWeek — invalid (7) throws | `unit` | `dayOfWeek: 7` | `mapOperatingHours()` | throws `AppError(VALIDATION_ERROR)` |
| T10 | dayOfWeek — negative throws | `unit` | `dayOfWeek: -1` | `mapOperatingHours()` | throws `AppError(VALIDATION_ERROR)` |
| T11 | prepTimeMinutes — always present | `unit` | Prisma row with `prepTimeMinutes: 0` | `mapSettlementTask()` | DTO `prepTimeMinutes === 0` (not undefined) |
| T12 | Prisma singleton — same instance | `unit` | import client twice | compare references | both imports return the same object reference |
| T13 | Seed — 8 scenarios exist | `integration` | clean DB | run seed | `scenario.count()` returns 8 |
| T14 | Seed — scenario 1 has 4 tasks | `integration` | seeded DB | query scenario 1 tasks | 4 tasks returned |
| T15 | Seed — scenario 6 has tasks on 2 channels | `integration` | seeded DB | query scenario 6 channels | 2 distinct channelIds |
| T16 | Seed — idempotent | `integration` | seeded DB | run seed twice | counts unchanged, no duplicates |
| T17 | Seed — scenario 7 has regulatory hold | `integration` | seeded DB | query STL-007-A | `isRegulatoryHold === true` |
| T18 | Seed — scenario 8 has prepTimeMinutes | `integration` | seeded DB | query STL-008-A | `prepTimeMinutes === 15` |

### 13.5 Mocking Strategy
- **Mapper tests**: no mocks — mappers are pure functions receiving plain objects
- **Seed integration tests**: real SQLite file DB; `beforeAll` runs seed; `afterAll` disconnects prisma
- **Prisma singleton test**: no mocks — tests module reference equality

### 13.6 Coverage Requirements

| File | Target |
|---|---|
| `src/mappers/settlement-task.mapper.ts` | 100% |
| `src/mappers/settlement-channel.mapper.ts` | 100% |
| `src/mappers/trade-order.mapper.ts` | 100% |
| `src/mappers/scenario.mapper.ts` | 100% |
| `src/prisma/client.ts` | 100% |

---

## Out of Scope
- CRUD API endpoints (FEAT-003)
- Reflow algorithm (FEAT-004)
- Validation of whether seed scenarios are solvable by the algorithm (FEAT-007)
