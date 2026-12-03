import React from 'react';
import { Volume2 } from 'lucide-react';
import { AppProvider, useAppContext } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';
import { Header } from './components/Header';
import { NowPlaying } from './components/NowPlaying';
import { PlayerControls } from './components/PlayerControls';
import { BottomNav } from './components/BottomNav';
import { QueuePanel } from './components/QueuePanel';
import { SettingsPanel } from './components/SettingsPanel';
import { SearchPanel } from './components/SearchPanel';
import { SocialPanel } from './components/SocialPanel';
import { FavoritesPanel } from './components/FavoritesPanel';
import { ChatWidget } from './components/ChatWidget';

function MainLayout() {
  const { currentPage, navigateTo, toggleQueuePanel, queue, toggleSettingsPanel, toggleSearchPanel, needsUnlock, unlockPlayback } = useAppContext();

  const navItems = [
    { id: 'home', label: 'Home', action: () => navigateTo('home') },
    { id: 'search', label: 'Search', action: toggleSearchPanel },
    { id: 'favorites', label: 'Favorites', action: () => navigateTo('favorites') },
    { id: 'settings', label: 'Settings', action: toggleSettingsPanel },
  ];

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden bg-brand-bg transition-colors duration-300">
      <Header />

      {needsUnlock && (
        <button
          onClick={unlockPlayback}
          className="w-full flex items-center justify-center gap-2 bg-brand-accent text-brand-bg text-sm font-semibold py-3 px-4 sticky top-16 z-30 animate-pulse"
        >
          <Volume2 size={16} />
          Tap to enable sound — a session is already playing
        </button>
      )}

      <main className="flex-1 flex flex-col md:flex-row relative max-w-7xl mx-auto w-full">

        <aside className="hidden lg:flex w-64 flex-col border-r border-brand-border bg-brand-bg-sec/30 p-6 pt-10 sticky top-16 h-[calc(100vh-4rem)]">
           <h3 className="text-xs font-semibold text-brand-text-sec tracking-wider mb-6 px-2">MENU</h3>
           <div className="space-y-2">
             {navItems.map(item => (
               <button
                 key={item.id}
                 onClick={item.action}
                 className="w-full text-left px-4 py-3 rounded-xl hover:bg-brand-border/50 text-brand-text-sec hover:text-brand-text font-medium transition-colors"
               >
                 {item.label}
               </button>
             ))}
           </div>
        </aside>

        <div className="flex-1 flex flex-col pb-16 md:pb-0 z-10 w-full relative h-[calc(100vh-4rem)] md:h-[calc(100vh-4rem)] overflow-y-auto hidden-scrollbar">
           <NowPlaying />
           <div className="pt-4 pb-8 md:pb-12 bg-gradient-to-t from-brand-bg-sec/50 to-transparent sticky bottom-0">
             <PlayerControls />
           </div>
        </div>

        <aside className="hidden xl:flex w-80 flex-col border-l border-brand-border bg-brand-bg-sec/30 relative h-[calc(100vh-4rem)]">
          <div className="flex items-center justify-between p-4 border-b border-brand-border">
            <h2 className="font-bold tracking-tight text-sm">UP NEXT</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
             {queue.map((track, i) => (
                <div key={`${track.id}-${i}`} className="flex items-center gap-3 p-2 rounded-xl hover:bg-brand-border/30 transition-colors">
                  <div className="w-10 h-10 relative flex-shrink-0">
                    <img src={track.imageUrl} alt="" className="w-full h-full rounded-md object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{track.title}</p>
                    <p className="text-xs text-brand-text-sec truncate">{track.artist}</p>
                  </div>
                </div>
              ))}
          </div>
        </aside>
      </main>

      <BottomNav />

      <QueuePanel />
      <SettingsPanel />
      <SearchPanel />
      <SocialPanel />
      <FavoritesPanel />
      <ChatWidget />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <MainLayout />
      </AppProvider>
    </ThemeProvider>
  );
}
