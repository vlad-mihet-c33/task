import { ScenarioDto } from '@shared/types';
import { AppError, ErrorCode } from '../errors';
import { findAllScenarios, findScenarioById } from '../repositories/scenario.repository';
import { toScenarioDto, toScenarioDtoList } from '../mappers/scenario.mapper';

export async function getAllScenarios(): Promise<ScenarioDto[]> {
  const scenarios = await findAllScenarios();
  return toScenarioDtoList(scenarios);
}

export async function getScenarioById(id: string): Promise<ScenarioDto> {
  const scenario = await findScenarioById(id);
  if (!scenario) {
    throw new AppError(
      ErrorCode.SCENARIO_NOT_FOUND,
      404,
      `Scenario not found: ${id}`,
    );
  }
  return toScenarioDto(scenario);
}
