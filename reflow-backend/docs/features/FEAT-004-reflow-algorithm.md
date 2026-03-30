# FEAT-004 — Reflow Algorithm

| Field | Value |
|---|---|
| Feature ID | `FEAT-004` |
| Feature Name | Reflow Algorithm (Core) |
| Status | `draft` |
| Priority | `critical` |
| Dependencies | `FEAT-002` |

## Description
The heart of the system. Given a set of settlement tasks, channels (with operating hours + blackouts), and trade orders, produce a valid rescheduled timeline where all hard constraints are satisfied. Returns the updated tasks plus a detailed changelog and metrics.

---

## User Flows

### Algorithm is triggered
1. Caller provides: all tasks, all channels, all trade orders, and a **reflow anchor time T0**
2. Algorithm validates input (no circular deps; regulatory holds not tampered with)
3. Topological sort builds processing order (DAG)
4. Channel timelines are initialised: each channel's `nextFreeAt = T0`
5. For each task in topological order:
   a. Compute `earliestStart = max(all dependsOnTaskIds.newEndDate, channel.nextFreeAt)`
   b. Snap forward to next operating window if outside hours
   c. Skip past any blackout windows that overlap (may require multiple snaps)
   d. Advance `earliestStart` by `prepTimeMinutes` (prep occupies channel time)
   e. Compute `newEndDate` by consuming `durationMinutes` only within operating hours (pause/resume across boundaries)
   f. Register the channel as busy from `taskStartDate` to `newEndDate`
   g. Record a change entry if any date moved; annotate with one or more `ChangeReason` values
6. Post-reflow: run constraint-checker on the full output as a safety net
7. Compute metrics (total delay, SLA breaches, channel utilisation)
8. Return `ReflowResultDto`

### Error paths
- Circular dependency detected → throw `AppError(ErrorCode.CIRCULAR_DEPENDENCY)` before any scheduling
- Regulatory hold task's dependency `newEndDate` > hold's original `startDate` → throw `AppError(ErrorCode.REGULATORY_HOLD_VIOLATION)`
- `calculateEndWithOperatingHours` exhausts its iteration guard → throw `AppError(ErrorCode.NO_VALID_SCHEDULE)`

---

## Data Structures

```typescript
// shared/types/reflow.types.ts

export interface ReflowRequestDto {
  settlementTasks: SettlementTaskDto[];
  settlementChannels: SettlementChannelDto[];
  tradeOrders: TradeOrderDto[];
  // anchorTime is an extension beyond the PDF spec.
  // If omitted, T0 defaults to min(all task startDates).
  anchorTime?: string;            // ISO 8601 UTC — earliest any task may start
}

export interface TaskChangeDto {
  taskId: string;
  taskReference: string;
  originalStartDate: string;      // ISO 8601 UTC
  originalEndDate: string;        // ISO 8601 UTC
  newStartDate: string;           // ISO 8601 UTC
  newEndDate: string;             // ISO 8601 UTC
  delayMinutes: number;           // positive = pushed later, negative = pulled earlier
  reasons: ChangeReason[];        // one or more reasons for the move
}

export enum ChangeReason {
  DEPENDENCY_DELAYED     = 'DEPENDENCY_DELAYED',    // a predecessor was delayed
  CHANNEL_CONFLICT       = 'CHANNEL_CONFLICT',      // channel was already busy
  OUTSIDE_OPERATING_HOURS = 'OUTSIDE_OPERATING_HOURS', // snapped to next open window
  BLACKOUT_WINDOW        = 'BLACKOUT_WINDOW',       // skipped over a blackout
  PREP_TIME              = 'PREP_TIME',             // prepTimeMinutes shifted start
}

export interface SlaBreachDto {
  taskId: string;
  taskReference: string;
  tradeOrderId: string;
  targetSettlementDate: string;   // ISO 8601 UTC from TradeOrderDto.data.settlementDate
  newEndDate: string;             // ISO 8601 UTC
  breachMinutes: number;          // newEndDate - targetSettlementDate in minutes
}

export interface ReflowMetricsDto {
  totalDelayMinutes: number;                       // Σ positive delayMinutes across all changed tasks
  tasksAffected: number;                           // count of tasks that moved
  // PDF formula: (total processing minutes) / (total available operating minutes) per channel.
  // Schedule window = [T0, max(all newEndDates)].  Value is 0–100 (percent).
  channelUtilization: Record<string, number>;      // channelId → utilisation %
  slaBreaches: SlaBreachDto[];                     // tasks whose newEndDate > trade order settlementDate
}

export interface ReflowResultDto {
  updatedTasks: SettlementTaskDto[];
  changes: TaskChangeDto[];
  metrics: ReflowMetricsDto;
  // PDF spec names this field `explanation`.  We use `explanationLines: string[]`
  // so the frontend can render each reason as a separate list item without splitting.
  // The array serialises to the same information as a newline-joined string.
  explanationLines: string[];     // human-readable bullet points, one per change
}
```

