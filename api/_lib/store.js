import Redis from 'ioredis';
import { MongoClient } from 'mongodb';

function requireEnv(name) {
  const val = process.env[name];
  if (!val) {
    throw new Error(
      `Missing required environment variable: ${name}. Set it in your Vercel project settings.`
    );
  }
  return val;
}

let _mongoClient = null;

async function getMongo() {
  if (!_mongoClient) {
    _mongoClient = new MongoClient(requireEnv('MONGO_URI'));
    await _mongoClient.connect();
  }
  return _mongoClient.db();
}

function isDeadConnectionError(err) {
  return /topology is closed|not connected|connection.*closed|ssl|tls|econnreset|econnrefused|etimedout|epipe|socket hang up|read econnreset/i.test(
    err?.message || ''
  );
}

function resetMongoClient() {
  _mongoClient = null;
}

let _redis = null;

function getRedis() {
  if (!_redis) {
    const url = process.env.REDIS_URL;
    if (!url) return null;
    _redis = new Redis(url, {
      maxRetriesPerRequest: 3,
      enableOfflineQueue: true,
      connectTimeout: 5000,
      lazyConnect: false,
    });
    _redis.on('error', (err) => console.error('[Redis]', err.message));
  }
  return _redis;
}

const mem = new Map();

const BOT_TOKEN = process.env.BOT_TOKEN;

function sendTelegramMessage(chatId, text) {
  if (chatId === 'default' || !BOT_TOKEN) return;
  fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: text, parse_mode: 'HTML' }),
  }).catch((e) => console.warn('[Telegram] notification failed:', e.message));
}

async function getSession(groupId) {
  const key = `nb:session:${groupId}`;
  const redis = getRedis();
  if (redis) {
    try {
      const raw = await redis.get(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        mem.set(key, parsed);
        return parsed;
      }
    } catch (e) {
      console.warn('[Redis] GET failed:', e.message);
    }
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const db = await getMongo();
      const doc = await db.collection('sessions').findOne({ groupId });
      if (doc && doc.session) {
        if (redis) {
          try {
            await redis.set(key, JSON.stringify(doc.session), 'EX', 86400);
          } catch (e) {}
        }
        mem.set(key, doc.session);
        return doc.session;
      }
      break;
    } catch (e) {
      console.warn('[Mongo] GET failed:', e.message);
      if (isDeadConnectionError(e) && attempt < 2) {
        resetMongoClient();
        continue;
      }
      break;
    }
  }
  return mem.get(key) ?? null;
}

async function setSession(groupId, session) {
  const key = `nb:session:${groupId}`;
  const value = JSON.stringify(session);
  mem.set(key, session);

  const redis = getRedis();
  if (redis) {
    try {
      await redis.set(key, value, 'EX', 86400);
    } catch (e) {
      console.warn('[Redis] SET failed:', e.message);
    }
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const db = await getMongo();
      await db.collection('sessions').updateOne(
        { groupId },
        { $set: { session, groupId, updatedAt: new Date() } },
        { upsert: true }
      );
      return;
    } catch (e) {
      console.warn('[Mongo] SET failed:', e.message);
      if (isDeadConnectionError(e) && attempt < 2) {
        resetMongoClient();
        continue;
      }
      console.warn('[Mongo] SET giving up for this request — Redis and/or the in-process cache still have it');
      return;
    }
  }
}

async function listSessions(limit = 200) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const db = await getMongo();
      const docs = await db
        .collection('sessions')
        .find({})
        .sort({ updatedAt: -1 })
        .limit(limit)
        .toArray();
      return docs.map((d) => ({
        groupId: d.groupId,
        updatedAt: d.updatedAt,
        current: d.session?.current || null,
        queueLength: d.session?.queue?.length || 0,
        isPlaying: !!d.session?.isPlaying,
        joinedUsers: d.session?.joinedUsers?.length || 0,
      }));
    } catch (e) {
      console.warn('[Mongo] listSessions failed:', e.message);
      if (isDeadConnectionError(e) && attempt < 2) {
        resetMongoClient();
        continue;
      }
      return [];
    }
  }
  return [];
}

async function deleteSession(groupId) {
  const key = `nb:session:${groupId}`;
  const redis = getRedis();
  if (redis) {
    try {
      await redis.del(key);
    } catch (e) {}
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const db = await getMongo();
      await db.collection('sessions').deleteOne({ groupId });
      break;
    } catch (e) {
      console.warn('[Mongo] deleteSession failed:', e.message);
      if (isDeadConnectionError(e) && attempt < 2) {
        resetMongoClient();
        continue;
      }
      break;
    }
  }
  mem.delete(key);
}

function defaultSession() {
  return {
    current: null,
    startedAt: null,
    positionSec: 0,
    isPlaying: false,
    isLoop: false,
    isShuffle: false,
    queue: [],
    joinedUsers: [],
    lastActivityAt: Date.now(),
    messages: [],
  };
}

const MAX_CHAT_MESSAGES = 50;

const INACTIVITY_MS = 30 * 60 * 1000;

function isInactive(s) {
  const hasContent = !!s.current || (s.queue && s.queue.length > 0);
  if (!hasContent) return false;
  const last = s.lastActivityAt || 0;
  return Date.now() - last > INACTIVITY_MS;
}

function livePosition(s) {
  if (s.isPlaying && s.startedAt) {
    return (Date.now() - s.startedAt) / 1000 + (s.positionSec || 0);
  }
  return s.positionSec || 0;
}

function toResponse(s) {
  return { ...s, positionSec: livePosition(s) };
}

function nextFromQueue(s) {
  if (!s.queue.length) return null;
  if (s.isShuffle) {
    const idx = Math.floor(Math.random() * s.queue.length);
    return s.queue.splice(idx, 1)[0];
  }
  return s.queue.shift();
}

export {
  getSession,
  setSession,
  listSessions,
  deleteSession,
  defaultSession,
  livePosition,
  toResponse,
  nextFromQueue,
  sendTelegramMessage,
  isInactive,
  MAX_CHAT_MESSAGES,
};
