export interface Channel {
  id: string;
  channel_id: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface VideoSummary {
  video_id: string;
  channel_id: string;
  channel_name: string;
  title: string;
  url: string;
  thumbnail_url: string;
  published_at: string;
  tldr: string | null;
  key_points: string[];
  tools_mentioned: string[];
  topic_tag: string;
  summary_source: 'transcript' | 'description_fallback';
  status: 'completed' | 'failed';
  error_message: string | null;
  created_at?: string;
}

export interface RssVideoEntry {
  video_id: string;
  channel_id: string;
  channel_name: string;
  title: string;
  url: string;
  thumbnail_url: string;
  published_at: string;
  description: string;
}