---

## Algorithm Design

### Anchor Time (T0)

T0 is the earliest moment any task may be placed. If `ReflowRequestDto.anchorTime` is provided it is used as T0; otherwise T0 defaults to `min(all input task startDates)`. Using the minimum original start date preserves relative scheduling intent — root tasks are not compressed to an arbitrary time zero.

> `anchorTime` is an extension beyond the PDF spec. The PDF's example usage has no such field. It is optional; callers that omit it get the same behaviour as the original spec.

Channel `nextFreeAt` is initialised to `snapToNextOperatingWindow(T0, channel)` for each channel before processing begins.

---

### Step 1 — Build DAG + Topological Sort (Kahn's algorithm)

```
adjacency: Map<taskId, taskId[]>   // dependsOnTaskIds → successors
inDegree:  Map<taskId, number>     // number of unresolved dependencies

queue = all tasks with inDegree === 0
result = []

while queue is not empty:
  task = queue.dequeue()
  result.push(task)
  for each successor of task:
    inDegree[successor]--
    if inDegree[successor] === 0:
      queue.enqueue(successor)

if result.length !== tasks.length:
  throw AppError(ErrorCode.CIRCULAR_DEPENDENCY)

return result   // guaranteed dependency-safe order
```

Kahn's is chosen over DFS because it detects cycles implicitly (remaining tasks with non-zero inDegree) and naturally produces a breadth-first ordering that lets parallel-eligible tasks be processed close together.

---

### Step 2 — Process each task in topological order

```
newEndDates: Map<taskId, DateTime>   // filled as tasks are scheduled

for task in topologicalOrder:

  channel = channels[task.settlementChannelId]

  // 1. Dependency constraint
  depEnd = max(newEndDates[id] for id in task.dependsOnTaskIds)
             ?? T0  // root task: start from T0

  // 2. Channel constraint
  earliestStart = max(depEnd, channel.nextFreeAt)

  // 3. Snap to operating hours (may advance by hours or days)
  earliestStart = snapToNextOperatingWindow(earliestStart, channel)

  // 4. Skip all blackout windows (loop — blackouts may be consecutive)
  earliestStart = skipAllBlackouts(earliestStart, channel)
  // note: skipAllBlackouts re-snaps to operating hours after each skip

  // 5. Account for prep time (occupies channel, recorded as PREP_TIME reason)
  taskStartDate = earliestStart   // startDate in DTO = when prep begins
  if task.prepTimeMinutes > 0:
    processingStart = advanceWithinOperatingHours(earliestStart, task.prepTimeMinutes, channel)
  else:
    processingStart = earliestStart

  // 6. Compute end date: consume durationMinutes within operating hours only
  newEndDate = calculateEndWithOperatingHours(processingStart, task.durationMinutes, channel)

  // 7. Regulatory hold check: hold tasks are NOT rescheduled
  if task.isRegulatoryHold:
    if depEnd > task.originalStartDate:
      throw AppError(ErrorCode.REGULATORY_HOLD_VIOLATION,
        `Regulatory hold ${task.taskReference} cannot be rescheduled but its ` +
        `dependency completed at ${depEnd}, after hold start ${task.originalStartDate}`)
    // keep original dates; skip registration
    newEndDates[task.id] = task.originalEndDate
    continue

  // 8. Register channel occupancy
  channel.nextFreeAt = newEndDate

  // 9. Store result and collect change reasons
  newEndDates[task.id] = newEndDate
  record change if taskStartDate ≠ originalStartDate
```

---

### Step 3 — `calculateEndWithOperatingHours` (core helper)

Consumes `remaining` minutes of processing time, advancing through operating windows and skipping blackouts along the way.

