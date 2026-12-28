import { GoogleGenAI, Type } from '@google/genai';

export interface StructuredDigest {
  tldr: string;
  key_points: string[];
  tools_mentioned: string[];
  topic_tag: string;
}

const ALLOWED_TOPICS = [
  'AI Models',
  'AI Coding Tools',
  'MCP',
  'Agent Frameworks',
  'Dev Tooling',
  'Other',
];

export async function summarizeDeveloperVideo(params: {
  title: string;
  channelName: string;
  content: string;
  sourceType: 'transcript' | 'description_fallback';
}): Promise<StructuredDigest> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY environment variable');
  }

  const ai = new GoogleGenAI({ apiKey });

  const prompt = `You are a senior AI & Developer News editor creating a concise technical digest for software engineers.
Analyze the following YouTube video and produce a structured, hype-free technical summary.

Channel: ${params.channelName}
Title: ${params.title}
Content Source: ${params.sourceType === 'transcript' ? 'Full Video Transcript' : 'Video Description (Captions unavailable)'}

Content:
"""
${params.content}
"""

Rules:
- tldr: Exactly 1 crisp, informative sentence capturing the core technical takeaway.
- key_points: 3 to 5 concise bullet points highlighting specific releases, benchmarks, architecture details, or workflows.
- tools_mentioned: Specific AI models, frameworks, SDKs, MCP servers, or developer tools mentioned (empty array if none).
- topic_tag: Must be strictly one of: ${ALLOWED_TOPICS.join(', ')}.`;

  const modelsToTry = [
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash',
  ];

  let response;
  let lastError: unknown;

  for (const modelName of modelsToTry) {
    try {
      response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tldr: { type: Type.STRING },
              key_points: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              tools_mentioned: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              topic_tag: { type: Type.STRING },
            },
            required: ['tldr', 'key_points', 'tools_mentioned', 'topic_tag'],
          },
        },
      });
      lastError = null;
      break;
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') || msg.includes('429') || msg.includes('UNAVAILABLE');
      if (!isTransient) throw err;
      await new Promise((r) => setTimeout(r, 2500));
    }
  }

  if (lastError || !response) {
    throw lastError instanceof Error
      ? lastError
      : new Error('All Gemini fallback models failed');
  }

  const rawJson = response.text || '{}';
  const parsed = JSON.parse(rawJson) as StructuredDigest;

  const validTag = ALLOWED_TOPICS.includes(parsed.topic_tag) ? parsed.topic_tag : 'Other';

  return {
    tldr: parsed.tldr || 'Summary generated.',
    key_points: Array.isArray(parsed.key_points) ? parsed.key_points.slice(0, 5) : [],
    tools_mentioned: Array.isArray(parsed.tools_mentioned) ? parsed.tools_mentioned : [],
    topic_tag: validTag,
  };
}
