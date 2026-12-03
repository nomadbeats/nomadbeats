import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Users, UserPlus, Check } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

const FALLBACK_BOT_USERNAME = (import.meta as any).env?.VITE_BOT_USERNAME || 'nomadbeatsbot';

let cachedUsername: string | null = null;

export function SocialPanel() {
  const { socialVisible, toggleSocialPanel, joinedUserCount, currentTrack, isPlaying } = useAppContext();
  const [copied, setCopied] = useState(false);
  const [botUsername, setBotUsername] = useState(cachedUsername || FALLBACK_BOT_USERNAME);

  useEffect(() => {
    if (cachedUsername) return;
    fetch('/api/bot_username')
      .then((r) => r.json())
      .then((data) => {
        if (data.username) {
          cachedUsername = data.username;
          setBotUsername(data.username);
        }
      })
      .catch(() => {
      });
  }, []);

  const groupId = new URLSearchParams(window.location.search).get('groupId')
    || (window as any).Telegram?.WebApp?.initDataUnsafe?.start_param
    || (window as any).Telegram?.WebApp?.initDataUnsafe?.chat?.id
    || 'default';

  const inviteLink = `https://t.me/${botUsername}/play?startapp=${groupId}`;

  const handleInvite = async () => {
    const tg = (window as any).Telegram?.WebApp;
    if (tg?.openTelegramLink) {
      tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent('Join my listening session on nomadbeats')}`);
      return;
    }
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <AnimatePresence>
      {socialVisible && (
        <motion.div
           initial={{ opacity: 0, scale: 0.95 }}
           animate={{ opacity: 1, scale: 1 }}
           exit={{ opacity: 0, scale: 0.95 }}
           className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
           onClick={toggleSocialPanel}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-brand-bg rounded-[32px] flex flex-col shadow-[var(--shadow-neu)] relative overflow-hidden border-4 border-brand-bg-sec">
            <div className="flex items-center justify-between p-4 border-b border-brand-border">
              <h2 className="font-bold tracking-tight text-lg flex items-center gap-2">
                <Users size={20} className="text-brand-accent"/> LISTENING TOGETHER
              </h2>
              <button
                onClick={toggleSocialPanel}
                className="p-1 rounded-full hover:bg-brand-border transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-5 flex-1">
              <div className="mb-6 bg-brand-bg-sec shadow-[var(--shadow-neu-inset)] p-4 rounded-2xl">
                <p className="text-xs text-brand-text-sec uppercase font-semibold mb-1">Current Session</p>
                <p className="font-bold text-lg mb-2 truncate">{currentTrack ? currentTrack.title : 'Nothing playing yet'}</p>
                <div className="flex items-center gap-2 text-sm">
                  <span className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-brand-accent animate-pulse shadow-[0_0_8px_var(--accent)]' : 'bg-brand-text-sec'}`}></span>
                  <span className="text-brand-text-sec">
                    {isPlaying ? 'Live' : 'Paused'} · {joinedUserCount} {joinedUserCount === 1 ? 'listener' : 'listeners'} joined
                  </span>
                </div>
              </div>

              {groupId === 'default' ? (
                <p className="text-sm text-brand-text-sec mb-6 text-center px-2">
                  Open nomadbeats through a group chat's session link to see who's listening together.
                </p>
              ) : (
                <p className="text-sm text-brand-text-sec mb-6 text-center px-2">
                  Everyone who opens this session's link hears the exact same track, in sync, in real time.
                </p>
              )}

              <button
                onClick={handleInvite}
                className="w-full py-4 rounded-2xl bg-brand-bg-sec text-brand-accent shadow-[var(--shadow-neu)] active:shadow-[var(--shadow-neu-inset)] transition-all font-bold tracking-wide flex items-center justify-center gap-2 mt-4"
              >
                 {copied ? <Check size={18} /> : <UserPlus size={18} />}
                 {copied ? 'Link Copied' : 'Invite Friends'}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