```
function calculateEndWithOperatingHours(
  start: DateTime,
  remaining: number,
  channel: ChannelWithRelations,
): DateTime:

  current = start
  MAX_ITERATIONS = 365 * 24 * 60   // guard: one year of minutes

  for i in 0..MAX_ITERATIONS:

    // Snap to operating window if needed
    if isOutsideOperatingHours(current, channel):
      current = nextOperatingWindowStart(current, channel)

    // Skip blackout if landed inside one
    if isInBlackout(current, channel):
      current = blackoutEndFor(current, channel)
      continue   // re-check operating hours after blackout

    // How many minutes are available in the current window?
    windowClose = operatingWindowEnd(current, channel)
    available = (windowClose - current).as('minutes')

    if available >= remaining:
      return current.plus(remaining, 'minutes')

    remaining -= available
    current = windowClose   // advance to next window on next iteration

  throw AppError(ErrorCode.NO_VALID_SCHEDULE,
    'No valid schedule found within 365 days')
```

**Key invariants:**
- `current` is always inside an operating window when `available` is computed
- After a blackout skip, operating-hour snapping is re-applied (a blackout may end outside hours)
- Zero `remaining` at function entry returns `start` immediately
- Blackout windows may be consecutive; the `continue` ensures all are skipped

---

### Step 4 — `skipAllBlackouts` helper

```
function skipAllBlackouts(time: DateTime, channel: ChannelWithRelations): DateTime:
  changed = true
  while changed:
    changed = false
    for bw in channel.blackoutWindows:
      if time >= bw.startDate and time < bw.endDate:
        time = bw.endDate
        time = snapToNextOperatingWindow(time, channel)
        changed = true   // re-check from the start — another blackout may follow
  return time
```

---

### Step 5 — Constraint checker (post-reflow safety net)

`constraint-checker.ts` validates the produced schedule after the algorithm completes. It is called by `reflow.service.ts` before returning results, and imported directly in tests as an assertion helper.

**Checks performed:**

| # | Check | Error thrown |
|---|---|---|
| C1 | No two tasks on the same channel have overlapping `[startDate, endDate)` intervals | `VALIDATION_ERROR` |
| C2 | Every task's `startDate` falls within an operating window of its channel | `VALIDATION_ERROR` |
| C3 | No task's `[startDate, endDate)` overlaps a blackout window of its channel | `VALIDATION_ERROR` |
| C4 | Every dependency `newEndDate <= task.startDate` | `VALIDATION_ERROR` |
| C5 | Regulatory hold tasks have unchanged `startDate` and `endDate` | `REGULATORY_HOLD_VIOLATION` |

---

## Prep Time Semantics

`prepTimeMinutes` is setup time that precedes processing. Both prep and processing consume the channel and must fall within operating hours.

| Field in DTO | Meaning |
|---|---|
| `startDate` | When **prep** begins — this is when the channel is first occupied |
| `endDate` | When **processing** completes — `startDate + prep + duration` in operating-hours time |
| `durationMinutes` | Processing time only (excludes prep) |
| `prepTimeMinutes` | Setup time; always ≥ 0, defaults to 0 |

**Total channel occupancy** = `prepTimeMinutes + durationMinutes` in operating-hours-adjusted time.

A task with `prepTimeMinutes=15` and `durationMinutes=60` that starts at 08:00 on an 08:00–18:00 channel occupies the channel until 09:15.

---

## Edge Cases

The following edge cases are explicitly covered by the algorithm and tested:

