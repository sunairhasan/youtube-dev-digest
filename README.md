# YouTube Dev & AI Digest

Automated developer briefing app that monitors AI and software engineering YouTube channels, extracts captions or descriptions, creates structured summaries via **Google Gemini**, and serves a searchable, filterable dashboard.

- **Live App:** https://youtube-dev-digest.vercel.app/
- **GitHub Repository:** https://github.com/sunairhasan/youtube-dev-digest

---

## 1. Overview
Keeping up with new AI models, coding assistants, MCP servers, and agent frameworks is difficult when major updates break on YouTube first. This app polls curated developer channels every 6 hours, condenses new uploads into a one-sentence TL;DR, 3–5 technical takeaways, mentioned tools, and a topic tag, and renders them newest-first with channel, topic, and keyword filtering.

---

## 2. Architecture & Data Flow

```text
[GitHub Actions Cron (Every 6 Hours)]  OR  [UI "Sync Now" Button]
                                │
                                ▼
             [Next.js API Route (/api/cron/ingest)]
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
[1. Supabase DB]       [2. YouTube RSS Feeds]   [3. Caption Extractor]
 Load active channels   Poll latest XML feeds    Fetch captions via
 & skip seen IDs        (0 API quota used)       youtube-transcript +
                                                 description fallback
                                │
                                ▼
          [4. Google Gemini (Structured JSON Schema)]
     Outputs: TL;DR, 3–5 key points, tools list, topic tag
                                │
                                ▼
          [5. Supabase PostgreSQL (`videos` table)]
     Saves summaries & status -> Rendered in Digest Dashboard
```

---

## 3. Tech Choices & Trade-Offs
- **Full-Stack Framework (`Next.js App Router + TypeScript + Tailwind CSS`):** Keeps UI and backend ingestion in one repo while isolating RSS polling, caption parsing, Gemini summarization, and database queries into separate modules under `src/lib/`.
- - **Video Discovery (`YouTube XML RSS Feeds`):** Polling YouTube's public channel XML feeds (`https://youtube.com<CHANNEL_ID>`) uses **zero YouTube Data API quota**, preventing quota exhaustion across the 7-day evaluation period.
Data API quota**, preventing quota exhaustion across the 7-day evaluation window.
- **Database (`Supabase PostgreSQL Free Tier`):** Persists `channels` and `videos` using `video_id` as the primary key so duplicate videos are skipped before any LLM call. Managing channels in the UI updates PostgreSQL directly without code changes.
- **LLM (`Google Gemini` via `@google/genai`):** Free-tier friendly with a large context window and strict **Structured JSON Output** (`responseSchema`), ensuring every response cleanly populates TL;DRs, bullet points, tools, and topic tags.
- **Hosting & Cron (`Vercel Hobby + GitHub Actions`):** Vercel serves the frontend continuously, while a scheduled GitHub Actions job (`0 */6 * * *`) calls `/api/cron/ingest` with a `Bearer CRON_SECRET` token every 6 hours, bypassing Vercel Hobby's daily cron cap and keeping Supabase active.

---

## 4. How Fetching Works
- **Automated & Manual Triggers:** GitHub Actions sends an authenticated `GET` request to `/api/cron/ingest` every 6 hours (`0 */6 * * *`), and users can trigger an immediate sync from the dashboard's **Sync Now** button.
- **Deduplication:** Before fetching transcripts or invoking Gemini, the pipeline queries Supabase for existing `video_id`s from the feed and skips any video already stored.
- **Channel Management:** Active channels live in PostgreSQL (currently 10 channels: *Fireship, Theo - t3.gg, Matthew Berman, Sam Witteveen, NetworkChuck, Velixo, Open Source Tech*) and can be added or toggled via the **Channels** modal without touching code.

---

