# Settlement Reflow — Documentation

## Documents

| File | Description |
|---|---|
| [feature-template.md](./feature-template.md) | ANA doc template — copy for each new feature |
| [coding-conventions.md](./coding-conventions.md) | Code standards, layer rules, patterns |

## Feature Backlog (in implementation order)

| ID | Feature | Priority | Status | Depends On |
|---|---|---|---|---|
| [FEAT-001](\./features/FEAT-001-project-foundation.md) | Project Foundation | critical | done | — |
| [FEAT-002](./features/FEAT-002-data-models-and-seed.md) | Data Models & Seed Data | critical | draft | FEAT-001 |
| [FEAT-003](./features/FEAT-003-crud-apis.md) | CRUD APIs | high | draft | FEAT-001, FEAT-002 |
| [FEAT-004](./features/FEAT-004-reflow-algorithm.md) | Reflow Algorithm | critical | draft | FEAT-002 |
| [FEAT-005](./features/FEAT-005-reflow-api.md) | Reflow API Endpoint | critical | draft | FEAT-003, FEAT-004 |
| [FEAT-006](./features/FEAT-006-frontend-visualization.md) | Frontend Visualization | high | draft | FEAT-003, FEAT-005 |
| [FEAT-007](./features/FEAT-007-testing.md) | Test Suite (Vitest) | high | draft | FEAT-004, FEAT-005 |

## Implementation Order

```
FEAT-001 (foundation)
    ↓
FEAT-002 (models + seed)
    ↓         ↓
FEAT-003   FEAT-004
(CRUD)    (algorithm)
    ↓         ↓
    └──FEAT-005──┘
       (reflow API)
           ↓         ↓
       FEAT-006   FEAT-007
       (frontend) (tests)
```
