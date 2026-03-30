import { SettlementChannelDto } from '@shared/types';
import { AppError, ErrorCode } from '../errors';
import { findAllChannels, findChannelById } from '../repositories/settlement-channel.repository';
import {
  toSettlementChannelDto,
  toSettlementChannelDtoList,
} from '../mappers/settlement-channel.mapper';

export async function getAllChannels(): Promise<SettlementChannelDto[]> {
  const channels = await findAllChannels();
  return toSettlementChannelDtoList(channels);
}

export async function getChannelById(id: string): Promise<SettlementChannelDto> {
  const channel = await findChannelById(id);
  if (!channel) {
    throw new AppError(
      ErrorCode.CHANNEL_NOT_FOUND,
      404,
      `Settlement channel not found: ${id}`,
    );
  }
  return toSettlementChannelDto(channel);
}
