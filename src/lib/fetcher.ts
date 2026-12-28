import { XMLParser } from 'fast-xml-parser';
import { RssVideoEntry } from './types';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
});

export async function fetchChannelFeed(
  channelId: string,
  channelName: string,
  maxItems = 2
): Promise<RssVideoEntry[]> {
  const host = 'https://youtube.com';
  const feedUrl = `${host}/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;

  const res = await fetch(feedUrl, {
    headers: { 'User-Agent': 'YouTubeDevDigestBot/1.0' },
    next: { revalidate: 0 },
  });

  if (!res.ok) {
    throw new Error(`YouTube RSS HTTP ${res.status} for channel ${channelName} (${channelId})`);
  }

  const xmlText = await res.text();
  const parsed = parser.parse(xmlText);
  const rawEntries = parsed?.feed?.entry;

  if (!rawEntries) return [];

  const entries = Array.isArray(rawEntries) ? rawEntries : [rawEntries];

  return entries.slice(0, maxItems).map((entry: Record<string, unknown>) => {
    const videoId = String(entry['yt:videoId'] || '');
    const title = String(entry.title || 'Untitled Video');
    const publishedAt = String(entry.published || new Date().toISOString());

    const mediaGroup = (entry['media:group'] as Record<string, unknown>) || {};
    const description = String(mediaGroup['media:description'] || '');
    const mediaThumb = mediaGroup['media:thumbnail'] as Record<string, string> | undefined;
    const thumbnailUrl =
      mediaThumb?.['@_url'] || `https://ytimg.com{videoId}/hqdefault.jpg`;

    return {
      video_id: videoId,
      channel_id: channelId,
      channel_name: channelName,
      title,
      url: `${host}/watch?v=${videoId}`,
      thumbnail_url: thumbnailUrl,
      published_at: publishedAt,
      description,
    };
  });
}
