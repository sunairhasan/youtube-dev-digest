import { YoutubeTranscript } from 'youtube-transcript';

export interface TranscriptResult {
  text: string;
  source: 'transcript' | 'description_fallback';
}

const MAX_CHARS = 12000;

export async function extractVideoContent(
  videoId: string,
  fallbackDescription: string
): Promise<TranscriptResult> {
  try {
    const segments = await YoutubeTranscript.fetchTranscript(videoId);
    const fullText = segments
      .map((s) => s.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (fullText.length >= 120) {
      return {
        text: fullText.slice(0, MAX_CHARS),
        source: 'transcript',
      };
    }
  } catch {
    // Captions disabled, private, or rate-limited on cloud IP -> fall through cleanly
  }

  const cleanDesc = (fallbackDescription || '').replace(/\s+/g, ' ').trim();
  return {
    text: cleanDesc.slice(0, MAX_CHARS) || 'No transcript or description available.',
    source: 'description_fallback',
  };
}
