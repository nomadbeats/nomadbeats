import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { getTelegramUser } from '../utils/telegram';

export function ChatWidget() {
  const { messages, sendChatMessage } = useAppContext();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const userName = useRef(getTelegramUser().userName).current;

  useEffect(() => {
    if (open) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const defaultPos = () => ({
    x: window.innerWidth - 76,
    y: window.innerHeight - 180,
  });

  const current = pos ?? defaultPos();

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: current.x, origY: current.y, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragRef.current.moved = true;
    const nx = Math.max(8, Math.min(window.innerWidth - 64, dragRef.current.origX + dx));
    const ny = Math.max(8, Math.min(window.innerHeight - 64, dragRef.current.origY + dy));
    setPos({ x: nx, y: ny });
  };

  const onPointerUp = () => {
    if (dragRef.current && !dragRef.current.moved) {
      setOpen((o) => !o);
    }
    dragRef.current = null;
  };

  const handleSend = () => {
    if (!draft.trim()) return;
    sendChatMessage(draft, userName);
    setDraft('');
  };

  return (
    <>
      <button
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        style={{ left: current.x, top: current.y }}
        className="fixed z-40 w-12 h-12 rounded-full bg-brand-accent text-white shadow-lg flex items-center justify-center touch-none select-none active:scale-95 transition-transform"
        aria-label="Toggle chat"
      >
        <MessageCircle size={20} />
      </button>

      {open && (
        <div
          style={{
            left: Math.max(8, Math.min(current.x - 220, window.innerWidth - 300)),
            top: Math.max(8, current.y - 320),
          }}
          className="fixed z-40 w-72 h-80 bg-brand-bg-sec border border-brand-border rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between px-3 py-2 border-b border-brand-border">
            <span className="text-xs font-semibold text-brand-text-sec uppercase tracking-wide">Chat</span>
            <button onClick={() => setOpen(false)} className="p-1 text-brand-text-sec hover:text-brand-text">
              <X size={16} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2 hidden-scrollbar">
            {messages.length === 0 ? (
              <p className="text-xs text-brand-text-sec text-center pt-8">
                No messages yet — say something while the music plays.
              </p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="text-sm">
                  <span className="font-semibold text-brand-accent">{m.userName}: </span>
                  <span className="text-brand-text break-words">{m.text}</span>
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="flex items-center gap-2 p-2 border-t border-brand-border">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Message…"
              maxLength={500}
              className="flex-1 bg-brand-border/30 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-brand-accent/50"
            />
            <button
              onClick={handleSend}
              disabled={!draft.trim()}
              className="p-2 rounded-lg bg-brand-accent text-white disabled:opacity-40"
              aria-label="Send message"
            >
              <Send size={14} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
