import {
  getSession,
  setSession,
  defaultSession,
  livePosition,
  toResponse,
  nextFromQueue,
  sendTelegramMessage,
  isInactive,
  MAX_CHAT_MESSAGES,
} from './_lib/store.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const groupId = (req.query.groupId || 'default').toString().trim();

  if (req.method === 'GET') {
    let s = (await getSession(groupId)) ?? defaultSession();

    if (isInactive(s)) {
      const oldTitle = s.current ? s.current.title : null;
      s = defaultSession();
      await setSession(groupId, s);
      sendTelegramMessage(
        groupId,
        oldTitle
          ? `Session ended — no activity for a while.\nLast playing: <b>${oldTitle}</b>`
          : `Session ended — no activity for a while.`
      );
    } else {
      const last = s.lastActivityAt || 0;
      if (Date.now() - last > 60_000) {
        s.lastActivityAt = Date.now();
        await setSession(groupId, s);
      }
    }

    return res.status(200).json(toResponse(s));
  }

  if (req.method === 'POST') {
    let s = (await getSession(groupId)) ?? defaultSession();
    s.lastActivityAt = Date.now();
    const { action, videoId, title, channel, thumb } = req.body ?? {};

    const track = videoId
      ? { videoId, title: title || '', channel: channel || '', thumb: thumb || '' }
      : null;

    switch (action) {
      case 'join': {
        const userId = req.body.userId;
        const userName = req.body.user || 'A user';
        const chatTitle = req.body.chatTitle || '';

        s.joinedUsers = s.joinedUsers || [];
        if (userId && !s.joinedUsers.includes(userId)) {
          s.joinedUsers.push(userId);

          if (chatTitle) {
            sendTelegramMessage(groupId, `<b>${userName}</b> joined the session in <b>${chatTitle}</b>!`);
          } else {
            sendTelegramMessage(groupId, `<b>${userName}</b> joined the session!`);
          }
        }
        break;
      }

      case 'play': {
        if (!track) break;
        s.current = track;
        s.startedAt = Date.now();
        s.positionSec = 0;
        s.isPlaying = true;
        break;
      }

      case 'queue': {
        if (!track) break;
        if (!s.current) {
          s.current = track;
          s.startedAt = Date.now();
          s.positionSec = 0;
          s.isPlaying = true;
        } else {
          s.queue.push(track);
        }
        break;
      }

      case 'stop': {
        if (s.isPlaying) {
          s.positionSec = livePosition(s);
          s.startedAt = null;
          s.isPlaying = false;
        }
        break;
      }

      case 'resume': {
        if (!s.isPlaying && s.current) {
          s.startedAt = Date.now();
          s.isPlaying = true;
        }
        break;
      }

      case 'skip': {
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
        break;
      }

      case 'ended': {
        const endedVid = req.body.endedVideoId;
        if (endedVid && s.current && s.current.videoId !== endedVid) {
          break;
        }

        const oldTitle = s.current ? s.current.title : null;
        if (s.isLoop && s.current) {
          s.startedAt = Date.now();
          s.positionSec = 0;
          s.isPlaying = true;
        } else {
          const next = nextFromQueue(s);
          if (next) {
            s.current = next;
            s.startedAt = Date.now();
            s.positionSec = 0;
            s.isPlaying = true;
            if (oldTitle) {
              sendTelegramMessage(groupId, `Finished: <b>${oldTitle}</b>\nNow Playing: <b>${next.title}</b>`);
            }
          } else {
            s.current = null;
            s.startedAt = null;
            s.positionSec = 0;
            s.isPlaying = false;
            if (oldTitle) {
              sendTelegramMessage(groupId, `Finished: <b>${oldTitle}</b>\nThe queue is now empty.`);
            }
          }
        }
        break;
      }

      case 'end_all': {
        const oldTitle = s.current ? s.current.title : null;
        s.current = null;
        s.startedAt = null;
        s.positionSec = 0;
        s.isPlaying = false;
        s.queue = [];
        if (oldTitle) {
          sendTelegramMessage(groupId, `Session ended and queue cleared.\nFinished: <b>${oldTitle}</b>`);
        } else {
          sendTelegramMessage(groupId, `Session ended and queue cleared.`);
        }
        break;
      }

      case 'remove_from_queue': {
        const index = Number(req.body.index);
        if (Number.isInteger(index) && index >= 0 && index < s.queue.length) {
          s.queue.splice(index, 1);
        }
        break;
      }

      case 'loop': {
        s.isLoop = !s.isLoop;
        break;
      }

      case 'shuffle': {
        s.isShuffle = !s.isShuffle;
        break;
      }

      case 'chat': {
        const text = (req.body.text || '').toString().trim().slice(0, 500);
        const userName = (req.body.userName || 'Someone').toString().trim().slice(0, 60);
        if (!text) break;
        s.messages = s.messages || [];
        s.messages.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          userName,
          text,
          ts: Date.now(),
        });
        if (s.messages.length > MAX_CHAT_MESSAGES) {
          s.messages = s.messages.slice(-MAX_CHAT_MESSAGES);
        }
        break;
      }

      default:
        return res.status(400).json({ error: `Unknown action: ${action}` });
    }

    await setSession(groupId, s);
    return res.status(200).json(toResponse(s));
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