## 5. Summarization & Prompt Design
- **Content Extraction:** Attempts to pull full captions first via `youtube-transcript`, normalizes whitespace, and truncates long videos to `12,000` characters. When captions are unavailable or blocked on cloud IPs, it falls back to the RSS description and marks the card with a `Description Fallback` badge.
- **Model & Structured Schema:** Uses `gemini-3.5-flash-lite` (with automatic retry fallback to `gemini-3.5-flash` on transient `503`/`429` spikes) using `responseMimeType: "application/json"` and a `responseSchema` enforcing `tldr`, `key_points` (3–5 items), `tools_mentioned`, and `topic_tag` (`AI Models`, `AI Coding Tools`, `MCP`, `Agent Frameworks`, `Dev Tooling`, or `Other`).
- **Prompt Template:**

```text
You are a senior AI & Developer News editor creating a concise technical digest for software engineers.
Analyze the following YouTube video and produce a structured, hype-free technical summary.

Channel: <channelName>
Title: <title>
Content Source: <Full Video Transcript | Video Description (Captions unavailable)>

Content:
"""
<content>
"""

Rules:
- tldr: Exactly 1 crisp, informative sentence capturing the core technical takeaway.
- key_points: 3 to 5 concise bullet points highlighting specific releases, benchmarks, architecture details, or workflows.
- tools_mentioned: Specific AI models, frameworks, SDKs, MCP servers, or developer tools mentioned (empty array if none).
- topic_tag: Must be strictly one of: AI Models, AI Coding Tools, MCP, Agent Frameworks, Dev Tooling, Other.
```


## 6. Limits & Real-World Failure Handling
- **YouTube API Quotas:** Bypassed completely by reading public XML RSS feeds (`feeds/videos.xml`) instead of YouTube Data API v3.
- **Missing Captions / Cloud IP Blocks:** Transcript fetch errors are caught gracefully and fall back to summarizing the video description, clearly labeled via a **Description Fallback** badge.
- **Multi-Hour Videos:** Input text is capped at `12,000` characters before calling Gemini to stay within token and latency budgets.
- **Gemini Free-Tier Rate Limits:** Processes at most 2 new videos per channel per run with a 4-second delay (`sleep(4000)`) between API calls.
- **Feed or Single-Video Errors:** Isolated inside per-channel and per-video `try/catch` blocks so one broken feed or failed video never crashes the sync job or renders a blank page.

---

## 7. Local Setup
1. **Clone and install:**
   ```bash
   git clone https://github.com/sunairhasan/youtube-dev-digest
   cd youtube-dev-digest
   npm install
   ```
2. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and `CRON_SECRET`.
3. **Create Supabase tables:**
   Run this SQL in your Supabase SQL Editor:
   ```sql
   create table if not exists channels (
     id uuid primary key default gen_random_uuid(),
     channel_id text unique not null,
     name text not null,
     is_active boolean default true,
     created_at timestamptz default now()
   );

   create table if not exists videos (
     video_id text primary key,
     channel_id text not null,
     channel_name text not null,
     title text not null,
     url text not null,
     thumbnail_url text,
     published_at timestamptz not null,
     tldr text,
     key_points jsonb default '[]'::jsonb,
     tools_mentioned jsonb default '[]'::jsonb,
     topic_tag text default 'Other',
     summary_source text default 'transcript',
     status text default 'completed',
     error_message text,
     created_at timestamptz default now()
   );
   ```
4. **Start the dev server:**
   ```bash
   npm run dev
   ```
   Visit `http://localhost:3000` and click **Sync Now**.


## 8. AI Tools Used
- **Gemini:** Assisted with system architecture planning, Supabase RLS debugging, drafting the modular TypeScript ingestion/summarization pipeline, and organizing documentation.
- **VS Code + TypeScript Language Server:** Used for editing, static type checking, and local build verification.

---

## 9. Next Steps (With More Time)
- **On-Demand URL Summarizer:** Add an input bar to paste and summarize any standalone YouTube video URL on demand.
- **Daily Executive Digest Banner:** Synthesize a cross-channel "What Happened Today" overview highlighting trending tools from the past 24 hours.
- **Multi-Source Caption Fallback:** Integrate an Innertube or `yt-dlp` fallback when standard caption endpoints are rate-limited on cloud IPs.
