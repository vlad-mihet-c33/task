import { SettlementTaskDto } from '@shared/types';
import { AppError, ErrorCode } from '../errors';
import { findAllTasks, findTaskById } from '../repositories/settlement-task.repository';
import {
  toSettlementTaskDto,
  toSettlementTaskDtoList,
} from '../mappers/settlement-task.mapper';

export async function getAllTasks(): Promise<SettlementTaskDto[]> {
  const tasks = await findAllTasks();
  return toSettlementTaskDtoList(tasks);
}

export async function getTaskById(id: string): Promise<SettlementTaskDto> {
  const task = await findTaskById(id);
  if (!task) {
    throw new AppError(
      ErrorCode.TASK_NOT_FOUND,
      404,
      `Settlement task not found: ${id}`,
    );
  }
  return toSettlementTaskDto(task);
}
