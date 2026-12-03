import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Trash2, Plus } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

export function QueuePanel() {
  const { queueVisible, toggleQueuePanel, queue, currentTrack, removeFromQueue, toggleSearchPanel } = useAppContext();

  const openSearch = () => {
    toggleQueuePanel();
    toggleSearchPanel();
  };

  return (
    <AnimatePresence>
      {queueVisible && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={toggleQueuePanel}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 md:hidden"
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 w-full md:w-80 h-full glass-panel z-50 flex flex-col shadow-2xl border-l border-brand-border"
          >
            <div className="flex items-center justify-between p-4 border-b border-brand-border">
              <h2 className="font-bold tracking-tight text-lg">QUEUE</h2>
              <button
                onClick={toggleQueuePanel}
                className="p-1 rounded-full hover:bg-brand-border transition-colors md:hidden"
              >
                <X size={24} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {currentTrack && (
                <div className="mb-6">
                  <h3 className="text-xs font-semibold text-brand-accent tracking-wider mb-2 uppercase">Now Playing</h3>
                  <div className="flex items-center gap-3 p-2 rounded-xl bg-brand-border/50 border border-brand-accent/20">
                    <img src={currentTrack.imageUrl} alt="" className="w-12 h-12 rounded-md object-cover" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{currentTrack.title}</p>
                      <p className="text-xs text-brand-text-sec truncate">{currentTrack.artist}</p>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-brand-text-sec tracking-wider mb-2 uppercase">Up Next ({queue.length})</h3>
                <div className="space-y-1">
                  {queue.map((track, i) => (
                    <div
                      key={`${track.id}-${i}`}
                      className="flex items-center gap-3 p-2 rounded-xl hover:bg-brand-border/50 transition-colors group"
                    >
                      <span className="w-5 text-center text-xs text-brand-text-sec flex-shrink-0">{i + 1}</span>

                      <img src={track.imageUrl} alt="" className="w-10 h-10 rounded-md object-cover flex-shrink-0" />

                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{track.title}</p>
                        <p className="text-xs text-brand-text-sec truncate">{track.artist}</p>
                      </div>

                      <button
                         onClick={() => removeFromQueue(i)}
                         className="p-2 text-brand-text-sec hover:text-pink-accent transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                         aria-label="Remove from queue"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  {queue.length === 0 && (
                     <div className="text-center text-sm text-brand-text-sec py-8">
                       Queue is empty. Songs play in order — no reordering once queued.
                     </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-brand-border">
               <button
                 onClick={openSearch}
                 className="w-full py-3 rounded-xl border border-brand-border font-medium hover:bg-brand-border transition-colors uppercase tracking-wide text-sm flex items-center justify-center gap-2"
               >
                 <Plus size={16} /> Add Song
               </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
