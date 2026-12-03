import React, { useCallback, useEffect, useState } from 'react';
import { BUILD_VERSION } from '../version';
import {
  ShieldCheck, RefreshCw, SkipForward, Square, Trash2, Send, Users, Music, ListMusic, Activity, LogOut, X, Megaphone, ListChecks,
} from 'lucide-react';

const KEY_STORAGE = 'nb_admin_key';

interface SessionRow {
  groupId: string;
  updatedAt: string;
  current: { title: string; channel: string; thumb: string; videoId: string } | null;
  queueLength: number;
  isPlaying: boolean;
  joinedUsers: number;
}

interface Stats {
  totalSessions: number;
  activeNow: number;
  totalQueued: number;
  totalUsers: number;
  activeLast24h: number;
}

async function callAdmin(key: string, op: string, opts: RequestInit = {}) {
  const res = await fetch(`/api/admin?op=${op}`, {
    ...opts,
    headers: {
      ...(opts.headers || {}),
      Authorization: `Bearer ${key}`,
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

async function pushCommands(key: string) {
  const res = await fetch('/api/admin/push_commands', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
  });
  const body = await res.json().catch(() => ({}));
  if (body.error) throw new Error(body.error);
  return body;
}

function LoginScreen({ onLogin }: { onLogin: (key: string) => void }) {
  const [key, setKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim()) return;
    setChecking(true);
    setError(null);
    try {
      await callAdmin(key.trim(), 'stats');
      sessionStorage.setItem(KEY_STORAGE, key.trim());
      onLogin(key.trim());
    } catch (e: any) {
      setError(e.message || 'Invalid admin key.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-black text-white p-6">
      <form onSubmit={submit} className="w-full max-w-sm bg-[#111] border border-white/10 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-6">
          <ShieldCheck size={22} className="text-red-500" />
          <h1 className="text-lg font-bold tracking-tight">nomadbeats admin</h1>
        </div>
        <label className="block text-xs text-white/50 mb-2 uppercase tracking-wide">Admin key</label>
        <input
          autoFocus
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          className="w-full bg-black border border-white/15 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-red-500/60 mb-4"
          placeholder="Paste ADMIN_KEY"
        />
        {error && <p className="text-xs text-red-400 mb-4">{error}</p>}
        <button
          type="submit"
          disabled={checking}
          className="w-full bg-red-600 hover:bg-red-500 disabled:opacity-50 rounded-lg py-2.5 text-sm font-semibold transition-colors"
        >
          {checking ? 'Checking…' : 'Enter'}
        </button>
        <p className="text-[11px] text-white/30 mt-4 leading-relaxed">
          The admin key is set as the <code className="text-white/50">ADMIN_KEY</code> environment variable on
          your Vercel project — it is separate from the bot token and not shown to regular users.
        </p>
      </form>
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: any; label: string; value: number | string }) {
  return (
    <div className="bg-[#111] border border-white/10 rounded-2xl p-4 flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center flex-shrink-0">
        <Icon size={18} className="text-red-500" />
      </div>
      <div>
        <p className="text-2xl font-bold leading-none">{value}</p>
        <p className="text-xs text-white/40 mt-1">{label}</p>
      </div>
    </div>
  );
}

function BroadcastModal({ groupId, onClose, onSend }: { groupId: string; onClose: () => void; onSend: (msg: string) => Promise<void> }) {
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async () => {
    if (!message.trim()) return;
    setSending(true);
    try {
      await onSend(message.trim());
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-[#111] border border-white/10 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold">Message chat {groupId}</h2>
          <button onClick={onClose}><X size={16} className="text-white/50" /></button>
        </div>
        <textarea
          autoFocus
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          className="w-full bg-black border border-white/15 rounded-lg px-3 py-2 text-sm outline-none focus:border-red-500/60 mb-4 resize-none"
          placeholder="Message to send via the bot…"
        />
        <button
          onClick={submit}
          disabled={sending || !message.trim()}
          className="w-full bg-red-600 hover:bg-red-500 disabled:opacity-50 rounded-lg py-2 text-sm font-semibold transition-colors flex items-center justify-center gap-2"
        >
          <Send size={14} /> {sending ? 'Sending…' : 'Send'}
        </button>
      </div>
    </div>
  );
}

function BroadcastAllModal({ onClose, onSend }: { onClose: () => void; onSend: (msg: string) => Promise<number> }) {
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentCount, setSentCount] = useState<number | null>(null);

  const submit = async () => {
    if (!message.trim()) return;
    setSending(true);
    try {
      const count = await onSend(message.trim());
      setSentCount(count);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-[#111] border border-red-500/20 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Megaphone size={15} className="text-red-500" /> Broadcast to every chat
          </h2>
          <button onClick={onClose}><X size={16} className="text-white/50" /></button>
        </div>
        {sentCount === null ? (
          <>
            <p className="text-xs text-white/40 mb-3">This sends to every known session's chat at once. Use sparingly.</p>
            <textarea
              autoFocus
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              className="w-full bg-black border border-white/15 rounded-lg px-3 py-2 text-sm outline-none focus:border-red-500/60 mb-4 resize-none"
              placeholder="Message to send to everyone…"
            />
            <button
              onClick={submit}
              disabled={sending || !message.trim()}
              className="w-full bg-red-600 hover:bg-red-500 disabled:opacity-50 rounded-lg py-2 text-sm font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <Send size={14} /> {sending ? 'Sending…' : 'Send to all'}
            </button>
          </>
        ) : (
          <p className="text-sm text-green-400 py-3 text-center">Sent to {sentCount} chat{sentCount === 1 ? '' : 's'}.</p>
        )}
      </div>
    </div>
  );
}

function Dashboard({ adminKey, onLogout }: { adminKey: string; onLogout: () => void }) {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyGroup, setBusyGroup] = useState<string | null>(null);
  const [broadcastTarget, setBroadcastTarget] = useState<string | null>(null);
  const [broadcastAllOpen, setBroadcastAllOpen] = useState(false);
  const [pushingCommands, setPushingCommands] = useState(false);
  const [pushResult, setPushResult] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  const load = useCallback(async () => {
    setError(null);
    try {
      const [sessionsRes, statsRes] = await Promise.all([
        callAdmin(adminKey, 'sessions'),
        callAdmin(adminKey, 'stats'),
      ]);
      setSessions(sessionsRes.sessions || []);
      setStats(statsRes);
    } catch (e: any) {
      if (e.message?.includes('401') || e.message?.toLowerCase().includes('unauthorized')) {
        onLogout();
      }
      setError(e.message || 'Failed to load data.');
    } finally {
      setLoading(false);
    }
  }, [adminKey, onLogout]);

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  const runAction = async (groupId: string, op: 'skip' | 'end' | 'delete') => {
    setBusyGroup(groupId);
    try {
      await callAdmin(adminKey, op, { method: 'POST', body: JSON.stringify({ groupId }) });
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusyGroup(null);
    }
  };

  const sendBroadcast = async (message: string) => {
    if (!broadcastTarget) return;
    await callAdmin(adminKey, 'broadcast', {
      method: 'POST',
      body: JSON.stringify({ groupId: broadcastTarget, message }),
    });
  };

  const sendBroadcastAll = async (message: string): Promise<number> => {
    const result = await callAdmin(adminKey, 'broadcast_all', {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
    return result.sent ?? 0;
  };

  const handlePushCommands = async () => {
    setPushingCommands(true);
    setPushResult(null);
    try {
      await pushCommands(adminKey);
      setPushResult('Command menu pushed to Telegram.');
    } catch (e: any) {
      setPushResult(e.message || 'Failed to push commands.');
    } finally {
      setPushingCommands(false);
      setTimeout(() => setPushResult(null), 4000);
    }
  };

  const visibleSessions = sessions.filter(
    (s) => !filter || s.groupId.includes(filter) || s.current?.title?.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="border-b border-white/10 px-5 py-4 flex items-center justify-between sticky top-0 bg-black/90 backdrop-blur-sm z-10">
        <div className="flex items-center gap-2">
          <ShieldCheck size={20} className="text-red-500" />
          <h1 className="font-bold tracking-tight">nomadbeats admin</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePushCommands}
            disabled={pushingCommands}
            title="Push /commands menu to Telegram"
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-white/5 transition-colors text-xs text-white/60 hover:text-white disabled:opacity-40"
          >
            <ListChecks size={14} className={pushingCommands ? 'animate-pulse' : ''} /> Push Commands
          </button>
          <button
            onClick={() => setBroadcastAllOpen(true)}
            title="Broadcast to every chat"
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 transition-colors text-xs text-red-400"
          >
            <Megaphone size={14} /> Broadcast All
          </button>
          <button onClick={load} className="p-2 rounded-lg hover:bg-white/5 transition-colors" aria-label="Refresh">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button onClick={onLogout} className="p-2 rounded-lg hover:bg-white/5 transition-colors" aria-label="Log out">
            <LogOut size={16} />
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 py-6">
        {pushResult && (
          <div className="mb-4 text-sm text-white/70 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5">
            {pushResult}
          </div>
        )}
        {error && (
          <div className="mb-4 text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-2.5">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
          <StatCard icon={Activity} label="Total sessions" value={stats?.totalSessions ?? '—'} />
          <StatCard icon={Music} label="Playing now" value={stats?.activeNow ?? '—'} />
          <StatCard icon={ListMusic} label="Songs queued" value={stats?.totalQueued ?? '—'} />
          <StatCard icon={Users} label="Joined (all-time)" value={stats?.totalUsers ?? '—'} />
          <StatCard icon={RefreshCw} label="Active (24h)" value={stats?.activeLast24h ?? '—'} />
        </div>

        <div className="sm:hidden grid grid-cols-2 gap-2 mb-6">
          <button
            onClick={handlePushCommands}
            disabled={pushingCommands}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 text-xs text-white/70"
          >
            <ListChecks size={14} /> Push Commands
          </button>
          <button
            onClick={() => setBroadcastAllOpen(true)}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-red-500/10 text-xs text-red-400"
          >
            <Megaphone size={14} /> Broadcast All
          </button>
        </div>

        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-white/70 uppercase tracking-wide">Sessions</h2>
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter by group id or track…"
            className="bg-[#111] border border-white/10 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-red-500/50 w-56"
          />
        </div>

        <div className="bg-[#111] border border-white/10 rounded-2xl overflow-hidden">
          {visibleSessions.length === 0 ? (
            <div className="p-10 text-center text-sm text-white/40">
              {loading ? 'Loading…' : 'No sessions found.'}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-white/40 uppercase tracking-wide border-b border-white/10">
                  <th className="px-4 py-3 font-medium">Group</th>
                  <th className="px-4 py-3 font-medium">Now playing</th>
                  <th className="px-4 py-3 font-medium">Queue</th>
                  <th className="px-4 py-3 font-medium">Joined</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleSessions.map((s) => (
                  <tr key={s.groupId} className="border-b border-white/5 last:border-0 hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono text-xs text-white/60">{s.groupId}</td>
                    <td className="px-4 py-3 max-w-[220px]">
                      {s.current ? (
                        <div className="flex items-center gap-2 min-w-0">
                          {s.current.thumb && (
                            <img src={s.current.thumb} alt="" className="w-8 h-8 rounded object-cover flex-shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-white/90">{s.current.title}</p>
                            <p className="truncate text-white/40 text-xs">{s.current.channel}</p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-white/30">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-white/60">{s.queueLength}</td>
                    <td className="px-4 py-3 text-white/60">{s.joinedUsers}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs px-2 py-1 rounded-full ${
                          s.isPlaying ? 'bg-green-500/10 text-green-400' : 'bg-white/5 text-white/40'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${s.isPlaying ? 'bg-green-400' : 'bg-white/30'}`} />
                        {s.isPlaying ? 'Playing' : 'Idle'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setBroadcastTarget(s.groupId)}
                          title="Send a message to this chat"
                          className="p-1.5 rounded-lg hover:bg-white/10 text-white/50 hover:text-white transition-colors"
                        >
                          <Send size={14} />
                        </button>
                        <button
                          onClick={() => runAction(s.groupId, 'skip')}
                          disabled={busyGroup === s.groupId || !s.current}
                          title="Skip current track"
                          className="p-1.5 rounded-lg hover:bg-white/10 text-white/50 hover:text-white transition-colors disabled:opacity-30"
                        >
                          <SkipForward size={14} />
                        </button>
                        <button
                          onClick={() => runAction(s.groupId, 'end')}
                          disabled={busyGroup === s.groupId}
                          title="End playback + clear queue"
                          className="p-1.5 rounded-lg hover:bg-white/10 text-white/50 hover:text-white transition-colors disabled:opacity-30"
                        >
                          <Square size={14} />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete session ${s.groupId}? This can't be undone.`)) runAction(s.groupId, 'delete');
                          }}
                          disabled={busyGroup === s.groupId}
                          title="Delete session entirely"
                          className="p-1.5 rounded-lg hover:bg-red-500/10 text-white/50 hover:text-red-400 transition-colors disabled:opacity-30"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <p className="text-xs text-white/30 mt-4">
          Support &amp; updates: <a href="https://t.me/nomadbots" target="_blank" rel="noreferrer" className="text-white/50 hover:text-white underline">@nomadbots</a>
          {' '}· Community: <a href="https://t.me/nomadry" target="_blank" rel="noreferrer" className="text-white/50 hover:text-white underline">@nomadry</a>
          {' '}· build {BUILD_VERSION}
        </p>
      </main>

      {broadcastTarget && (
        <BroadcastModal groupId={broadcastTarget} onClose={() => setBroadcastTarget(null)} onSend={sendBroadcast} />
      )}
      {broadcastAllOpen && (
        <BroadcastAllModal onClose={() => setBroadcastAllOpen(false)} onSend={sendBroadcastAll} />
      )}
    </div>
  );
}

export default function AdminApp() {
  const [adminKey, setAdminKey] = useState<string | null>(() => sessionStorage.getItem(KEY_STORAGE));

  const logout = () => {
    sessionStorage.removeItem(KEY_STORAGE);
    setAdminKey(null);
  };

  if (!adminKey) return <LoginScreen onLogin={setAdminKey} />;
  return <Dashboard adminKey={adminKey} onLogout={logout} />;
}