| # | Edge Case | Behaviour |
|---|---|---|
| E1 | Task starts exactly at channel close (e.g. 18:00:00 UTC) | `snapToNextOperatingWindow` advances to next day open |
| E2 | Task starts exactly at channel open | No snap needed; processed immediately |
| E3 | Task duration spans an operating-hours gap (pause/resume) | `calculateEndWithOperatingHours` loop resumes on next operating day |
| E4 | Task duration spans a weekend (Mon-Fri channel, starts Friday afternoon) | Loop advances through Saturday, Sunday; resumes Monday open |
| E5 | Task lands in a blackout after dependency delay | `skipAllBlackouts` pushes it past the blackout |
| E6 | Two consecutive blackout windows with no operating gap between them | `skipAllBlackouts` loop iterates until past all of them |
| E7 | Blackout ends outside operating hours (e.g. blackout ends Sunday midnight) | `snapToNextOperatingWindow` advances to Monday open after skip |
| E8 | Diamond merge: slower branch delayed by blackout | Merge task waits for `max(branch A end, branch B end)` |
| E9 | Regulatory hold dependency is delayed → violation | `REGULATORY_HOLD_VIOLATION` thrown; hold dates never modified |
| E10 | All channels blacked out indefinitely (no valid window in 365 days) | `NO_VALID_SCHEDULE` thrown |
| E11 | Root task with no dependencies | Scheduled from `snapToNextOperatingWindow(T0, channel)` |
| E12 | Zero `durationMinutes` task | `calculateEndWithOperatingHours` returns `start` immediately |
| E13 | Zero `prepTimeMinutes` | `processingStart = earliestStart`; no PREP_TIME reason recorded |
| E14 | Multiple tasks on the same channel, all originally overlapping | Serialised in topological order; each waits for `channel.nextFreeAt` |
| E15 | Disconnected DAG (two independent task chains) | Both chains scheduled independently from T0; no interaction |
| E16 | Task's new schedule has no delay vs original | Not included in `changes`; not counted in `tasksAffected` |
| E17 | prep time crosses operating-hours boundary | `advanceWithinOperatingHours` pauses/resumes prep time like duration |
| E18 | `anchorTime` falls in a blackout window | `channel.nextFreeAt` is snapped forward past the blackout at init |

---

## Created Areas

```
reflow-backend/src/services/reflow/
  reflow.service.ts          ← orchestrator: steps 1–5 + metrics
  dag.service.ts             ← Kahn's topological sort + cycle detection
  constraint-checker.ts      ← post-reflow validator (safety net + test helper)
reflow-backend/src/utils/
  date-utils.ts              ← Luxon-based helpers:
                               snapToNextOperatingWindow
                               calculateEndWithOperatingHours
                               advanceWithinOperatingHours
                               skipAllBlackouts
                               isOutsideOperatingHours
                               isInBlackout
                               operatingWindowEnd
```

---

## Impacted Areas
- [ ] `shared/types/index.ts` — re-export new reflow DTOs
- [ ] `shared/types/reflow.types.ts` — new file

---

## Definition of Done
- [ ] All 8 seed scenarios produce a valid schedule
- [ ] Circular dependency throws `CIRCULAR_DEPENDENCY`
- [ ] Regulatory hold tasks are never moved; violation throws `REGULATORY_HOLD_VIOLATION`
- [ ] Operating hours pause/resume works across midnight, day boundaries, and weekends
- [ ] Consecutive blackout windows are all skipped
- [ ] Channel conflicts resolved — constraint-checker C1 passes for all results
- [ ] Prep time consumed within operating hours
- [ ] `ReflowMetricsDto` populated: total delay, SLA breaches, channel utilisation
- [ ] `constraint-checker.ts` runs post-reflow and all 5 checks pass
- [ ] `tsc --noEmit` passes
- [ ] `npm run test` passes

---

## Acceptance Criteria

**AC-01: Overnight pause/resume** *(matches PDF spec example)*
Given a 120-min task starting Mon 15:00 UTC on a Mon-Fri **08:00–16:00** channel,
When the algorithm processes it,
Then the task ends **Tue 09:00 UTC** — 60 min consumed Mon 15:00–16:00, processing pauses at channel close, resumes Tue 08:00, 60 min consumed Tue 08:00–09:00.
> Note: on a wider channel (e.g. 08:00–18:00) the same task would fit entirely on Monday (15:00–17:00) with no overnight pause. AC-01 deliberately uses 08:00–16:00 to match the canonical PDF example.

**AC-02: Weekend crossing**
Given a 180-min task starting Fri 16:30 UTC on a Mon-Fri 08:00–18:00 channel,
When the algorithm processes it,
Then the task ends **Mon 09:30 UTC** — 90 min consumed Fri 16:30–18:00, processing pauses over the weekend, resumes Mon 08:00, remaining 90 min consumed Mon 08:00–09:30.

**AC-03: Dependency propagation**
Given Task B depends on Task A, and Task A is delayed 120 min,
When the algorithm processes Task B,
Then Task B's `newStartDate` is at least 120 min after its original start, and `reasons` includes `DEPENDENCY_DELAYED`.

**AC-04: Channel conflict serialisation**
Given Tasks X and Y are both root tasks (no deps) on the same channel, originally overlapping,
When the algorithm processes them,
Then Y starts at or after X's `newEndDate`; `reasons` for Y includes `CHANNEL_CONFLICT`.

