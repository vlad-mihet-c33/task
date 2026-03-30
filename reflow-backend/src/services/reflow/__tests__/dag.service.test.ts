import { describe, it, expect } from 'vitest';
import { topologicalSort } from '../dag.service';
import { SettlementTaskDto, TaskType } from '@shared/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeTask(
  id: string,
  deps: string[] = [],
): SettlementTaskDto {
  return {
    docId: id,
    docType: 'settlementTask',
    data: {
      taskReference: `REF-${id}`,
      tradeOrderId: 'trd-1',
      settlementChannelId: 'ch-1',
      startDate: '2024-01-15T08:00:00.000Z',
      endDate: '2024-01-15T09:00:00.000Z',
      durationMinutes: 60,
      prepTimeMinutes: 0,
      isRegulatoryHold: false,
      dependsOnTaskIds: deps,
      taskType: TaskType.MARGIN_CHECK,
    },
  };
}

// ---------------------------------------------------------------------------
// T01 — T08
// ---------------------------------------------------------------------------

describe('topologicalSort', () => {
  it('T07: empty input returns empty array', () => {
    expect(topologicalSort([])).toEqual([]);
  });

  it('T06: single task with no deps', () => {
    const result = topologicalSort([makeTask('A')]);
    expect(result).toHaveLength(1);
    expect(result[0].docId).toBe('A');
  });

  it('T01: linear chain A→B→C — B after A, C after B', () => {
    const A = makeTask('A');
    const B = makeTask('B', ['A']);
    const C = makeTask('C', ['B']);
    const result = topologicalSort([C, B, A]); // shuffled input

    const idxA = result.findIndex((t) => t.docId === 'A');
    const idxB = result.findIndex((t) => t.docId === 'B');
    const idxC = result.findIndex((t) => t.docId === 'C');

    expect(idxA).toBeLessThan(idxB);
    expect(idxB).toBeLessThan(idxC);
  });

  it('T02: diamond A→(B,C)→D — A first, D last, B and C between', () => {
    const A = makeTask('A');
    const B = makeTask('B', ['A']);
    const C = makeTask('C', ['A']);
    const D = makeTask('D', ['B', 'C']);
    const result = topologicalSort([D, C, A, B]);

    const idxA = result.findIndex((t) => t.docId === 'A');
    const idxB = result.findIndex((t) => t.docId === 'B');
    const idxC = result.findIndex((t) => t.docId === 'C');
    const idxD = result.findIndex((t) => t.docId === 'D');

    expect(idxA).toBeLessThan(idxB);
    expect(idxA).toBeLessThan(idxC);
    expect(idxB).toBeLessThan(idxD);
    expect(idxC).toBeLessThan(idxD);
  });

  it('T03: parallel tasks with no deps — all three present', () => {
    const X = makeTask('X');
    const Y = makeTask('Y');
    const Z = makeTask('Z');
    const result = topologicalSort([X, Y, Z]);

    expect(result).toHaveLength(3);
    expect(result.map((t) => t.docId)).toEqual(
      expect.arrayContaining(['X', 'Y', 'Z']),
    );
  });

  it('T08: two independent chains A→B and C→D', () => {
    const A = makeTask('A');
    const B = makeTask('B', ['A']);
    const C = makeTask('C');
    const D = makeTask('D', ['C']);
    const result = topologicalSort([B, D, A, C]);

    const idxA = result.findIndex((t) => t.docId === 'A');
    const idxB = result.findIndex((t) => t.docId === 'B');
    const idxC = result.findIndex((t) => t.docId === 'C');
    const idxD = result.findIndex((t) => t.docId === 'D');

    expect(idxA).toBeLessThan(idxB);
    expect(idxC).toBeLessThan(idxD);
  });

  it('T04: circular dependency A→B→A — throws CIRCULAR_DEPENDENCY', () => {
    const A = makeTask('A', ['B']);
    const B = makeTask('B', ['A']);
    expect(() => topologicalSort([A, B])).toThrow(/circular dependency/i);
  });

  it('T05: self-dependency A→A — throws CIRCULAR_DEPENDENCY', () => {
    const A = makeTask('A', ['A']);
    expect(() => topologicalSort([A])).toThrow(/circular dependency/i);
  });
});
