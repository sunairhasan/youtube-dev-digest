# YouTube Dev & AI Digest

A full-stack automated developer news digest that tracks curated AI & developer YouTube channels, extracts transcripts (with automatic description fallback), generates structured technical summaries using **Google Gemini**, and presents a scannable, filterable digest page.

- **Live App:** https://vercel.app
- **GitHub Repository:** https://github.com/sunairhasan/youtube-dev-digest

---

## 1. Overview
Developers struggle to keep up with rapid releases across AI models, AI coding tools, Model Context Protocol (MCP) servers, and agent frameworks because major announcements often debut on YouTube. **YouTube Dev & AI Digest** automatically monitors curated developer channels on a 6-hour schedule, summarizes new uploads into a one-sentence TL;DR, 3–5 technical bullet points, mentioned tools, and a topic tag, and displays them newest-first so engineers can decide in seconds what is worth watching.

---

## 2. Architecture & Data Flow

```text
[Scheduled Trigger: GitHub Actions (Every 6 Hours)]  OR  [Manual "Sync Now" Button]
                                     │
                                     ▼
               [Next.js API / Server Action (/api/cron/ingest)]
                                     │
          ┌──────────────────────────┼──────────────────────────┐
          ▼                          ▼                          ▼
[1. Supabase DB]          [2. YouTube RSS Feeds]      [3. Transcript Extractor]
 Read active channels      Fetch latest uploads        Fetch captions via
 & deduplicate video_ids   (0 YouTube API quota)       youtube-transcript +
                                                       description fallback
                                     │
                                     ▼
               [4. Gemini 3.5 Flash Lite (Structured JSON)]
          Generates: 1-sentence TL;DR, 3-5 key points, tools, topic tag
                                     │
                                     ▼
               [5. Supabase PostgreSQL (`videos` table)]
          Persists summaries & status -> Served to Next.js Digest UI
```

---

## 3. Tech Choices & Trade-Offs
- **Frontend & Backend (`Next.js App Router + TypeScript + Tailwind CSS`):** Single cohesive codebase with clean separation between data fetching (`src/lib/fetcher.ts`), content extraction (`src/lib/transcript.ts`), LLM summarization (`src/lib/summarizer.ts`), persistence (`src/lib/db.ts`), pipeline orchestration (`src/lib/pipeline.ts`), and UI (`src/components/DigestDashboard.tsx`).
- **Video Discovery (`YouTube Public RSS Feeds`):** Fetching `https://youtube.com...` requires **zero YouTube Data API quota**, eliminating the risk of exhausting the 10,000-unit daily API quota over a 7-day evaluation period.
- **Storage (`Supabase PostgreSQL Free Tier`):** Stores `channels` and `videos` persistently. Using `video_id` as the primary key guarantees deduplication so the app never wastes LLM calls re-summarizing the same video. Adding or removing channels via the UI updates PostgreSQL directly with zero code changes.
- **LLM (`Google Gemini 3.5 Flash Lite` via `@google/genai`):** Free-tier friendly, fast, supports a large context window for long developer videos, and enforces strict **Structured JSON Output** (`responseSchema`) so TL;DRs, bullet points, tool lists, and topic tags never fail JSON parsing.
- **Hosting & Scheduling (`Vercel Hobby + GitHub Actions Cron`):** Vercel hosts the web app 24/7 with zero cold-sleep downtime. A scheduled GitHub Actions workflow (`0 */6 * * *`) triggers `/api/cron/ingest` every 6 hours using a `Bearer CRON_SECRET` header, bypassing Vercel Hobby's once-per-day cron restriction while keeping Supabase active for 7+ days.

---