**AC-05: Blackout avoidance — single window**
Given a root task whose earliest start lands inside a blackout window (Jan 19 00:00–Jan 20 23:59),
When the algorithm processes it,
Then the task starts at or after Jan 21 00:00 snapped to the next operating window; `reasons` includes `BLACKOUT_WINDOW`.

**AC-06: Consecutive blackouts**
Given channel has blackout A (Jan 19–20) and blackout B (Jan 21–22), and a task's earliest start is Jan 19,
When the algorithm processes it,
Then the task starts on or after Jan 23 (first operating window after both blackouts).

**AC-07: Regulatory hold — no move**
Given task R has `isRegulatoryHold=true` and its dependency completes before R's `startDate`,
When the algorithm processes R,
Then R's `startDate` and `endDate` are unchanged; R does not appear in `changes`.

**AC-08: Regulatory hold — violation**
Given task R has `isRegulatoryHold=true` and its dependency's `newEndDate` > R's `startDate`,
When the algorithm attempts to process R,
Then `AppError(ErrorCode.REGULATORY_HOLD_VIOLATION)` is thrown.

**AC-09: Circular dependency**
Given tasks A → B → A (A depends on B, B depends on A),
When the DAG is built,
Then `AppError(ErrorCode.CIRCULAR_DEPENDENCY)` is thrown before any task is scheduled.

**AC-10: Diamond dependency merge**
Given the diamond A → (B, C) → D, where B is delayed by a blackout,
When the algorithm processes D,
Then D starts after `max(B.newEndDate, C.newEndDate)`; D's `reasons` includes `DEPENDENCY_DELAYED`.

**AC-11: Prep time within operating hours**
Given a task with `prepTimeMinutes=20`, `durationMinutes=40` starting at 17:50 UTC on an 08:00–18:00 channel,
When the algorithm processes it,
Then prep consumes 10 min (17:50–18:00), pauses overnight, resumes at 08:00 for the remaining 10 min prep + 40 min duration; task ends Tue 08:50.

**AC-12: Unchanged task not in changes**
Given a task already at the earliest valid position with no constraints pushing it,
When the algorithm processes it,
Then the task does not appear in `ReflowResultDto.changes`.

**AC-13: SLA breach detection**
Given a task's `newEndDate` falls after its trade order's `settlementDate`,
When metrics are computed,
Then a `SlaBreachDto` is included in `metrics.slaBreaches` with `breachMinutes > 0`.

**AC-14: Empty task list**
Given `ReflowRequestDto.settlementTasks = []`,
When the algorithm runs,
Then it returns `{ updatedTasks: [], changes: [], metrics: { totalDelayMinutes: 0, tasksAffected: 0, ... } }` without throwing.

---

## Risks & Open Questions

| # | Risk | Mitigation |
|---|---|---|
| R1 | Infinite loop in `calculateEndWithOperatingHours` if channel has no valid windows | Iteration guard of 365 × 24 × 60; throw `NO_VALID_SCHEDULE` if exceeded |
| R2 | Timezone assumptions — `startHour`/`endHour` are UTC integers but code might drift to local time | All Luxon `DateTime` objects must be UTC throughout; `date-utils.ts` wraps every creation with `.toUTC()`; any local-time input throws |
| R3 | Consecutive blackouts not fully skipped on first pass | `skipAllBlackouts` uses a `while (changed)` loop with re-check after each skip |
| R4 | Blackout ending outside operating hours causes task to be placed outside hours | `skipAllBlackouts` re-snaps to operating window after each blackout skip |
| R5 | Prep time inadvertently treated as non-channel time | `advanceWithinOperatingHours` is the same loop as `calculateEndWithOperatingHours`; prep is first-class channel time |
| R6 | Disconnected DAG (two independent chains sharing a channel) could over-serialise | Channel `nextFreeAt` is global per channel; tasks on the same channel serialise even across independent chains — this is correct by design |
| R7 | T0 not passed by caller — tasks with no deps schedule at time zero | `ReflowRequestDto.anchorTime` is required, not optional; the service validates its presence |
| R8 | `channelUtilization` computation ambiguous for channels with no tasks | Return 0% for channels with no tasks; base window size on the schedule span `[T0, maxEndDate]` |

---

## Testing Plan

### 13.1 Test Types Used
- **Unit** — pure functions: `dag.service.ts`, `date-utils.ts`, `constraint-checker.ts`
- **Integration** — full scenario runs calling `ReflowService` directly against the seeded SQLite DB

