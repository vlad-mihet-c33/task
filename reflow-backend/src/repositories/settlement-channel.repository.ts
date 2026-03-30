import prisma from '../prisma/client';
import type { ChannelWithRelations } from '../mappers/settlement-channel.mapper';

export async function findAllChannels(): Promise<ChannelWithRelations[]> {
  return prisma.settlementChannel.findMany({
    include: { operatingHours: true, blackoutWindows: true },
  });
}

export async function findChannelById(id: string): Promise<ChannelWithRelations | null> {
  return prisma.settlementChannel.findUnique({
    where: { id },
    include: { operatingHours: true, blackoutWindows: true },
  });
}