## 4. How Fetching Works
- **Schedule & Trigger:** GitHub Actions triggers `GET /api/cron/ingest` every **6 hours** (`0 */6 * * *`), protected by `Authorization: Bearer <CRON_SECRET>`. Users can also trigger an immediate refresh via the **"Sync Now"** button in the UI.
- **Deduplication:** Before fetching transcripts or calling Gemini, `getExistingVideoIds()` queries Supabase for the latest RSS video IDs. Any `video_id` already present in the `videos` table is skipped immediately, ensuring zero duplicate LLM calls.
- **Channel Management:** Active channels are stored in the `channels` PostgreSQL table (currently tracking 7 developer channels: *Fireship, Theo - t3.gg, Matthew Berman, Sam Witteveen, NetworkChuck, Andrej Karpathy, Traversy Media*) and can be added or removed live through the **Channels** modal without touching code.

---

## 5. Summarization & Prompt Design
- **Content Extraction:** `extractVideoContent()` first attempts to fetch full video captions via `youtube-transcript`, normalizing whitespace and truncating to `12,000` characters to handle multi-hour podcasts safely. If captions are disabled or blocked on cloud IPs, it falls back automatically to the video's RSS description and tags the record with `description_fallback`.
- **Model & Structured Schema:** Uses `gemini-3.5-flash-lite` with `responseMimeType: "application/json"` and an explicit `responseSchema` requiring `tldr`, `key_points` (3–5 items), `tools_mentioned`, and `topic_tag` (constrained to `AI Models`, `AI Coding Tools`, `MCP`, `Agent Frameworks`, `Dev Tooling`, or `Other`).
- **Prompt Summary:** Instructs the model to act as a senior AI & developer news editor producing hype-free technical takeaways grounded strictly in the provided transcript or description.

---

## 6. Limits & Real-World Failure Handling

| Real-World Limit | How the App Handles It |
| :--- | :--- |
| **YouTube API Quotas** | Avoided completely by using public YouTube XML RSS feeds (`feeds/videos.xml`) instead of YouTube Data API v3. |
| **Videos Without Captions / Cloud IP Blocks** | `extractVideoContent()` catches transcript errors cleanly and falls back to summarizing the video description, surfacing a **Description Fallback** badge on the card. |
| **Long Videos (1–2+ Hours)** | Transcripts are truncated to `12,000` characters before sending to Gemini to prevent token overflow and latency spikes. |
| **Gemini Free-Tier Rate Limits (RPM)** | The ingestion pipeline processes up to 2 newest videos per channel per run with a 4-second throttle (`sleep(4000)`) between LLM requests. |
| **Invalid Channel Feeds or Individual Video Errors** | Wrapped in per-channel and per-video `try/catch` blocks; a failed video or channel never crashes the pipeline or UI, and failed videos display a clear error badge. |

---

## 7. Local Setup
1. **Clone the repository & install dependencies:**
   ```bash
   git clone https://github.com
   cd youtube-dev-digest
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your keys:
   ```bash
   cp .env.example .env.local
   ```
   Required variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
   - `CRON_SECRET`
3. **Create Supabase tables:**
   Create `channels` (`id`, `channel_id`, `name`, `is_active`, `created_at`) and `videos` (`video_id`, `channel_id`, `channel_name`, `title`, `url`, `thumbnail_url`, `published_at`, `tldr`, `key_points`, `tools_mentioned`, `topic_tag`, `summary_source`, `status`, `error_message`, `created_at`) in your Supabase SQL Editor.
4. **Run locally:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` and click **Sync Now**.

---

## 8. AI Tools Used
- **Gemini:** Used for system architecture planning, debugging Next.js 16 / Supabase RLS configuration, drafting the modular TypeScript ingestion/summarization pipeline, and structuring this documentation.
- **VS Code + TypeScript Language Server:** Used for code editing, type verification, and local build testing.

---

## 9. Next Steps (With More Time)
- **On-Demand Single Video Summarizer:** Add an input bar to paste any standalone YouTube URL for instant ad-hoc summarization.
- **Daily Executive Digest Banner:** Generate a cross-video "What Happened Today" synthesis highlighting recurring tools and trends across all channels in the past 24 hours.
- **Multi-Source Transcript Fallback:** Add `yt-dlp` / Innertube caption fallback when standard caption endpoints are rate-limited on cloud IPs.