### 13.2 How to Run Tests
```bash
npm run test
```

### 13.3 Test File Locations
```
reflow-backend/src/services/reflow/__tests__/dag.service.test.ts
reflow-backend/src/utils/__tests__/date-utils.test.ts
reflow-backend/src/services/reflow/__tests__/constraint-checker.test.ts
reflow-backend/src/services/reflow/__tests__/reflow.delay-cascade.test.ts  ← PDF required Scenario 1
reflow-backend/src/__tests__/integration/reflow/scenario-1.test.ts   ← Simple baseline
reflow-backend/src/__tests__/integration/reflow/scenario-2.test.ts   ← Linear chain
reflow-backend/src/__tests__/integration/reflow/scenario-3.test.ts   ← Diamond dependency
reflow-backend/src/__tests__/integration/reflow/scenario-4.test.ts   ← Regulatory hold
reflow-backend/src/__tests__/integration/reflow/scenario-5.test.ts   ← Operating hours boundary
reflow-backend/src/__tests__/integration/reflow/scenario-6.test.ts   ← Blackout avoidance (PDF required Scenario 2)
reflow-backend/src/__tests__/integration/reflow/scenario-7.test.ts   ← Channel conflict
reflow-backend/src/__tests__/integration/reflow/scenario-8.test.ts   ← Cross-channel pipeline
```

### 13.4 Test Scenarios

#### DAG unit tests

| # | Name | Input | Expected |
|---|---|---|---|
| T01 | Linear chain A→B→C | Tasks with `dependsOnTaskIds` chained | Returns `[A, B, C]` — B after A, C after B |
| T02 | Diamond A→(B,C)→D | Four tasks, D depends on both B and C | A first, B and C both before D, D last |
| T03 | Parallel independent tasks (no deps) | Tasks X, Y, Z with no deps | All three in result, no ordering constraint |
| T04 | Circular dependency A→B→A | Two tasks with mutual dependency | Throws `AppError(CIRCULAR_DEPENDENCY)` |
| T05 | Self-dependency A→A | One task depending on itself | Throws `AppError(CIRCULAR_DEPENDENCY)` |
| T06 | Single task, no deps | One task | Returns `[A]` |
| T07 | Empty task list | `[]` | Returns `[]` |
| T08 | Two independent chains sharing no nodes | A→B and C→D | Both chains in result; B after A, D after C |

#### `date-utils` unit tests

| # | Name | Input | Expected |
|---|---|---|---|
| T09 | `snapToNextOperatingWindow`: time inside hours | Mon 10:00 UTC, Mon-Fri 08-18 | Returns Mon 10:00 (no snap needed) |
| T10 | `snapToNextOperatingWindow`: time after close | Mon 18:01 UTC, Mon-Fri 08-18 | Returns Tue 08:00 |
| T11 | `snapToNextOperatingWindow`: time before open | Mon 07:59 UTC, Mon-Fri 08-18 | Returns Mon 08:00 |
| T12 | `snapToNextOperatingWindow`: Friday after close | Fri 18:30 UTC, Mon-Fri 08-18 | Returns Mon 08:00 (weekend skip) |
| T13 | `snapToNextOperatingWindow`: Saturday | Sat 10:00 UTC, Mon-Fri 08-18 | Returns Mon 08:00 |
| T14 | `snapToNextOperatingWindow`: exactly at open | Mon 08:00:00 UTC | Returns Mon 08:00:00 (no snap) |
| T15 | `snapToNextOperatingWindow`: exactly at close | Mon 18:00:00 UTC | Returns Tue 08:00 |
| T16 | `calculateEndWithOperatingHours`: fits in current window | Mon 09:00, 60 min, 08-18 | Returns Mon 10:00 |
| T17 | `calculateEndWithOperatingHours`: splits across midnight | Mon 15:00, 120 min, 08-16 | Returns Tue 09:00 (60 min Mon 15:00–16:00, 60 min Tue 08:00–09:00) |
| T18 | `calculateEndWithOperatingHours`: crosses weekend | Fri 16:30, 180 min, Mon-Fri 08-18 | Returns Mon 09:30 (90 min Fri, 90 min Mon) |
| T19 | `calculateEndWithOperatingHours`: zero duration | Mon 10:00, 0 min | Returns Mon 10:00 immediately |
| T20 | `calculateEndWithOperatingHours`: start lands on blackout | Mon 09:00 in blackout 09:00–11:00 | Skips to 11:00, then consumes duration |
| T21 | `calculateEndWithOperatingHours`: duration spans a blackout mid-window | Start Mon 09:00, 180 min, blackout 10:00–12:00, 08-18 | Consumes 60 min pre-blackout, skips blackout, then consumes 120 min from 12:00 |
| T22 | `skipAllBlackouts`: no blackout | Mon 10:00, no blackouts | Returns Mon 10:00 unchanged |
| T23 | `skipAllBlackouts`: single blackout | Mon 10:00 inside blackout 09:00–11:00 | Returns 11:00 snapped to operating window |
| T24 | `skipAllBlackouts`: consecutive blackouts | Mon 10:00, blackout A 09:00–12:00, blackout B 12:00–14:00 | Returns 14:00 snapped to operating window |
| T25 | `skipAllBlackouts`: blackout ends outside operating hours | Blackout ends Sunday 23:59, Mon-Fri 08-18 | Returns Mon 08:00 |
| T26 | `advanceWithinOperatingHours`: fits in window | Mon 17:00, advance 30 min, 08-18 | Returns Mon 17:30 |
| T27 | `advanceWithinOperatingHours`: spans boundary | Mon 17:50, advance 20 min, 08-18 | Returns Tue 08:10 (10 min pre-close, 10 min post-open) |

