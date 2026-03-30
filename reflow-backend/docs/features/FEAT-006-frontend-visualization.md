# FEAT-006 — Frontend Visualization

| Field | Value |
|---|---|
| Feature ID | `FEAT-006` |
| Feature Name | Frontend — Main Page & Gantt Visualization |
| Status | `draft` |
| Priority | `high` |
| Dependencies | `FEAT-003`, `FEAT-005` |

## Description
Single-page React app that visualizes settlement tasks on a Gantt timeline, lets the user select a scenario, trigger reflow, and see the before/after comparison with a changelog.

---

## User Flows

### Initial load
1. App loads → fetches all channels + tasks + scenarios
2. Renders Gantt with current schedule (pre-reflow state)
3. Each row = one settlement channel
4. Each block = one settlement task, colored by taskType

### Triggering reflow
1. User selects scenario from dropdown
2. User clicks "Run Reflow" button
3. Loading state shown on button
4. API responds → Gantt updates to new schedule
5. Changed tasks highlighted (e.g., yellow border or shift animation)
6. Changes panel appears below/beside Gantt:
   - Per-task: original vs new time, delay in minutes, reasons
   - Metrics: total delay, tasks affected, SLA breaches

### Error state
1. API returns error
2. Error banner shown with message
3. Gantt stays on last valid state

---

## Gantt Library

The Gantt chart is implemented using **`gantt-task-react`** (npm package: `gantt-task-react`). It is:
- Lightweight and TypeScript-native
- Supports custom task rendering and styling
- Handles multi-day and multi-week timelines out of the box

> See Risks section for known limitations with multi-day tasks spanning weekends.

---

## Frontend TypeScript Setup

The `reflow` frontend imports shared types from `reflow-backend/shared/` using a TypeScript path alias. The `reflow/tsconfig.json` must include:

```json
{
  "compilerOptions": {
    "paths": {
      "@shared/*": ["../reflow-backend/shared/*"]
    }
  }
}
```

This allows frontend code to write `import { SettlementTaskDto } from '@shared/types'` without copying type files.

> **Note**: Create React App (`react-scripts`) does not support `tsconfig` `paths` out of the box. The resolution is to add `craco` or `react-app-rewired` to the project so the custom paths configuration is applied. Alternatively, use relative imports to `../../../reflow-backend/shared/` if a build tool override is undesirable.

---

## UI Components

```
reflow/src/
  pages/
    MainPage.tsx              ← single page, assembles everything
  components/
    GanttChart/
      GanttChart.tsx          ← main Gantt, receives tasks + channels
      GanttRow.tsx            ← one row per channel
      GanttBlock.tsx          ← one block per task
      GanttTimeline.tsx       ← time axis at top
    ScenarioSelector/
      ScenarioSelector.tsx    ← dropdown + "Run Reflow" button
    ChangesPanel/
      ChangesPanel.tsx        ← list of TaskChangeDtos
      ChangeItem.tsx          ← one change row
    MetricsBadges/
      MetricsBadges.tsx       ← total delay, tasks affected, SLA badge
    ErrorBanner/
      ErrorBanner.tsx
  hooks/
    useReflow.ts              ← manages reflow state, calls API
    useScenarios.ts           ← fetches scenarios
  api/
    reflow.api.ts
    scenario.api.ts
```

> `reflow/src/api/api-client.ts` was already created in FEAT-001. FEAT-006 adds only the resource-specific files (`reflow.api.ts`, `scenario.api.ts`).

---

## Visual Design Notes

- Background: dark or light neutral (up to implementer)
- Task colors by type:
  - `MARGIN_CHECK` → blue
  - `FUND_TRANSFER` → green
  - `DISBURSEMENT` → orange
  - `COMPLIANCE_SCREEN` → purple
  - `RECONCILIATION` → teal
  - `REGULATORY_HOLD` → red (immovable, shown with lock icon)
- Changed tasks: yellow highlight / dashed border
- Blackout windows: grey hatched region on the Gantt row
- Operating hours outside range: dimmed background
- Dependency arrows between tasks: optional (bonus)

---

## Data Flow

```
useScenarios → GET /api/scenarios → ScenarioSelector
useReflow → POST /api/reflow/scenario/:id → GanttChart + ChangesPanel + MetricsBadges
```

---

## Impacted Areas
- [ ] `reflow/tsconfig.json` — add `@shared` path alias pointing to `../reflow-backend/shared`
- [ ] `reflow/src/App.tsx` — add `MainPage` as the root route

---

## Definition of Done
- [ ] Gantt renders all tasks across channels correctly
- [ ] Blackout windows visible on channel rows
- [ ] Scenario selector populated from API
- [ ] Reflow runs and Gantt updates without page reload
- [ ] Changed tasks visually distinct from unchanged
- [ ] Changes panel shows all `TaskChangeDto` entries
- [ ] Metrics panel shows total delay + SLA breaches
- [ ] Error banner shown on API failure
- [ ] Works in Chrome (latest) — no other browser requirement for MVP
- [ ] `tsc --noEmit passes`
- [ ] `npm run test passes`

---

## Acceptance Criteria

**Given** the backend is running with seeded data,
**When** the app loads,
**Then** the Gantt chart displays all tasks for the default scenario across their respective channel rows.

**Given** the user selects a scenario and clicks "Run Reflow",
**When** the API call completes successfully,
**Then** the Gantt updates to show the new schedule and changed tasks are visually highlighted.

**Given** the API returns an error,
**When** the error is received,
**Then** the error banner is shown with the error message and the Gantt remains on its last valid state.

---

## Risks & Open Questions

| # | Risk | Mitigation |
|---|---|---|
| R1 | CRA (`react-scripts`) may not support `tsconfig` `paths` out of the box | Add `craco` or `react-app-rewired` to enable path alias support. Fallback: use relative imports for shared types. |
| R2 | `gantt-task-react` may not visually handle multi-day tasks spanning weekends correctly | Test all 4 scenarios in the Gantt; if weekend gaps appear incorrectly, use custom task rendering via the library's render prop API. |

---

## Testing Plan

> Frontend component tests are out of scope per FEAT-007. The following covers manual testing only.

### 13.1 Test Types Used
- **Manual** — visual verification in Chrome

### 13.2 How to Run Tests
```bash
# Start backend
cd reflow-backend && npm run dev

# Start frontend
cd reflow && npm start

# Open http://localhost:3000 in Chrome
```

### 13.3 Test File Locations
Not applicable — manual tests only for this feature.

### 13.4 Test Scenarios

| # | Name | Type | Input | Action | Expected |
|---|---|---|---|---|---|
| Manual T01 | Gantt renders all 4 scenarios correctly | Manual | Seeded backend | Load app, select each scenario from dropdown | Gantt shows tasks on correct channels for each scenario with correct colors |
| Manual T02 | Reflow runs and Gantt updates | Manual | Any scenario selected | Click "Run Reflow" | Loading state shown, Gantt updates with new schedule, changed tasks highlighted |
| Manual T03 | Error banner shown on API failure | Manual | Backend stopped or returning error | Click "Run Reflow" | Error banner appears with message, Gantt unchanged |

### 13.5 Mocking Strategy
- Manual testing only — no automated mocks for this feature.

### 13.6 Coverage Requirements
- Frontend component tests are out of scope for MVP. Visual correctness is verified manually per the scenarios above.

---

## Out of Scope
- Mobile responsiveness
- Drag-and-drop manual rescheduling
- Real-time updates (WebSocket)
- Multiple simultaneous reflows
- User authentication
- Frontend component unit tests (React Testing Library)
