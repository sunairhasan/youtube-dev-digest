import { createClient } from '@supabase/supabase-js';
import { Channel, VideoSummary } from './types';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }

  return createClient(url, key, {
    auth: { persistSession: false },
  });
}

export async function getActiveChannels(): Promise<Channel[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('channels')
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: true });

  if (error) throw new Error(`Failed to fetch channels: ${error.message}`);
  return data || [];
}

export async function getAllChannels(): Promise<Channel[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('channels')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) throw new Error(`Failed to fetch all channels: ${error.message}`);
  return data || [];
}

export async function addChannel(channelId: string, name: string): Promise<Channel> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('channels')
    .upsert(
      { channel_id: channelId.trim(), name: name.trim(), is_active: true },
      { onConflict: 'channel_id' }
    )
    .select()
    .single();

  if (error) throw new Error(`Failed to add channel: ${error.message}`);
  return data;
}

export async function deleteChannel(channelId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('channels')
    .delete()
    .eq('channel_id', channelId);

  if (error) throw new Error(`Failed to delete channel: ${error.message}`);
}

export async function getExistingVideoIds(videoIds: string[]): Promise<Set<string>> {
  if (videoIds.length === 0) return new Set();
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('videos')
    .select('video_id')
    .in('video_id', videoIds);

  if (error) throw new Error(`Failed to check existing videos: ${error.message}`);
  return new Set((data || []).map((row) => row.video_id));
}

export async function saveVideoSummary(video: VideoSummary): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('videos')
    .upsert(video, { onConflict: 'video_id' });

  if (error) throw new Error(`Failed to save video ${video.video_id}: ${error.message}`);
}

export async function getRecentVideos(limit = 60): Promise<VideoSummary[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('videos')
    .select('*')
    .order('published_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(`Failed to fetch videos: ${error.message}`);
  return (data || []) as VideoSummary[];
}