#### Constraint checker unit tests

| # | Name | Input | Expected |
|---|---|---|---|
| T28 | C1: no channel overlap — valid schedule | Two tasks on same channel, sequential | Passes |
| T29 | C1: channel overlap detected | Two tasks on same channel, overlapping | Throws `VALIDATION_ERROR` |
| T30 | C2: task within operating hours — valid | Task start inside operating window | Passes |
| T31 | C2: task outside operating hours | Task start = Sat 10:00 on Mon-Fri channel | Throws `VALIDATION_ERROR` |
| T32 | C3: task does not overlap blackout — valid | Task entirely outside blackout | Passes |
| T33 | C3: task overlaps blackout | Task start inside blackout window | Throws `VALIDATION_ERROR` |
| T34 | C4: dependency order satisfied | Dep endDate < task startDate | Passes |
| T35 | C4: dependency order violated | Dep endDate > task startDate | Throws `VALIDATION_ERROR` |
| T36 | C5: regulatory hold unchanged | Hold task dates = original dates | Passes |
| T37 | C5: regulatory hold dates tampered | Hold task endDate changed | Throws `REGULATORY_HOLD_VIOLATION` |

#### Delay Cascade test *(PDF required Scenario 1)*

This is the first scenario the PDF explicitly names. It must be tested as a standalone case:

| # | Name | Setup | What to assert |
|---|---|---|---|
| T38 | **Delay Cascade**: fund transfer delayed → all downstream tasks cascade | Take Scenario 2 seed data; artificially push the fundTransfer startDate 4 h later; run reflow | marginCheck and disbursement both shift ≥ 4 h; `reasons` includes `DEPENDENCY_DELAYED`; constraint-checker passes; `metrics.tasksAffected ≥ 2` |

#### Scenario integration tests (all use `beforeAll(setupTestDatabase)`)

