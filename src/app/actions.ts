'use server';

import { revalidatePath } from 'next/cache';
import { addChannel, deleteChannel } from '@/lib/db';
import { runIngestionPipeline } from '@/lib/pipeline';

export async function syncNowAction() {
  const report = await runIngestionPipeline(2);
  revalidatePath('/');
  return report;
}

export async function addChannelAction(channelId: string, name: string) {
  if (!channelId.trim() || !name.trim()) {
    throw new Error('Channel ID and Channel Name are required.');
  }
  await addChannel(channelId, name);
  revalidatePath('/');
}

export async function removeChannelAction(channelId: string) {
  await deleteChannel(channelId);
  revalidatePath('/');
}
