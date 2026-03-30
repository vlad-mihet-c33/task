import prisma from '../prisma/client';
import type { ScenarioWithOrders } from '../mappers/scenario.mapper';

export async function findAllScenarios(): Promise<ScenarioWithOrders[]> {
  return prisma.scenario.findMany({
    include: { scenarioOrders: true },
  });
}

export async function findScenarioById(id: string): Promise<ScenarioWithOrders | null> {
  return prisma.scenario.findUnique({
    where: { id },
    include: { scenarioOrders: true },
  });
}