| # | Name | Seed Scenario | What to assert |
|---|---|---|---|
| T39 | Scenario 1 — simple baseline | Scenario 1 (1 task, SWIFT) | Task produces valid schedule; constraint-checker passes; no SLA breach |
| T40 | Scenario 2 — linear chain | Scenario 2 (3 tasks, TARGET2) | fundTransfer starts after marginCheck ends; marginCheck starts after complianceScreen ends; constraint-checker passes |
| T41 | Scenario 3 — diamond | Scenario 3 (4 tasks, multi-channel) | disbursement startDate ≥ max(complianceScreen.newEndDate, reconciliation.newEndDate); constraint-checker passes |
| T42 | Scenario 4 — regulatory hold | Scenario 4 (2 tasks, SWIFT) | regulatoryHold task dates unchanged; if dependency delayed → REGULATORY_HOLD_VIOLATION thrown |
| T43 | Scenario 5 — overnight boundary *(PDF required Scenario 2 variant)* | Scenario 5 (2 tasks, SWIFT) | fundTransfer endDate is next morning; reconciliation starts after fundTransfer ends; constraint-checker C2 passes (no task starts outside hours) |
| T44 | Scenario 6 — blackout avoidance *(PDF required Scenario 2 variant)* | Scenario 6 (2 tasks, SWIFT) | fundTransfer newStartDate ≥ 2024-01-22T08:00:00Z (after Jan 19-20 blackout + weekend); `reasons` includes `BLACKOUT_WINDOW` |
| T45 | Scenario 7 — channel conflict | Scenario 7 (2 tasks, SWIFT) | task16 newStartDate ≥ task15 newEndDate; constraint-checker C1 passes |
| T46 | Scenario 8 — cross-channel pipeline | Scenario 8 (5 tasks, SWIFT+FedWire+TARGET2) | Each task in BTC-USD chain starts after predecessor; SGD/USD regulatoryHold starts after both parallel tasks end; constraint-checker passes |
| T47 | SLA breach detected | Any scenario where reflow pushes tasks past settlementDate | `metrics.slaBreaches` is non-empty; `breachMinutes > 0` |
| T48 | Metrics: tasksAffected count | Any scenario with at least one move | `metrics.tasksAffected` equals actual count of moved tasks |
| T49 | Metrics: totalDelayMinutes | Any scenario with at least one positive delay | `metrics.totalDelayMinutes` = sum of all positive `delayMinutes` |
| T50 | Metrics: channelUtilization formula | Any scenario | For each channel: value = `(Σ durationMinutes of tasks on channel) / (total operating minutes in [T0, maxEndDate])` × 100, rounded to 2 dp |

### 13.5 Mocking Strategy
- DAG and date-utils unit tests: pure functions — no DB, no mocks
- Constraint-checker tests: pure function receiving DTO arrays — no mocks
- Scenario integration tests: call `ReflowService` directly (no HTTP); use real seeded SQLite DB

### 13.6 Coverage Requirements
- `src/services/reflow/reflow.service.ts`: ≥ 90% line coverage
- `src/services/reflow/dag.service.ts`: 100% line coverage
- `src/utils/date-utils.ts`: ≥ 90% line coverage
- `src/services/reflow/constraint-checker.ts`: ≥ 90% line coverage

---

## PDF Spec Compliance

| Item | PDF Requirement | Status | Notes |
|---|---|---|---|
| Algorithm inputs | tasks, channels, trade orders | ✅ | `ReflowRequestDto` |
| Algorithm outputs | updated schedule, list of changes, explanation | ✅ | `updatedTasks`, `changes`, `explanationLines` |
| `explanation` field name | `result.explanation` (string) | ⚠️ extension | We use `explanationLines: string[]` — same data, array form for frontend rendering |
| Operating hours pause/resume | Processing pauses, resumes next window | ✅ | `calculateEndWithOperatingHours` |
| Blackout windows | No processing during blocked periods | ✅ | `skipAllBlackouts` |
| Dependencies | All upstream must complete first | ✅ | DAG topological sort |
| Channel conflicts | One task at a time per channel | ✅ | `channel.nextFreeAt` |
| Regulatory hold | Cannot be rescheduled | ✅ | `isRegulatoryHold` guard; throws `REGULATORY_HOLD_VIOLATION` |
| Delay cascade scenario | Required Scenario 1 | ✅ | T38 test; also covered by Scenario 2 seed |
| Market hours / blackout scenario | Required Scenario 2 | ✅ | Scenarios 5 and 6 |
| `prepTimeMinutes` | Bonus — `prepTimeMinutes?: number` (optional) | ✅ bonus | Implemented as required `number` defaulting to 0; functionally identical |
| `anchorTime` in request | Not in PDF spec | ⚠️ extension | Optional field; defaults to `min(task startDates)` when omitted |
| DAG + cycle detection | Bonus | ✅ bonus | Kahn's algorithm in `dag.service.ts` |
| Automated test suite | Bonus (highly valued) | ✅ bonus | 50 test cases across unit + integration |
| Optimization metrics | Bonus — total delay, utilisation, SLA breaches | ✅ bonus | `ReflowMetricsDto` |
| 3+ additional scenarios | Bonus — beyond required 2 | ✅ bonus | 8 seed scenarios |
| `channelUtilization` formula | `(processing min) / (available operating min)` | ✅ | Formula documented in `ReflowMetricsDto` |

---

## Out of Scope
- Real-time / streaming updates
- Partial reflow (only some tasks affected) — full reflow on all input tasks
- Multi-timezone operating hours (all UTC throughout)
- Fractional minutes (all durations are integer minutes)
