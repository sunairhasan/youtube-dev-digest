'use client';

import React, { useMemo, useState } from 'react';
import {
  RefreshCw,
  Plus,
  Trash2,
  ExternalLink,
  Search,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Tv,
  Wrench,
  X,
} from 'lucide-react';
import { Channel, VideoSummary } from '@/lib/types';
import { addChannelAction, removeChannelAction, syncNowAction } from '@/app/actions';

const TOPIC_TAGS = [
  'All',
  'AI Models',
  'AI Coding Tools',
  'MCP',
  'Agent Frameworks',
  'Dev Tooling',
  'Other',
];

interface Props {
  initialVideos: VideoSummary[];
  initialChannels: Channel[];
}

export default function DigestDashboard({ initialVideos, initialChannels }: Props) {
  const [selectedTopic, setSelectedTopic] = useState<string>('All');
  const [selectedChannel, setSelectedChannel] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [showChannelModal, setShowChannelModal] = useState<boolean>(false);
  const [newChannelId, setNewChannelId] = useState<string>('');
  const [newChannelName, setNewChannelName] = useState<string>('');
  const [channelBusy, setChannelBusy] = useState<boolean>(false);

  const filteredVideos = useMemo(() => {
    return initialVideos.filter((video) => {
      const matchesTopic = selectedTopic === 'All' || video.topic_tag === selectedTopic;
      const matchesChannel =
        selectedChannel === 'All' || video.channel_id === selectedChannel;

      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        video.title.toLowerCase().includes(q) ||
        video.channel_name.toLowerCase().includes(q) ||
        (video.tldr && video.tldr.toLowerCase().includes(q)) ||
        (video.tools_mentioned || []).some((tool) => tool.toLowerCase().includes(q));

      return matchesTopic && matchesChannel && matchesSearch;
    });
  }, [initialVideos, selectedTopic, selectedChannel, searchQuery]);

  async function handleSyncNow() {
    setIsSyncing(true);
    setSyncMessage(null);
    try {
      const report = await syncNowAction();
      setSyncMessage(
        `Synced ${report.channelsChecked} channels: ${report.newVideosProcessed} new summarized, ${report.skippedExisting} already saved, ${report.failed} failed.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sync failed';
      setSyncMessage(`Error: ${msg}`);
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleAddChannel(e: React.FormEvent) {
    e.preventDefault();
    if (!newChannelId.trim() || !newChannelName.trim()) return;
    setChannelBusy(true);
    try {
      await addChannelAction(newChannelId, newChannelName);
      setNewChannelId('');
      setNewChannelName('');
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to add channel');
    } finally {
      setChannelBusy(false);
    }
  }

  async function handleDeleteChannel(channelId: string) {
    setChannelBusy(true);
    try {
      await removeChannelAction(channelId);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to remove channel');
    } finally {
      setChannelBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                YouTube Dev &amp; AI Digest
              </h1>
              <p className="text-xs text-slate-400">
                Automated technical briefings across {initialChannels.length} developer channels
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShowChannelModal(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
            >
              <Tv className="h-4 w-4 text-indigo-400" />
              Channels ({initialChannels.length})
            </button>

            <button
              onClick={handleSyncNow}
              disabled={isSyncing}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'Syncing & Summarizing...' : 'Sync Now'}
            </button>
          </div>
        </div>
      </header>
            <main className="mx-auto max-w-6xl px-4 py-6">
        {syncMessage && (
          <div className="mb-6 flex items-center justify-between rounded-xl border border-indigo-500/30 bg-indigo-950/40 px-4 py-3 text-sm text-indigo-200">
            <span>{syncMessage}</span>
            <button onClick={() => setSyncMessage(null)} className="text-indigo-300 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <section className="mb-6 space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search summaries, models, MCP servers, tools..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <select
              value={selectedChannel}
              onChange={(e) => setSelectedChannel(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              <option value="All">All Channels ({initialChannels.length})</option>
              {initialChannels.map((ch) => (
                <option key={ch.channel_id} value={ch.channel_id}>
                  {ch.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            {TOPIC_TAGS.map((tag) => {
              const active = selectedTopic === tag;
              return (
                <button
                  key={tag}
                  onClick={() => setSelectedTopic(tag)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </section>

        {filteredVideos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
            <Sparkles className="mx-auto mb-3 h-8 w-8 text-indigo-400" />
            <h2 className="text-base font-semibold text-white">No video digests found</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">
              {initialVideos.length === 0
                ? 'Click "Sync Now" in the top right to fetch the latest videos from your tracked developer channels and generate AI summaries.'
                : 'No videos match your current filter or search query.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {filteredVideos.map((video) => (
              <article
                key={video.video_id}
                className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 transition hover:border-slate-700"
              >
                <div className="flex flex-col md:flex-row">
                  <a
                    href={video.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative block shrink-0 md:w-72"
                  >
                    <img
                      src={video.thumbnail_url}
                      alt={video.title}
                      loading="lazy"
                      className="h-48 w-full object-cover md:h-full"
                    />
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/80 px-2 py-1 text-xs font-medium text-white group-hover:bg-indigo-600">
                      Watch <ExternalLink className="h-3 w-3" />
                    </span>
                  </a>

                  <div className="flex-1 p-5">
                    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-md bg-indigo-500/15 px-2.5 py-0.5 font-semibold text-indigo-300">
                        {video.topic_tag}
                      </span>
                      <span className="font-medium text-slate-300">{video.channel_name}</span>
                      <span className="text-slate-600">•</span>
                      <span className="text-slate-400">
                        {new Date(video.published_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                      {video.status === 'failed' ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-red-500/15 px-2 py-0.5 text-red-300">
                          <AlertTriangle className="h-3 w-3" /> Summary Failed
                        </span>
                      ) : video.summary_source === 'description_fallback' ? (
                        <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-300">
                          Description Fallback
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> Transcript
                        </span>
                      )}
                    </div>

                    <a
                      href={video.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-base font-bold text-white hover:text-indigo-400 sm:text-lg"
                    >
                      {video.title}
                    </a>

                    {video.status === 'failed' ? (
                      <p className="mt-2 rounded-lg border border-red-900/50 bg-red-950/30 p-3 text-sm text-red-300">
                        Could not generate summary: {video.error_message || 'Unknown error'}
                      </p>
                    ) : (
                      <>
                        {video.tldr && (
                          <p className="mt-2.5 rounded-lg border-l-2 border-indigo-500 bg-slate-950/70 px-3 py-2 text-sm font-medium text-slate-200">
                            {video.tldr}
                          </p>
                        )}

                        {Array.isArray(video.key_points) && video.key_points.length > 0 && (
                          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-300">
                            {video.key_points.map((point, idx) => (
                              <li key={idx}>{point}</li>
                            ))}
                          </ul>
                        )}

                        {Array.isArray(video.tools_mentioned) &&
                          video.tools_mentioned.length > 0 && (
                            <div className="mt-4 flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                                <Wrench className="h-3 w-3" /> Tools:
                              </span>
                              {video.tools_mentioned.map((tool, i) => (
                                <span
                                  key={i}
                                  className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-xs text-slate-200"
                                >
                                  {tool}
                                </span>
                              ))}
                            </div>
                          )}
                      </>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {showChannelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Tracked YouTube Channels</h3>
              <button
                onClick={() => setShowChannelModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddChannel} className="mb-5 space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="Channel Name (e.g. Fireship)"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={newChannelId}
                  onChange={(e) => setNewChannelId(e.target.value)}
                  placeholder="Channel ID (UC...)"
                                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={channelBusy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" /> Add Channel
              </button>
            </form>

            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {initialChannels.map((ch) => (
                <div
                  key={ch.channel_id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium text-white">{ch.name}</p>
                    <p className="font-mono text-xs text-slate-400">{ch.channel_id}</p>
                  </div>
                  <button
                    onClick={() => handleDeleteChannel(ch.channel_id)}
                    disabled={channelBusy}
                    title="Remove channel"
                    className="rounded-md p-1.5 text-slate-400 hover:bg-red-950 hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


