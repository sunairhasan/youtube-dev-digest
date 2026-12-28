import { getActiveChannels, getExistingVideoIds, saveVideoSummary } from './db';
import { fetchChannelFeed } from './fetcher';
import { extractVideoContent } from './transcript';
import { summarizeDeveloperVideo } from './summarizer';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface IngestionReport {
  channelsChecked: number;
  newVideosProcessed: number;
  skippedExisting: number;
  failed: number;
  details: Array<{ video_id: string; title: string; status: string; error?: string }>;
}

export async function runIngestionPipeline(videosPerChannel = 2): Promise<IngestionReport> {
  const channels = await getActiveChannels();
  const report: IngestionReport = {
    channelsChecked: channels.length,
    newVideosProcessed: 0,
    skippedExisting: 0,
    failed: 0,
    details: [],
  };

  for (const channel of channels) {
    try {
      const feedEntries = await fetchChannelFeed(
        channel.channel_id,
        channel.name,
        videosPerChannel
      );
      if (feedEntries.length === 0) continue;

      const existingIds = await getExistingVideoIds(feedEntries.map((v) => v.video_id));

      for (const entry of feedEntries) {
        if (existingIds.has(entry.video_id)) {
          report.skippedExisting += 1;
          continue;
        }

        try {
          const { text, source } = await extractVideoContent(
            entry.video_id,
            entry.description
          );

          const digest = await summarizeDeveloperVideo({
            title: entry.title,
            channelName: entry.channel_name,
            content: text,
            sourceType: source,
          });

          await saveVideoSummary({
            video_id: entry.video_id,
            channel_id: entry.channel_id,
            channel_name: entry.channel_name,
            title: entry.title,
            url: entry.url,
            thumbnail_url: entry.thumbnail_url,
            published_at: entry.published_at,
            tldr: digest.tldr,
            key_points: digest.key_points,
            tools_mentioned: digest.tools_mentioned,
            topic_tag: digest.topic_tag,
            summary_source: source,
            status: 'completed',
            error_message: null,
          });

          report.newVideosProcessed += 1;
          report.details.push({
            video_id: entry.video_id,
            title: entry.title,
            status: `completed (${source})`,
          });

          // Respect Gemini free-tier RPM limits
          await sleep(4000);
        } catch (videoErr: unknown) {
          const errMsg = videoErr instanceof Error ? videoErr.message : 'Unknown summarization error';
          report.failed += 1;
          report.details.push({
            video_id: entry.video_id,
            title: entry.title,
            status: 'failed',
            error: errMsg,
          });

          // Persist failed attempt gracefully so UI displays status without crashing
          await saveVideoSummary({
            video_id: entry.video_id,
            channel_id: entry.channel_id,
            channel_name: entry.channel_name,
            title: entry.title,
            url: entry.url,
            thumbnail_url: entry.thumbnail_url,
            published_at: entry.published_at,
            tldr: null,
            key_points: [],
            tools_mentioned: [],
            topic_tag: 'Other',
            summary_source: 'description_fallback',
            status: 'failed',
            error_message: errMsg,
          });
        }
      }
    } catch (channelErr: unknown) {
      const errMsg = channelErr instanceof Error ? channelErr.message : 'Channel feed fetch failed';
      report.failed += 1;
      report.details.push({
        video_id: channel.channel_id,
        title: `Channel: ${channel.name}`,
        status: 'channel_error',
        error: errMsg,
      });
    }
  }

  return report;
}
