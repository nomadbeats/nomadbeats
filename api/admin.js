import {
  getSession,
  setSession,
  listSessions,
  deleteSession,
  defaultSession,
  nextFromQueue,
  sendTelegramMessage,
} from './_lib/store.js';

function checkAuth(req) {
  const key = process.env.ADMIN_KEY;
  if (!key) return false;
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  return token && token === key;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (!checkAuth(req)) {
    return res.status(401).json({ error: 'Unauthorized. Set ADMIN_KEY and pass it as a Bearer token.' });
  }

  const op = (req.query.op || '').toString();

  try {
    if (req.method === 'GET' && op === 'sessions') {
      const sessions = await listSessions(300);
      return res.status(200).json({ sessions });
    }

    if (req.method === 'GET' && op === 'stats') {
      const sessions = await listSessions(1000);
      const activeNow = sessions.filter((s) => s.isPlaying).length;
      const totalQueued = sessions.reduce((acc, s) => acc + s.queueLength, 0);
      const totalUsers = sessions.reduce((acc, s) => acc + s.joinedUsers, 0);
      const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
      const activeLast24h = sessions.filter((s) => s.updatedAt && new Date(s.updatedAt).getTime() > dayAgo).length;
      return res.status(200).json({
        totalSessions: sessions.length,
        activeNow,
        totalQueued,
        totalUsers,
        activeLast24h,
      });
    }

    if (req.method === 'POST' && op === 'end') {
      const { groupId } = req.body ?? {};
      if (!groupId) return res.status(400).json({ error: 'groupId required' });
      const s = (await getSession(groupId)) ?? defaultSession();
      s.current = null;
      s.startedAt = null;
      s.positionSec = 0;
      s.isPlaying = false;
      s.queue = [];
      await setSession(groupId, s);
      sendTelegramMessage(groupId, 'This session was ended by an admin.');
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'POST' && op === 'skip') {
      const { groupId } = req.body ?? {};
      if (!groupId) return res.status(400).json({ error: 'groupId required' });
      const s = (await getSession(groupId)) ?? defaultSession();
      const next = nextFromQueue(s);
      if (next) {
        s.current = next;
        s.startedAt = Date.now();
        s.positionSec = 0;
        s.isPlaying = true;
      } else {
        s.current = null;
        s.startedAt = null;
        s.positionSec = 0;
        s.isPlaying = false;
      }
      await setSession(groupId, s);
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'POST' && op === 'delete') {
      const { groupId } = req.body ?? {};
      if (!groupId) return res.status(400).json({ error: 'groupId required' });
      await deleteSession(groupId);
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'POST' && op === 'broadcast') {
      const { groupId, message } = req.body ?? {};
      if (!groupId || !message) return res.status(400).json({ error: 'groupId and message required' });
      sendTelegramMessage(groupId, message);
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'POST' && op === 'broadcast_all') {
      const { message } = req.body ?? {};
      if (!message) return res.status(400).json({ error: 'message required' });
      const sessions = await listSessions(2000);
      let sent = 0;
      for (const s of sessions) {
        if (s.groupId && s.groupId !== 'default') {
          sendTelegramMessage(s.groupId, message);
          sent += 1;
        }
      }
      return res.status(200).json({ ok: true, sent });
    }

    return res.status(400).json({ error: 'Unknown or unsupported operation' });
  } catch (e) {
    console.error('[Admin API] error:', e.message);
    return res.status(500).json({ error: 'Internal error', detail: e.message });
  }
};
