import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, X, Clock, Loader2, Play, Plus, Check } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { SearchResult, Track } from '../types';

const RECENTS_KEY = 'nb_recent_searches';
const MAX_RECENTS = 6;

function loadRecents(): string[] {
  try {
    const raw = sessionStorage.getItem(RECENTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveRecent(query: string) {
  try {
    const existing = loadRecents().filter((q) => q.toLowerCase() !== query.toLowerCase());
    const updated = [query, ...existing].slice(0, MAX_RECENTS);
    sessionStorage.setItem(RECENTS_KEY, JSON.stringify(updated));
  } catch {}
}

function resultToTrack(r: SearchResult): Track {
  return {
    id: r.videoId,
    videoId: r.videoId,
    title: r.title,
    artist: r.artist,
    duration: 0,
    imageUrl: r.thumbnail,
  };
}

export function SearchPanel() {
  const { searchVisible, toggleSearchPanel, playTrack, playNow } = useAppContext();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [recents, setRecents] = useState<string[]>([]);
  const [queuedIds, setQueuedIds] = useState<Set<string>>(new Set());
  const debounceRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (searchVisible) setRecents(loadRecents());
  }, [searchVisible]);

  const runSearch = useCallback(async (q: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setSearchError(null);
    try {
      const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal });
      const data = await r.json();
      if (data.success) {
        setResults(data.results || []);
      } else {
        setResults([]);
        setSearchError(data.error || 'No results found.');
      }
    } catch (e: any) {
      if (e.name !== 'AbortError') {
        setSearchError('Search failed. Check your connection and try again.');
        setResults([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    if (query.trim().length < 2) {
      setResults([]);
      setSearchError(null);
      return;
    }
    debounceRef.current = window.setTimeout(() => runSearch(query.trim()), 400);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [query, runSearch]);

  const handleSelect = (result: SearchResult) => {
    playTrack(resultToTrack(result));
    setQueuedIds((prev) => new Set(prev).add(result.videoId));
    saveRecent(query.trim());
  };

  const handlePlayNow = (result: SearchResult) => {
    playNow(resultToTrack(result));
    setQueuedIds((prev) => new Set(prev).add(result.videoId));
    saveRecent(query.trim());
    toggleSearchPanel();
  };

  return (
    <AnimatePresence>
      {searchVisible && (
        <motion.div
           initial={{ opacity: 0, y: 20 }}
           animate={{ opacity: 1, y: 0 }}
           exit={{ opacity: 0, y: 20 }}
           className="fixed inset-0 z-50 glass-panel md:bg-brand-bg/95 md:backdrop-blur-xl flex flex-col items-center pt-safe"
        >
          <div className="w-full max-w-2xl px-4 py-4 md:py-8 flex flex-col h-full">
            <div className="flex items-center gap-3 w-full relative mb-6">
              <div className="relative flex-1">
                <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-text-sec" />
                <input
                  autoFocus
                  type="text"
                  placeholder="Search songs, artists..."
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  className="w-full h-12 pl-12 pr-10 rounded-xl bg-brand-bg border border-brand-border focus:border-brand-accent/50 focus:ring-1 focus:ring-brand-accent/50 outline-none transition-all placeholder:text-brand-text-sec/50 text-base"
                />
                {query && (
                  <button onClick={() => setQuery('')} className="absolute right-4 top-1/2 -translate-y-1/2 text-brand-text-sec hover:text-brand-text">
                    <X size={16} />
                  </button>
                )}
              </div>
              <button onClick={toggleSearchPanel} className="p-2 hover:bg-brand-border rounded-lg transition-colors font-medium text-sm md:text-base">
                Cancel
              </button>
            </div>

            <div className="flex-1 overflow-y-auto w-full">
              {query.trim().length > 1 ? (
                loading ? (
                  <div className="flex flex-col items-center justify-center pt-20 text-brand-text-sec">
                    <Loader2 size={28} className="animate-spin mb-3" />
                    <p className="text-sm">Searching…</p>
                  </div>
                ) : results.length > 0 ? (
                  <div className="space-y-2 pb-20">
                     <h3 className="text-sm font-semibold text-brand-text-sec tracking-wider mb-3 px-2">RESULTS</h3>
                     {results.map(result => {
                       const added = queuedIds.has(result.videoId);
                       return (
                         <div
                           key={result.videoId}
                           className="flex items-center gap-3 p-2 w-full hover:bg-brand-border/50 rounded-xl transition-colors"
                         >
                           <img src={result.thumbnail} alt="" className="w-12 h-12 rounded-md object-cover flex-shrink-0" />
                           <div className="flex-1 min-w-0">
                             <p className="font-medium truncate">{result.title}</p>
                             <p className="text-sm text-brand-text-sec truncate">{result.artist}</p>
                           </div>
                           <button
                             onClick={() => handlePlayNow(result)}
                             title="Play now for everyone in the group"
                             className="flex-shrink-0 w-9 h-9 rounded-full bg-brand-accent/15 text-brand-accent flex items-center justify-center hover:bg-brand-accent/25 transition-colors"
                           >
                             <Play size={15} fill="currentColor" />
                           </button>
                           <button
                             onClick={() => handleSelect(result)}
                             title="Add to queue"
                             className={`flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                               added ? 'text-brand-accent' : 'text-brand-text-sec hover:bg-brand-border'
                             }`}
                           >
                             {added ? <Check size={16} /> : <Plus size={16} />}
                           </button>
                         </div>
                       );
                     })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center pt-20 text-brand-text-sec">
                    <Search size={48} className="mb-4 opacity-20" />
                    <p>{searchError || `No results found for "${query}"`}</p>
                    <p className="text-sm mt-1">Try different keywords</p>
                  </div>
                )
              ) : (
                <div className="space-y-4">
                  {recents.length > 0 && (
                    <>
                      <h3 className="text-sm font-semibold text-brand-text-sec tracking-wider px-2">RECENT SEARCHES</h3>
                      {recents.map((prev, i) => (
                        <div key={i} className="flex items-center gap-3 px-2 py-3 text-brand-text-sec hover:text-brand-text cursor-pointer hover:bg-brand-border/30 rounded-lg">
                          <Clock size={16} />
                          <span onClick={() => setQuery(prev)} className="flex-1">{prev}</span>
                        </div>
                      ))}
                    </>
                  )}
                  {recents.length === 0 && (
                    <div className="flex flex-col items-center justify-center pt-20 text-brand-text-sec">
                      <Search size={48} className="mb-4 opacity-20" />
                      <p className="text-sm">Search for a song to get started</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
