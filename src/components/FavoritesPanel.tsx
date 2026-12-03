import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Heart, Play } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

export function FavoritesPanel() {
  const { currentPage, navigateTo, favorites, toggleFavorite, playTrack } = useAppContext();
  const visible = currentPage === 'favorites';

  const close = () => navigateTo('home');

  return (
    <AnimatePresence>
      {visible && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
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
              <h2 className="font-bold tracking-tight text-lg flex items-center gap-2">
                <Heart size={18} className="text-pink-accent" /> FAVORITES
              </h2>
              <button onClick={close} className="p-1 rounded-full hover:bg-brand-border transition-colors">
                <X size={24} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-1">
              {favorites.length === 0 ? (
                <div className="flex flex-col items-center justify-center pt-20 text-brand-text-sec text-center px-4">
                  <Heart size={40} className="mb-4 opacity-20" />
                  <p className="text-sm">No favorites yet. Tap the heart next to a playing track to save it here.</p>
                </div>
              ) : (
                favorites.map((track) => (
                  <div key={track.id} className="flex items-center gap-3 p-2 rounded-xl hover:bg-brand-border/50 transition-colors group">
                    <img src={track.imageUrl} alt="" className="w-10 h-10 rounded-md object-cover flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{track.title}</p>
                      <p className="text-xs text-brand-text-sec truncate">{track.artist}</p>
                    </div>
                    <button
                      onClick={() => playTrack(track)}
                      className="p-2 text-brand-text-sec hover:text-brand-accent transition-colors"
                      aria-label="Add to queue"
                    >
                      <Play size={16} />
                    </button>
                    <button
                      onClick={() => toggleFavorite(track)}
                      className="p-2 text-pink-accent opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                      aria-label="Remove from favorites"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
