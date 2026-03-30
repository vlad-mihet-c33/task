import { SettlementTaskDto } from '@shared/types';
import { AppError, ErrorCode } from '../../errors';

// ---------------------------------------------------------------------------
// Kahn's topological sort
// ---------------------------------------------------------------------------
// Returns the input tasks in dependency-safe order (all predecessors before
// their successors). Throws CIRCULAR_DEPENDENCY if the graph contains a cycle.
// ---------------------------------------------------------------------------

export function topologicalSort(tasks: SettlementTaskDto[]): SettlementTaskDto[] {
  if (tasks.length === 0) return [];

  const taskById = new Map<string, SettlementTaskDto>(
    tasks.map((t) => [t.docId, t]),
  );

  // inDegree: number of unresolved dependencies per task
  const inDegree = new Map<string, number>(tasks.map((t) => [t.docId, 0]));

  // successors: for each task, the list of tasks that depend on it
  const successors = new Map<string, string[]>(
    tasks.map((t) => [t.docId, []]),
  );

  for (const task of tasks) {
    for (const depId of task.data.dependsOnTaskIds) {
      // Only consider deps that are in the input set
      if (!taskById.has(depId)) continue;

      inDegree.set(task.docId, (inDegree.get(task.docId) ?? 0) + 1);
      successors.get(depId)?.push(task.docId);
    }
  }

  // Queue starts with all tasks that have no unresolved dependencies
  const queue: string[] = [];
  for (const [id, degree] of inDegree) {
    if (degree === 0) queue.push(id);
  }

  const result: SettlementTaskDto[] = [];

  while (queue.length > 0) {
    const id = queue.shift()!;
    const task = taskById.get(id);
    if (!task) continue;
    result.push(task);

    for (const successorId of successors.get(id) ?? []) {
      const newDegree = (inDegree.get(successorId) ?? 1) - 1;
      inDegree.set(successorId, newDegree);
      if (newDegree === 0) queue.push(successorId);
    }
  }

  if (result.length !== tasks.length) {
    throw new AppError(
      ErrorCode.CIRCULAR_DEPENDENCY,
      400,
      'Circular dependency detected in the task graph.',
    );
  }

  return result;
}
